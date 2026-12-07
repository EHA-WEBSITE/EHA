import {ChangeEvent, FormEvent, useEffect, useRef, useState} from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Building2,
  CalendarClock,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  CloudSun,
  Compass,
  Copy,
  KeyRound,
  Palette,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Type as TypeIcon,
  UserCheck,
  UserCog,
  Users,
  Wind,
} from 'lucide-react';
import {AuthUser} from './AuthGate';
import {EhaBrandBadge} from './EhaBrandBadge';
import {EhaShortLinkWidget} from './EhaShortLinkWidget';
import {EhaFontId, EhaTheme, FONT_OPTIONS, SectionId} from './TopBar';
import {apiFetch, safeReadJson, setAuthToken} from '../utils/apiClient';

interface ActivityEntry {
  id: string;
  actionKey: string;
  actionLabel: string;
  detail: string | null;
  createdAt: string;
}

interface ProfileStatsResponse {
  user: AuthUser;
  totalActions: number;
  usageBreakdown: Array<{actionKey: string; actionLabel: string; count: number}>;
  recentActivities: ActivityEntry[];
  searchHistory?: ActivityEntry[];
  visitHistory?: ActivityEntry[];
  studyStats: {
    tasksTotal: number;
    tasksCompleted: number;
    pomodoroSessions: number;
    pomodoroMinutes: number;
    quranSurahsTracked: number;
    quranAyahsMemorized: number;
    customAdhkarCount: number;
  };
}

interface WeatherSnapshot {
  tempC: number;
  windKmh: number;
  conditionAr: string;
  locationLabel: string;
  updatedAt: number;
}

function mapWeatherCodeAr(code: number): string {
  if (code === 0) return 'سماء صافية';
  if (code === 1 || code === 2) return 'غائم جزئياً';
  if (code === 3) return 'غائم';
  if (code === 45 || code === 48) return 'ضباب خفيف';
  if (code >= 51 && code <= 67) return 'أمطار خفيفة إلى متوسطة';
  if (code >= 71 && code <= 77) return 'تساقط ثلوج';
  if (code >= 80 && code <= 82) return 'زخات مطر';
  if (code >= 95) return 'عواصف رعدية';
  return 'طقس معتدل';
}

interface ProfileSectionProps {
  currentUser: AuthUser;
  onUserUpdated: (user: AuthUser, token: string) => void;
  theme: EhaTheme;
  onSelectTheme: (theme: EhaTheme) => void;
  fontId?: EhaFontId;
  onSelectFont?: (fontId: EhaFontId) => void;
  onNavigate?: (sec: SectionId) => void;
  onLogout?: () => void;
}

const THEME_CARDS: {id: EhaTheme; label: string; swatch: string; border: string}[] = [
  {id: 'mozi', label: 'موزي', swatch: '#FCF8E8', border: '#9E7316'},
  {id: 'pistachio', label: 'فستقي', swatch: '#F2F9EA', border: '#4D7C0F'},
  {id: 'white', label: 'أبيض', swatch: '#FFFFFF', border: '#1D4ED8'},
  {id: 'dark', label: 'الوضع الليلي', swatch: '#0F172A', border: '#FBBF24'},
];

