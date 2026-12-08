import {
  type ComponentType,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Activity,
  Archive,
  ArrowLeftRight,
  ArrowRight,
  AudioLines,
  Award,
  Baby,
  Bell,
  BookOpen,
  Building2,
  Check,
  Clapperboard,
  Clock,
  Download,
  Eraser,
  ExternalLink,
  FileUp,
  Film,
  FolderOpen,
  Globe2,
  Heart,
  HeartPulse,
  ImagePlus,
  Languages,
  Layers,
  ListTodo,
  Mic,
  PenTool,
  Pill,
  Play,
  Presentation,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  SpellCheck,
  Stethoscope,
  UserCircle2,
  Users,
  Video,
  Wand2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CustomFeatureItem,
  EhaFontId,
  EhaTheme,
  FONT_OPTIONS,
  SectionId,
  TopBar,
} from './components/TopBar';
import {HomeDateWeatherWidget} from './components/HomeDateWeatherWidget';
import {AuthGate, AuthUser} from './components/AuthGate';
import {
  AudioPlayerDeck,
  ExportFormat,
  GeneratedTake,
} from './components/AudioPlayerDeck';
import {EhaBrandBadge} from './components/EhaBrandBadge';
import {ErrorBoundary} from './components/ErrorBoundary';
import {GlobalSearchModal} from './components/GlobalSearchModal';
import {ToolHistoryDrawer} from './components/ToolHistoryDrawer';
import {UserManagementSection} from './components/UserManagementSection';
import {ZeroStorageBar} from './components/ZeroStorageBar';
import {SiteSearchResult} from './data/curriculumRegistry';
import {CurriculumDisciplineId} from './data/curriculumTypes';
import type {StudyTabId} from './components/StudySpaceSection';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {
  DELIVERY_STYLES,
  DIALECTS,
  DialectId,
  GENDERS,
  GenderId,
  LANGUAGES,
  LanguageId,
  SCRIPT_TEMPLATES,
  VOICE_PERSONAS,
} from './data/voicePresets';
import {signOut} from 'firebase/auth';
import {auth} from './firebase';
import {
  apiFetch,
  getAuthToken,
  readCachedAuthUser,
  safeReadJson,
  setAuthToken,
  setOnUnauthorized,
  writeCachedAuthUser,
} from './utils/apiClient';
import {restoreAdminVaultMirrorIfNeeded, saveAdminVaultMirror} from './utils/adminVaultMirror';
import {getTransparentCrestDataUrl, setExportBrandingConfig} from './utils/crestBrand';
import {buildExportFilename, EducationalSlide} from './utils/documentExporters';
import {loadLocalDraft, saveLocalDraft, saveServerSnapshot} from './utils/jobPersistence';

function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{default: T}>
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await importer();
      } catch (err) {
        lastError = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        }
      }
    }
    const msg =
      lastError instanceof Error ? lastError.message.toLowerCase() : String(lastError || '').toLowerCase();
    const isChunkFetchErr =
      msg.includes('dynamically imported module') ||
      msg.includes('loading chunk') ||
      msg.includes('importing a module script failed') ||
      msg.includes('failed to fetch');
    if (isChunkFetchErr && typeof window !== 'undefined' && navigator.onLine !== false) {
      try {
        const lastReloadRaw = sessionStorage.getItem('eha_chunk_reload_at');
        const lastReloadAt = lastReloadRaw ? Number(lastReloadRaw) : 0;
        if (!Number.isFinite(lastReloadAt) || Date.now() - lastReloadAt > 12_000) {
          sessionStorage.setItem('eha_chunk_reload_at', String(Date.now()));
          if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
            await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
          }
          if (window.caches) {
            const keys = await caches.keys().catch(() => []);
            await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
          }
          window.location.reload();
          return await new Promise<{default: T}>(() => {});
        }
      } catch {
        // fall through to ErrorBoundary if reload is suppressed
      }
    }
    throw lastError;
  });
}

const CartoonStudioSection = lazyWithRetry(() =>
  import('./components/CartoonStudioSection').then((m) => ({default: m.CartoonStudioSection}))
);
const HandoutSummarizerSection = lazyWithRetry(() =>
  import('./components/HandoutSummarizerSection').then((m) => ({default: m.HandoutSummarizerSection}))
);
const LectureTranscriberSection = lazyWithRetry(() =>
  import('./components/LectureTranscriberSection').then((m) => ({default: m.LectureTranscriberSection}))
);
const MedicalSummarySection = lazyWithRetry(() =>
  import('./components/MedicalSummarySection').then((m) => ({default: m.MedicalSummarySection}))
);
const EducationalVideoSection = lazyWithRetry(() =>
  import('./components/EducationalVideoSection').then((m) => ({default: m.EducationalVideoSection}))
);
const PptStudioSection = lazyWithRetry(() =>
  import('./components/PptStudioSection').then((m) => ({default: m.PptStudioSection}))
);
const LatestResearchSection = lazyWithRetry(() =>
  import('./components/LatestResearchSection').then((m) => ({default: m.LatestResearchSection}))
);
const ImageGeneratorSection = lazyWithRetry(() =>
  import('./components/ImageGeneratorSection').then((m) => ({default: m.ImageGeneratorSection}))
);
const HandwritingConverterSection = lazyWithRetry(() =>
  import('./components/HandwritingConverterSection').then((m) => ({default: m.HandwritingConverterSection}))
);
const FlashcardsSection = lazyWithRetry(() =>
  import('./components/FlashcardsSection').then((m) => ({default: m.FlashcardsSection}))
);
const FileConverterSection = lazyWithRetry(() =>
  import('./components/FileConverterSection').then((m) => ({default: m.FileConverterSection}))
);
const ProofreaderSection = lazyWithRetry(() =>
  import('./components/ProofreaderSection').then((m) => ({default: m.ProofreaderSection}))
);
const SharedLecturesSection = lazyWithRetry(() =>
  import('./components/SharedLecturesSection').then((m) => ({default: m.SharedLecturesSection}))
);
const OsceSection = lazyWithRetry(() =>
  import('./components/OsceSection').then((m) => ({default: m.OsceSection}))
);
const ImageWatermarkerSection = lazyWithRetry(() =>
  import('./components/ImageWatermarkerSection').then((m) => ({default: m.ImageWatermarkerSection}))
);
const CurriculumStudioSection = lazyWithRetry(() =>
  import('./components/CurriculumStudioSection').then((m) => ({default: m.CurriculumStudioSection}))
);
const EhaDSection = lazyWithRetry(() =>
  import('./components/EhaDSection').then((m) => ({default: m.EhaDSection}))
);
const VideoDownloaderSection = lazyWithRetry(() =>
  import('./components/VideoDownloaderSection').then((m) => ({default: m.VideoDownloaderSection}))
);
const VideoSummarizerSection = lazyWithRetry(() =>
  import('./components/VideoSummarizerSection').then((m) => ({default: m.VideoSummarizerSection}))
);
const StudySpaceSection = lazyWithRetry(() =>
  import('./components/StudySpaceSection').then((m) => ({default: m.StudySpaceSection}))
);
const ProfileSection = lazyWithRetry(() =>
  import('./components/ProfileSection').then((m) => ({default: m.ProfileSection}))
);
const FileCompressorSection = lazyWithRetry(() =>
  import('./components/FileCompressorSection').then((m) => ({default: m.FileCompressorSection}))
);

function SectionLoadingFallback() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] py-16 px-4 text-center">
      <div className="relative flex items-center justify-center">
        <div className="h-14 w-14 rounded-full border-2 border-[#E5D9AD] dark:border-[#475569] border-t-[#9E7316] animate-spin" />
        <span className="absolute font-display text-sm font-bold tracking-wider text-[#9E7316] dark:text-[#FBBF24] animate-pulse">
          EHA
        </span>
      </div>
      <p className="mt-4 text-xs sm:text-sm font-semibold text-[#6B5A32] dark:text-[#CBD5E1]">
        جاري التحميل... EHA
      </p>
    </div>
  );
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const byteChars = atob(base64);
  const byteNumbers = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([byteNumbers], {type: mimeType || 'audio/wav'});
  return URL.createObjectURL(blob);
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function estimateSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 2.2));
}

interface VoiceoverDraft {
  scriptText: string;
  selectedLanguage: LanguageId;
  selectedDialect: DialectId;
  selectedGender: GenderId;
  selectedVoiceId: string;
  selectedStyleId: string;
}

const ACTIVE_SECTION_STORAGE_KEY = 'eha_active_section';
const VALID_SECTION_IDS = new Set<SectionId>([
  'home',
  'voiceover',
  'handout',
  'transcribe',
  'medical',
  'video',
  'images',
  'handwriting',
  'cartoon',
  'flashcards',
  'downloader',
  'video-summary',
  'converter',
  'proofreader',
  'osce',
  'watermarker',
  'pharmacology',
  'english',
  'obgyn',
  'medicine',
  'surgery',
  'pediatrics',
  'ecg',
  'study-space',
  'profile',
  'eha-d',
  'shared-lectures',
  'file-compressor',
  'video-to-slides',
  'ppt-studio',
  'research',
  'users',
]);

function readPersistedSection(): SectionId {
  if (typeof window === 'undefined') return 'home';
  try {
    const hash = window.location.hash || '';
    const secMatch = hash.match(/sec=([a-z0-9-]+)/i);
    if (secMatch && VALID_SECTION_IDS.has(secMatch[1] as SectionId)) {
      return secMatch[1] as SectionId;
    }
    const ehaMatch = hash.match(/^#eha-([a-z0-9-]+)$/i);
    if (ehaMatch && VALID_SECTION_IDS.has(ehaMatch[1] as SectionId)) {
      return ehaMatch[1] as SectionId;
    }
    const saved =
      window.sessionStorage.getItem(ACTIVE_SECTION_STORAGE_KEY) ||
      window.localStorage.getItem(ACTIVE_SECTION_STORAGE_KEY);
    if (saved && VALID_SECTION_IDS.has(saved as SectionId)) {
      return saved as SectionId;
    }
  } catch {
    // ignore storage access issues
  }
  return 'home';
}

function playNewRegistrationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [659.25, 830.61, 987.77]; // E5 -> G#5 -> B5 gentle gold chime
    const startAt = ctx.currentTime + 0.02;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt + idx * 0.11);
      gain.gain.setValueAtTime(0.001, startAt + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.12, startAt + idx * 0.11 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + idx * 0.11 + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt + idx * 0.11);
      osc.stop(startAt + idx * 0.11 + 0.36);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // ignore autoplay restriction
  }
}

interface SiteSettingsState {
  announcementBanner: string;
  requireManualApproval: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  disabledBuiltInSections: string[];
  siteTagline: string;
}

