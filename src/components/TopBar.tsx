import {useEffect, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  AudioLines,
  Award,
  Baby,
  Building2,
  ChevronDown,
  Clapperboard,
  Download,
  FileUp,
  Film,
  FolderOpen,
  Globe2,
  ImagePlus,
  Languages,
  Layers,
  LogOut,
  Mic,
  Palette,
  PenTool,
  Pill,
  Presentation,
  Scissors,
  Search,
  Settings,
  SpellCheck,
  Stethoscope,
  UserCircle2,
  Users,
  Video,
  Activity,
  HeartPulse,
  Bell,
  Archive,
} from 'lucide-react';
import {AuthUser} from './AuthGate';
import {EhaBrandBadge} from './EhaBrandBadge';
import {PWAInstallButton} from './PWAInstallButton';

export type EhaTheme = 'mozi' | 'pistachio' | 'white' | 'dark';

export type EhaFontId =
  | 'cairo'
  | 'tajawal'
  | 'almarai'
  | 'ibm'
  | 'readex'
  | 'amiri'
  | 'changa';

export const FONT_OPTIONS: {
  id: EhaFontId;
  label: string;
  bodyFamily: string;
  displayFamily: string;
}[] = [
  {
    id: 'cairo',
    label: 'Cairo (افتراضي)',
    bodyFamily: '"Cairo", "Amiri", system-ui, sans-serif',
    displayFamily: '"Amiri", "Cairo", Georgia, serif',
  },
  {
    id: 'tajawal',
    label: 'Tajawal',
    bodyFamily: '"Tajawal", system-ui, sans-serif',
    displayFamily: '"Tajawal", "Cairo", sans-serif',
  },
  {
    id: 'almarai',
    label: 'Almarai',
    bodyFamily: '"Almarai", system-ui, sans-serif',
    displayFamily: '"Almarai", "Cairo", sans-serif',
  },
  {
    id: 'ibm',
    label: 'IBM Plex Sans Arabic',
    bodyFamily: '"IBM Plex Sans Arabic", system-ui, sans-serif',
    displayFamily: '"IBM Plex Sans Arabic", "Cairo", sans-serif',
  },
  {
    id: 'readex',
    label: 'Readex Pro',
    bodyFamily: '"Readex Pro", system-ui, sans-serif',
    displayFamily: '"Readex Pro", "Cairo", sans-serif',
  },
  {
    id: 'amiri',
    label: 'Amiri (كلاسيكي)',
    bodyFamily: '"Amiri", "Cairo", Georgia, serif',
    displayFamily: '"Amiri", Georgia, serif',
  },
  {
    id: 'changa',
    label: 'Changa',
    bodyFamily: '"Changa", system-ui, sans-serif',
    displayFamily: '"Changa", "Cairo", sans-serif',
  },
];

export type SectionId =
  | 'home'
  | 'voiceover'
  | 'handout'
  | 'transcribe'
  | 'medical'
  | 'video'
  | 'images'
  | 'handwriting'
  | 'cartoon'
  | 'flashcards'
  | 'downloader'
  | 'video-summary'
  | 'converter'
  | 'proofreader'
  | 'osce'
  | 'watermarker'
  | 'pharmacology'
  | 'english'
  | 'obgyn'
  | 'medicine'
  | 'surgery'
  | 'pediatrics'
  | 'ecg'
  | 'study-space'
  | 'profile'
  | 'eha-d'
  | 'shared-lectures'
  | 'file-compressor'
  | 'video-to-slides'
  | 'ppt-studio'
  | 'research'
  | 'users';

export interface CustomFeatureItem {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  description: string;
  sectionUrl: string;
  iconName: string;
}

interface TopBarProps {
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  onOpenSearch: () => void;
  theme: EhaTheme;
  onSelectTheme: (theme: EhaTheme) => void;
  fontId?: EhaFontId;
  onSelectFont?: (fontId: EhaFontId) => void;
  currentUser: AuthUser;
  pendingUsersCount?: number;
  onRefreshPending?: () => void;
  customFeatures?: CustomFeatureItem[];
  disabledBuiltInSections?: string[];
  onLogout: () => void;
}

