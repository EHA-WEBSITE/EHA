import {FormEvent, useEffect, useState} from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {getTransparentCrestDataUrl} from '../utils/crestBrand';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {connectFirebaseGoogle} from '../utils/firebaseVaultSync';
import {PWAInstallButton} from './PWAInstallButton';

export interface AuthUser {
  id: string;
  email: string;
  username?: string | null;
  name: string;
  bio?: string | null;
  specialty?: string | null;
  role: 'admin' | 'user';
  createdAt: string;
  subscriptionMonths?: number | null;
  subscriptionStartedAt?: string | null;
  subscriptionExpiresAt?: string | null;
  isActive?: boolean;
  approvalStatus?: 'approved' | 'pending' | 'rejected';
  allowedSections?: string[] | null;
  allowHideBranding?: boolean;
  avatarUrl?: string | null;
  lastActiveAt?: string | null;
}

interface AuthGateProps {
  onAuthenticated: (user: AuthUser, token: string) => void;
}

type AuthMode = 'login' | 'register' | 'reset' | 'claim';

interface PendingRecovery {
  user: AuthUser;
  token?: string;
  pendingApproval?: boolean;
  message?: string;
  recoveryCode: string;
  title: string;
}

export function AuthGate({onAuthenticated}: AuthGateProps) {
  const [crestUrl, setCrestUrl] = useState<string>(
    '/assets/aistudio/IMG_20261130_224100_908_eeb78407.png'
  );
  const [statusLoading, setStatusLoading] = useState(true);
  const [isConfigured, setIsConfigured] = useState(true);
  const [mode, setMode] = useState<AuthMode>('login');

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingRecovery, setPendingRecovery] = useState<PendingRecovery | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [savedRegCredentials, setSavedRegCredentials] = useState<{
    identifier: string;
    pass: string;
  } | null>(null);

  useEffect(() => {
    if (!pendingRecovery?.pendingApproval || !savedRegCredentials) return;
    let active = true;
    const intervalId = setInterval(async () => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          cache: 'no-store',
          body: JSON.stringify({
            email: savedRegCredentials.identifier,
            password: savedRegCredentials.pass,
          }),
        });
        const data = await safeReadJson<{token?: string; user?: AuthUser}>(res, {});
        if (active && res.ok && data.token && data.user) {
          clearInterval(intervalId);
          onAuthenticated(data.user, data.token);
        }
      } catch {
        // ignore network glitches during poll
      }
    }, 3000);

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [pendingRecovery?.pendingApproval, savedRegCredentials, onAuthenticated]);

  useEffect(() => {
    let active = true;
    getTransparentCrestDataUrl()
      .then((url) => {
        if (active && url) setCrestUrl(url);
      })
      .catch(() => {});

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 8000) : null;

    fetch('/api/auth/status', {
      credentials: 'include',
      cache: 'no-store',
      signal: controller?.signal,
    })
      .then((res) => safeReadJson<{configured?: boolean}>(res, {}))
      .then((data) => {
        if (!active) return;
        const configured = Boolean(data.configured);
        setIsConfigured(configured);
      })
      .catch(() => {
        if (active) setIsConfigured(true);
      })
      .finally(() => {
        if (timeoutId) clearTimeout(timeoutId);
        if (active) setStatusLoading(false);
      });

    return () => {
      active = false;
      if (timeoutId) clearTimeout(timeoutId);
      controller?.abort();
    };
  }, []);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setPassword('');
    setRecoveryCodeInput('');
    if (nextMode === 'claim' && !name) {
      setName('المدير العام');
    } else if (nextMode !== 'claim' && name === 'المدير العام') {
      setName('');
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const cleanTextInput = (val: string) =>
    val
      .replace(/\u00A0/g, ' ')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .trim();

  const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs = 15000) => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      return await apiFetch(url, {
        ...init,
        signal: controller?.signal,
      });
    } catch (err) {
      if ((err as {name?: string})?.name === 'AbortError') {
        throw new Error('انتهى وقت الاتصال بالخادم، يرجى التأكد من الإنترنت والمحاولة مجدداً.');
      }
      throw err;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setGoogleSubmitting(true);
    try {
      const fb = await connectFirebaseGoogle();
      const res = await fetchWithTimeout('/api/auth/firebase-google', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({idToken: fb.idToken}),
      });
      const data = await safeReadJson<{
        pendingApproval?: boolean;
        token?: string;
        user?: AuthUser;
        email?: string;
        username?: string;
        name?: string;
        message?: string;
        error?: string;
      }>(res, {});

      if (data.pendingApproval || res.status === 202) {
        setPendingRecovery({
          user: {
            id: fb.uid,
            email: fb.email,
            username: data.username || fb.email.split('@')[0],
            name: data.name || fb.displayName,
            role: 'user',
            createdAt: new Date().toISOString(),
          },
          pendingApproval: true,
          message:
            data.message ||
            'تم إرسال طلب حسابك عبر Google إلى مدير المنصة بنجاح، وهو الآن بانتظار موافقة المدير لتفعيله.',
          recoveryCode: '',
          title: 'تم استلام طلبك — بانتظار موافقة المدير',
        });
        return;
      }

      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || 'تعذر تسجيل الدخول عبر Google.');
      }
      onAuthenticated(data.user, data.token);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تسجيل الدخول عبر Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMessage(msg);
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (mode === 'claim') {
      const cleanEmail = cleanTextInput(email);
      if (!cleanEmail || !password) {
        setErrorMessage('يرجى إدخال البريد الإلكتروني ورمز الدخول.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetchWithTimeout('/api/auth/claim-admin', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            email: cleanEmail,
            password,
            name: cleanTextInput(name) || 'المدير العام',
          }),
        });
        const data = await safeReadJson<{
          token?: string;
          user?: AuthUser;
          error?: string;
        }>(res, {});
        if (res.status === 409) {
          setIsConfigured(true);
          switchMode('login');
          setErrorMessage('الحساب مُفعّل مسبقاً؛ يرجى تسجيل الدخول برمز المرور.');
          return;
        }
        if (!res.ok || !data.token || !data.user) {
          throw new Error(data.error || 'تعذر تفعيل الحساب.');
        }
        onAuthenticated(data.user, data.token);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'حدث خطأ أثناء التحقق من البيانات.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'login') {
      const cleanIdentifier = cleanTextInput(email);
      if (!cleanIdentifier || !password) {
        setErrorMessage('يرجى إدخال البريد الإلكتروني أو اسم المستخدم ورمز الدخول.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetchWithTimeout('/api/auth/login', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({email: cleanIdentifier, password}),
        });
        const data = await safeReadJson<{
          token?: string;
          user?: AuthUser;
          error?: string;
        }>(res, {});
        if (!res.ok || !data.token || !data.user) {
          throw new Error(
            data.error || 'تعذر تسجيل الدخول، تأكد من البريد الإلكتروني أو اسم المستخدم والرمز.'
          );
        }
        onAuthenticated(data.user, data.token);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'حدث خطأ أثناء التحقق من البيانات.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      const cleanEmail = cleanTextInput(email);
      const cleanUsername = cleanTextInput(username).replace(/\s+/g, '');
      const cleanName = cleanTextInput(name);

      // 1. Real Name Check (At least 2 words, letters only, min 4 chars)
      const nameParts = cleanName.trim().split(/\s+/).filter(Boolean);
      const hasLettersInName = /[a-zA-Z\u0600-\u06FF]/.test(cleanName);
      if (!cleanName || cleanName.length < 4 || nameParts.length < 2 || !hasLettersInName || nameParts.some((p) => p.length < 2)) {
        setErrorMessage('يرجى كتابة اسمك الحقيقي الكامل (الاسم الثنائي على الأقل مثل: أحمد علي).');
        return;
      }

      // 2. Real Email Check (Mandatory, valid domain, no dummy local emails)
      const emailRegex = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
      if (
        !cleanEmail ||
        !emailRegex.test(cleanEmail) ||
        cleanEmail.endsWith('@eha.local') ||
        cleanEmail.endsWith('@test.com') ||
        cleanEmail.endsWith('@example.com') ||
        cleanEmail.endsWith('@fake.com')
      ) {
        setErrorMessage('يرجى إدخال بريد إلكتروني حقيقي وصالح (مثل name@gmail.com أو بريدك الرسمي).');
        return;
      }

      // 3. Username Check (Not short, minimum 4 chars, english letters/numbers)
      if (!cleanUsername || cleanUsername.length < 4) {
        setErrorMessage('اسم المستخدم يجب ألا يقل عن 4 أحرف أو أرقام إنجليزية.');
        return;
      }
      if (!/^[a-zA-Z0-9._-]{4,30}$/.test(cleanUsername)) {
        setErrorMessage('اسم المستخدم يجب أن يحتوي على أحرف إنجليزية وأرقام ونقاط فقط (4 إلى 30 حرف).');
        return;
      }

      // 4. Strong Password Check (Min 6 chars, not trivial, contains letters and numbers/symbols)
      if (!password || password.length < 6) {
        setErrorMessage('كلمة المرور يجب أن تتكون من 6 خانات أو أكثر.');
        return;
      }
      const simplePasswords = [
        '123456', '1234567', '12345678', '123456789',
        '000000', '111111', '222222', '333333', '444444', '555555', '666666', '777777', '888888', '999999',
        '123123', '654321', 'password', 'qwerty', 'admin123', 'admin000', 'welcome', 'eha1234'
      ];
      if (simplePasswords.includes(password.toLowerCase()) || /^([a-zA-Z0-9])\1+$/.test(password)) {
        setErrorMessage('كلمة المرور بسيطة أو مكررة، يرجى كتابة رمز مرور قوي يجمع بين الأحرف والأرقام.');
        return;
      }
      const hasLetters = /[a-zA-Z\u0600-\u06FF]/.test(password);
      const hasDigitsOrSymbols = /[0-9!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
      if (!hasLetters || !hasDigitsOrSymbols) {
        setErrorMessage('كلمة المرور ضعيفة؛ يجب أن تجمع بين الأحرف والأرقام لتأمين حسابك.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetchWithTimeout('/api/auth/register', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            name: cleanName,
            email: cleanEmail,
            username: cleanUsername,
            password,
          }),
        });
        const data = await safeReadJson<{
          code?: string;
          pendingApproval?: boolean;
          message?: string;
          token?: string;
          user?: AuthUser;
          recoveryCode?: string;
          error?: string;
        }>(res, {});
        if (data.code === 'ALREADY_PENDING') {
          setSavedRegCredentials({identifier: cleanEmail || cleanUsername, pass: password});
          setPendingRecovery({
            user: {
              id: 'pending',
              email: cleanEmail || `${cleanUsername}@eha.local`,
              username: cleanUsername || cleanEmail.split('@')[0] || 'pending',
              name: cleanName,
              role: 'user',
              createdAt: new Date().toISOString(),
            },
            pendingApproval: true,
            message:
              data.error ||
              'تم استلام طلب هذا الحساب مسبقاً وهو الآن بانتظار موافقة مدير المنصة لتفعيله. سيتم تسجيل دخولك تلقائياً فور موافقة المدير.',
            recoveryCode: '',
            title: 'طلبك مسجّل مسبقاً — بانتظار موافقة المدير',
          });
          return;
        }
        if (!res.ok || !data.user) {
          throw new Error(data.error || 'تعذر إنشاء الحساب.');
        }
        if (data.pendingApproval || !data.token) {
          setSavedRegCredentials({identifier: cleanEmail || cleanUsername, pass: password});
          setPendingRecovery({
            user: data.user,
            pendingApproval: true,
            message:
              data.message ||
              'تم إرسال طلب تسجيلك إلى مدير المنصة بنجاح. يرجى الانتظار لحين موافقة المدير لتفعيل حسابك (سيتم تسجيل دخولك تلقائياً فور الموافقة).',
            recoveryCode: data.recoveryCode || '',
            title: 'تم استلام طلب الحساب — بانتظار موافقة المدير',
          });
          return;
        }
        if (data.recoveryCode) {
          setPendingRecovery({
            user: data.user,
            token: data.token,
            recoveryCode: data.recoveryCode,
            title: 'تم إنشاء حسابك بنجاح — احفظ رمز الاسترداد',
          });
        } else {
          onAuthenticated(data.user, data.token);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'حدث خطأ أثناء إنشاء الحساب.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'reset') {
      const cleanIdentifier = cleanTextInput(email);
      const cleanCode = cleanTextInput(recoveryCodeInput);
      if (!cleanIdentifier || !cleanCode || !password) {
        setErrorMessage('يرجى إدخال البريد/اسم المستخدم ورمز الاسترداد والرمز الجديد.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetchWithTimeout('/api/auth/reset-password', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            identifier: cleanIdentifier,
            recoveryCode: cleanCode,
            newPassword: password,
          }),
        });
        const data = await safeReadJson<{
          token?: string;
          user?: AuthUser;
          nextRecoveryCode?: string;
          error?: string;
        }>(res, {});
        if (!res.ok || !data.token || !data.user) {
          throw new Error(data.error || 'تعذر استعادة كلمة المرور.');
        }
        if (data.nextRecoveryCode) {
          setPendingRecovery({
            user: data.user,
            token: data.token,
            recoveryCode: data.nextRecoveryCode,
            title: 'تم تحديث كلمة المرور — احفظ رمز الاسترداد الجديد',
          });
        } else {
          onAuthenticated(data.user, data.token);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'تعذر إعادة تعيين كلمة المرور.'
        );
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#241C0B] dark:text-[#F8FAFC] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        {/* Clean Transparent Crest + EHA Lockup */}
        <div className="flex flex-col items-center text-center">
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-wider text-[#7D5A0E] dark:text-[#FBBF24]">
            EHA
          </h1>
          <img
            src={crestUrl}
            alt="شعار منصة EHA"
            className="mt-2 h-28 sm:h-32 w-auto object-contain select-none"
          />
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-6 sm:p-8 shadow-sm">
          {statusLoading ? (
            <div className="flex flex-col items-center justify-center py-8 gap-3 text-sm text-[#6B5A32] dark:text-[#CBD5E1]">
              <RefreshCw className="h-5 w-5 animate-spin text-[#9E7316]" />
              <span>جاري التحميل...</span>
            </div>
          ) : pendingRecovery ? (
            <div className="space-y-4 text-center">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                {pendingRecovery.title}
              </h2>
              {pendingRecovery.pendingApproval && (
                <div className="rounded-xl border border-[#D9A74A] bg-[#FEF3C7]/70 dark:bg-[#78350F]/30 px-4 py-3 text-xs sm:text-sm font-semibold leading-relaxed text-[#7D5A0E] dark:text-[#FDE68A]">
                  {pendingRecovery.message}
                  <div className="mt-1 text-[11px] opacity-90">
                    اسم المستخدم المسجّل:{' '}
                    <span dir="ltr" className="font-mono font-bold">
                      @{pendingRecovery.user.username}
                    </span>
                  </div>
                </div>
              )}
              {pendingRecovery.recoveryCode && (
                <>
                  <p className="text-xs leading-relaxed text-[#5C4B24] dark:text-[#CBD5E1]">
                    يُستخدم هذا الرمز لمرة واحدة لاستعادة كلمة المرور في حال نسيانها. احفظه في مكان آمن الآن.
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D9A74A] bg-[#FCF8E8] dark:bg-[#0F172A] px-4 py-3">
                    <span
                      dir="ltr"
                      className="font-mono text-base sm:text-lg font-bold tracking-wider text-[#7D5A0E] dark:text-[#FBBF24]"
                    >
                      {pendingRecovery.recoveryCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(pendingRecovery.recoveryCode)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#F8FAFC] hover:border-[#9E7316] cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#2E6B3E]" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[#9E7316]" />
                          <span>نسخ الرمز</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
              {pendingRecovery.pendingApproval || !pendingRecovery.token ? (
                <button
                  type="button"
                  onClick={() => {
                    setPendingRecovery(null);
                    switchMode('login');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-5 py-3 text-sm sm:text-base font-semibold text-white transition-colors cursor-pointer"
                >
                  <span>العودة إلى صفحة تسجيل الدخول</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onAuthenticated(pendingRecovery.user, pendingRecovery.token!)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-5 py-3 text-sm sm:text-base font-semibold text-white transition-colors cursor-pointer"
                >
                  <span>أكملت حفظ الرمز — دخول للمنصة</span>
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Quick Mode Tabs for Login / Register */}
              {mode !== 'reset' && mode !== 'claim' && (
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] p-1">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`rounded-lg py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      mode === 'login'
                        ? 'bg-[#9E7316] text-white shadow-xs'
                        : 'text-[#5C4B24] dark:text-[#CBD5E1] hover:text-[#241C0B]'
                    }`}
                  >
                    تسجيل الدخول
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className={`rounded-lg py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      mode === 'register'
                        ? 'bg-[#2E6B3E] text-white shadow-xs'
                        : 'text-[#5C4B24] dark:text-[#CBD5E1] hover:text-[#241C0B]'
                    }`}
                  >
                    إنشاء حساب جديد
                  </button>
                </div>
              )}

              {mode === 'claim' && (
                <div className="border-b border-[#E5D9AD] dark:border-[#334155] pb-3 text-center">
                  <h2 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                    تفعيل حساب المدير لأول مرة
                  </h2>
                </div>
              )}

              {mode === 'reset' && (
                <div className="border-b border-[#E5D9AD] dark:border-[#334155] pb-3 text-center">
                  <h2 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                    استعادة كلمة المرور
                  </h2>
                </div>
              )}

              {(mode === 'claim' || mode === 'register') && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E2E8F0] mb-1.5"
                  >
                    {mode === 'register' ? 'الاسم الحقيقي الكامل (الاسم الثنائي على الأقل)' : 'الاسم الكامل'}
                  </label>
                  <div className="relative">
                    <UserCheck className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={mode === 'register' ? 'مثال: أحمد عبد الله' : 'الاسم الكامل'}
                      className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] py-2.5 pr-9 pl-3 text-sm text-[#241C0B] dark:text-[#F8FAFC] focus:border-[#9E7316] focus:outline-none"
                    />
                  </div>
                  {mode === 'register' && (
                    <p className="mt-1 text-[11px] text-[#8A7548] dark:text-[#94A3B8]">
                      يجب إدخال اسمك الحقيقي الكامل للتعرف على هويتك واعتماد حسابك.
                    </p>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E2E8F0] mb-1.5"
                >
                  {mode === 'claim'
                    ? 'بريد المدير الإلكتروني'
                    : mode === 'register'
                    ? 'البريد الإلكتروني الحقيقي (مطلوب)'
                    : 'البريد الإلكتروني أو اسم المستخدم'}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
                  <input
                    id="auth-email"
                    type={mode === 'claim' || mode === 'register' ? 'email' : 'text'}
                    inputMode={mode === 'register' || mode === 'claim' ? 'email' : 'text'}
                    dir="ltr"
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      mode === 'claim' || mode === 'register'
                        ? 'name@gmail.com أو بريدك الرسمي'
                        : 'username or name@example.com'
                    }
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] py-2.5 pr-9 pl-3 text-left font-mono text-sm text-[#241C0B] dark:text-[#F8FAFC] focus:border-[#9E7316] focus:outline-none"
                  />
                </div>
                {mode === 'register' && (
                  <p className="mt-1 text-[11px] text-[#8A7548] dark:text-[#94A3B8]">
                    بريد إلكتروني حقيقي وصالح لتفعيل الحساب واستلام الإشعارات.
                  </p>
                )}
              </div>

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-username"
                    className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E2E8F0] mb-1.5"
                  >
                    اسم المستخدم بالإنجليزية (4 أحرف أو أرقام على الأقل)
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    dir="ltr"
                    required
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="مثال: ahmed_2026"
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] py-2.5 px-3 text-left font-mono text-sm text-[#241C0B] dark:text-[#F8FAFC] focus:border-[#9E7316] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#8A7548] dark:text-[#94A3B8]">
                    اسم مستخدم مميز لا يقل عن 4 خانات للدخول والتعريف في المنصة.
                  </p>
                </div>
              )}

              {mode === 'reset' && (
                <div>
                  <label
                    htmlFor="auth-recovery-code"
                    className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E2E8F0] mb-1.5"
                  >
                    رمز الاسترداد
                  </label>
                  <input
                    id="auth-recovery-code"
                    type="text"
                    dir="ltr"
                    required
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={recoveryCodeInput}
                    onChange={(e) => setRecoveryCodeInput(e.target.value)}
                    placeholder="EHA-XXXX-XXXX"
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] py-2.5 px-3 text-left font-mono text-sm text-[#241C0B] dark:text-[#F8FAFC] focus:border-[#9E7316] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E2E8F0] mb-1.5"
                >
                  {mode === 'reset'
                    ? 'رمز الدخول الجديد'
                    : mode === 'register'
                    ? 'رمز الدخول (6 خانات على الأقل - يحتوي أحرف وأرقام)'
                    : 'رمز الدخول'}
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    required
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete={
                      mode !== 'login' ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] py-2.5 pr-9 pl-10 text-left font-mono text-sm text-[#241C0B] dark:text-[#F8FAFC] focus:border-[#9E7316] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'إخفاء الرمز' : 'إظهار الرمز'}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B5A32] hover:text-[#241C0B] dark:text-[#94A3B8] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#F5B7B1] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/50 px-3.5 py-2.5 text-xs sm:text-sm text-[#991B1B] dark:text-[#FCA5A5]"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || googleSubmitting}
                className={`flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm sm:text-base font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#2E6B3E] hover:bg-[#235430]'
                    : 'bg-[#9E7316] hover:bg-[#825D10]'
                }`}
              >
                {submitting ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>جاري التنفيذ...</span>
                  </>
                ) : mode === 'claim' ? (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    <span>تفعيل حساب المدير ودخول المنصة</span>
                  </>
                ) : mode === 'register' ? (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>إرسال طلب إنشاء الحساب</span>
                  </>
                ) : mode === 'reset' ? (
                  <>
                    <KeyRound className="h-4 w-4" />
                    <span>تحديث كلمة المرور</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>تسجيل الدخول</span>
                  </>
                )}
              </button>

              {(mode === 'login' || mode === 'register') && (
                <div className="space-y-2 pt-1">
                  <div className="relative flex items-center justify-center text-[11px] text-[#8A7548] dark:text-[#94A3B8]">
                    <span className="h-px flex-1 bg-[#E5D9AD] dark:bg-[#334155]" />
                    <span className="px-2.5">أو بسرعة عبر Google</span>
                    <span className="h-px flex-1 bg-[#E5D9AD] dark:bg-[#334155]" />
                  </div>
                  <button
                    type="button"
                    disabled={submitting || googleSubmitting}
                    onClick={() => void handleGoogleSignIn()}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] hover:border-[#9E7316] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {googleSubmitting ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin text-[#9E7316]" />
                        <span>جاري الاتصال بـ Google...</span>
                      </>
                    ) : (
                      <span>
                        {mode === 'register'
                          ? 'طلب إنشاء حساب عبر Google (يصل فوراً للمدير)'
                          : 'تسجيل الدخول عبر Google'}
                      </span>
                    )}
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5D9AD] dark:border-[#334155] text-xs font-semibold">
                {mode === 'login' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-[#6B5A32] dark:text-[#94A3B8] hover:text-[#241C0B] dark:hover:text-[#FAF3DC] hover:underline cursor-pointer"
                    >
                      نسيت كلمة المرور
                    </button>
                    {!isConfigured && (
                      <button
                        type="button"
                        onClick={() => switchMode('claim')}
                        className="text-[#8A6212] dark:text-[#FBBF24] hover:underline cursor-pointer"
                      >
                        تفعيل المدير لأول مرة
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="mx-auto text-[#8A6212] dark:text-[#FBBF24] hover:underline cursor-pointer"
                  >
                    العودة إلى تسجيل الدخول
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
        <div className="flex justify-center">
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
}
