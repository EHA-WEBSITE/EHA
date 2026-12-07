import {apiFetch, safeReadJson} from './apiClient';

export type BackgroundJobStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface BackgroundJobRecord<TPartial = unknown, TResult = unknown> {
  id: string;
  userId: string;
  toolKey: string;
  title: string;
  status: BackgroundJobStatus;
  progress: number;
  progressLabel: string;
  partialData: TPartial | null;
  resultData: TResult | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

const DRAFT_PREFIX = 'eha_draft_v1_';
const pendingDraftWrites = new Map<string, {timer: number; value: unknown}>();

function flushDraftKey(key: string): void {
  const entry = pendingDraftWrites.get(key);
  if (!entry) return;
  window.clearTimeout(entry.timer);
  pendingDraftWrites.delete(key);
  try {
    localStorage.setItem(`${DRAFT_PREFIX}${key}`, JSON.stringify(entry.value));
  } catch {
    // ignore quota errors
  }
}

function flushAllPendingDrafts(): void {
  for (const key of Array.from(pendingDraftWrites.keys())) {
    flushDraftKey(key);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushAllPendingDrafts);
  window.addEventListener('beforeunload', flushAllPendingDrafts);
}

export function saveLocalDraft<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  const prev = pendingDraftWrites.get(key);
  if (prev) {
    window.clearTimeout(prev.timer);
  }
  const timer = window.setTimeout(() => {
    flushDraftKey(key);
  }, 180);
  pendingDraftWrites.set(key, {timer, value});
}

export function loadLocalDraft<T>(key: string): T | null {
  try {
    const pending = pendingDraftWrites.get(key);
    if (pending) return pending.value as T;
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function clearLocalDraft(key: string): void {
  const pending = pendingDraftWrites.get(key);
  if (pending && typeof window !== 'undefined') {
    window.clearTimeout(pending.timer);
    pendingDraftWrites.delete(key);
  }
  try {
    localStorage.removeItem(`${DRAFT_PREFIX}${key}`);
  } catch {
    // ignore storage errors
  }
}

export async function startServerBackgroundJob<TPayload, TPartial = unknown, TResult = unknown>(
  toolKey: string,
  title: string,
  payload: TPayload
): Promise<BackgroundJobRecord<TPartial, TResult>> {
  const res = await apiFetch('/api/jobs/start', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({toolKey, title, payload}),
  });
  const data = await safeReadJson<{
    job?: BackgroundJobRecord<TPartial, TResult>;
    error?: string;
  }>(res);
  if (!res.ok || !data.job) {
    throw new Error(data.error || 'تعذر بدء المهمة في الخلفية.');
  }
  return data.job;
}

export async function fetchServerJob<TPartial = unknown, TResult = unknown>(
  jobId: string
): Promise<BackgroundJobRecord<TPartial, TResult> | null> {
  const res = await apiFetch(`/api/jobs/${encodeURIComponent(jobId)}`);
  if (!res.ok) return null;
  const data = await safeReadJson<{
    job?: BackgroundJobRecord<TPartial, TResult>;
  }>(res);
  return data.job || null;
}

export async function fetchLatestServerJobs<TPartial = unknown, TResult = unknown>(
  toolKey: string,
  limit = 5
): Promise<Array<BackgroundJobRecord<TPartial, TResult>>> {
  const res = await apiFetch(
    `/api/jobs?toolKey=${encodeURIComponent(toolKey)}&limit=${limit}`
  );
  if (!res.ok) return [];
  const data = await safeReadJson<{
    jobs?: Array<BackgroundJobRecord<TPartial, TResult>>;
  }>(res);
  return Array.isArray(data.jobs) ? data.jobs : [];
}

export async function dismissServerJob(jobId: string): Promise<void> {
  await apiFetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
    method: 'DELETE',
  }).catch(() => {});
}

export async function saveServerSnapshot<TResult = unknown>(
  toolKey: string,
  title: string,
  resultData: TResult
): Promise<BackgroundJobRecord<unknown, TResult> | null> {
  try {
    const res = await apiFetch('/api/jobs/save-snapshot', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({toolKey, title, resultData}),
    });
    if (!res.ok) return null;
    const data = await safeReadJson<{
      job?: BackgroundJobRecord<unknown, TResult>;
    }>(res);
    return data.job || null;
  } catch {
    return null;
  }
}