export default function App() {
  const initialCachedUser = useMemo(() => {
    const cached = readCachedAuthUser<AuthUser>();
    return getAuthToken() && cached ? cached : null;
  }, []);
  const [authUser, setAuthUser] = useState<AuthUser | null>(initialCachedUser);
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(() => !initialCachedUser);
  const [showWelcomeBanner, setShowWelcomeBanner] = useState<boolean>(false);
  const [pendingUsersCount, setPendingUsersCount] = useState<number>(0);
  const [customFeatures, setCustomFeatures] = useState<CustomFeatureItem[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettingsState>({
    announcementBanner: '',
    requireManualApproval: true,
    maintenanceMode: false,
    maintenanceMessage: '',
    disabledBuiltInSections: [],
    siteTagline: '',
  });
  const [activeSection, setActiveSection] = useState<SectionId>(() => readPersistedSection());
  const [visitedSections, setVisitedSections] = useState<Set<SectionId>>(() => {
    const init = readPersistedSection();
    return init !== 'home' ? new Set([init]) : new Set();
  });
  const [studyInitialTab, setStudyInitialTab] = useState<StudyTabId>('tasks');
  const [transparentCrestUrl, setTransparentCrestUrl] = useState<string>(
    '/assets/aistudio/IMG_20261130_224100_908_eeb78407.png'
  );
  const [newRegAlertName, setNewRegAlertName] = useState<string | null>(null);
  const [newRegAlertMode, setNewRegAlertMode] = useState<'pending' | 'opened'>('pending');
  const knownAdminAlertedNamesRef = useRef<Set<string>>(new Set());
  const prevPendingCountRef = useRef<number | null>(null);
  const prevTotalUsersRef = useRef<number | null>(null);
  const prevAccountsDigestRef = useRef<string | null>(null);
  const homeScrollYRef = useRef<number>(0);
  const isOnline = useOnlineStatus();

  // Theme State (mozi | pistachio | white | dark)
  const [theme, setTheme] = useState<EhaTheme>(() => {
    if (typeof document === 'undefined') return 'mozi';
    const r = document.documentElement.classList;
    if (r.contains('dark')) return 'dark';
    if (r.contains('theme-pistachio')) return 'pistachio';
    if (r.contains('theme-white')) return 'white';
    return 'mozi';
  });

  // Font State
  const [fontId, setFontId] = useState<EhaFontId>(() => {
    try {
      const saved = localStorage.getItem('eha-font') as EhaFontId | null;
      if (saved && FONT_OPTIONS.some((f) => f.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'cairo';
  });

  const applyFontVariables = useCallback((id: EhaFontId) => {
    const chosen = FONT_OPTIONS.find((f) => f.id === id) || FONT_OPTIONS[0];
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--eha-user-font', chosen.bodyFamily);
      document.documentElement.style.setProperty('--eha-display-font', chosen.displayFamily);
    }
  }, []);

  useEffect(() => {
    applyFontVariables(fontId);
  }, [fontId, applyFontVariables]);

  const handleSelectFont = (nextFontId: EhaFontId) => {
    setFontId(nextFontId);
    applyFontVariables(nextFontId);
    try {
      localStorage.setItem('eha-font', nextFontId);
    } catch {
      // ignore storage errors
    }
  };

  const refreshFeatures = useCallback(async () => {
    try {
      const res = await apiFetch('/api/features');
      if (res.ok) {
        const data = await safeReadJson<{features?: CustomFeatureItem[]}>(res, {});
        if (Array.isArray(data.features)) setCustomFeatures(data.features);
      }
    } catch {
      // ignore non-fatal
    }
  }, []);

  const refreshSiteSettings = useCallback(async () => {
    try {
      const res = await apiFetch('/api/site-settings');
      if (res.ok) {
        const data = await safeReadJson<{settings?: SiteSettingsState}>(res, {});
        if (data.settings) setSiteSettings(data.settings);
      }
    } catch {
      // ignore non-fatal
    }
  }, []);

  const refreshPendingCount = useCallback(async (role?: string) => {
    if (role !== 'admin') return;
    try {
      const res = await apiFetch('/api/admin/pending-count');
      if (res.ok) {
        const data = await safeReadJson<{
          count?: number;
          latestPending?: Array<{name?: string}>;
          totalUsersCount?: number;
          latestAccountsDigest?: string;
        }>(res, {});
        const nextCount = Number(data.count || 0);
        const nextTotal =
          typeof data.totalUsersCount === 'number' ? data.totalUsersCount : null;
        const nextDigest =
          typeof data.latestAccountsDigest === 'string' ? data.latestAccountsDigest : null;

        let changed = false;
        if (prevPendingCountRef.current !== null && nextCount > prevPendingCountRef.current) {
          const latestName = data.latestPending?.[0]?.name?.trim() || 'مستخدم جديد';
          setNewRegAlertMode('pending');
          setNewRegAlertName(latestName);
          playNewRegistrationChime();
          changed = true;
        } else if (
          prevTotalUsersRef.current !== null &&
          nextTotal !== null &&
          nextTotal > prevTotalUsersRef.current
        ) {
          setNewRegAlertMode('opened');
          setNewRegAlertName('حساب مشترك جديد');
          playNewRegistrationChime();
          changed = true;
        } else if (
          prevAccountsDigestRef.current !== null &&
          nextDigest !== null &&
          nextDigest !== prevAccountsDigestRef.current
        ) {
          changed = true;
        }

        prevPendingCountRef.current = nextCount;
        if (nextTotal !== null) prevTotalUsersRef.current = nextTotal;
        if (nextDigest !== null) prevAccountsDigestRef.current = nextDigest;
        setPendingUsersCount(nextCount);

        if (changed) {
          window.dispatchEvent(new CustomEvent('eha:vault-synced'));
        }
      }
    } catch {
      // ignore non-fatal
    }
  }, []);

  useEffect(() => {
    let active = true;
    setOnUnauthorized(() => {
      setAuthToken(null);
      writeCachedAuthUser(null);
      setAuthUser(null);
    });

    // Automatically restore/verify login session using both Bearer token + HttpOnly cookie
    apiFetch('/api/auth/me')
      .then(async (res) => {
        const ctype = (res.headers.get('content-type') || '').toLowerCase();
        if (!ctype.includes('text/html') && (res.status === 401 || res.status === 403)) {
          return {unauthorized: true as const};
        }
        if (!res.ok) return null;
        const data = await safeReadJson<{user?: AuthUser; token?: string} | null>(res, null);
        if (!data?.user) return null;
        return {unauthorized: false as const, user: data.user, token: data.token};
      })
      .then((result) => {
        if (!active || !result) return;
        if (result.unauthorized) {
          setAuthToken(null);
          writeCachedAuthUser(null);
          setAuthUser(null);
          setShowWelcomeBanner(false);
          return;
        }
        if (result.token) setAuthToken(result.token);
        writeCachedAuthUser(result.user);
        setAuthUser(result.user);
        setShowWelcomeBanner((prev) => prev || !initialCachedUser);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });

    return () => {
      active = false;
      setOnUnauthorized(null);
    };
  }, [initialCachedUser]);

  useEffect(() => {
    if (!authUser) return;
    void refreshFeatures();
    void refreshSiteSettings();
    if (authUser.role === 'admin') {
      const notifyNewUser = (label: string, mode: 'pending' | 'opened') => {
        const clean = label.trim() || 'مستخدم جديد';
        const dedupeKey = `${mode}:${clean.toLowerCase()}`;
        if (knownAdminAlertedNamesRef.current.has(dedupeKey)) {
          return;
        }
        knownAdminAlertedNamesRef.current.add(dedupeKey);
        if (knownAdminAlertedNamesRef.current.size > 100) {
          knownAdminAlertedNamesRef.current.clear();
          knownAdminAlertedNamesRef.current.add(dedupeKey);
        }
        setNewRegAlertMode(mode);
        setNewRegAlertName(clean);
        playNewRegistrationChime();
      };

      void refreshPendingCount(authUser.role);
      // Automatic silent local + IndexedDB Admin Vault bootstrap ONLY when server DB is empty
      void restoreAdminVaultMirrorIfNeeded(apiFetch)
        .then((res) => {
          if (res.restoredUsers > 0 || res.restoredFeatures > 0) {
            void refreshFeatures();
            void refreshSiteSettings();
            void refreshPendingCount('admin');
            if (res.addedUserNames.length > 0) {
              notifyNewUser(res.addedUserNames[0], 'opened');
            }
          }
        })
        .catch(() => {});

      // Instant SSE push notifications for new registrations & opened accounts across sessions/containers
      let eventSource: EventSource | null = null;
      try {
        const token = getAuthToken();
        const sseUrl = token
          ? `/api/admin/events?token=${encodeURIComponent(token)}`
          : '/api/admin/events';
        eventSource = new EventSource(sseUrl, {withCredentials: true});
        eventSource.addEventListener('pending-snapshot', (ev) => {
          try {
            const payload = JSON.parse((ev as MessageEvent).data || '{}') as {
              pendingCount?: number;
              totalUsersCount?: number;
              latestAccountsDigest?: string;
            };
            if (typeof payload.pendingCount === 'number') {
              prevPendingCountRef.current = payload.pendingCount;
              setPendingUsersCount(payload.pendingCount);
            }
            if (typeof payload.totalUsersCount === 'number') {
              prevTotalUsersRef.current = payload.totalUsersCount;
            }
            if (typeof payload.latestAccountsDigest === 'string') {
              prevAccountsDigestRef.current = payload.latestAccountsDigest;
            }
          } catch {
            // ignore
          }
        });
        eventSource.addEventListener('pending-changed', (ev) => {
          try {
            const payload = JSON.parse((ev as MessageEvent).data || '{}') as {
              pendingCount?: number;
              totalUsersCount?: number;
              latestAccountsDigest?: string;
            };
            if (typeof payload.pendingCount === 'number') {
              prevPendingCountRef.current = payload.pendingCount;
              setPendingUsersCount(payload.pendingCount);
            }
            if (typeof payload.totalUsersCount === 'number') {
              prevTotalUsersRef.current = payload.totalUsersCount;
            }
            if (typeof payload.latestAccountsDigest === 'string') {
              prevAccountsDigestRef.current = payload.latestAccountsDigest;
            }
            window.dispatchEvent(new CustomEvent('eha:vault-synced'));
          } catch {
            // ignore
          }
        });
        eventSource.addEventListener('pending-user', (ev) => {
          try {
            const payload = JSON.parse((ev as MessageEvent).data || '{}') as {
              name?: string;
              userName?: string;
              pendingCount?: number;
              totalUsersCount?: number;
            };
            const label = String(payload.name || payload.userName || 'مستخدم جديد').trim();
            if (typeof payload.pendingCount === 'number') {
              prevPendingCountRef.current = payload.pendingCount;
              setPendingUsersCount(payload.pendingCount);
            } else {
              void refreshPendingCount('admin');
            }
            if (typeof payload.totalUsersCount === 'number') {
              prevTotalUsersRef.current = payload.totalUsersCount;
            }
            notifyNewUser(label, 'pending');
            void saveAdminVaultMirror(apiFetch);
            window.dispatchEvent(new CustomEvent('eha:vault-synced'));
          } catch {
            void refreshPendingCount('admin');
          }
        });
        eventSource.addEventListener('vault-synced', (ev) => {
          try {
            const payload = JSON.parse((ev as MessageEvent).data || '{}') as {
              pendingCount?: number;
              totalUsersCount?: number;
              latestAccountsDigest?: string;
              userName?: string;
              accountState?: 'pending' | 'opened' | 'updated';
            };
            if (typeof payload.pendingCount === 'number') {
              prevPendingCountRef.current = payload.pendingCount;
              setPendingUsersCount(payload.pendingCount);
            }
            if (typeof payload.totalUsersCount === 'number') {
              prevTotalUsersRef.current = payload.totalUsersCount;
            }
            if (typeof payload.latestAccountsDigest === 'string') {
              prevAccountsDigestRef.current = payload.latestAccountsDigest;
            }
            if (payload.userName && (payload.accountState === 'opened' || payload.accountState === 'pending')) {
              notifyNewUser(payload.userName, payload.accountState);
            }
            void saveAdminVaultMirror(apiFetch);
            window.dispatchEvent(new CustomEvent('eha:vault-synced'));
          } catch {
            void refreshPendingCount('admin');
          }
        });
      } catch {
        // fallback polling continues below
      }

      const onFocusOrVisible = () => {
        if (document.visibilityState === 'visible') {
          void refreshFeatures();
          void refreshSiteSettings();
          void refreshPendingCount(authUser.role);
        }
      };
      window.addEventListener('focus', onFocusOrVisible);
      document.addEventListener('visibilitychange', onFocusOrVisible);
      const timer = setInterval(() => {
        void refreshPendingCount(authUser.role);
      }, 3000);
      return () => {
        eventSource?.close();
        clearInterval(timer);
        window.removeEventListener('focus', onFocusOrVisible);
        document.removeEventListener('visibilitychange', onFocusOrVisible);
      };
    }
  }, [authUser, refreshFeatures, refreshSiteSettings, refreshPendingCount]);

  useEffect(() => {
    let active = true;
    getTransparentCrestDataUrl()
      .then((url) => {
        if (active && url) setTransparentCrestUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setExportBrandingConfig({
      canHide: Boolean(authUser?.role === 'admin' || authUser?.allowHideBranding),
      userId: authUser?.id || null,
    });
  }, [authUser]);

  const handleSelectTheme = (nextTheme: EhaTheme) => {
    setTheme(nextTheme);
    try {
      localStorage.setItem('eha-theme', nextTheme);
    } catch {
      // ignore storage errors
    }
    const r = document.documentElement.classList;
    r.remove('dark', 'theme-mozi', 'theme-pistachio', 'theme-white');
    if (nextTheme === 'dark') r.add('dark');
    else if (nextTheme === 'pistachio') r.add('theme-pistachio');
    else if (nextTheme === 'white') r.add('theme-white');
    else r.add('theme-mozi');
  };

  // Voiceover Studio State (restored seamlessly across navigation & reloads)
  const initialVoiceDraft = useMemo(() => loadLocalDraft<VoiceoverDraft>('voiceover_v1'), []);
  const [scriptText, setScriptText] = useState(initialVoiceDraft?.scriptText || '');
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageId>(
    initialVoiceDraft?.selectedLanguage || SCRIPT_TEMPLATES[0].language
  );
  const [selectedDialect, setSelectedDialect] = useState<DialectId>(
    initialVoiceDraft?.selectedDialect || SCRIPT_TEMPLATES[0].dialect
  );
  const [selectedGender, setSelectedGender] = useState<GenderId>(
    initialVoiceDraft?.selectedGender || SCRIPT_TEMPLATES[0].gender
  );
  const [selectedVoiceId, setSelectedVoiceId] = useState(
    initialVoiceDraft?.selectedVoiceId || SCRIPT_TEMPLATES[0].recommendedVoiceId
  );
  const [selectedStyleId, setSelectedStyleId] = useState(
    initialVoiceDraft?.selectedStyleId || SCRIPT_TEMPLATES[0].recommendedStyleId
  );

  useEffect(() => {
    saveLocalDraft<VoiceoverDraft>('voiceover_v1', {
      scriptText,
      selectedLanguage,
      selectedDialect,
      selectedGender,
      selectedVoiceId,
      selectedStyleId,
    });
  }, [
    scriptText,
    selectedLanguage,
    selectedDialect,
    selectedGender,
    selectedVoiceId,
    selectedStyleId,
  ]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [rewriteNote, setRewriteNote] = useState<string | null>(null);

  const [takes, setTakes] = useState<GeneratedTake[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);
  const [voiceHistoryRefresh, setVoiceHistoryRefresh] = useState(0);
  const [autoClearVoice, setAutoClearVoice] = useState(false);
  const [voiceClearedNotice, setVoiceClearedNotice] = useState<string | null>(null);

  // Shared Project passed from Medical / Handout / Lecture sections into Video Section
  const [importedVideoProject, setImportedVideoProject] = useState<{
    title: string;
    slides: EducationalSlide[];
  } | null>(null);

  // Global In-Site Search & Deep-Link State
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [homeSearchDraft, setHomeSearchDraft] = useState('');
  const [activeCurriculumTopicId, setActiveCurriculumTopicId] = useState<string | null>(
    null
  );
  const [activeEhaDeptId, setActiveEhaDeptId] = useState<string | null>(null);
  const [importedFlashcardSeed, setImportedFlashcardSeed] = useState<{
    title: string;
    sourceText: string;
  } | null>(null);
  const [importedVideoSummarySeed, setImportedVideoSummarySeed] = useState<{
    url: string;
    title?: string;
    nonce: number;
  } | null>(null);
  const [researchExternalQuery, setResearchExternalQuery] = useState<{
    text: string;
    token: number;
  } | null>(null);
  const [medicalPubMedSeed, setMedicalPubMedSeed] = useState<{
    topic: string;
    token: number;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const createdUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const genderPersonas = useMemo(
    () => VOICE_PERSONAS.filter((v) => v.gender === selectedGender),
    [selectedGender]
  );

  const selectedVoice = useMemo(
    () =>
      genderPersonas.find((v) => v.id === selectedVoiceId) || genderPersonas[0],
    [genderPersonas, selectedVoiceId]
  );

  const selectedStyle = useMemo(
    () =>
      DELIVERY_STYLES.find((s) => s.id === selectedStyleId) ||
      DELIVERY_STYLES[0],
    [selectedStyleId]
  );

  const selectedLanguageObj = useMemo(
    () => LANGUAGES.find((l) => l.id === selectedLanguage) || LANGUAGES[0],
    [selectedLanguage]
  );

  const activeTake = useMemo(
    () => takes.find((t) => t.id === activeTakeId) || null,
    [takes, activeTakeId]
  );

  const wordCount = useMemo(
    () => scriptText.trim().split(/\s+/).filter(Boolean).length,
    [scriptText]
  );
  const estSeconds = useMemo(() => estimateSeconds(scriptText), [scriptText]);

  const handleGenderChange = (gender: GenderId) => {
    setSelectedGender(gender);
    const firstForGender = VOICE_PERSONAS.find((v) => v.gender === gender);
    if (firstForGender) {
      setSelectedVoiceId(firstForGender.id);
    }
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = SCRIPT_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setScriptText(tpl.text);
    setSelectedLanguage(tpl.language);
    setSelectedDialect(tpl.dialect);
    setSelectedGender(tpl.gender);
    setSelectedVoiceId(tpl.recommendedVoiceId);
    setSelectedStyleId(tpl.recommendedStyleId);
    setErrorMessage(null);
    setRewriteNote(null);
  };

  const handleRewriteLanguage = async () => {
    const trimmed = scriptText.trim();
    if (!trimmed) {
      setErrorMessage('اكتب النص أولاً قبل صياغته باللغة المطلوبة.');
      return;
    }

    setIsRewriting(true);
    setErrorMessage(null);
    setRewriteNote(null);

    try {
      const response = await apiFetch('/api/rewrite-dialect', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text: trimmed,
          language: selectedLanguage,
          dialect: selectedDialect,
          tone: selectedStyle.rewriteTone,
        }),
      });

      const data = await safeReadJson<{
        text?: string;
        error?: string;
      }>(response, {});
      if (!response.ok || !data.text) {
        throw new Error(data.error || 'تعذر صياغة النص.');
      }

      setScriptText(data.text);
      setRewriteNote(`تمت صياغة النص بـ ${selectedLanguageObj.label} بنجاح.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ أثناء صياغة النص.'
      );
    } finally {
      setIsRewriting(false);
    }
  };

  const handleGenerateVoiceover = async () => {
    const trimmed = scriptText.trim();
    if (!trimmed) {
      setErrorMessage('من فضلك اكتب النص الذي تريد تسجيله.');
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const response = await apiFetch('/api/tts', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text: trimmed,
          voiceName: selectedVoice.voiceName,
          language: selectedLanguage,
          dialect: selectedDialect,
          gender: selectedGender,
          personaStyle: selectedVoice.stylePrompt,
          deliveryStyle: selectedStyle.promptDetail,
        }),
      });

      const data = await safeReadJson<{
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      }>(response, {});

      if (!response.ok || !data.audioBase64) {
        throw new Error(data.error || 'تعذر توليد التعليق الصوتي.');
      }

      const audioUrl = base64ToBlobUrl(
        data.audioBase64,
        data.mimeType || 'audio/wav'
      );
      createdUrlsRef.current.push(audioUrl);

      const dialectDisplay =
        selectedLanguage === 'ar'
          ? selectedDialect === 'iraqi'
            ? 'عربي عراقي'
            : selectedDialect === 'egyptian'
            ? 'عربي مصري'
            : 'عربي فصحى'
          : selectedLanguageObj.label;

      const snippet =
        trimmed.length > 42 ? `${trimmed.slice(0, 42)}...` : trimmed;
      const genderObj = GENDERS.find((g) => g.id === selectedGender);
      const newTake: GeneratedTake = {
        id: String(Date.now()),
        title: snippet,
        dialectLabel: dialectDisplay,
        genderLabel: genderObj ? genderObj.label : 'ولد',
        voiceTitle: selectedVoice.title,
        styleLabel: selectedStyle.label,
        audioUrl,
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
        createdAt: new Intl.DateTimeFormat('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date()),
        durationSec: estimateSeconds(trimmed),
      };

      setTakes((prev) => [newTake, ...prev]);
      setActiveTakeId(newTake.id);

      void saveServerSnapshot('voiceover', snippet, {
        scriptText: trimmed,
        selectedLanguage,
        selectedDialect,
        selectedGender,
        selectedVoiceId,
        selectedStyleId,
        take: {
          title: newTake.title,
          dialectLabel: newTake.dialectLabel,
          genderLabel: newTake.genderLabel,
          voiceTitle: newTake.voiceTitle,
          styleLabel: newTake.styleLabel,
          audioBase64: data.audioBase64,
          mimeType: data.mimeType || 'audio/wav',
          createdAt: newTake.createdAt,
          durationSec: newTake.durationSec,
        },
      }).then(() => setVoiceHistoryRefresh((n) => n + 1));
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'حدث خطأ غير متوقع أثناء توليد التعليق الصوتي.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const clearVoiceMemory = (notice?: string) => {
    createdUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    createdUrlsRef.current = [];
    setTakes([]);
    setActiveTakeId(null);
    if (notice) setVoiceClearedNotice(notice);
  };

  const removeTakeFromMemory = (takeId: string) => {
    setTakes((prev) => {
      const victim = prev.find((t) => t.id === takeId);
      if (victim) URL.revokeObjectURL(victim.audioUrl);
      return prev.filter((t) => t.id !== takeId);
    });
    setActiveTakeId((prevId) => (prevId === takeId ? null : prevId));
    setVoiceClearedNotice(
      'تم تنزيل المقطع وحذفه من ذاكرة الموقع تلقائياً حتى لا يأخذ أي مساحة.'
    );
  };

  const handleExportTake = async (take: GeneratedTake, format: ExportFormat) => {
    if (format === 'wav') {
      triggerDownload(
        take.audioUrl,
        buildExportFilename(take.title, 'تعليق-صوتي', 'wav')
      );
      if (autoClearVoice) {
        setTimeout(() => removeTakeFromMemory(take.id), 1400);
      }
      return;
    }

    const key = `${take.id}-${format}`;
    setExportingKey(key);
    setErrorMessage(null);

    try {
      const response = await apiFetch('/api/export-audio', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          audioBase64: take.audioBase64,
          format,
        }),
      });

      if (!response.ok) {
        const errData = await safeReadJson<{error?: string}>(response, {});
        throw new Error(errData.error || 'تعذر تصدير الملف بالصيغة المختارة.');
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      triggerDownload(
        downloadUrl,
        buildExportFilename(take.title, 'تعليق-صوتي', format)
      );
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);
      if (autoClearVoice) {
        setTimeout(() => removeTakeFromMemory(take.id), 1400);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ أثناء تحويل الملف.'
      );
    } finally {
      setExportingKey(null);
    }
  };

  const trackSectionOpen = (sec: SectionId) => {
    if (sec === 'home' || sec === 'users' || sec === 'eha-d') return;
    const labels: Record<string, string> = {
      voiceover: 'قسم التعليق الصوتي',
      handout: 'قسم تلخيص الملازم',
      transcribe: 'قسم تفريغ المحاضرات',
      medical: 'قسم الملخصات الطبية',
      research: 'مركز الأبحاث العلمية (PubMed)',
      'ppt-studio': 'مولد العروض التقديمية PPT',
      video: 'قسم الفيديو التعليمي',
      cartoon: 'قسم أفلام الكارتون التعليمية',
      images: 'قسم توليد الصور',
      handwriting: 'قسم تحويل خط اليد',
      flashcards: 'قسم الفلاش كارد',
      downloader: 'تنزيل الفيديو والصور',
      'video-summary': 'تلخيص الفيديو الطويل',
      converter: 'قسم تحويل صيغ الملفات',
      'video-to-slides': 'قسم تحويل الفيديو إلى سلايدات',
      'file-compressor': 'قسم ضغط الملفات الذكي',
      proofreader: 'قسم التدقيق الإملائي والتحريك',
      'shared-lectures': 'مكتبة المحاضرات المشتركة',
      watermarker: 'الكتابة على الصور',
      osce: 'قسم الأوسكي السريري الشامل',
      'study-space': 'المساحة الدراسية',
      profile: 'الملف الشخصي',
      pharmacology: 'منهج الفارماكولوجي',
      english: 'أكاديمية اللغة الإنجليزية',
      ecg: 'منهج تخطيط القلب ECG',
      obgyn: 'منهج النسائية والتوليد',
      medicine: 'منهج الباطنية',
      surgery: 'منهج الجراحة العامة',
      pediatrics: 'منهج طب الأطفال',
    };
    const sectionName = labels[sec] || sec;
    apiFetch('/api/activity/track', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        actionKey: 'section_visit',
        actionLabel: sectionName,
        detail: sectionName,
      }),
    }).catch(() => {});
  };

  const isSectionAllowed = useCallback(
    (id: string) => {
      if (!authUser || authUser.role === 'admin') return true;
      if (siteSettings.disabledBuiltInSections.includes(id)) return false;
      const allowed = authUser.allowedSections;
      if (!allowed || allowed.length === 0) return true;
      return allowed.includes(id);
    },
    [authUser, siteSettings.disabledBuiltInSections]
  );

  // Sync persisted activeSection to sessionStorage + clean #eha URL hash
  useEffect(() => {
    if (!authUser) return;
    if (
      ((activeSection === 'users' || activeSection === 'eha-d') && authUser.role !== 'admin') ||
      (activeSection !== 'home' && activeSection !== 'profile' && !isSectionAllowed(activeSection))
    ) {
      setActiveSection('home');
      return;
    }
    try {
      window.sessionStorage.setItem(ACTIVE_SECTION_STORAGE_KEY, activeSection);
      window.localStorage.setItem(ACTIVE_SECTION_STORAGE_KEY, activeSection);
      const nextHash = activeSection === 'home' ? '#eha' : `#eha-${activeSection}`;
      const targetUrl = `/EHA${nextHash}`;
      if (`${window.location.pathname}${window.location.hash}` !== targetUrl) {
        window.history.replaceState(null, '', targetUrl);
      }
    } catch {
      // ignore storage/history errors
    }
  }, [activeSection, authUser, isSectionAllowed]);

  const navigateToSection = (sec: SectionId) => {
    if ((sec === 'users' || sec === 'eha-d') && authUser?.role !== 'admin') {
      return;
    }
    if (!isSectionAllowed(sec) && sec !== 'home' && sec !== 'profile') {
      return;
    }
    if (activeSection === 'home' && sec !== 'home') {
      homeScrollYRef.current = window.scrollY;
    }
    setVisitedSections((prev) => (prev.has(sec) ? prev : new Set(prev).add(sec)));
    setActiveSection(sec);
    trackSectionOpen(sec);
    if (sec === 'home') {
      const targetY = homeScrollYRef.current || 0;
      requestAnimationFrame(() => {
        window.scrollTo({top: targetY, behavior: 'auto'});
      });
    } else {
      window.scrollTo({top: 0, behavior: 'auto'});
    }
  };

  const handleSendToVideoSection = (title: string, slides: EducationalSlide[]) => {
    setImportedVideoProject({title, slides});
    navigateToSection('video');
  };

  const handleSendToFlashcards = (title: string, sourceText: string) => {
    setImportedFlashcardSeed({title, sourceText});
    navigateToSection('flashcards');
  };

  const handleSendToVideoSummary = (url: string, title?: string) => {
    setImportedVideoSummarySeed({url, title, nonce: Date.now()});
    navigateToSection('video-summary');
  };

  const handleSearchNavigate = (result: SiteSearchResult) => {
    if (
      (result.sectionId === 'users' || result.sectionId === 'eha-d') &&
      authUser?.role !== 'admin'
    ) {
      return;
    }
    setActiveCurriculumTopicId(result.topicId || null);
    setActiveEhaDeptId(result.departmentId || null);
    navigateToSection(result.sectionId);
  };

  const handleLogout = () => {
    apiFetch('/api/auth/logout', {method: 'POST'}).catch(() => {});
    signOut(auth).catch(() => {});
    setAuthToken(null);
    writeCachedAuthUser(null);
    setAuthUser(null);
    setShowWelcomeBanner(false);
    setActiveSection('home');
    setVisitedSections(new Set());
    try {
      window.sessionStorage.removeItem(ACTIVE_SECTION_STORAGE_KEY);
      window.localStorage.removeItem(ACTIVE_SECTION_STORAGE_KEY);
      window.history.replaceState(null, '', '/EHA#eha');
    } catch {
      // ignore
    }
  };

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-[#FCF8E8] dark:bg-[#0F172A] text-[#241C0B] dark:text-[#F8FAFC] flex flex-col items-center justify-center px-4">
        <div className="font-display text-5xl font-bold tracking-[0.22em] text-[#7D5A0E] dark:text-[#FBBF24] animate-pulse">
          EHA
        </div>
        <img
          src={transparentCrestUrl}
          alt="شعار منصة EHA"
          className="mt-3 h-24 w-auto object-contain select-none"
        />
        <p className="mt-4 text-sm font-semibold text-[#7D5A0E] dark:text-[#CBD5E1]">
          جاري استعادة جلستك المحفوظة...
        </p>
      </div>
    );
  }

  if (!authUser) {
    return (
      <ErrorBoundary fallbackTitle="حدث خطأ غير متوقع في صفحة تسجيل الدخول">
        <AuthGate
          onAuthenticated={(user, token) => {
            setAuthToken(token);
            writeCachedAuthUser(user);
            setAuthUser(user);
            setShowWelcomeBanner(true);
            setActiveSection('home');
            setVisitedSections(new Set());
          }}
        />
      </ErrorBoundary>
    );
  }

  if (siteSettings.maintenanceMode && authUser.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#FCF8E8] dark:bg-[#0F172A] text-[#241C0B] dark:text-[#F8FAFC] flex flex-col items-center justify-center px-4 text-center">
        <div className="max-w-md rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-8 space-y-4 shadow-lg">
          <div className="font-display text-4xl font-bold tracking-wider text-[#9E7316] dark:text-[#FBBF24]">
            EHA
          </div>
          <h1 className="font-display text-xl font-bold">المنصة قيد التحديث والصيانة</h1>
          <p className="text-sm text-[#5C4B24] dark:text-[#CBD5E1] leading-relaxed">
            {siteSettings.maintenanceMessage || 'الموقع قيد التحديث السريع، يرجى المحاولة بعد قليل.'}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] px-4 py-2 text-xs font-bold text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer"
          >
            تسجيل الخروج
          </button>
        </div>
      </div>
    );
  }

  const academyCards: {
    id: SectionId;
    title: string;
    desc: string;
    icon: typeof Pill;
  }[] = [
    {
      id: 'osce',
      title: 'OSCE',
      desc: 'Comprehensive clinical OSCE stations across Surgery, Medicine, OBGYN & Pediatrics with test panels, checklists & timer',
      icon: Award,
    },
    {
      id: 'pharmacology',
      title: 'Pharmacology',
      desc: 'Complete Pharmacology curriculum in English with bilingual toggle, clinical tables & mechanism diagrams',
      icon: Pill,
    },
    {
      id: 'english',
      title: 'English',
      desc: 'Grammar, tenses, medical English terminology, pronunciation & clinical communication diagrams',
      icon: Languages,
    },
    {
      id: 'ecg',
      title: 'ECG',
      desc: 'Complete ECG interpretation: axis, ischemia, arrhythmias, electrolytes & conduction waveforms',
      icon: Activity,
    },
    {
      id: 'obgyn',
      title: 'Obstetrics & Gynecology',
      desc: 'Complete OBGYN curriculum, antenatal care, obstetric emergencies, CTG traces & gynecologic OSCE tests',
      icon: HeartPulse,
    },
    {
      id: 'medicine',
      title: 'Internal Medicine',
      desc: 'Cardiology, Pulmonology, GI, Nephrology, Endocrinology, Neurology, Hematology & ABG/CXR test visuals',
      icon: Stethoscope,
    },
    {
      id: 'surgery',
      title: 'General Surgery',
      desc: 'Acute abdomen, hernias, hepatobiliary, breast, thyroid, ATLS trauma & clinical test schematics',
      icon: Scissors,
    },
    {
      id: 'pediatrics',
      title: 'Pediatrics',
      desc: 'Neonatology, EPI vaccination, pediatric cardiology, dehydration, seizures & growth chart diagrams',
      icon: Baby,
    },
  ];

  const sectionCards: {
    id: SectionId;
    title: string;
    desc: string;
    icon: typeof Mic;
  }[] = [
    {
      id: 'voiceover',
      title: 'التعليق الصوتي',
      desc: '٦ لغات + عراقي ومصري · ولد وبنية وطفل وعجوز · WAV / MP3 / MP4',
      icon: Mic,
    },
    {
      id: 'handout',
      title: 'تلخيص الملازم',
      desc: 'ملخصات مرنة (قليل / متوسط / كثير) من PDF و PPTX بـ ٤ صيغ احترافية',
      icon: FileUp,
    },
    {
      id: 'transcribe',
      title: 'تفريغ المحاضرات',
      desc: 'تفريغ نصي دقيق وكامل للمحاضرات الطويلة مع تظليل وتصدير Word / PDF',
      icon: AudioLines,
    },
    {
      id: 'medical',
      title: 'الملخصات الطبية',
      desc: 'تلخيص سريري شامل بـ ١٠ أقسام علمية متكاملة مع الربط بأبحاث PubMed وتصدير PDF / Word / PPT',
      icon: Stethoscope,
    },
    {
      id: 'research',
      title: 'أحدث الأبحاث (PubMed)',
      desc: 'تصفّح أحدث أبحاث NEJM و Lancet و JAMA و Cochrane بالعربية أو الإنجليزية أو مكس وتلخيصها فوراً',
      icon: Globe2,
    },
    {
      id: 'video',
      title: 'الفيديو التعليمي',
      desc: 'تحويل المحاضرات والشرائح إلى فيديو تعليمي متكامل HD MP4',
      icon: Film,
    },
    {
      id: 'cartoon',
      title: 'أفلام الكارتون التعليمية',
      desc: 'قصص وشخصيات كارتونية متحركة تشرح الدرس بصوت عربي وأجنبي MP4',
      icon: Clapperboard,
    },
    {
      id: 'images',
      title: 'توليد الصور الإبداعية',
      desc: 'رسومات طبية وتشريحية وإبداعية عالية الدقة بتصدير PNG',
      icon: ImagePlus,
    },
    {
      id: 'handwriting',
      title: 'تحويل الكتابة اليدوية',
      desc: 'تحويل صور الملاحظات وخط اليد إلى نصوص منسقة وملف PDF',
      icon: PenTool,
    },
    {
      id: 'flashcards',
      title: 'فلاش كارد',
      desc: 'توليد حتى ٢٠٠ بطاقة مع وضع Anki المتباعد (Again / Hard / Good / Easy) وتصدير .apkg مباشرة لبرنامج Anki',
      icon: Layers,
    },
    {
      id: 'downloader',
      title: 'تنزيل الفيديو والصور',
      desc: 'ألصق رابط أي فيديو أو صورة لتنزيلها مباشرة وحفظها على جهازك',
      icon: Download,
    },
    {
      id: 'video-summary',
      title: 'تلخيص الفيديو الطويل',
      desc: 'تلخيص الفيديوهات الطويلة (عربي / إنكليزي / مكس) بطول قليل أو وسط أو كثير',
      icon: Video,
    },
    {
      id: 'watermarker',
      title: 'الكتابة على الصور',
      desc: 'سحب وإفلات مباشر مع خطوط عربية وإنكليزية وتركية وفلاتر وتصدير PNG',
      icon: PenTool,
    },
    {
      id: 'converter',
      title: 'تحويل صيغ الملفات',
      desc: 'تحويل الصوت والفيديو والصور والمستندات (MP3, MP4, PDF, Word, PPTX)',
      icon: ArrowLeftRight,
    },
    {
      id: 'video-to-slides',
      title: 'تحويل الفيديو إلى سلايدات',
      desc: 'استخراج السلايدات من الفيديو مطابقة ١٠٠٪ للأصل مع خيار شعار EHA أو تحويل الشرح الصوتي لشرائح',
      icon: Presentation,
    },
    {
      id: 'file-compressor',
      title: 'ضغط الملفات الذكي',
      desc: 'ضغط الفيديو والصوت وPDF وPPT والصور (حتى ١+ جيجابايت) مع الحفاظ على الجودة',
      icon: Archive,
    },
    {
      id: 'proofreader',
      title: 'التدقيق الإملائي والتحريك',
      desc: 'تصحيح الأخطاء الإملائية وإضافة التشكيل والحركات للنصوص مع تصدير PDF و Word و PNG',
      icon: SpellCheck,
    },
    {
      id: 'ppt-studio',
      title: 'مولد العروض التقديمية PPT',
      desc: 'قوالب بمستوى Canva وانتقالات Morph حقيقية مع اختيار العربية (RTL) أو الإنجليزية (LTR) وعدد الشرائح وThank You',
      icon: Presentation,
    },
  ];

  const isCurriculumSection = (
    sec: SectionId
  ): sec is CurriculumDisciplineId =>
    sec === 'pharmacology' ||
    sec === 'english' ||
    sec === 'obgyn' ||
    sec === 'medicine' ||
    sec === 'surgery' ||
    sec === 'pediatrics' ||
    sec === 'ecg';

  const visibleAcademyCards = academyCards.filter((c) => isSectionAllowed(c.id));
  const visibleSectionCards = sectionCards.filter((c) => isSectionAllowed(c.id));
  const visibleCustomFeatures = customFeatures.filter((f) => isSectionAllowed(f.slug));
  const showStudySpace = isSectionAllowed('study-space');

  return (
    <ErrorBoundary fallbackTitle="حدث خطأ غير متوقع في منصة EHA">
    <div
      id="top"
      className="min-h-screen bg-[#FCF8E8] dark:bg-[#0F172A] text-[#241C0B] dark:text-[#F8FAFC] transition-colors"
    >
      <TopBar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveCurriculumTopicId(null);
          setActiveEhaDeptId(null);
          navigateToSection(sec);
        }}
        onOpenSearch={() => setIsSearchOpen(true)}
        theme={theme}
        onSelectTheme={handleSelectTheme}
        fontId={fontId}
        onSelectFont={handleSelectFont}
        currentUser={authUser}
        pendingUsersCount={pendingUsersCount}
        customFeatures={customFeatures}
        disabledBuiltInSections={siteSettings.disabledBuiltInSections}
        onLogout={handleLogout}
      />

      <GlobalSearchModal
        isOpen={isSearchOpen}
        isAdmin={authUser.role === 'admin'}
        allowedSections={authUser.allowedSections}
        disabledBuiltInSections={siteSettings.disabledBuiltInSections}
        initialQuery={homeSearchDraft}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={handleSearchNavigate}
        onSearchPubMed={(q) => {
          setResearchExternalQuery({text: q, token: Date.now()});
          navigateToSection('research');
        }}
        onSummarizePubMed={(q) => {
          setMedicalPubMedSeed({topic: q, token: Date.now()});
          navigateToSection('medical');
        }}
        onTrackSearch={(q) => {
          const clean = q.trim();
          if (!clean) return;
          apiFetch('/api/activity/track', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              actionKey: 'site_search',
              actionLabel: 'بحث في المنصة',
              detail: clean.slice(0, 100),
            }),
          }).catch(() => {});
        }}
      />

      {siteSettings.announcementBanner?.trim() && (
        <div
          role="note"
          className="border-b border-[#D9A74A] bg-[#FEF3C7] dark:bg-[#1E293B] px-4 py-2 text-center text-xs sm:text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24]"
        >
          {siteSettings.announcementBanner}
        </div>
      )}

      {showWelcomeBanner && (
        <div
          role="status"
          className="border-b border-[#D9A74A]/60 bg-[#ECFDF5] dark:bg-[#064E3B]/40 px-4 py-2.5 text-center text-xs sm:text-sm font-bold text-[#065F46] dark:text-[#6EE7B7]"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <span className="mx-auto">
              السلام عليكم شكراً لاستخدامك EHA — أهلاً بك {authUser.name}
            </span>
            <button
              type="button"
              onClick={() => setShowWelcomeBanner(false)}
              aria-label="إغلاق رسالة الترحيب"
              className="rounded p-1 hover:bg-black/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {authUser.role === 'admin' && pendingUsersCount > 0 && activeSection !== 'users' && (
        <div
          role="alert"
          className="border-b-2 border-[#D97706] bg-[#FEF3C7] dark:bg-[#78350F]/80 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#92400E] dark:text-[#FEF3C7]"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-[#B45309] dark:text-[#FCD34D] shrink-0" />
              <span>
                يوجد {pendingUsersCount} طلب إنشاء حساب جديد بانتظار موافقتك للدخول إلى المنصة.
              </span>
            </span>
            <button
              type="button"
              onClick={() => navigateToSection('users')}
              className="rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer shrink-0"
            >
              عرض الطلبات والموافقة الآن
            </button>
          </div>
        </div>
      )}

      {authUser.role === 'admin' && newRegAlertName && (
        <div
          role="alert"
          className="fixed bottom-4 left-4 z-50 max-w-sm rounded-2xl border-2 border-[#D97706] bg-[#FFFBEB] dark:bg-[#78350F] p-4 shadow-xl text-xs text-[#92400E] dark:text-[#FEF3C7]"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="font-bold">
                {newRegAlertMode === 'pending'
                  ? 'طلب تسجيل جديد في المنصة!'
                  : 'تم فتح حساب جديد في المنصة!'}
              </p>
              <p className="opacity-90">
                {newRegAlertMode === 'pending' ? (
                  <>
                    تقدم <span className="font-bold">{newRegAlertName}</span> بطلب إنشاء حساب وهو بانتظار موافقتك الآن.
                  </>
                ) : (
                  <>
                    تم فتح حساب للمستخدم <span className="font-bold">{newRegAlertName}</span> وحفظ بياناته ومزامنتها في جميع جلسات الإدارة.
                  </>
                )}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setNewRegAlertName(null);
                    navigateToSection('users');
                  }}
                  className="rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                >
                  افتح إدارة المستخدمين
                </button>
                <button
                  type="button"
                  onClick={() => setNewRegAlertName(null)}
                  className="rounded-lg border border-[#D97706]/50 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          className="border-b border-[#D9A74A] bg-[#FEF3C7] dark:bg-[#78350F] px-4 py-2 text-center text-xs font-semibold text-[#8A6212] dark:text-[#FEF3C7]"
        >
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5" />
            أنت حالياً في وضع عدم الاتصال (Offline) — التصفح والواجهة متاحان، وخدمات التوليد السحابية تحتاج إنترنت.
          </span>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        {activeSection === 'home' ? (
          <>
            {/* Minimal First Page: Only EHA above the Transparent Crest Emblem */}
            <section
              aria-label="شعار منصة EHA"
              className="mb-8 flex flex-col items-center justify-center py-4 text-center"
            >
              <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold tracking-wider text-[#7D5A0E] dark:text-[#FBBF24]">
                EHA
              </h1>
              <img
                src={transparentCrestUrl}
                alt="شعار منصة EHA"
                className="mt-3 h-40 sm:h-48 lg:h-52 w-auto object-contain select-none"
              />

              {/* In-Site Global Search Bar */}
              <div className="mt-6 w-full max-w-2xl">
                <div className="flex items-center gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-4 py-2.5 shadow-xs focus-within:border-[#9E7316]">
                  <Search className="h-4 w-4 text-[#9E7316] shrink-0" />
                  <input
                    type="text"
                    value={homeSearchDraft}
                    onChange={(e) => setHomeSearchDraft(e.target.value)}
                    onFocus={() => setIsSearchOpen(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setIsSearchOpen(true);
                    }}
                    placeholder={
                      authUser.role === 'admin'
                        ? 'ابحث داخل الموقع عن دواء، موضوع طبي، ECG، قاعدة إنكليزية، فلاش كارد، كارتون، أو وزارة...'
                        : 'ابحث داخل الموقع عن دواء، موضوع طبي، ECG، قاعدة إنكليزية، فلاش كارد، أو فيلم كارتون...'
                    }
                    className="w-full bg-transparent text-xs sm:text-sm text-[#241C0B] dark:text-[#F8FAFC] placeholder:text-[#8A7548] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setIsSearchOpen(true)}
                    className="rounded-lg bg-[#9E7316] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#825D10] cursor-pointer shrink-0"
                  >
                    بحث
                  </button>
                </div>
              </div>

              {/* Home Date, Hijri & Weather Widget Bar */}
              <HomeDateWeatherWidget />
            </section>

            {/* Medical Curricula Section */}
            {visibleAcademyCards.length > 0 && (
              <section aria-label="المناهج الطبية" className="mb-10 space-y-4">
                <div className="flex items-baseline justify-between border-b border-[#E5D9AD] dark:border-[#334155] pb-2">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                    المناهج الطبية (Medical Curricula)
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {visibleAcademyCards.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          setActiveCurriculumTopicId(null);
                          navigateToSection(card.id);
                        }}
                        className="group flex items-start gap-3 rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 text-right transition-colors hover:border-[#9E7316] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#334155] cursor-pointer"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316] group-hover:bg-[#9E7316] group-hover:text-white transition-colors">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div
                            dir="ltr"
                            className="font-display text-sm sm:text-base font-bold text-left text-[#241C0B] dark:text-[#F8FAFC]"
                          >
                            {card.title}
                          </div>
                          <div
                            dir="ltr"
                            className="mt-1 text-xs text-left text-[#6B5A32] dark:text-[#94A3B8] leading-relaxed"
                          >
                            {card.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Productivity & Summarization Tools Grid */}
            {visibleSectionCards.length > 0 && (
              <section aria-label="أدوات الإنتاج والتلخيص" className="mb-10 space-y-4">
                <div className="flex items-baseline justify-between border-b border-[#E5D9AD] dark:border-[#334155] pb-2">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                    أدوات الإنتاج والتلخيص
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleSectionCards.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          setActiveEhaDeptId(null);
                          navigateToSection(card.id);
                        }}
                        className="group flex items-start gap-3.5 rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 sm:p-5 text-right transition-colors hover:border-[#9E7316] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#334155] cursor-pointer"
                      >
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316] group-hover:bg-[#9E7316] group-hover:text-white transition-colors">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display text-base sm:text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                            {card.title}
                          </div>
                          <div className="mt-1 text-xs text-[#6B5A32] dark:text-[#94A3B8] leading-relaxed">
                            {card.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Admin-added Custom Features */}
            {visibleCustomFeatures.length > 0 && (
              <section aria-label="ميزات وأقسام إضافية" className="mb-10 space-y-4">
                <div className="flex items-baseline justify-between border-b border-[#E5D9AD] dark:border-[#334155] pb-2">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                    أقسام وميزات إضافية
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleCustomFeatures.map((feat) => (
                    <a
                      key={feat.id}
                      href={feat.sectionUrl}
                      className="group flex items-start justify-between gap-3.5 rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 sm:p-5 text-right transition-colors hover:border-[#9E7316] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#334155]"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316]">
                          <Sparkles className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                            {feat.titleAr}
                          </div>
                          {feat.titleEn && (
                            <div dir="ltr" className="text-[11px] text-right font-mono text-[#8A6212] dark:text-[#FBBF24]">
                              {feat.titleEn}
                            </div>
                          )}
                          {feat.description && (
                            <div className="mt-1 text-xs text-[#6B5A32] dark:text-[#94A3B8] leading-relaxed">
                              {feat.description}
                            </div>
                          )}
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-[#9E7316]" />
                    </a>
                  ))}
                </div>
              </section>
            )}

            {/* Study Space & Personal Profile Section */}
            <section aria-label="المساحة الدراسية والملف الشخصي" className="mb-10 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5D9AD] dark:border-[#334155] pb-2">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  المساحة الدراسية والملف الشخصي
                </h2>
                {showStudySpace && (
                  <button
                    type="button"
                    onClick={() => {
                      setStudyInitialTab('tasks');
                      navigateToSection('study-space');
                    }}
                    className="text-xs font-bold text-[#9E7316] hover:underline cursor-pointer"
                  >
                    فتح المساحة الدراسية كاملة ←
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {showStudySpace &&
                  [
                    {
                      tab: 'tasks' as StudyTabId,
                      title: 'المهام والجدول الدراسي',
                      desc: 'إنشاء مهام دراسية بأولويات وتواريخ + جدول محاضرات أسبوعي منظم',
                      icon: ListTodo,
                    },
                    {
                      tab: 'pomodoro' as StudyTabId,
                      title: 'مؤقت التركيز',
                      desc: 'مؤقت ٢٥/٥ أو ٥٠/١٠ مع احتساب دقائق وجلسات التركيز في ملفك',
                      icon: Clock,
                    },
                    {
                      tab: 'meeting' as StudyTabId,
                      title: 'الميتنج الجماعي المباشر',
                      desc: 'اتصال جماعي فيديو وصوت ومشاركة شاشة ورسائل فورية مفتوحة',
                      icon: Video,
                    },
                    {
                      tab: 'quran' as StudyTabId,
                      title: 'حفظ القرآن وجدول المراجعة',
                      desc: 'متابعة السور والآيات المحفوظة وتحديد أيام المراجعة الأسبوعية',
                      icon: BookOpen,
                    },
                    {
                      tab: 'adhkar' as StudyTabId,
                      title: 'أذكار الصباح والمساء والتسابيح',
                      desc: 'مسبحة إلكترونية + أذكار الصباح والمساء + إضافة ذكر خاص بك',
                      icon: Heart,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.tab}
                        type="button"
                        onClick={() => {
                          setStudyInitialTab(item.tab);
                          navigateToSection('study-space');
                        }}
                        className="group flex items-start gap-3.5 rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 sm:p-5 text-right transition-colors hover:border-[#9E7316] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#334155] cursor-pointer"
                      >
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316] group-hover:bg-[#9E7316] group-hover:text-white transition-colors">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display text-base sm:text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                            {item.title}
                          </div>
                          <div className="mt-1 text-xs text-[#6B5A32] dark:text-[#94A3B8] leading-relaxed">
                            {item.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}

                <button
                  type="button"
                  onClick={() => navigateToSection('profile')}
                  className="group flex items-start gap-3.5 rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5]/60 dark:bg-[#064E3B]/20 p-4 sm:p-5 text-right transition-colors hover:border-[#2E6B3E] cursor-pointer"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] dark:border-[#047857] bg-[#FFFDF6] dark:bg-[#1E293B] text-[#2E6B3E] dark:text-[#6EE7B7] group-hover:bg-[#2E6B3E] group-hover:text-white transition-colors">
                    <UserCircle2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base sm:text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                      الملف الشخصي
                    </div>
                    <div className="mt-1 text-xs text-[#5C4B24] dark:text-[#94A3B8] leading-relaxed">
                      شاهد تقدمك وإحصاءاتك في جميع الأقسام وغيّر اسمك واسم المستخدم ومعلوماتك
                    </div>
                  </div>
                </button>
              </div>
            </section>

            {/* Separate Admin-Only Console Section (EHA-D & User Management) */}
            {authUser.role === 'admin' && (
              <section
                aria-label="الإدارة الخاصة بالمدير"
                className="rounded-2xl border border-[#D9A74A]/70 dark:border-[#6B5A32] bg-[#FFFDF6]/90 dark:bg-[#1E293B] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#334155] pb-3">
                  <div>
                    <p className="text-xs font-semibold text-[#2E6B3E] dark:text-[#6EE7B7]">
                      صلاحية المدير العام فقط
                    </p>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                      الإدارة الخاصة بالمدير (EHA-D وإدارة المستخدمين)
                    </h2>
                  </div>
                  <EhaBrandBadge variant="corner" />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveEhaDeptId(null);
                      navigateToSection('eha-d');
                    }}
                    className="group flex items-start gap-3.5 rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] p-4 sm:p-5 text-right transition-colors hover:border-[#9E7316] cursor-pointer"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] text-[#9E7316] group-hover:bg-[#9E7316] group-hover:text-white transition-colors">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-base sm:text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                        EHA-D
                      </div>
                      <div className="mt-1 text-xs text-[#6B5A32] dark:text-[#94A3B8] leading-relaxed">
                        أرشيف EHA-D وإصدار جواز EHA والبطاقة الموحدة PDF — حصري للمدير
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToSection('users')}
                    className="group flex items-start gap-3.5 rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5]/60 dark:bg-[#064E3B]/20 p-4 sm:p-5 text-right transition-colors hover:border-[#2E6B3E] cursor-pointer"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] dark:border-[#047857] bg-[#FFFDF6] dark:bg-[#1E293B] text-[#2E6B3E] dark:text-[#6EE7B7] group-hover:bg-[#2E6B3E] group-hover:text-white transition-colors">
                      <Users className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 font-display text-base sm:text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                        <span>إدارة المستخدمين والموافقات والميزات</span>
                        {pendingUsersCount > 0 && (
                          <span className="rounded-full bg-[#DC2626] px-2 py-0.5 text-[11px] font-bold text-white">
                            {pendingUsersCount} طلب جديد
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-[#5C4B24] dark:text-[#94A3B8] leading-relaxed">
                        قبول طلبات الحسابات الجديدة، تحديد صلاحية الأقسام لكل مستخدم، وإضافة أو حذف ميزات
                      </div>
                    </div>
                  </button>
                </div>
              </section>
            )}
          </>
        ) : (
          <div className="mb-6">
            <button
              type="button"
              onClick={() => navigateToSection('home')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#5C4B24] dark:text-[#E5D9AD] hover:border-[#9E7316] hover:bg-[#F7F0D4]/60 cursor-pointer"
            >
              <ArrowRight className="h-4 w-4 text-[#9E7316]" />
              <span>العودة إلى الصفحة الرئيسية</span>
            </button>
          </div>
        )}

        {/* Persistent Tool & Study Sections (Lazy-loaded, ErrorBoundary protected, stay mounted once visited) */}
        <ErrorBoundary>
          <Suspense fallback={<SectionLoadingFallback />}>
            {(visitedSections.has('flashcards') || activeSection === 'flashcards') && (
              <div className={activeSection === 'flashcards' ? 'block' : 'hidden'}>
                <FlashcardsSection importedSeed={importedFlashcardSeed} />
              </div>
            )}

            {(visitedSections.has('downloader') || activeSection === 'downloader') && (
              <div className={activeSection === 'downloader' ? 'block' : 'hidden'}>
                <VideoDownloaderSection onSendToVideoSummary={handleSendToVideoSummary} />
              </div>
            )}

            {(visitedSections.has('video-summary') || activeSection === 'video-summary') && (
              <div className={activeSection === 'video-summary' ? 'block' : 'hidden'}>
                <VideoSummarizerSection importedUrlSeed={importedVideoSummarySeed} />
              </div>
            )}

            {(visitedSections.has('cartoon') || activeSection === 'cartoon') && (
              <div className={activeSection === 'cartoon' ? 'block' : 'hidden'}>
                <CartoonStudioSection />
              </div>
            )}

            {activeSection === 'osce' && <OsceSection />}

            {isCurriculumSection(activeSection) && activeSection !== 'osce' && (
              <CurriculumStudioSection
                disciplineId={activeSection}
                initialTopicId={activeCurriculumTopicId}
                onCreateFlashcards={handleSendToFlashcards}
              />
            )}

            {(visitedSections.has('handout') || activeSection === 'handout') && (
              <div className={activeSection === 'handout' ? 'block' : 'hidden'}>
                <HandoutSummarizerSection onSendToVideo={handleSendToVideoSection} />
              </div>
            )}

            {(visitedSections.has('transcribe') || activeSection === 'transcribe') && (
              <div className={activeSection === 'transcribe' ? 'block' : 'hidden'}>
                <LectureTranscriberSection onSendToVideo={handleSendToVideoSection} />
              </div>
            )}

            {(visitedSections.has('medical') || activeSection === 'medical') && (
              <div className={activeSection === 'medical' ? 'block' : 'hidden'}>
                <MedicalSummarySection
                  onSendToVideo={handleSendToVideoSection}
                  externalPubMedSeed={medicalPubMedSeed}
                  onOpenResearch={(topic) => {
                    if (topic) {
                      setResearchExternalQuery({text: topic, token: Date.now()});
                    }
                    navigateToSection('research');
                  }}
                />
              </div>
            )}

            {(visitedSections.has('research') || activeSection === 'research') && (
              <div className={activeSection === 'research' ? 'block' : 'hidden'}>
                <LatestResearchSection
                  externalQuery={researchExternalQuery}
                  onSendToVideo={handleSendToVideoSection}
                />
              </div>
            )}

            {(visitedSections.has('ppt-studio') || activeSection === 'ppt-studio') && (
              <div className={activeSection === 'ppt-studio' ? 'block' : 'hidden'}>
                <PptStudioSection />
              </div>
            )}

            {(visitedSections.has('video') || activeSection === 'video') && (
              <div className={activeSection === 'video' ? 'block' : 'hidden'}>
                <EducationalVideoSection importedProject={importedVideoProject} />
              </div>
            )}

            {(visitedSections.has('images') || activeSection === 'images') && (
              <div className={activeSection === 'images' ? 'block' : 'hidden'}>
                <ImageGeneratorSection />
              </div>
            )}

            {(visitedSections.has('handwriting') || activeSection === 'handwriting') && (
              <div className={activeSection === 'handwriting' ? 'block' : 'hidden'}>
                <HandwritingConverterSection />
              </div>
            )}

            {(visitedSections.has('watermarker') || activeSection === 'watermarker') && (
              <div className={activeSection === 'watermarker' ? 'block' : 'hidden'}>
                <ImageWatermarkerSection currentUser={authUser} />
              </div>
            )}

            {(visitedSections.has('converter') || activeSection === 'converter') && (
              <div className={activeSection === 'converter' ? 'block' : 'hidden'}>
                <FileConverterSection />
              </div>
            )}

            {(visitedSections.has('video-to-slides') || activeSection === 'video-to-slides') && (
              <div className={activeSection === 'video-to-slides' ? 'block' : 'hidden'}>
                <FileConverterSection initialMode="video-to-slides" standaloneVideoSlides />
              </div>
            )}

            {(visitedSections.has('proofreader') || activeSection === 'proofreader') && (
              <div className={activeSection === 'proofreader' ? 'block' : 'hidden'}>
                <ProofreaderSection />
              </div>
            )}

            {(visitedSections.has('shared-lectures') || activeSection === 'shared-lectures') && (
              <div className={activeSection === 'shared-lectures' ? 'block' : 'hidden'}>
                <SharedLecturesSection currentUser={authUser} />
              </div>
            )}

            {(visitedSections.has('file-compressor') || activeSection === 'file-compressor') && (
              <div className={activeSection === 'file-compressor' ? 'block' : 'hidden'}>
                <FileCompressorSection />
              </div>
            )}

            {(visitedSections.has('study-space') || activeSection === 'study-space') && (
              <div className={activeSection === 'study-space' ? 'block' : 'hidden'}>
                <StudySpaceSection
                  currentUser={authUser}
                  initialTab={studyInitialTab}
                  isSectionVisible={activeSection === 'study-space'}
                  onReturnToMeeting={() => {
                    setStudyInitialTab('meeting');
                    navigateToSection('study-space');
                  }}
                />
              </div>
            )}

            {activeSection === 'profile' && (
              <ProfileSection
                currentUser={authUser}
                theme={theme}
                onSelectTheme={handleSelectTheme}
                fontId={fontId}
                onSelectFont={handleSelectFont}
                onNavigate={(sec) => navigateToSection(sec)}
                onUserUpdated={(updated, token) => {
                  setAuthToken(token);
                  writeCachedAuthUser(updated);
                  setAuthUser(updated);
                }}
                onLogout={handleLogout}
              />
            )}

            {activeSection === 'eha-d' && authUser.role === 'admin' && (
              <EhaDSection
                currentUser={authUser}
                initialDepartmentId={activeEhaDeptId}
              />
            )}

            {activeSection === 'users' && authUser.role === 'admin' && (
              <UserManagementSection
                currentUser={authUser}
                pendingUsersCount={pendingUsersCount}
                onPendingChanged={() => void refreshPendingCount(authUser.role)}
                onFeaturesChanged={() => void refreshFeatures()}
                onSiteSettingsChanged={() => void refreshSiteSettings()}
              />
            )}
          </Suspense>
        </ErrorBoundary>

        {(visitedSections.has('voiceover') || activeSection === 'voiceover') && (
          <div className={activeSection === 'voiceover' ? 'block' : 'hidden'}>
          <>
            <section
              id="studio"
              className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#334155] pb-7"
            >
              <div>
                <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                  EHA · قسم التعليق الصوتي متعدد اللغات واللهجات · ولد وبنية وطفل وعجوز
                </p>
                <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#F8FAFC] [text-wrap:balance]">
                  سجّل تعليقك الصوتي باللغة واللهجة التي تختارها
                </h2>
                <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-[#5C4B24] dark:text-[#CBD5E1]">
                  حدّد لغة التعليق الصوتي (العربية، الإنجليزية، الفرنسية، الإسبانية،
                  التركية، الألمانية)، واختر اللهجة العراقية أو المصرية أو الفصحى،
                  وصوت ولد أو بنية أو طفل صغير أو رجل/امرأة كبيرة في السن، ثم حمّل الملف بصيغة WAV أو MP3 أو MP4.
                </p>
              </div>
              <EhaBrandBadge variant="corner" />
            </section>

            <div className="mt-6">
              <ZeroStorageBar
                autoClearOnDownload={autoClearVoice}
                onToggleAutoClear={setAutoClearVoice}
                onClearNow={() =>
                  clearVoiceMemory('تم مسح جميع المقاطع الصوتية المؤقتة وإفراغ المساحة.')
                }
                hasData={takes.length > 0}
              />
              {voiceClearedNotice && (
                <div className="mt-3 rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 p-3 text-xs sm:text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">
                  {voiceClearedNotice}
                </div>
              )}
            </div>

            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              {/* Script Editor & Mastering Player (7 columns) */}
              <div className="space-y-6 lg:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1]">
                      نماذج سريعة للبدء
                    </span>
                    <span className="text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                      اضغط على أي نموذج لتجربته فوراً
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {SCRIPT_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleApplyTemplate(tpl.id)}
                        className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#5C4B24] dark:text-[#E5D9AD] transition-colors hover:border-[#9E7316] hover:text-[#8A6212] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#334155] pb-3.5">
                    <label
                      htmlFor="voiceover-script"
                      className="text-sm font-semibold text-[#241C0B] dark:text-[#F8FAFC]"
                    >
                      نص التعليق الصوتي
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRewriteLanguage}
                        disabled={
                          isRewriting || isGenerating || !scriptText.trim()
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-[#8A6212] dark:text-[#FBBF24] transition-colors hover:bg-[#F7F0D4] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                      >
                        <Wand2
                          className={`h-3.5 w-3.5 ${
                            isRewriting ? 'animate-spin' : ''
                          }`}
                        />
                        <span>
                          {isRewriting
                            ? 'جاري الصياغة...'
                            : selectedLanguage === 'ar'
                            ? selectedDialect === 'iraqi'
                              ? 'صياغة باللهجة العراقية'
                              : selectedDialect === 'egyptian'
                              ? 'صياغة باللهجة المصرية'
                              : 'صياغة بالعربية الفصحى'
                            : `ترجمة وصياغة بـ ${selectedLanguageObj.label}`}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setScriptText('');
                          setRewriteNote(null);
                          setErrorMessage(null);
                        }}
                        disabled={!scriptText}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-[#6B5A32] dark:text-[#94A3B8] transition-colors hover:text-[#241C0B] dark:hover:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        <Eraser className="h-3.5 w-3.5" />
                        <span>مسح</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    id="voiceover-script"
                    rows={8}
                    maxLength={3500}
                    dir={selectedLanguage === 'ar' ? 'rtl' : 'ltr'}
                    value={scriptText}
                    onChange={(e) => {
                      setScriptText(e.target.value);
                      if (rewriteNote) setRewriteNote(null);
                    }}
                    placeholder="أضف النص الذي تريد تحويله إلى تعليق صوتي هنا..."
                    className={`mt-4 w-full resize-y bg-transparent text-base leading-[1.85] text-[#241C0B] dark:text-[#F8FAFC] placeholder:text-[#9C8854] focus:outline-none ${
                      selectedLanguage === 'ar' ? 'text-right' : 'text-left'
                    }`}
                  />

                  {rewriteNote && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#2E6B3E] dark:text-[#6EE7B7]">
                      <Check className="h-3.5 w-3.5" />
                      <span>{rewriteNote}</span>
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5D9AD] dark:border-[#334155] pt-3.5 text-xs text-[#6B5A32] dark:text-[#94A3B8] tabular-nums">
                    <div className="flex items-center gap-2">
                      <span>{scriptText.length} / ٣٥٠٠ حرف</span>
                      <span aria-hidden="true">·</span>
                      <span>{wordCount} كلمة</span>
                    </div>
                    <span>المدة التقديرية: ~{estSeconds} ثانية</span>
                  </div>
                </div>

                <AudioPlayerDeck
                  activeTake={activeTake}
                  isGenerating={isGenerating}
                  errorMessage={errorMessage}
                  exportingKey={exportingKey}
                  onExportTake={handleExportTake}
                />
              </div>

              {/* Voice & Language Configuration Panel (5 columns) */}
              <aside className="space-y-6 lg:col-span-5">
                <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-5">
                  {/* 1. Language Selection */}
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                      ١. اختر لغة التعليق الصوتي
                    </h2>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {LANGUAGES.map((lang) => {
                        const isSelected = lang.id === selectedLanguage;
                        return (
                          <button
                            key={lang.id}
                            type="button"
                            onClick={() => setSelectedLanguage(lang.id)}
                            className={`rounded-lg border px-3 py-2.5 text-right transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#9E7316] bg-[#F7F0D4] dark:bg-[#3A301A] text-[#7D5A0E] dark:text-[#FDE68A] font-semibold'
                                : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1] hover:bg-[#F7F0D4]/50'
                            }`}
                          >
                            <div className="text-xs sm:text-sm">
                              {lang.label}
                            </div>
                            <div className="text-[11px] text-[#6B5A32] dark:text-[#94A3B8] truncate">
                              {lang.nativeName}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dialect Selection when Arabic is chosen */}
                  {selectedLanguage === 'ar' && (
                    <div className="border-t border-[#E5D9AD] dark:border-[#334155] pt-5">
                      <h2 className="font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                        ٢. اللهجة العربية
                      </h2>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {DIALECTS.map((d) => {
                          const isSelected = d.id === selectedDialect;
                          return (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => setSelectedDialect(d.id)}
                              className={`rounded-lg border p-2.5 text-center transition-colors cursor-pointer ${
                                isSelected
                                  ? 'border-[#9E7316] bg-[#F7F0D4] dark:bg-[#3A301A] text-[#7D5A0E] dark:text-[#FDE68A] font-semibold'
                                  : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
                              }`}
                            >
                              <div className="text-xs sm:text-sm">
                                {d.label
                                  .replace('اللهجة ', '')
                                  .replace('العربية ', '')}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Gender Selection */}
                  <div className="border-t border-[#E5D9AD] dark:border-[#334155] pt-5">
                    <h2 className="font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                      {selectedLanguage === 'ar' ? '٣.' : '٢.'} صوت القارئ (ولد / بنية / طفل / عجوز)
                    </h2>
                    <div
                      role="tablist"
                      aria-label="فئة صوت القارئ"
                      className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-lg bg-[#FCF8E8] dark:bg-[#0F172A] p-1.5 border border-[#E5D9AD] dark:border-[#475569]"
                    >
                      {GENDERS.map((g) => {
                        const isSelected = g.id === selectedGender;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            onClick={() => handleGenderChange(g.id)}
                            className={`rounded-md px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer text-center leading-snug ${
                              isSelected
                                ? 'bg-[#9E7316] text-white shadow-xs'
                                : 'text-[#5C4B24] dark:text-[#CBD5E1] hover:text-[#241C0B]'
                            }`}
                          >
                            {g.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Voice Persona */}
                  <div className="border-t border-[#E5D9AD] dark:border-[#334155] pt-5">
                    <h2 className="font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                      {selectedLanguage === 'ar' ? '٤.' : '٣.'} الشخصية الصوتية
                    </h2>
                    <div className="mt-3 space-y-2">
                      {genderPersonas.map((voice) => {
                        const isSelected = voice.id === selectedVoice.id;
                        return (
                          <button
                            key={voice.id}
                            type="button"
                            onClick={() => setSelectedVoiceId(voice.id)}
                            className={`w-full rounded-lg border p-3.5 text-right transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#9E7316] bg-[#F7F0D4]/70 dark:bg-[#3A301A]'
                                : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] hover:bg-[#F7F0D4]/40'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-sm text-[#241C0B] dark:text-[#F8FAFC]">
                                {voice.title}
                              </span>
                              <span className="text-xs text-[#6B5A32] dark:text-[#94A3B8] whitespace-nowrap shrink-0">
                                {voice.recommendedFor}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#5C4B24] dark:text-[#CBD5E1]">
                              {voice.subtitle}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Delivery Style */}
                  <div className="border-t border-[#E5D9AD] dark:border-[#334155] pt-5">
                    <h2 className="font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                      {selectedLanguage === 'ar' ? '٥.' : '٤.'} أسلوب الإلقاء
                    </h2>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {DELIVERY_STYLES.map((style) => {
                        const isSelected = style.id === selectedStyleId;
                        return (
                          <button
                            key={style.id}
                            type="button"
                            onClick={() => setSelectedStyleId(style.id)}
                            className={`rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'border-[#9E7316] bg-[#9E7316] text-white'
                                : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1] hover:bg-[#F7F0D4]'
                            }`}
                          >
                            {style.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-[#E5D9AD] dark:border-[#334155] pt-5">
                    <button
                      type="button"
                      onClick={handleGenerateVoiceover}
                      disabled={isGenerating || !scriptText.trim()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-5 py-3.5 text-sm sm:text-base font-semibold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isGenerating ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          <span>جاري توليد التعليق الصوتي...</span>
                        </>
                      ) : (
                        <>
                          <Mic className="h-4 w-4" />
                          <span>توليد التعليق الصوتي الآن</span>
                        </>
                      )}
                    </button>
                    <p className="mt-2.5 text-center text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                      متاح للتحميل بصيغ WAV و MP3 و MP4.
                    </p>
                  </div>
                </div>
              </aside>
            </div>

            {/* Session Takes History */}
            <section
              id="takes-history"
              className="mt-14 border-t border-[#E5D9AD] dark:border-[#334155] pt-10"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                    التسجيلات المولّدة في هذه الجلسة
                  </h2>
                  <p className="mt-1 text-sm text-[#6B5A32] dark:text-[#94A3B8]">
                    استمع لكل تسجيل وحمّله بصيغة WAV أو MP3 أو MP4.
                  </p>
                </div>
                <span className="text-xs font-medium text-[#5C4B24] dark:text-[#94A3B8] tabular-nums">
                  {takes.length} تسجيل
                </span>
              </div>

              {takes.length === 0 ? (
                <div className="mt-5 rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-8 text-center">
                  <p className="text-sm font-medium text-[#5C4B24] dark:text-[#CBD5E1]">
                    لم تقم بتوليد أي تسجيل بعد.
                  </p>
                </div>
              ) : (
                <div className="mt-5 overflow-x-auto rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B]">
                  <table className="w-full text-right text-sm">
                    <thead className="border-b border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1]">
                      <tr>
                        <th className="px-4 py-3">المقطع</th>
                        <th className="px-4 py-3">اللغة والصوت</th>
                        <th className="px-4 py-3">الإلقاء</th>
                        <th className="px-4 py-3">الوقت</th>
                        <th className="px-4 py-3">تشغيل وتحميل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5D9AD] dark:divide-[#3A301A]">
                      {takes.map((take) => {
                        const isCurrent = take.id === activeTakeId;
                        return (
                          <tr
                            key={take.id}
                            className={
                              isCurrent
                                ? 'bg-[#F7F0D4]/60 dark:bg-[#334155]'
                                : 'hover:bg-[#FCF8E8] dark:hover:bg-[#161209]/60'
                            }
                          >
                            <td className="px-4 py-3 font-medium text-[#241C0B] dark:text-[#F8FAFC] max-w-xs truncate">
                              {take.title}
                            </td>
                            <td className="px-4 py-3 text-[#5C4B24] dark:text-[#CBD5E1] whitespace-nowrap">
                              {take.dialectLabel} · {take.genderLabel} ·{' '}
                              {take.voiceTitle}
                            </td>
                            <td className="px-4 py-3 text-[#5C4B24] dark:text-[#CBD5E1] whitespace-nowrap">
                              {take.styleLabel}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-[#6B5A32] dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                              {take.createdAt}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setActiveTakeId(take.id)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2.5 py-1 text-xs font-medium text-[#8A6212] dark:text-[#FBBF24] hover:bg-[#F7F0D4] cursor-pointer"
                                >
                                  <Play className="h-3 w-3" />
                                  <span>
                                    {isCurrent ? 'قيد العرض' : 'استماع'}
                                  </span>
                                </button>

                                {(
                                  ['wav', 'mp3', 'mp4'] as ExportFormat[]
                                ).map((fmt) => {
                                  const isExporting =
                                    exportingKey === `${take.id}-${fmt}`;
                                  return (
                                    <button
                                      key={fmt}
                                      type="button"
                                      disabled={Boolean(exportingKey)}
                                      onClick={() =>
                                        handleExportTake(take, fmt)
                                      }
                                      className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2 py-1 text-xs font-medium text-[#5C4B24] dark:text-[#E5D9AD] hover:bg-[#F7F0D4] disabled:opacity-50 cursor-pointer"
                                    >
                                      {isExporting ? (
                                        <RefreshCw className="h-3 w-3 animate-spin" />
                                      ) : (
                                        <Download className="h-3 w-3" />
                                      )}
                                      <span>{fmt.toUpperCase()}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-8">
                <ToolHistoryDrawer<{
                  scriptText?: string;
                  selectedLanguage?: LanguageId;
                  selectedDialect?: DialectId;
                  selectedGender?: GenderId;
                  selectedVoiceId?: string;
                  selectedStyleId?: string;
                  take?: {
                    title: string;
                    dialectLabel: string;
                    genderLabel: string;
                    voiceTitle: string;
                    styleLabel: string;
                    audioBase64: string;
                    mimeType: string;
                    createdAt: string;
                    durationSec: number;
                  };
                }>
                  toolKey="voiceover"
                  title="سجل التعليقات الصوتية المحفوظة"
                  refreshTrigger={voiceHistoryRefresh}
                  onRestore={(job) => {
                    const r = job.resultData;
                    if (!r) return;
                    if (r.scriptText) setScriptText(r.scriptText);
                    if (r.selectedLanguage) setSelectedLanguage(r.selectedLanguage);
                    if (r.selectedDialect) setSelectedDialect(r.selectedDialect);
                    if (r.selectedGender) setSelectedGender(r.selectedGender);
                    if (r.selectedVoiceId) setSelectedVoiceId(r.selectedVoiceId);
                    if (r.selectedStyleId) setSelectedStyleId(r.selectedStyleId);
                    if (r.take?.audioBase64) {
                      const audioUrl = base64ToBlobUrl(
                        r.take.audioBase64,
                        r.take.mimeType || 'audio/wav'
                      );
                      createdUrlsRef.current.push(audioUrl);
                      const restored: GeneratedTake = {
                        id: `${job.id}-${Date.now()}`,
                        title: r.take.title || job.title,
                        dialectLabel: r.take.dialectLabel || '',
                        genderLabel: r.take.genderLabel || '',
                        voiceTitle: r.take.voiceTitle || '',
                        styleLabel: r.take.styleLabel || '',
                        audioUrl,
                        audioBase64: r.take.audioBase64,
                        mimeType: r.take.mimeType || 'audio/wav',
                        createdAt: r.take.createdAt || '',
                        durationSec: r.take.durationSec || 5,
                      };
                      setTakes((prev) => [restored, ...prev]);
                      setActiveTakeId(restored.id);
                    }
                  }}
                />
              </div>
            </section>
          </>
          </div>
        )}
      </main>
    </div>
    </ErrorBoundary>
  );
}