const MEDICAL_ITEMS: {id: SectionId; label: string; icon: typeof Award}[] = [
  {id: 'osce', label: 'OSCE', icon: Award},
  {id: 'pharmacology', label: 'Pharmacology', icon: Pill},
  {id: 'english', label: 'English', icon: Languages},
  {id: 'ecg', label: 'ECG', icon: Activity},
  {id: 'obgyn', label: 'Obstetrics & Gynecology', icon: HeartPulse},
  {id: 'medicine', label: 'Internal Medicine', icon: Stethoscope},
  {id: 'surgery', label: 'General Surgery', icon: Scissors},
  {id: 'pediatrics', label: 'Pediatrics', icon: Baby},
];

const PRODUCTIVITY_ITEMS: {id: SectionId; label: string; icon: typeof Mic}[] = [
  {id: 'voiceover', label: 'التعليق الصوتي', icon: Mic},
  {id: 'handout', label: 'تلخيص الملازم', icon: FileUp},
  {id: 'transcribe', label: 'تفريغ المحاضرات', icon: AudioLines},
  {id: 'medical', label: 'الملخصات الطبية', icon: Stethoscope},
  {id: 'research', label: 'أحدث الأبحاث (PubMed)', icon: Globe2},
  {id: 'video', label: 'الفيديو التعليمي', icon: Film},
  {id: 'cartoon', label: 'أفلام الكارتون التعليمية', icon: Clapperboard},
  {id: 'images', label: 'توليد الصور الإبداعية', icon: ImagePlus},
  {id: 'handwriting', label: 'تحويل الكتابة اليدوية', icon: PenTool},
  {id: 'flashcards', label: 'فلاش كارد', icon: Layers},
  {id: 'watermarker', label: 'الكتابة على الصور', icon: PenTool},
  {id: 'downloader', label: 'تنزيل الفيديو والصور', icon: Download},
  {id: 'video-summary', label: 'تلخيص الفيديو الطويل', icon: Video},
  {id: 'converter', label: 'تحويل صيغ الملفات', icon: ArrowLeftRight},
  {id: 'video-to-slides', label: 'تحويل الفيديو إلى سلايدات', icon: Presentation},
  {id: 'ppt-studio', label: 'مولد العروض التقديمية PPT', icon: Presentation},
  {id: 'proofreader', label: 'التدقيق الإملائي والتحريك', icon: SpellCheck},
  {id: 'shared-lectures', label: 'مكتبة المحاضرات المشتركة', icon: FolderOpen},
  {id: 'file-compressor', label: 'ضغط الملفات الذكي', icon: Archive},
];

const THEME_OPTIONS: {
  id: EhaTheme;
  label: string;
  swatch: string;
  border: string;
}[] = [
  {id: 'mozi', label: 'موزي', swatch: '#FCF8E8', border: '#9E7316'},
  {id: 'pistachio', label: 'فستقي', swatch: '#F2F9EA', border: '#4D7C0F'},
  {id: 'white', label: 'أبيض', swatch: '#FFFFFF', border: '#1D4ED8'},
  {id: 'dark', label: 'الوضع الليلي', swatch: '#0F172A', border: '#FBBF24'},
];

