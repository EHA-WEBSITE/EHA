const AUTH_TOKEN_STORAGE_KEY = 'eha_auth_token_v1';
const AUTH_USER_STORAGE_KEY = 'eha_auth_user_v1';

function readStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const fromLs = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (fromLs && fromLs.trim()) return fromLs.trim();
    const fromSs = window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (fromSs && fromSs.trim()) return fromSs.trim();
  } catch {
    // ignore storage access issues
  }
  return null;
}

function writeStoredAuthToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token && token.trim()) {
      const clean = token.trim();
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, clean);
      window.sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota/security issues
  }
}

export function readCachedAuthUser<T = unknown>(): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(AUTH_USER_STORAGE_KEY) ||
      window.sessionStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    return parsed || null;
  } catch {
    return null;
  }
}

export function writeCachedAuthUser<T = unknown>(user: T | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      const serialized = JSON.stringify(user);
      window.localStorage.setItem(AUTH_USER_STORAGE_KEY, serialized);
      window.sessionStorage.setItem(AUTH_USER_STORAGE_KEY, serialized);
    } else {
      window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
      window.sessionStorage.removeItem(AUTH_USER_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

let inMemoryToken: string | null = readStoredAuthToken();
let unauthorizedHandler: (() => void) | null = null;
let sessionCheckInFlight: Promise<boolean> | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
  writeStoredAuthToken(token);
}

export function getAuthToken(): string | null {
  if (!inMemoryToken) {
    inMemoryToken = readStoredAuthToken();
  }
  return inMemoryToken;
}

export function setOnUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export async function safeReadJson<T = Record<string, unknown>>(
  res: Response,
  fallback?: T
): Promise<T> {
  const ctype = (res.headers.get('content-type') || '').toLowerCase();
  let text = '';
  try {
    text = await res.clone().text();
  } catch {
    if (fallback !== undefined) return fallback;
    return {} as T;
  }
  const trimmed = text.trim();
  if (!trimmed) {
    if (fallback !== undefined) return fallback;
    return {} as T;
  }
  if (ctype.includes('text/html') || trimmed.startsWith('<')) {
    if (fallback !== undefined) return fallback;
    return {
      error: 'تعذر استلام استجابة صالحة من الخادم حالياً، حاول مرة أخرى.',
    } as T;
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    if (fallback !== undefined) return fallback;
    return {
      error: 'تعذر قراءة استجابة الخادم بشكل صحيح، حاول مرة أخرى.',
    } as T;
  }
}

function isHtmlProxyResponse(response: Response): boolean {
  const ctype = (response.headers.get('content-type') || '').toLowerCase();
  return ctype.includes('text/html');
}

async function verifySessionStillValid(): Promise<boolean> {
  if (sessionCheckInFlight) return sessionCheckInFlight;
  sessionCheckInFlight = (async () => {
    try {
      const headers = new Headers({'X-Requested-With': 'EHA-Client'});
      const activeToken = getAuthToken();
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      const res = await fetch('/api/auth/me', {
        credentials: 'include',
        headers,
      });
      if (isHtmlProxyResponse(res) || res.status >= 500) {
        return true;
      }
      if (res.ok) {
        const data = await safeReadJson<{token?: string; user?: unknown}>(res, {});
        if (data?.token) setAuthToken(data.token);
        if (data?.user) writeCachedAuthUser(data.user);
        return true;
      }
      return res.status !== 401 && res.status !== 403;
    } catch {
      // Network hiccup — do NOT clear session on transient offline state!
      return true;
    } finally {
      sessionCheckInFlight = null;
    }
  })();
  return sessionCheckInFlight;
}

export async function apiFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const method = (init.method || 'GET').toUpperCase();
  const isApiCall = urlStr.includes('/api/');
  const maxAttempts = method === 'GET' ? 5 : 4;

  let lastResponse: Response | null = null;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;
    try {
      const headers = new Headers(init.headers);
      if (!headers.has('X-Requested-With')) {
        headers.set('X-Requested-With', 'EHA-Client');
      }
      const activeToken = getAuthToken();
      if (activeToken && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }

      let signal = init.signal;
      if (!signal && method === 'GET' && typeof AbortController !== 'undefined') {
        controller = new AbortController();
        signal = controller.signal;
        timeoutId = setTimeout(() => controller?.abort(), 18000);
      }

      const response = await fetch(input, {
        ...init,
        signal,
        credentials: 'include',
        headers,
      });
      if (timeoutId) clearTimeout(timeoutId);
      lastResponse = response;

      // Guard against transient 429/502/503/504 OR proxy returning HTML <!doctype html> during server reboot
      const htmlGlitch = isApiCall && isHtmlProxyResponse(response);
      if (response.status === 429 || (response.status >= 502 && response.status <= 504) || htmlGlitch) {
        if (attempt + 1 < maxAttempts && !init.signal?.aborted) {
          const waitMs = htmlGlitch ? 1800 : 1200 * (attempt + 1);
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }
        if (htmlGlitch) {
          return new Response(
            JSON.stringify({
              error: 'تعذر إكمال الاتصال بالخادم حالياً، حاول الضغط مرة أخرى.',
            }),
            {
              status: response.status >= 400 ? response.status : 500,
              statusText: 'Service Temporarily Unavailable',
              headers: {'Content-Type': 'application/json; charset=utf-8'},
            }
          );
        }
      }

      if (
        !htmlGlitch &&
        response.status === 401 &&
        unauthorizedHandler &&
        !urlStr.includes('/api/auth/')
      ) {
        if (urlStr.includes('/api/auth/me')) {
          unauthorizedHandler();
        } else {
          const valid = await verifySessionStillValid();
          if (!valid && unauthorizedHandler) {
            unauthorizedHandler();
          }
        }
      }
      return response;
    } catch (err) {
      if (timeoutId) clearTimeout(timeoutId);
      lastError = err;
      if (attempt + 1 < maxAttempts && !init.signal?.aborted) {
        await new Promise((r) => setTimeout(r, 750 * (attempt + 1)));
        continue;
      }
    }
  }

  if (lastResponse) return lastResponse;
  throw lastError instanceof Error ? lastError : new Error('تعذر الاتصال بالخادم.');
}