export function ProfileSection({
  currentUser,
  onUserUpdated,
  theme,
  onSelectTheme,
  fontId = 'cairo',
  onSelectFont,
  onNavigate,
  onLogout,
}: ProfileSectionProps) {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<ProfileStatsResponse | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [weather, setWeather] = useState<WeatherSnapshot | null>(() => {
    try {
      const cached = localStorage.getItem('eha_weather_cache_v1');
      if (cached) return JSON.parse(cached) as WeatherSnapshot;
    } catch {}
    return null;
  });

  const [name, setName] = useState(currentUser.name);
  const [username, setUsername] = useState(currentUser.username || '');
  const [specialty, setSpecialty] = useState(currentUser.specialty || '');
  const [bio, setBio] = useState(currentUser.bio || '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(currentUser.avatarUrl ?? null);
  const [avatarChanged, setAvatarChanged] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [generatingRecovery, setGeneratingRecovery] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [accountActionBusy, setAccountActionBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'deactivate' | 'delete' | null>(null);

  const isAdmin = currentUser.role === 'admin';

  const handleDeactivateAccount = async () => {
    if (isAdmin) {
      setErrorMessage('لا يمكن للمدير إلغاء تنشيط حسابه.');
      return;
    }
    setAccountActionBusy(true);
    setErrorMessage(null);
    try {
      const res = await apiFetch('/api/profile/deactivate', {method: 'POST'});
      if (!res.ok) {
        const d = await safeReadJson<{error?: string}>(res, {});
        throw new Error(d.error || 'تعذر إلغاء التنشيط.');
      }
      setAuthToken(null);
      if (onLogout) {
        onLogout();
      } else {
        window.location.href = '/';
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر إلغاء تنشيط الحساب.');
    } finally {
      setAccountActionBusy(false);
      setConfirmAction(null);
    }
  };

  const handleDeleteAccount = async () => {
    if (isAdmin) {
      setErrorMessage('لا يمكن للمدير حذف حسابه.');
      return;
    }
    setAccountActionBusy(true);
    setErrorMessage(null);
    try {
      const res = await apiFetch('/api/profile/me', {method: 'DELETE'});
      if (!res.ok) {
        const d = await safeReadJson<{error?: string}>(res, {});
        throw new Error(d.error || 'تعذر حذف الحساب.');
      }
      setAuthToken(null);
      if (onLogout) {
        onLogout();
      } else {
        window.location.href = '/';
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حذف الحساب.');
    } finally {
      setAccountActionBusy(false);
      setConfirmAction(null);
    }
  };

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchWeatherAt = async (lat: number, lon: number, locationLabel: string) => {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m`
        );
        if (!res.ok) return;
        const data = await safeReadJson<{
          current?: {temperature_2m?: number; weather_code?: number; wind_speed_10m?: number};
        }>(res, {});
        if (!active || !data.current) return;
        const snap: WeatherSnapshot = {
          tempC: Math.round(Number(data.current.temperature_2m ?? 25)),
          windKmh: Math.round(Number(data.current.wind_speed_10m ?? 10)),
          conditionAr: mapWeatherCodeAr(Number(data.current.weather_code ?? 0)),
          locationLabel,
          updatedAt: Date.now(),
        };
        setWeather(snap);
        try {
          localStorage.setItem('eha_weather_cache_v1', JSON.stringify(snap));
        } catch {}
      } catch {
        // offline or blocked weather API keeps cached snapshot
      }
    };

    const cachedFresh = weather && Date.now() - weather.updatedAt < 15 * 60 * 1000;
    if (!cachedFresh) {
      void fetchWeatherAt(33.3152, 44.3661, 'بغداد');
    }
    return () => {
      active = false;
    };
  }, []);

  const loadProfile = () => {
    setLoading(true);
    apiFetch('/api/profile/me')
      .then((res) => (res.ok ? safeReadJson<ProfileStatsResponse>(res) : null))
      .then((data: ProfileStatsResponse | null) => {
        if (!data) return;
        setStats(data);
        setName(data.user.name || '');
        setUsername(data.user.username || '');
        setSpecialty(data.user.specialty || '');
        setBio(data.user.bio || '');
        setAvatarUrl(data.user.avatarUrl ?? null);
        setAvatarChanged(false);
        try {
          localStorage.setItem(`eha_profile_cache_${currentUser.id}`, JSON.stringify(data));
        } catch {}
      })
      .catch(() => {
        try {
          const cached = localStorage.getItem(`eha_profile_cache_${currentUser.id}`);
          if (cached) setStats(JSON.parse(cached) as ProfileStatsResponse);
        } catch {}
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProfile();
  }, [currentUser.id]);

  const handleAvatarSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMessage('يرجى اختيار ملف صورة صالح (JPG / PNG / WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        setAvatarUrl(compressed);
        setAvatarChanged(true);
        setErrorMessage(null);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        username: username.trim(),
        specialty: specialty.trim(),
        bio: bio.trim(),
        newPassword: newPassword.trim() ? newPassword.trim() : undefined,
      };
      if (avatarChanged) {
        payload.avatarUrl = avatarUrl;
      }

      const res = await apiFetch('/api/profile/me', {
        method: 'PATCH',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      });
      const data = await safeReadJson<{
        user?: AuthUser;
        token?: string;
        error?: string;
      }>(res);
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'تعذر حفظ التغييرات.');
      }

      setAuthToken(data.token);
      onUserUpdated(data.user, data.token);
      setNewPassword('');
      setAvatarChanged(false);
      setStatusMessage('تم تحديث بيانات ملفك الشخصي وحفظها بنجاح.');
      loadProfile();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'حدث خطأ أثناء الحفظ.');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateRecovery = async () => {
    setGeneratingRecovery(true);
    setErrorMessage(null);
    try {
      const res = await apiFetch('/api/profile/recovery-code', {
        method: 'POST',
      });
      const data = await safeReadJson<{
        recoveryCode?: string;
        error?: string;
      }>(res);
      if (!res.ok || !data.recoveryCode) {
        throw new Error(data.error || 'تعذر توليد رمز الاسترداد.');
      }
      setRecoveryCode(data.recoveryCode);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذر إصدار رمز استرداد جديد.'
      );
    } finally {
      setGeneratingRecovery(false);
    }
  };

  const handleCopyRecovery = async () => {
    if (!recoveryCode) return;
    try {
      await navigator.clipboard.writeText(recoveryCode);
      setCopiedRecovery(true);
      setTimeout(() => setCopiedRecovery(false), 2000);
    } catch {
      // ignore
    }
  };

  const study = stats?.studyStats;
  const maxActionCount = Math.max(
    1,
    ...(stats?.usageBreakdown.map((u) => u.count) || [1])
  );

  return (
    <div className="space-y-6">
      {/* Clean Role-Aware Profile Header */}
      <section className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <div className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] font-display text-3xl font-bold text-[#9E7316]">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={currentUser.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  currentUser.name.slice(0, 1)
                )}
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarSelected}
                className="hidden"
              />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  title="تغيير الصورة الشخصية"
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2 py-1 text-[10px] font-bold text-[#8A6212] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer"
                >
                  <Camera className="h-3 w-3" />
                  <span>{avatarUrl ? 'تغيير' : 'صورة'}</span>
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarUrl(null);
                      setAvatarChanged(true);
                    }}
                    title="إزالة الصورة"
                    className="rounded-md border border-rose-300 bg-rose-50 dark:bg-rose-950/40 p-1 text-rose-700 dark:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
              {avatarChanged && (
                <span className="text-[10px] font-bold text-[#2E6B3E] dark:text-[#6EE7B7]">
                  اضغط «حفظ التعديلات» بالأسفل لتثبيت الصورة
                </span>
              )}
            </div>
            <div>
              <div className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                الملف الشخصي
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                  {currentUser.name}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    isAdmin
                      ? 'border-[#D9A74A] bg-[#F7F0D4] dark:bg-[#3A301A] text-[#7D5A0E] dark:text-[#FBBF24]'
                      : 'border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 text-[#2E6B3E] dark:text-[#6EE7B7]'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  <span>{isAdmin ? 'حساب المدير العام' : 'حساب مشترك'}</span>
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                {currentUser.username && (
                  <span dir="ltr" className="font-mono font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                    @{currentUser.username}
                  </span>
                )}
                <span dir="ltr" className="font-mono">
                  {currentUser.email}
                </span>
                {currentUser.specialty && <span>· {currentUser.specialty}</span>}
              </div>
              {currentUser.bio && (
                <p className="mt-2 text-xs sm:text-sm text-[#5C4B24] dark:text-[#CBD5E1] max-w-2xl">
                  {currentUser.bio}
                </p>
              )}
              {!isAdmin && currentUser.subscriptionExpiresAt && (
                <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                  <CalendarClock className="h-3.5 w-3.5" />
                  <span>
                    صلاحية الاشتراك حتى:{' '}
                    {new Date(currentUser.subscriptionExpiresAt).toLocaleDateString('ar-EG')}
                  </span>
                </div>
              )}
            </div>
          </div>

          <EhaBrandBadge variant="corner" />
        </div>

        {/* Admin Quick Management Links */}
        {isAdmin && onNavigate && (
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#E5D9AD] dark:border-[#334155] pt-4">
            <button
              type="button"
              onClick={() => onNavigate('eha-d')}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer"
            >
              <Building2 className="h-4 w-4" />
              <span>فتح EHA-D</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="inline-flex items-center gap-2 rounded-lg border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-3.5 py-2 text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7] hover:border-[#2E6B3E] cursor-pointer"
            >
              <Users className="h-4 w-4" />
              <span>إدارة المستخدمين والاشتراكات</span>
            </button>
          </div>
        )}
      </section>

      {/* Live Clock, Day, Hijri & Gregorian Date & Real Weather Bar */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#8A6212] dark:text-[#FBBF24]">
              الساعة واليوم
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#241C0B] dark:text-[#F8FAFC] tabular-nums" dir="ltr">
              {now.toLocaleTimeString('ar-IQ', {hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true})}
            </div>
            <div className="mt-0.5 text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1]">
              {now.toLocaleDateString('ar-IQ', {weekday: 'long'})}
            </div>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316]">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#8A6212] dark:text-[#FBBF24]">
              التاريخ الهجري والميلادي
            </div>
            <div className="mt-1 text-sm sm:text-base font-bold text-[#241C0B] dark:text-[#F8FAFC]">
              {now.toLocaleDateString('ar-SA-u-ca-islamic-umalqura', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#5C4B24] dark:text-[#CBD5E1]">
              {now.toLocaleDateString('ar-IQ', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </div>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316]">
            <CalendarDays className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#8A6212] dark:text-[#FBBF24]">
              الطقس الآن {weather ? `· ${weather.locationLabel}` : ''}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#241C0B] dark:text-[#F8FAFC]" dir="ltr">
                {weather ? `${weather.tempC}°C` : '—'}
              </span>
              <span className="text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1]">
                {weather ? weather.conditionAr : 'جاري قراءة الطقس...'}
              </span>
            </div>
            {weather && (
              <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#6B5A32] dark:text-[#94A3B8]">
                <Wind className="h-3 w-3" />
                <span>الرياح: {weather.windKmh} كم/س</span>
              </div>
            )}
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316]">
            <CloudSun className="h-5 w-5" />
          </div>
        </div>
      </section>

      {/* Progress Overview Cards */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4">
          <div className="flex items-center justify-between text-xs text-[#6B5A32] dark:text-[#94A3B8]">
            <span>{isAdmin ? 'إجمالي عمليات المدير' : 'إجمالي الإنجاز بالمنصة'}</span>
            <Activity className="h-4 w-4 text-[#9E7316]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#241C0B] dark:text-[#F8FAFC]">
            {stats?.totalActions ?? 0}
          </div>
          <div className="mt-0.5 text-[11px] text-[#6B5A32]">عملية وتفاعل</div>
        </div>

        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4">
          <div className="flex items-center justify-between text-xs text-[#6B5A32] dark:text-[#94A3B8]">
            <span>المهام الدراسية</span>
            <CheckCircle2 className="h-4 w-4 text-[#2E6B3E]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#2E6B3E] dark:text-[#6EE7B7]">
            {study?.tasksCompleted ?? 0} / {study?.tasksTotal ?? 0}
          </div>
          <div className="mt-0.5 text-[11px] text-[#6B5A32]">مهمة مكتملة</div>
        </div>

        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4">
          <div className="flex items-center justify-between text-xs text-[#6B5A32] dark:text-[#94A3B8]">
            <span>جلسات التركيز</span>
            <Clock className="h-4 w-4 text-[#9E7316]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#9E7316]">
            {study?.pomodoroMinutes ?? 0} د
          </div>
          <div className="mt-0.5 text-[11px] text-[#6B5A32]">
            {study?.pomodoroSessions ?? 0} جلسات منجزة
          </div>
        </div>

        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4">
          <div className="flex items-center justify-between text-xs text-[#6B5A32] dark:text-[#94A3B8]">
            <span>حفظ القرآن والأذكار</span>
            <BookOpen className="h-4 w-4 text-[#9E7316]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#241C0B] dark:text-[#F8FAFC]">
            {study?.quranAyahsMemorized ?? 0} آية
          </div>
          <div className="mt-0.5 text-[11px] text-[#6B5A32]">
            {study?.quranSurahsTracked ?? 0} سورة · {study?.customAdhkarCount ?? 0} ذكر مضاف
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Account Settings + Appearance + Recovery Code */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC] border-b border-[#E5D9AD] dark:border-[#334155] pb-3">
              <UserCog className="h-5 w-5 text-[#9E7316]" />
              <span>إعدادات الملف الشخصي والبيانات</span>
            </h2>

            {statusMessage && (
              <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-3.5 py-2.5 text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7]">
                {statusMessage}
              </div>
            )}
            {errorMessage && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-300">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] mb-1">
                  الاسم الكامل
                </label>
                <div className="relative">
                  <UserCheck className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] py-2 pr-9 pl-3 text-sm focus:border-[#9E7316] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] mb-1">
                  اسم المستخدم
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 font-mono text-sm focus:border-[#9E7316] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] mb-1">
                  {isAdmin ? 'الصفة الإدارية' : 'المرحلة الدراسية / التخصص'}
                </label>
                <input
                  type="text"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder={isAdmin ? 'المدير العام للمنصة' : 'مثال: المرحلة السادسة طب عام'}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm focus:border-[#9E7316] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] mb-1">
                  {isAdmin ? 'ملاحظات الإدارة' : 'نبذة وأهداف'}
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="اكتب ملاحظاتك أو أهدافك..."
                  className="w-full resize-y rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3 text-sm focus:border-[#9E7316] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] mb-1">
                  تغيير رمز الدخول
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
                  <input
                    type="password"
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="اتركه فارغاً للإبقاء على الرمز الحالي"
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] py-2 pr-9 pl-3 font-mono text-sm focus:border-[#9E7316] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] py-2.5 text-sm font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>{saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
              </button>
            </form>
          </div>

          {/* 4-Color Page Appearance & Platform Font Selector */}
          <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-4">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC]">
              <Palette className="h-4 w-4 text-[#9E7316]" />
              <span>لون ومظهر الصفحة</span>
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {THEME_CARDS.map((card) => {
                const selected = theme === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onSelectTheme(card.id)}
                    className={`flex items-center gap-2.5 rounded-xl border p-3 text-right text-xs font-bold transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#9E7316] bg-[#F7F0D4] dark:bg-[#3A301A] text-[#7D5A0E] dark:text-[#FBBF24]'
                        : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border"
                      style={{backgroundColor: card.swatch, borderColor: card.border}}
                    />
                    <span className="truncate">{card.label}</span>
                  </button>
                );
              })}
            </div>

            {onSelectFont && (
              <div className="border-t border-[#E5D9AD] dark:border-[#334155] pt-3 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                  <TypeIcon className="h-4 w-4 text-[#9E7316]" />
                  <span>خط المنصة</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {FONT_OPTIONS.map((f) => {
                    const selected = fontId === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onSelectFont(f.id)}
                        style={{fontFamily: f.bodyFamily}}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold text-right transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#9E7316] bg-[#9E7316] text-white'
                            : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#9E7316]'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* EHA Short Link Widget */}
          <EhaShortLinkWidget />

          {/* Recovery Code Generation */}
          <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC]">
              <KeyRound className="h-4 w-4 text-[#9E7316]" />
              <span>رمز استرداد كلمة المرور</span>
            </h2>
            <p className="text-xs text-[#6B5A32] dark:text-[#94A3B8] leading-relaxed">
              أنشئ رمز استرداد جديد لاستخدامه في صفحة «نسيت كلمة المرور» عند الحاجة.
            </p>
            {recoveryCode && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D9A74A] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2.5">
                <span dir="ltr" className="font-mono text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  {recoveryCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyRecovery}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] px-2.5 py-1 text-xs font-semibold cursor-pointer"
                >
                  {copiedRecovery ? <Check className="h-3.5 w-3.5 text-[#2E6B3E]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedRecovery ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </div>
            )}
            <button
              type="button"
              disabled={generatingRecovery}
              onClick={handleRegenerateRecovery}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] py-2 text-xs font-bold text-[#8A6212] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer disabled:opacity-50"
            >
              {generatingRecovery ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              <span>إصدار رمز استرداد جديد</span>
            </button>
          </div>

          {/* Account Deactivation & Deletion Card (Subscribers only - Admin is protected) */}
          {!isAdmin && (
            <div className="rounded-2xl border border-rose-300 dark:border-rose-900 bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-3">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-rose-700 dark:text-rose-400">
                <Trash2 className="h-4 w-4" />
                <span>إلغاء التنشيط أو حذف الحساب</span>
              </h2>
              <div className="space-y-1.5 text-xs text-[#6B5A32] dark:text-[#94A3B8] leading-relaxed">
                <p>
                  <strong className="text-amber-800 dark:text-amber-400">إلغاء التنشيط:</strong> إيقاف مؤقت للحساب؛ يمكنك العودة وتنشيط حسابك في أي وقت بمجرد تسجيل الدخول مجدداً.
                </p>
                <p>
                  <strong className="text-rose-700 dark:text-rose-400">حذف الحساب:</strong> يُمنح الحساب مهلة أسبوع كامل (7 أيام) لاسترجاعه وتنشيطه عند تسجيل الدخول، وبعد مضي 7 أيام يُحذف نهائياً.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  disabled={accountActionBusy}
                  onClick={() => setConfirmAction('deactivate')}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <span>إلغاء تنشيط الحساب (إيقاف مؤقت)</span>
                </button>
                <button
                  type="button"
                  disabled={accountActionBusy}
                  onClick={() => setConfirmAction('delete')}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/40 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف الحساب (مهلة أسبوع للاسترجاع قبل الحذف النهائي)</span>
                </button>
              </div>
              {confirmAction && (
                <div className="mt-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-3.5 space-y-2.5 text-xs">
                  <p className="font-bold text-rose-800 dark:text-rose-200 leading-relaxed">
                    {confirmAction === 'deactivate'
                      ? 'هل أنت متأكد من إيقاف حسابك مؤقتاً؟ سيتم تسجيل خروجك ويمكنك استرجاع الحساب بمجرد تسجيل الدخول مجدداً.'
                      : 'تحذير هام: هل أنت متأكد من حذف حسابك؟ لديك مهلة 7 أيام لاسترجاعه عند تسجيل الدخول، وبعدها يُحذف نهائياً.'}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={accountActionBusy}
                      onClick={() =>
                        confirmAction === 'deactivate'
                          ? void handleDeactivateAccount()
                          : void handleDeleteAccount()
                      }
                      className="flex-1 rounded-lg bg-rose-600 hover:bg-rose-700 py-2 font-bold text-white cursor-pointer disabled:opacity-50"
                    >
                      {accountActionBusy ? 'جاري التنفيذ...' : 'نعم، تأكيد التنفيذ'}
                    </button>
                    <button
                      type="button"
                      disabled={accountActionBusy}
                      onClick={() => setConfirmAction(null)}
                      className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#0F172A] px-3 py-2 font-bold text-[#5C4B24] dark:text-[#CBD5E1] cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Usage & Activity Log */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC] border-b border-[#E5D9AD] dark:border-[#334155] pb-3">
              <Award className="h-5 w-5 text-[#9E7316]" />
              <span>{isAdmin ? 'إحصائيات أقسام الإدارة والمنصة' : 'توزيع استخدامك للأقسام والأدوات'}</span>
            </h2>

            {loading ? (
              <p className="py-6 text-center text-xs text-[#6B5A32]">جاري تحميل البيانات...</p>
            ) : !stats || stats.usageBreakdown.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B5A32]">
                ابدأ باستخدام أقسام المنصة وسيتسجل تقدمك وإحصاءاتك هنا تلقائياً.
              </p>
            ) : (
              <div className="space-y-3">
                {stats.usageBreakdown.slice(0, 10).map((item) => {
                  const pct = Math.max(8, Math.round((item.count / maxActionCount) * 100));
                  return (
                    <div key={`${item.actionKey}-${item.actionLabel}`} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#241C0B] dark:text-[#F8FAFC]">
                          {item.actionLabel}
                        </span>
                        <span className="font-mono font-bold text-[#9E7316]">{item.count}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#FCF8E8] dark:bg-[#161209]">
                        <div
                          className="h-full rounded-full bg-[#9E7316]"
                          style={{width: `${pct}%`}}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Search & Visit History (سجل البحث والزيارة) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 space-y-3">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC] border-b border-[#E5D9AD] dark:border-[#334155] pb-2.5">
                <Search className="h-4 w-4 text-[#9E7316]" />
                <span>سجل البحث</span>
              </h2>
              {!stats?.searchHistory || stats.searchHistory.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                  لم تبحث عن مواضيع بعد.
                </p>
              ) : (
                <ul className="space-y-2 max-h-56 overflow-y-auto">
                  {stats.searchHistory.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E5D9AD]/60 dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#241C0B] dark:text-[#F8FAFC] truncate">
                        {s.detail || s.actionLabel}
                      </span>
                      <span dir="ltr" className="shrink-0 font-mono text-[10px] text-[#6B5A32]">
                        {new Date(s.createdAt).toLocaleString('ar-EG', {
                          month: 'numeric',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 space-y-3">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC] border-b border-[#E5D9AD] dark:border-[#334155] pb-2.5">
                <Compass className="h-4 w-4 text-[#2E6B3E]" />
                <span>سجل الزيارات</span>
              </h2>
              {!stats?.visitHistory || stats.visitHistory.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                  لم تزر أقساماً بعد.
                </p>
              ) : (
                <ul className="space-y-2 max-h-56 overflow-y-auto">
                  {stats.visitHistory.map((v) => (
                    <li
                      key={v.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E5D9AD]/60 dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#241C0B] dark:text-[#F8FAFC] truncate">
                        {v.actionLabel}
                      </span>
                      <span dir="ltr" className="shrink-0 font-mono text-[10px] text-[#6B5A32]">
                        {new Date(v.createdAt).toLocaleString('ar-EG', {
                          month: 'numeric',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC] border-b border-[#E5D9AD] dark:border-[#334155] pb-3">
              سجل آخر النشاطات والأعمال المنجزة
            </h2>
            {!stats || stats.recentActivities.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B5A32]">
                لا توجد نشاطات مسجلة بعد.
              </p>
            ) : (
              <div className="space-y-2 max-h-[340px] overflow-y-auto">
                {stats.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E5D9AD]/70 dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                        {act.actionLabel}
                      </div>
                      {act.detail && (
                        <div className="truncate text-[11px] text-[#6B5A32] dark:text-[#94A3B8]">
                          {act.detail}
                        </div>
                      )}
                    </div>
                    <span dir="ltr" className="shrink-0 font-mono text-[11px] text-[#6B5A32]">
                      {new Date(act.createdAt).toLocaleString('ar-EG', {
                        month: 'numeric',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