export function TopBar({
  activeSection,
  onSelectSection,
  onOpenSearch,
  theme,
  onSelectTheme,
  fontId = 'cairo',
  onSelectFont,
  currentUser,
  pendingUsersCount = 0,
  onRefreshPending,
  customFeatures = [],
  disabledBuiltInSections = [],
  onLogout,
}: TopBarProps) {
  const [openMenu, setOpenMenu] = useState<
    'medical' | 'tools' | 'admin' | 'theme' | 'notifications' | null
  >(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const isAllowed = (id: string) => {
    if (currentUser.role === 'admin') return true;
    if (disabledBuiltInSections.includes(id)) return false;
    const list = currentUser.allowedSections;
    if (!list || list.length === 0) return true;
    return list.includes(id);
  };

  const visibleMedical = MEDICAL_ITEMS.filter((i) => isAllowed(i.id));
  const visibleProductivity = PRODUCTIVITY_ITEMS.filter((i) => isAllowed(i.id));
  const showStudySpace = isAllowed('study-space');
  const visibleCustomFeatures = customFeatures.filter((f) => isAllowed(f.slug));

  const isMedicalActive = visibleMedical.some((i) => i.id === activeSection);
  const isToolsActive = visibleProductivity.some((i) => i.id === activeSection);
  const isAdminActive = activeSection === 'eha-d' || activeSection === 'users';

  const selectAndClose = (sec: SectionId) => {
    setOpenMenu(null);
    onSelectSection(sec);
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6]/95 dark:bg-[#1E293B]/95 backdrop-blur-sm"
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            if (activeSection === 'home') {
              window.scrollTo({top: 0, behavior: 'smooth'});
            } else {
              selectAndClose('home');
            }
          }}
          aria-label="العودة إلى الرئيسية - EHA"
          className="shrink-0"
        >
          <EhaBrandBadge variant="inline" />
        </a>

        {/* Primary Desktop Navigation */}
        <nav
          aria-label="أقسام EHA"
          className="hidden xl:flex items-center gap-3 text-xs sm:text-[13px] font-semibold text-[#5C4B24] dark:text-[#CBD5E1]"
        >
          <button
            type="button"
            onClick={() => selectAndClose('home')}
            className={`px-2 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'home'
                ? 'bg-[#F7F0D4] dark:bg-[#334155] text-[#8A6212] dark:text-[#FBBF24]'
                : 'hover:text-[#241C0B] dark:hover:text-[#FAF3DC]'
            }`}
          >
            الرئيسية
          </button>

          {/* المناهج الطبية Dropdown */}
          {visibleMedical.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'medical' ? null : 'medical'))}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isMedicalActive
                    ? 'bg-[#F7F0D4] dark:bg-[#334155] text-[#8A6212] dark:text-[#FBBF24]'
                    : 'hover:text-[#241C0B] dark:hover:text-[#FAF3DC]'
                }`}
              >
                <span>المناهج الطبية</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'medical' && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E293B] p-2 shadow-xl z-50">
                  {visibleMedical.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectAndClose(item.id)}
                        dir="ltr"
                        className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#9E7316] text-white'
                            : 'text-[#5C4B24] dark:text-[#CBD5E1] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#334155]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* أدوات الإنتاج والتلخيص Dropdown */}
          {(visibleProductivity.length > 0 || visibleCustomFeatures.length > 0) && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'tools' ? null : 'tools'))}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isToolsActive
                    ? 'bg-[#F7F0D4] dark:bg-[#334155] text-[#8A6212] dark:text-[#FBBF24]'
                    : 'hover:text-[#241C0B] dark:hover:text-[#FAF3DC]'
                }`}
              >
                <span>أدوات الإنتاج والتلخيص</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'tools' && (
                <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E293B] p-2 shadow-xl z-50 max-h-[75vh] overflow-y-auto">
                  {visibleProductivity.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectAndClose(item.id)}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-right text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#9E7316] text-white'
                            : 'text-[#5C4B24] dark:text-[#CBD5E1] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#334155]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                  {visibleCustomFeatures.length > 0 && (
                    <div className="mt-1.5 border-t border-[#E5D9AD] dark:border-[#334155] pt-1.5">
                      {visibleCustomFeatures.map((feat) => (
                        <a
                          key={feat.id}
                          href={feat.sectionUrl}
                          onClick={() => setOpenMenu(null)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-right text-xs font-semibold text-[#7D5A0E] dark:text-[#FBBF24] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#334155]"
                        >
                          <Award className="h-4 w-4 shrink-0" />
                          <span>{feat.titleAr}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {showStudySpace && (
            <button
              type="button"
              onClick={() => selectAndClose('study-space')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'study-space'
                  ? 'bg-[#F7F0D4] dark:bg-[#334155] text-[#8A6212] dark:text-[#FBBF24]'
                  : 'hover:text-[#241C0B] dark:hover:text-[#FAF3DC]'
              }`}
            >
              المساحة الدراسية
            </button>
          )}

          {/* الإدارة الخاصة بالمدير Dropdown */}
          {currentUser.role === 'admin' && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'admin' ? null : 'admin'))}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isAdminActive
                    ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/40 text-[#2E6B3E] dark:text-[#6EE7B7]'
                    : 'text-[#2E6B3E] dark:text-[#6EE7B7] hover:bg-[#ECFDF5]/60'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>الإدارة الخاصة بالمدير</span>
                {pendingUsersCount > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                    {pendingUsersCount}
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'admin' && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E293B] p-2 shadow-xl z-50">
                  <button
                    type="button"
                    onClick={() => selectAndClose('eha-d')}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-right text-xs font-semibold cursor-pointer ${
                      activeSection === 'eha-d'
                        ? 'bg-[#9E7316] text-white'
                        : 'text-[#5C4B24] dark:text-[#CBD5E1] hover:bg-[#F7F0D4]/60'
                    }`}
                  >
                    <Building2 className="h-4 w-4 shrink-0" />
                    <span>EHA-D</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectAndClose('users')}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-right text-xs font-semibold cursor-pointer ${
                      activeSection === 'users'
                        ? 'bg-[#2E6B3E] text-white'
                        : 'text-[#2E6B3E] dark:text-[#6EE7B7] hover:bg-[#ECFDF5]/60'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Users className="h-4 w-4 shrink-0" />
                      <span>إدارة المستخدمين والميزات</span>
                    </span>
                    {pendingUsersCount > 0 && (
                      <span className="rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {pendingUsersCount} طلب
                      </span>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => selectAndClose('profile')}
            className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'profile'
                ? 'bg-[#F7F0D4] dark:bg-[#334155] text-[#8A6212] dark:text-[#FBBF24]'
                : 'hover:text-[#241C0B] dark:hover:text-[#FAF3DC]'
            }`}
          >
            الملف الشخصي
          </button>
        </nav>

        {/* Right Controls: Install, Search, Theme Switcher, Profile/Username, Settings, Logout */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onOpenSearch();
            }}
            title="بحث داخل الموقع (Ctrl+K)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#F8FAFC] hover:border-[#9E7316] cursor-pointer whitespace-nowrap"
          >
            <Search className="h-3.5 w-3.5 text-[#9E7316]" />
            <span className="hidden sm:inline">بحث</span>
          </button>

          {/* مركز الإشعارات بالشريط العلوي مع تنبيه باللون الأحمر */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setOpenMenu((m) => {
                  const next = m === 'notifications' ? null : 'notifications';
                  if (next === 'notifications') onRefreshPending?.();
                  return next;
                });
              }}
              title="الإشعارات والتنبيهات"
              aria-label="الإشعارات"
              className={`relative inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                pendingUsersCount > 0
                  ? 'border-[#DC2626] bg-[#FEF2F2] dark:bg-[#7F1D1D]/50 text-[#DC2626] animate-pulse shadow-sm'
                  : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#6B5A32] dark:text-[#CBD5E1] hover:border-[#DC2626] hover:text-[#DC2626]'
              }`}
            >
              <Bell className={`h-3.5 w-3.5 ${pendingUsersCount > 0 ? 'text-[#DC2626]' : 'text-[#DC2626]'}`} />
              <span className="hidden sm:inline">الإشعارات</span>
              {pendingUsersCount > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white shadow">
                  {pendingUsersCount}
                </span>
              )}
            </button>
            {openMenu === 'notifications' && (
              <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-80 sm:w-96 rounded-2xl border-2 border-[#DC2626] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 shadow-2xl z-50 space-y-3 text-right">
                <div className="flex items-center justify-between gap-2 border-b border-[#DC2626]/20 pb-2.5">
                  <div className="flex items-center gap-2 font-display text-sm sm:text-base font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#DC2626] text-white">
                      <Bell className="h-4 w-4" />
                    </div>
                    <span>مركز الإشعارات والتنبيهات</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {onRefreshPending && (
                      <button
                        type="button"
                        onClick={onRefreshPending}
                        className="rounded-lg border border-[#DC2626]/30 px-2 py-0.5 text-[10px] font-bold text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        تحديث
                      </button>
                    )}
                    {pendingUsersCount > 0 ? (
                      <span className="rounded-full bg-[#DC2626] px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
                        {pendingUsersCount} تنبيه جديد
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-[#6B5A32] dark:text-[#94A3B8]">
                        الكل مقروء
                      </span>
                    )}
                  </div>
                </div>

                {pendingUsersCount > 0 ? (
                  <div className="space-y-2">
                    <div className="rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] dark:bg-[#450A0A]/50 p-3 space-y-1.5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-[#DC2626] animate-ping" />
                          طلب تسجيل حساب جديد
                        </span>
                        <span className="text-[10px] font-mono text-[#DC2626] font-bold">الآن</span>
                      </div>
                      <p className="text-xs text-[#7F1D1D] dark:text-[#FCA5A5]/90 leading-relaxed">
                        يوجد <strong className="font-bold text-[#DC2626]">{pendingUsersCount}</strong> مستخدم بانتظار موافقة المدير للدخول للمنصة.
                      </p>
                      {currentUser.role === 'admin' ? (
                        <button
                          type="button"
                          onClick={() => selectAndClose('users')}
                          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] py-2 text-xs font-bold text-white transition-colors cursor-pointer shadow"
                        >
                          مراجعة وقبول الطلبات الآن
                        </button>
                      ) : (
                        <p className="text-[11px] text-[#991B1B] dark:text-[#FCA5A5] mt-1 font-semibold">
                          طلبك قيد المراجعة لدى المدير العام.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="py-6 text-center space-y-2">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#DC2626]/10 text-[#DC2626]">
                      <Bell className="h-5 w-5" />
                    </div>
                    <p className="text-xs font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                      لا توجد إشعارات جديدة حالياً
                    </p>
                    <p className="text-[11px] text-[#6B5A32] dark:text-[#94A3B8] max-w-xs mx-auto">
                      جميع الإشعارات وطلبات التسجيل والتحديثات تظهر هنا فوراً باللون الأحمر مع التنبيه الصوتي.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4-Color Theme Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'theme' ? null : 'theme'))}
              title="لون الصفحة والمظهر"
              aria-label="تغيير لون الصفحة"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1.5 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer whitespace-nowrap"
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {THEME_OPTIONS.find((t) => t.id === theme)?.label || 'المظهر'}
              </span>
            </button>
            {openMenu === 'theme' && (
              <div className="absolute left-0 top-full mt-2 w-56 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E293B] p-2 shadow-xl z-50 space-y-1">
                <div className="px-2.5 py-1 text-[11px] font-bold text-[#6B5A32] dark:text-[#C5B488]">
                  لون الصفحة
                </div>
                {THEME_OPTIONS.map((opt) => {
                  const selected = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onSelectTheme(opt.id);
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold cursor-pointer ${
                        selected
                          ? 'bg-[#9E7316] text-white'
                          : 'text-[#241C0B] dark:text-[#F8FAFC] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#334155]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 rounded-full border"
                          style={{backgroundColor: opt.swatch, borderColor: opt.border}}
                        />
                        <span>{opt.label}</span>
                      </span>
                      {selected && <span className="text-[10px]">✓</span>}
                    </button>
                  );
                })}
                <div className="border-t border-[#E5D9AD] dark:border-[#334155] pt-1.5 mt-1.5 space-y-1">
                  <div className="px-2.5 py-0.5 text-[11px] font-bold text-[#6B5A32] dark:text-[#C5B488]">
                    نوع الخط في المنصة
                  </div>
                  {onSelectFont && (
                    <div className="grid grid-cols-1 gap-1 max-h-40 overflow-y-auto px-1">
                      {FONT_OPTIONS.map((f) => {
                        const selected = fontId === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => onSelectFont(f.id)}
                            style={{fontFamily: f.bodyFamily}}
                            className={`flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                              selected
                                ? 'bg-[#9E7316] text-white'
                                : 'text-[#241C0B] dark:text-[#F8FAFC] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#334155]'
                            }`}
                          >
                            <span>{f.label}</span>
                            {selected && <span className="text-[10px]">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => selectAndClose('profile')}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] hover:bg-[#F7F0D4]/60 cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#9E7316]" />
                    <span>إعدادات الملف الشخصي</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => selectAndClose('profile')}
            title="الملف الشخصي"
            className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2.5 py-1.5 text-xs font-semibold text-[#241C0B] dark:text-[#F8FAFC] hover:border-[#9E7316] cursor-pointer"
          >
            {currentUser.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                className="h-4 w-4 rounded-full object-cover shrink-0"
              />
            ) : (
              <UserCircle2 className="h-3.5 w-3.5 text-[#9E7316]" />
            )}
            <span className="max-w-[130px] truncate">{currentUser.name}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            title="تسجيل الخروج"
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1.5 text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] hover:border-[#991B1B] cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">تسجيل الخروج</span>
          </button>
        </div>
      </div>

      {/* Tablet & Mobile Clean Scrollable Bar */}
      <div className="border-t border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#161209] xl:hidden">
        <div className="mx-auto flex max-w-[1440px] items-center gap-1.5 overflow-x-auto px-3 py-2">
          <button
            type="button"
            onClick={() => selectAndClose('home')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'home'
                ? 'bg-[#9E7316] text-white'
                : 'bg-[#FFFDF6] dark:bg-[#1E293B] text-[#5C4B24] dark:text-[#CBD5E1] border border-[#E5D9AD] dark:border-[#4B3E22]'
            }`}
          >
            الرئيسية
          </button>
          {visibleMedical.length > 0 && (
            <button
              type="button"
              onClick={() => selectAndClose(visibleMedical[0].id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                isMedicalActive
                  ? 'bg-[#9E7316] text-white'
                  : 'bg-[#FFFDF6] dark:bg-[#1E293B] text-[#5C4B24] dark:text-[#CBD5E1] border border-[#E5D9AD] dark:border-[#4B3E22]'
              }`}
            >
              المناهج الطبية
            </button>
          )}
          {visibleProductivity.length > 0 && (
            <button
              type="button"
              onClick={() => selectAndClose(visibleProductivity[0].id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                isToolsActive
                  ? 'bg-[#9E7316] text-white'
                  : 'bg-[#FFFDF6] dark:bg-[#1E293B] text-[#5C4B24] dark:text-[#CBD5E1] border border-[#E5D9AD] dark:border-[#4B3E22]'
              }`}
            >
              أدوات الإنتاج والتلخيص
            </button>
          )}
          {showStudySpace && (
            <button
              type="button"
              onClick={() => selectAndClose('study-space')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'study-space'
                  ? 'bg-[#9E7316] text-white'
                  : 'bg-[#FFFDF6] dark:bg-[#1E293B] text-[#5C4B24] dark:text-[#CBD5E1] border border-[#E5D9AD] dark:border-[#4B3E22]'
              }`}
            >
              المساحة الدراسية
            </button>
          )}
          {currentUser.role === 'admin' && (
            <>
              <button
                type="button"
                onClick={() => selectAndClose('eha-d')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSection === 'eha-d'
                    ? 'bg-[#9E7316] text-white'
                    : 'bg-[#FFFDF6] dark:bg-[#1E293B] text-[#8A6212] dark:text-[#FBBF24] border border-[#E5D9AD] dark:border-[#4B3E22]'
                }`}
              >
                EHA-D
              </button>
              <button
                type="button"
                onClick={() => selectAndClose('users')}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSection === 'users'
                    ? 'bg-[#2E6B3E] text-white'
                    : 'bg-[#FFFDF6] dark:bg-[#1E293B] text-[#2E6B3E] dark:text-[#6EE7B7] border border-[#E5D9AD] dark:border-[#4B3E22]'
                }`}
              >
                <span>المستخدمون</span>
                {pendingUsersCount > 0 && (
                  <span className="rounded-full bg-[#DC2626] px-1.5 text-[10px] font-bold text-white">
                    {pendingUsersCount}
                  </span>
                )}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => selectAndClose('profile')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'profile'
                ? 'bg-[#9E7316] text-white'
                : 'bg-[#FFFDF6] dark:bg-[#1E293B] text-[#5C4B24] dark:text-[#CBD5E1] border border-[#E5D9AD] dark:border-[#4B3E22]'
            }`}
          >
            الملف الشخصي
          </button>
        </div>
      </div>
    </header>
  );
}
