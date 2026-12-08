import {ChangeEvent, FormEvent, useEffect, useRef, useState} from 'react';
import {
  Activity,
  AtSign,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Mail,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Save,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {removeUserFromAdminMirror, saveAdminVaultMirror} from '../utils/adminVaultMirror';
import {NotificationsRedCenter} from './NotificationsRedCenter';
import {AuthUser} from './AuthGate';
import {EhaBrandBadge} from './EhaBrandBadge';
import {CustomFeatureItem} from './TopBar';

export interface SiteSettings {
  announcementBanner: string;
  requireManualApproval: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  disabledBuiltInSections: string[];
  siteTagline: string;
}

interface ActivityEntry {
  id: string;
  userId: string;
  actionKey: string;
  actionLabel: string;
  detail: string | null;
  createdAt: string;
}

interface UsageBreakdownItem {
  actionKey: string;
  actionLabel: string;
  count: number;
}

interface AdminUserItem extends AuthUser {
  passcode: string | null;
  totalActions: number;
  usageBreakdown: UsageBreakdownItem[];
  recentActivities: ActivityEntry[];
}

interface UserManagementSectionProps {
  currentUser: AuthUser;
  pendingUsersCount?: number;
  onPendingChanged?: () => void;
  onFeaturesChanged?: () => void;
  onSiteSettingsChanged?: () => void;
}

const SUBSCRIPTION_PRESETS: Array<{label: string; value: string}> = [
  {label: '١ شهر', value: '1'},
  {label: '٣ أشهر', value: '3'},
  {label: '٦ أشهر', value: '6'},
  {label: '١٢ شهر (سنة)', value: '12'},
  {label: 'مفتوح بدون انتهاء', value: '0'},
  {label: 'تحديد أشهر مخصص', value: 'custom'},
];

const BUILTIN_SECTION_OPTIONS: Array<{id: string; label: string; group: 'medical' | 'tools'}> = [
  {id: 'osce', label: 'OSCE', group: 'medical'},
  {id: 'pharmacology', label: 'Pharmacology', group: 'medical'},
  {id: 'english', label: 'English', group: 'medical'},
  {id: 'ecg', label: 'ECG', group: 'medical'},
  {id: 'obgyn', label: 'Obstetrics & Gynecology', group: 'medical'},
  {id: 'medicine', label: 'Internal Medicine', group: 'medical'},
  {id: 'surgery', label: 'General Surgery', group: 'medical'},
  {id: 'pediatrics', label: 'Pediatrics', group: 'medical'},
  {id: 'voiceover', label: 'التعليق الصوتي', group: 'tools'},
  {id: 'handout', label: 'تلخيص الملازم', group: 'tools'},
  {id: 'transcribe', label: 'تفريغ المحاضرات', group: 'tools'},
  {id: 'medical', label: 'الملخصات الطبية', group: 'tools'},
  {id: 'research', label: 'أحدث الأبحاث (PubMed)', group: 'tools'},
  {id: 'video', label: 'الفيديو التعليمي', group: 'tools'},
  {id: 'cartoon', label: 'أفلام الكارتون التعليمية', group: 'tools'},
  {id: 'images', label: 'توليد الصور الإبداعية', group: 'tools'},
  {id: 'handwriting', label: 'تحويل الكتابة اليدوية', group: 'tools'},
  {id: 'flashcards', label: 'فلاش كارد', group: 'tools'},
  {id: 'downloader', label: 'تنزيل الفيديو والصور', group: 'tools'},
  {id: 'video-summary', label: 'تلخيص الفيديو الطويل', group: 'tools'},
  {id: 'watermarker', label: 'الكتابة على الصور', group: 'tools'},
  {id: 'converter', label: 'تحويل صيغ الملفات', group: 'tools'},
  {id: 'video-to-slides', label: 'تحويل الفيديو إلى سلايدات', group: 'tools'},
  {id: 'ppt-studio', label: 'مولد العروض التقديمية PPT', group: 'tools'},
  {id: 'file-compressor', label: 'ضغط الملفات الذكي', group: 'tools'},
  {id: 'proofreader', label: 'التدقيق الإملائي والتحريك', group: 'tools'},
  {id: 'shared-lectures', label: 'مكتبة المحاضرات المشتركة', group: 'tools'},
  {id: 'study-space', label: 'مساحة المذاكرة والاجتماع', group: 'tools'},
];

const FEATURE_ICONS = [
  {value: 'Sparkles', label: 'تميّز / AI'},
  {value: 'BookOpen', label: 'كتاب / منهج'},
  {value: 'Video', label: 'فيديو / بث'},
  {value: 'FolderOpen', label: 'ملفات / مكتبة'},
  {value: 'Stethoscope', label: 'طبي / سريري'},
  {value: 'Globe', label: 'رابط خارجي'},
];

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-IQ', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function getSubscriptionBadge(user: AdminUserItem): {
  label: string;
  tone: 'active' | 'expired' | 'paused' | 'admin';
} {
  if (user.role === 'admin') {
    return {label: 'صلاحية مدير دائمة', tone: 'admin'};
  }
  if (user.isActive === false) {
    return {label: 'الحساب موقوف', tone: 'paused'};
  }
  if (!user.subscriptionExpiresAt) {
    return {label: 'اشتراك مفتوح', tone: 'active'};
  }
  const expMs = Date.parse(user.subscriptionExpiresAt);
  const diffDays = Math.ceil((expMs - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) {
    return {label: 'منتهي الاشتراك', tone: 'expired'};
  }
  return {
    label: `${user.subscriptionMonths || ''} شهر · متبقي ${diffDays} يوم`,
    tone: 'active',
  };
}

export function UserManagementSection({
  currentUser,
  pendingUsersCount = 0,
  onPendingChanged,
  onFeaturesChanged,
  onSiteSettingsChanged,
}: UserManagementSectionProps) {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Create form state
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'user' | 'admin'>('user');
  const [subPreset, setSubPreset] = useState<string>('1');
  const [customMonths, setCustomMonths] = useState<number>(2);

  const [submitting, setSubmitting] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [revealedPassIds, setRevealedPassIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedActivityIds, setExpandedActivityIds] = useState<Record<string, boolean>>({});
  const [expandedPermissionsIds, setExpandedPermissionsIds] = useState<Record<string, boolean>>({});
  const [sectionDrafts, setSectionDrafts] = useState<Record<string, string[] | null>>({});
  const [pendingMonthsMap, setPendingMonthsMap] = useState<Record<string, string>>({});
  const [editingPassId, setEditingPassId] = useState<string | null>(null);
  const [newPassDraft, setNewPassDraft] = useState('');

  // Full Admin User Edit state
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserDraft, setEditUserDraft] = useState<{
    name: string;
    username: string;
    email: string;
    role: 'admin' | 'user';
    approvalStatus: 'approved' | 'pending' | 'rejected';
  }>({
    name: '',
    username: '',
    email: '',
    role: 'user',
    approvalStatus: 'approved',
  });

  // Site-Wide Settings & User Vault Backup state
  const [siteSettings, setSiteSettings] = useState<SiteSettings>({
    announcementBanner: '',
    requireManualApproval: true,
    maintenanceMode: false,
    maintenanceMessage: 'الموقع قيد التحديث السريع، يرجى المحاولة بعد قليل.',
    disabledBuiltInSections: [],
    siteTagline: '',
  });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [sourceZipBusy, setSourceZipBusy] = useState(false);
  const vaultFileRef = useRef<HTMLInputElement | null>(null);
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);

  // Custom Features Manager state
  const [features, setFeatures] = useState<CustomFeatureItem[]>([]);
  const [featuresLoading, setFeaturesLoading] = useState(false);
  const [featTitleAr, setFeatTitleAr] = useState('');
  const [featTitleEn, setFeatTitleEn] = useState('');
  const [featDesc, setFeatDesc] = useState('');
  const [featUrl, setFeatUrl] = useState('#');
  const [featIcon, setFeatIcon] = useState('Sparkles');
  const [featSaving, setFeatSaving] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [lastCreatedUser, setLastCreatedUser] = useState<AdminUserItem | null>(null);

  const loadUsers = async (silent = false, forceSync = false) => {
    if (!silent) {
      setLoading(true);
      setErrorMessage(null);
    }
    try {
      const url = forceSync ? '/api/admin/users?sync=1' : '/api/admin/users';
      const res = await apiFetch(url);
      const data = await safeReadJson<{users?: AdminUserItem[]; error?: string}>(res);
      if (!res.ok || !data.users) {
        if (!silent) {
          throw new Error(data.error || 'تعذر تحميل قائمة المستخدمين.');
        }
        return;
      }
      setUsers(data.users);
      void saveAdminVaultMirror(apiFetch);
    } catch (err) {
      if (!silent) {
        setErrorMessage(
          err instanceof Error ? err.message : 'تعذر جلب حسابات المستخدمين.'
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadFeatures = async () => {
    setFeaturesLoading(true);
    try {
      const res = await apiFetch('/api/features');
      const data = await safeReadJson<{features?: CustomFeatureItem[]}>(res);
      if (res.ok && Array.isArray(data.features)) {
        setFeatures(data.features);
      }
    } catch {
      // ignore non-fatal
    } finally {
      setFeaturesLoading(false);
    }
  };

  const loadSiteSettings = async () => {
    try {
      const res = await apiFetch('/api/site-settings');
      const data = await safeReadJson<{settings?: SiteSettings}>(res);
      if (res.ok && data.settings) {
        setSiteSettings(data.settings);
      }
    } catch {
      // ignore non-fatal
    }
  };

  const pushLocalVaultToCloudSilently = async () => {
    void saveAdminVaultMirror(apiFetch);
  };

  const handleCloudSync = async (interactiveFeedback: boolean) => {
    setCloudSyncBusy(true);
    if (interactiveFeedback) {
      setErrorMessage(null);
    }
    try {
      await Promise.all([loadUsers(!interactiveFeedback, true), loadFeatures(), loadSiteSettings()]);
      onPendingChanged?.();
      onFeaturesChanged?.();
      onSiteSettingsChanged?.();
      if (interactiveFeedback) {
        setSuccessMessage('تم تحديث ومزامنة جميع الحسابات والطلبات بنجاح.');
      }
    } catch (err) {
      if (interactiveFeedback) {
        setErrorMessage(err instanceof Error ? err.message : 'تعذر تحديث قائمة المستخدمين.');
      }
    } finally {
      setCloudSyncBusy(false);
    }
  };

  useEffect(() => {
    void loadUsers(false, true);
    void loadFeatures();
    void loadSiteSettings();
    const onVaultSynced = () => {
      void loadUsers(true);
      void loadFeatures();
      void loadSiteSettings();
    };
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadUsers(true);
      }
    };
    window.addEventListener('eha:vault-synced', onVaultSynced);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    const timer = setInterval(() => {
      void loadUsers(true);
    }, 4000);
    return () => {
      window.removeEventListener('eha:vault-synced', onVaultSynced);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    void loadUsers(true);
  }, [pendingUsersCount]);

  const cleanInputStr = (val: string) =>
    val
      .replace(/\u00A0/g, ' ')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .trim();

  const handleAddUser = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setLastCreatedUser(null);

    const cleanName = cleanInputStr(name);
    const cleanUsername = cleanInputStr(username).replace(/\s+/g, '').replace(/^@+/, '');
    const cleanEmail = cleanInputStr(email).replace(/\s+/g, '');
    const cleanPass = cleanInputStr(password);

    if (!cleanName || (!cleanEmail && !cleanUsername) || cleanPass.length < 3) {
      setErrorMessage(
        'يرجى كتابة الاسم، واسم المستخدم (اليوزر) أو البريد الإلكتروني، ورمز من ٣ أحرف على الأقل.'
      );
      return;
    }

    const chosenMonths =
      role === 'admin'
        ? null
        : subPreset === '0'
        ? null
        : subPreset === 'custom'
        ? Math.max(1, customMonths)
        : Number(subPreset);

    setSubmitting(true);
    try {
      const res = await apiFetch('/api/admin/users', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name: cleanName,
          username: cleanUsername || undefined,
          email: cleanEmail || undefined,
          password: cleanPass,
          role,
          subscriptionMonths: chosenMonths,
        }),
      });
      const data = await safeReadJson<{user?: AdminUserItem; error?: string}>(res);
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'تعذر إضافة المستخدم الجديد.');
      }
      setUsers((prev) => [data.user!, ...prev]);
      setLastCreatedUser(data.user);
      setName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('user');
      setSubPreset('1');
      setSuccessMessage(
        `تم حفظ حساب المشترك (${data.user.username || data.user.email}) وتثبيته في قاعدة البيانات بنجاح.`
      );
      void pushLocalVaultToCloudSilently();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر إضافة المستخدم.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateUser = async (
    userId: string,
    patch: {
      addMonths?: number;
      setMonths?: number | null;
      isActive?: boolean;
      newPassword?: string;
      name?: string;
      username?: string;
      email?: string;
      role?: 'admin' | 'user';
      approvalStatus?: 'approved' | 'pending' | 'rejected';
      allowedSections?: string[] | null;
      allowHideBranding?: boolean;
    },
    successMsg: string
  ) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyUserId(userId);
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(patch),
      });
      const data = await safeReadJson<{user?: AdminUserItem; error?: string}>(res);
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'تعذر تحديث بيانات المستخدم.');
      }
      setUsers((prev) => prev.map((u) => (u.id === userId ? data.user! : u)));
      setEditingPassId(null);
      setEditingUserId(null);
      setNewPassDraft('');
      setSuccessMessage(successMsg);
      onPendingChanged?.();
      void pushLocalVaultToCloudSilently();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر التحديث.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSaveSiteSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await apiFetch('/api/admin/site-settings', {
        method: 'PATCH',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(siteSettings),
      });
      const data = await safeReadJson<{settings?: SiteSettings; error?: string}>(res);
      if (!res.ok || !data.settings) {
        throw new Error(data.error || 'تعذر حفظ إعدادات المنصة.');
      }
      setSiteSettings(data.settings);
      setSuccessMessage('تم حفظ وتطبيق إعدادات الموقع الشاملة على جميع المستخدمين.');
      onSiteSettingsChanged?.();
      void pushLocalVaultToCloudSilently();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حفظ إعدادات الموقع.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleExportVault = async () => {
    setVaultBusy(true);
    setErrorMessage(null);
    try {
      const res = await apiFetch('/api/admin/vault/export');
      const data = await safeReadJson<{vault?: unknown; error?: string}>(res);
      if (!res.ok || !data.vault) {
        throw new Error(data.error || 'تعذر تصدير نسخة المستخدمين.');
      }
      const blob = new Blob([JSON.stringify(data.vault, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `eha-users-vault-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setSuccessMessage('تم تنزيل نسخة خزنة المستخدمين الاحتياطية بنجاح.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تصدير الخزنة.');
    } finally {
      setVaultBusy(false);
    }
  };

  const handleExportSourceZip = async () => {
    setSourceZipBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await apiFetch('/api/admin/export-source-zip');
      if (!res.ok) {
        const errData = await safeReadJson<{error?: string}>(res, {});
        throw new Error(errData.error || 'تعذر تجهيز ملف الكود المضغوط.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `eha-source-code-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setSuccessMessage('تم تنزيل ملف الكود الكامل للبرنامج بصيغة مضغوطة بنجاح.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تنزيل الكود المضغوط.');
    } finally {
      setSourceZipBusy(false);
    }
  };

  const handleImportVaultFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVaultBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await apiFetch('/api/admin/vault/import', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({vault: parsed}),
      });
      const data = await safeReadJson<{
        restoredUsers?: number;
        updatedUsers?: number;
        users?: AdminUserItem[];
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'تعذر استيراد ملف خزنة المستخدمين.');
      }
      if (Array.isArray(data.users)) {
        setUsers(data.users);
      } else {
        await loadUsers(false);
      }
      await loadSiteSettings();
      onSiteSettingsChanged?.();
      onPendingChanged?.();
      setSuccessMessage(
        `تمت استعادة المستخدمين بنجاح (+${data.restoredUsers ?? 0} مستخدم).`
      );
      void pushLocalVaultToCloudSilently();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ملف الاستيراد غير صالح.');
    } finally {
      setVaultBusy(false);
      if (vaultFileRef.current) vaultFileRef.current.value = '';
    }
  };

  const handleApproveUser = async (u: AdminUserItem) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyUserId(u.id);
    const chosen = pendingMonthsMap[u.id] ?? '1';
    const subscriptionMonths = chosen === '0' ? null : Number(chosen) || 1;
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(u.id)}/approve`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({subscriptionMonths}),
      });
      const data = await safeReadJson<{user?: AdminUserItem; error?: string}>(res);
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'تعذر الموافقة على الحساب.');
      }
      setUsers((prev) => prev.map((x) => (x.id === u.id ? data.user! : x)));
      setSuccessMessage(`تمت الموافقة وتفعيل حساب (${u.name}) بنجاح.`);
      onPendingChanged?.();
      void pushLocalVaultToCloudSilently();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر الموافقة على الحساب.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRejectUser = async (u: AdminUserItem) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyUserId(u.id);
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(u.id)}/reject`, {
        method: 'POST',
      });
      const data = await safeReadJson<{user?: AdminUserItem; error?: string}>(res);
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'تعذر رفض الحساب.');
      }
      setUsers((prev) => prev.map((x) => (x.id === u.id ? data.user! : x)));
      setSuccessMessage(`تم رفض طلب انضمام (${u.name}).`);
      onPendingChanged?.();
      void pushLocalVaultToCloudSilently();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر رفض الحساب.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (user: AdminUserItem) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyUserId(user.id);
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: 'DELETE',
      });
      const data = await safeReadJson<{ok?: boolean; error?: string}>(res);
      if (!res.ok) {
        throw new Error(data.error || 'تعذر حذف المستخدم.');
      }
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setSuccessMessage(`تم حذف حساب (${user.username || user.email}).`);
      onPendingChanged?.();
      void removeUserFromAdminMirror(user.id);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حذف الحساب.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCreateFeature = async (e: FormEvent) => {
    e.preventDefault();
    if (!featTitleAr.trim() || !featUrl.trim()) {
      setErrorMessage('يرجى إدخال اسم الميزة والرابط أو القسم (# أو https://).');
      return;
    }
    setErrorMessage(null);
    setSuccessMessage(null);
    setFeatSaving(true);
    try {
      const res = await apiFetch('/api/admin/features', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          titleAr: featTitleAr.trim(),
          titleEn: featTitleEn.trim() || featTitleAr.trim(),
          description: featDesc.trim(),
          sectionUrl: featUrl.trim(),
          iconName: featIcon,
        }),
      });
      const data = await safeReadJson<{feature?: CustomFeatureItem; error?: string}>(res);
      if (!res.ok || !data.feature) {
        throw new Error(data.error || 'تعذر إضافة الميزة.');
      }
      setFeatures((prev) => [data.feature!, ...prev]);
      setFeatTitleAr('');
      setFeatTitleEn('');
      setFeatDesc('');
      setFeatUrl('#');
      setSuccessMessage(`تمت إضافة الميزة «${data.feature.titleAr}» إلى المنصة بنجاح.`);
      onFeaturesChanged?.();
      void pushLocalVaultToCloudSilently();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر إضافة الميزة.');
    } finally {
      setFeatSaving(false);
    }
  };

  const handleDeleteFeature = async (feat: CustomFeatureItem) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await apiFetch(`/api/admin/features/${encodeURIComponent(feat.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const d = await safeReadJson<{error?: string}>(res).catch(() => ({error: undefined}));
        throw new Error(d.error || 'تعذر حذف الميزة.');
      }
      setFeatures((prev) => prev.filter((f) => f.id !== feat.id));
      setSuccessMessage(`تم حذف الميزة «${feat.titleAr}».`);
      onFeaturesChanged?.();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حذف الميزة.');
    }
  };

  const allSectionCatalog = [
    ...BUILTIN_SECTION_OPTIONS,
    ...features.map((f) => ({
      id: f.slug,
      label: `ميزة مخصصة: ${f.titleAr}`,
      group: 'tools' as const,
    })),
  ];

  const pendingUsers = users.filter((u) => u.approvalStatus === 'pending');
  const activeOrOtherUsers = users.filter((u) => u.approvalStatus !== 'pending');

  const copyCredentials = async (u: AdminUserItem) => {
    const loginId = u.username || u.email;
    const rawOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const publicOrigin = rawOrigin ? rawOrigin.replace('ais-dev-', 'ais-pre-') : '';
    const siteUrl = publicOrigin ? `${publicOrigin}/#eha` : '';
    const text = [
      'بيانات الدخول إلى منصة EHA',
      siteUrl ? `الرابط: ${siteUrl}` : '',
      `اسم المستخدم: ${loginId}`,
      `البريد الإلكتروني: ${u.email}`,
      `رمز الدخول: ${u.passcode || '(محفوظ لدى المدير)'}`,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(u.id);
      setTimeout(() => setCopiedId((prev) => (prev === u.id ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#334155] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            لوحة الإدارة الخاصة · إدارة المشتركين فقط
          </p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            إدارة المستخدمين والاشتراكات وسجل الاستخدام
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#5C4B24] dark:text-[#CBD5E1]">
            أضف المشتركين وحدد اليوزر والرمز ومدة الاشتراك بالأشهر، وتابع الأقسام والميزات التي استخدمها كل مستخدم.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Create New Subscriber Form */}
        <form
          onSubmit={handleAddUser}
          className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-4 lg:col-span-5"
        >
          <h2 className="font-display text-xl font-bold text-[#241C0B] dark:text-[#FAF3DC] flex items-center gap-2">
            <Plus className="h-5 w-5 text-[#9E7316]" />
            <span>إضافة مشترك / مستخدم جديد</span>
          </h2>

          <div>
            <label
              htmlFor="new-user-name"
              className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] mb-1.5"
            >
              الاسم الكامل
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
              <input
                id="new-user-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: د. أحمد محمد"
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] py-2.5 pr-9 pl-3 text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-user-username"
                className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] mb-1.5"
              >
                اسم المستخدم (اليوزر)
              </label>
              <div className="relative">
                <AtSign className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
                <input
                  id="new-user-username"
                  type="text"
                  dir="ltr"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ahmed_2026"
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] py-2.5 pr-9 pl-3 text-left font-mono text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="new-user-email"
                className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] mb-1.5"
              >
                البريد الإلكتروني (اختياري مع اليوزر)
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
                <input
                  id="new-user-email"
                  type="text"
                  inputMode="email"
                  dir="ltr"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@domain.com"
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] py-2.5 pr-9 pl-3 text-left font-mono text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-user-pass"
              className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] mb-1.5"
            >
              رمز الدخول (كلمة المرور)
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
              <input
                id="new-user-pass"
                type="text"
                dir="ltr"
                required
                minLength={3}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="مثال: Eha2026"
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] py-2.5 pr-9 pl-3 text-left font-mono text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
              />
            </div>
          </div>

          {role === 'user' && (
            <div className="space-y-2 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] p-3">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                <CalendarClock className="h-4 w-4" />
                <span>مدة الاشتراك (كم شهر)</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {SUBSCRIPTION_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setSubPreset(p.value)}
                    className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      subPreset === p.value
                        ? 'border-[#9E7316] bg-[#9E7316] text-white'
                        : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] text-[#5C4B24] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {subPreset === 'custom' && (
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs text-[#5C4B24] dark:text-[#CBD5E1]">عدد الأشهر:</span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={customMonths}
                    onChange={(e) => setCustomMonths(Math.max(1, Number(e.target.value) || 1))}
                    className="w-24 rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-2.5 py-1 text-center font-mono text-sm"
                  />
                  <span className="text-xs text-[#6B5A32]">شهر</span>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] mb-1.5">
              الصلاحية
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('user')}
                className={`rounded-lg border py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                  role === 'user'
                    ? 'border-[#9E7316] bg-[#9E7316] text-white'
                    : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
                }`}
              >
                مشترك (مستخدم)
              </button>
              <button
                type="button"
                onClick={() => setRole('admin')}
                className={`rounded-lg border py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                  role === 'admin'
                    ? 'border-[#9E7316] bg-[#9E7316] text-white'
                    : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
                }`}
              >
                مدير موقع
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-5 py-3 text-sm font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>جاري الإضافة...</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>إضافة الحساب وتفعيل الاشتراك</span>
              </>
            )}
          </button>
        </form>

        {/* Users List with Credentials, Subscription Controls & Usage Logs */}
        <div className="space-y-4 lg:col-span-7">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-[#F5B7B1] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/40 px-4 py-3 text-sm text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-3 text-sm text-[#065F46] dark:text-[#6EE7B7]">
              {successMessage}
            </div>
          )}

          <NotificationsRedCenter
            pendingUsersCount={pendingUsers.length}
            currentUser={currentUser}
            onOpenUsers={() => {
              document
                .getElementById('eha-users-list')
                ?.scrollIntoView({behavior: 'smooth', block: 'start'});
            }}
            onRefresh={() => void handleCloudSync(true)}
            refreshing={cloudSyncBusy}
          />

          {lastCreatedUser && (
            <div className="rounded-xl border-2 border-[#16A34A] dark:border-[#059669] bg-[#F0FDF4] dark:bg-[#064E3B]/40 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#15803D] dark:text-[#6EE7B7]">
                    آخر حساب تم إنشاؤه — محفوظ وجاهز للإرسال للمشترك
                  </div>
                  <div className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5">
                    {lastCreatedUser.name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyCredentials(lastCreatedUser)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  {copiedId === lastCreatedUser.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>تم النسخ!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>نسخ بيانات الدخول</span>
                    </>
                  )}
                </button>
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-[#1E293B] dark:text-[#E2E8F0]">
                <span>
                  اليوزر:{' '}
                  <strong dir="ltr" className="font-mono text-[#15803D] dark:text-[#6EE7B7]">
                    @{lastCreatedUser.username || '—'}
                  </strong>
                </span>
                <span>
                  البريد:{' '}
                  <strong dir="ltr" className="font-mono">
                    {lastCreatedUser.email}
                  </strong>
                </span>
                <span>
                  الرمز:{' '}
                  <strong dir="ltr" className="font-mono rounded bg-white/80 dark:bg-[#0F172A] px-1.5 py-0.5 border border-[#86EFAC] dark:border-[#047857]">
                    {lastCreatedUser.passcode || '—'}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {/* Pending Approval Queue */}
          {pendingUsers.length > 0 && (
            <div className="rounded-xl border-2 border-[#D97706] bg-[#FFFBEB] dark:bg-[#451A03]/30 overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#FCD34D] dark:border-[#78350F] px-5 py-3.5 bg-[#FEF3C7]/60 dark:bg-[#78350F]/30">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#92400E] dark:text-[#FCD34D] flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  <span>طلبات التسجيل الجديدة بانتظار موافقة المدير ({pendingUsers.length})</span>
                </h2>
              </div>
              <div className="divide-y divide-[#FDE68A] dark:divide-[#78350F]">
                {pendingUsers.map((pu) => {
                  const chosenMonth = pendingMonthsMap[pu.id] ?? '1';
                  const isBusy = busyUserId === pu.id;
                  return (
                    <div
                      key={pu.id}
                      className="p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="font-display font-bold text-base text-[#241C0B] dark:text-[#FAF3DC]">
                          {pu.name}
                        </div>
                        <div className="flex flex-wrap gap-3 text-xs text-[#5C4B24] dark:text-[#CBD5E1]">
                          <span>
                            اليوزر:{' '}
                            <strong dir="ltr" className="font-mono text-[#9E7316]">
                              @{pu.username || '—'}
                            </strong>
                          </span>
                          <span>
                            البريد:{' '}
                            <strong dir="ltr" className="font-mono">
                              {pu.email}
                            </strong>
                          </span>
                          <span>تاريخ الطلب: {formatDateTime(pu.createdAt)}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={chosenMonth}
                          onChange={(e) =>
                            setPendingMonthsMap((prev) => ({
                              ...prev,
                              [pu.id]: e.target.value,
                            }))
                          }
                          aria-label="مدة التفعيل"
                          className="rounded-lg border border-[#D9A74A] bg-[#FFFDF6] dark:bg-[#1E293B] px-2.5 py-1.5 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC]"
                        >
                          <option value="1">تفعيل ١ شهر</option>
                          <option value="3">تفعيل ٣ أشهر</option>
                          <option value="6">تفعيل ٦ أشهر</option>
                          <option value="12">تفعيل ١٢ شهر</option>
                          <option value="0">مفتوح بدون انتهاء</option>
                        </select>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApproveUser(pu)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>موافقة وتفعيل</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRejectUser(pu)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                        >
                          <UserX className="h-3.5 w-3.5" />
                          <span>رفض</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#334155] px-5 py-4">
              <h2 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC] flex items-center gap-2">
                <Users className="h-5 w-5 text-[#9E7316]" />
                <span>المستخدمون والاشتراكات ({activeOrOtherUsers.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  void handleCloudSync(false);
                  void loadUsers(false, true);
                }}
                id="eha-users-list"
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#475569] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] hover:bg-[#F7F0D4] dark:hover:bg-[#2C2415] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading || cloudSyncBusy ? 'animate-spin' : ''}`} />
                <span>تحديث ومزامنة</span>
              </button>
            </div>

            {loading ? (
              <div className="p-8 text-center text-sm text-[#6B5A32] dark:text-[#94A3B8]">
                جاري تحميل بيانات المشتركين والنشاط...
              </div>
            ) : activeOrOtherUsers.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#6B5A32] dark:text-[#94A3B8]">
                لا يوجد مستخدمون مسجّلون بعد.
              </div>
            ) : (
              <div className="divide-y divide-[#E5D9AD] dark:divide-[#3A301A]">
                {activeOrOtherUsers.map((u) => {
                  const isSelf =
                    u.id === currentUser.id ||
                    u.email.toLowerCase() === currentUser.email.toLowerCase();
                  const subBadge = getSubscriptionBadge(u);
                  const isRevealed = Boolean(revealedPassIds[u.id]);
                  const isActivityOpen = Boolean(expandedActivityIds[u.id]);
                  const isPermsOpen = Boolean(expandedPermissionsIds[u.id]);
                  const isBusy = busyUserId === u.id;
                  const currentAllowed =
                    sectionDrafts[u.id] !== undefined
                      ? sectionDrafts[u.id]
                      : u.allowedSections ?? null;

                  return (
                    <div key={u.id} className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {u.avatarUrl ? (
                              <img
                                src={u.avatarUrl}
                                alt={u.name}
                                className="h-8 w-8 rounded-full object-cover border border-[#E5D9AD] dark:border-[#475569] shrink-0"
                              />
                            ) : (
                              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-xs font-bold text-[#9E7316] shrink-0">
                                {u.name.slice(0, 1)}
                              </span>
                            )}
                            <span className="font-display font-bold text-base text-[#241C0B] dark:text-[#F8FAFC]">
                              {u.name}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                                u.role === 'admin'
                                  ? 'border-[#D9A74A] bg-[#FEF3C7] text-[#8A6212]'
                                  : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#2E6B3E]'
                              }`}
                            >
                              {u.role === 'admin' && <Shield className="h-3 w-3" />}
                              <span>{u.role === 'admin' ? 'مدير' : 'مشترك'}</span>
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                                subBadge.tone === 'expired' || subBadge.tone === 'paused'
                                  ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                                  : subBadge.tone === 'admin'
                                  ? 'border-[#E5D9AD] bg-[#FCF8E8] text-[#7D5A0E]'
                                  : 'border-[#93C5FD] bg-[#EFF6FF] text-[#1E40AF]'
                              }`}
                            >
                              <CalendarClock className="h-3 w-3" />
                              <span>{subBadge.label}</span>
                            </span>
                            {u.role === 'user' && u.allowHideBranding && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-[#D9A74A] bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#8A6212]">
                                <EyeOff className="h-3 w-3" />
                                <span>يسمح بإزالة الشعار</span>
                              </span>
                            )}
                          </div>

                          {/* Credentials Summary Box: Username + Email + Passcode */}
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C4B24] dark:text-[#CBD5E1] pt-1">
                            <span>
                              اليوزر:{' '}
                              <strong dir="ltr" className="font-mono text-[#7D5A0E] dark:text-[#FBBF24]">
                                {u.username || '—'}
                              </strong>
                            </span>
                            <span>
                              البريد:{' '}
                              <strong dir="ltr" className="font-mono">
                                {u.email}
                              </strong>
                            </span>
                            {u.role === 'user' && (
                              <span className="inline-flex items-center gap-1.5">
                                <span>الرمز:</span>
                                <strong
                                  dir="ltr"
                                  className="rounded bg-[#FCF8E8] dark:bg-[#0F172A] border border-[#E5D9AD] dark:border-[#475569] px-1.5 py-0.5 font-mono text-[#241C0B] dark:text-[#FAF3DC]"
                                >
                                  {u.passcode
                                    ? isRevealed
                                      ? u.passcode
                                      : '••••••'
                                    : '(أعد التعيين)'}
                                </strong>
                                {u.passcode && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRevealedPassIds((prev) => ({
                                        ...prev,
                                        [u.id]: !prev[u.id],
                                      }))
                                    }
                                    title={isRevealed ? 'إخفاء الرمز' : 'إظهار الرمز'}
                                    className="text-[#8A6212] hover:text-[#241C0B] cursor-pointer"
                                  >
                                    {isRevealed ? (
                                      <EyeOff className="h-3.5 w-3.5" />
                                    ) : (
                                      <Eye className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => copyCredentials(u)}
                                  title="نسخ اليوزر والرمز للمشترك"
                                  className="inline-flex items-center gap-0.5 text-[#2E6B3E] hover:opacity-80 cursor-pointer"
                                >
                                  {copiedId === u.id ? (
                                    <Check className="h-3.5 w-3.5" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#6B5A32] dark:text-[#94A3B8]">
                            {u.subscriptionExpiresAt && (
                              <span>ينتهي في: {formatDateTime(u.subscriptionExpiresAt)}</span>
                            )}
                            <span>آخر نشاط: {formatDateTime(u.lastActiveAt)}</span>
                            <span>إجمالي الاستخدامات: {u.totalActions}</span>
                          </div>
                        </div>

                        {/* Quick Admin Actions */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedActivityIds((prev) => ({
                                ...prev,
                                [u.id]: !prev[u.id],
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2.5 py-1.5 text-xs font-semibold text-[#7D5A0E] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer"
                          >
                            <Activity className="h-3.5 w-3.5" />
                            <span>شنو استخدم ({u.totalActions})</span>
                            {isActivityOpen ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>

                          {!isSelf && u.role === 'user' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(
                                    u.id,
                                    {addMonths: 1},
                                    `تم تمديد اشتراك ${u.name} شهراً إضافياً.`
                                  )
                                }
                                className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-2.5 py-1.5 text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7] cursor-pointer"
                              >
                                +١ شهر
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(
                                    u.id,
                                    {addMonths: 3},
                                    `تم تمديد اشتراك ${u.name} لمدة ٣ أشهر.`
                                  )
                                }
                                className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-2.5 py-1.5 text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7] cursor-pointer"
                              >
                                +٣ أشهر
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(
                                    u.id,
                                    {isActive: u.isActive === false},
                                    u.isActive === false
                                      ? `تم إعادة تفعيل حساب ${u.name}.`
                                      : `تم إيقاف حساب ${u.name}.`
                                  )
                                }
                                title={u.isActive === false ? 'تفعيل الحساب' : 'إيقاف مؤقت'}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2.5 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] cursor-pointer"
                              >
                                {u.isActive === false ? (
                                  <>
                                    <PlayCircle className="h-3.5 w-3.5 text-[#2E6B3E]" />
                                    <span>تفعيل</span>
                                  </>
                                ) : (
                                  <>
                                    <PauseCircle className="h-3.5 w-3.5 text-[#B45309]" />
                                    <span>إيقاف</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPassId(editingPassId === u.id ? null : u.id);
                                  setNewPassDraft(u.passcode || '');
                                }}
                                className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2.5 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] cursor-pointer"
                              >
                                تعديل الرمز
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setExpandedPermissionsIds((prev) => ({
                                    ...prev,
                                    [u.id]: !prev[u.id],
                                  }));
                                  if (sectionDrafts[u.id] === undefined) {
                                    setSectionDrafts((prev) => ({
                                      ...prev,
                                      [u.id]: u.allowedSections ?? null,
                                    }));
                                  }
                                }}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                                  u.allowedSections !== null && u.allowedSections !== undefined
                                    ? 'border-[#9E7316] bg-[#FEF3C7] text-[#8A6212]'
                                    : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
                                }`}
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                <span>
                                  صلاحية الأقسام
                                  {Array.isArray(u.allowedSections)
                                    ? ` (${u.allowedSections.length})`
                                    : ''}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(
                                    u.id,
                                    {allowHideBranding: !u.allowHideBranding},
                                    !u.allowHideBranding
                                      ? `تم تفعيل صلاحية إزالة شعار الموقع عند التنزيل لـ ${u.name}.`
                                      : `تم إلغاء صلاحية إزالة شعار الموقع عن ${u.name}.`
                                  )
                                }
                                title="السماح للمستخدم بإزالة شعار EHA من الملفات المُنزَّلة"
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                                  u.allowHideBranding
                                    ? 'border-[#2E6B3E] bg-[#ECFDF5] dark:bg-[#064E3B]/30 text-[#065F46] dark:text-[#6EE7B7]'
                                    : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
                                }`}
                              >
                                <EyeOff className="h-3.5 w-3.5" />
                                <span>
                                  {u.allowHideBranding
                                    ? 'إزالة الشعار: مسموح ✓'
                                    : 'السماح بإزالة الشعار'}
                                </span>
                              </button>
                            </>
                          )}

                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => {
                                if (editingUserId === u.id) {
                                  setEditingUserId(null);
                                } else {
                                  setEditingUserId(u.id);
                                  setEditUserDraft({
                                    name: u.name,
                                    username: u.username || '',
                                    email: u.email,
                                    role: u.role,
                                    approvalStatus: u.approvalStatus || 'approved',
                                  });
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2.5 py-1.5 text-xs font-semibold text-[#7D5A0E] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>تعديل شامل</span>
                            </button>
                          )}

                          {!isSelf && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteUser(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#F5B7B1] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/40 px-2.5 py-1.5 text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] hover:opacity-90 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>حذف</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {editingUserId === u.id && (
                        <div className="rounded-xl border border-[#9E7316] bg-[#FCF8E8] dark:bg-[#0F172A] p-4 space-y-3">
                          <div className="text-xs font-bold text-[#8A6212] dark:text-[#FBBF24]">
                            التحكم الكامل ببيانات وصلاحيات ({u.name})
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <input
                              type="text"
                              value={editUserDraft.name}
                              onChange={(e) => setEditUserDraft((d) => ({...d, name: e.target.value}))}
                              placeholder="الاسم"
                              className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-3 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              dir="ltr"
                              value={editUserDraft.username}
                              onChange={(e) => setEditUserDraft((d) => ({...d, username: e.target.value}))}
                              placeholder="اليوزر"
                              className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-3 py-1.5 font-mono text-xs"
                            />
                            <input
                              type="text"
                              dir="ltr"
                              value={editUserDraft.email}
                              onChange={(e) => setEditUserDraft((d) => ({...d, email: e.target.value}))}
                              placeholder="البريد"
                              className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-3 py-1.5 font-mono text-xs"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <select
                              value={editUserDraft.role}
                              onChange={(e) =>
                                setEditUserDraft((d) => ({
                                  ...d,
                                  role: e.target.value === 'admin' ? 'admin' : 'user',
                                }))
                              }
                              className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-3 py-1.5 text-xs font-semibold"
                            >
                              <option value="user">مشترك (User)</option>
                              <option value="admin">مدير كامل (Admin)</option>
                            </select>
                            <select
                              value={editUserDraft.approvalStatus}
                              onChange={(e) =>
                                setEditUserDraft((d) => ({
                                  ...d,
                                  approvalStatus:
                                    e.target.value === 'pending' || e.target.value === 'rejected'
                                      ? e.target.value
                                      : 'approved',
                                }))
                              }
                              className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-3 py-1.5 text-xs font-semibold"
                            >
                              <option value="approved">مقبول ومفعّل (Approved)</option>
                              <option value="pending">بانتظار الموافقة (Pending)</option>
                              <option value="rejected">مرفوض (Rejected)</option>
                            </select>
                            <div className="flex gap-2 mr-auto">
                              <button
                                type="button"
                                onClick={() => setEditingUserId(null)}
                                className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                              >
                                إلغاء
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(
                                    u.id,
                                    {
                                      name: editUserDraft.name.trim(),
                                      username: editUserDraft.username.trim(),
                                      email: editUserDraft.email.trim(),
                                      role: editUserDraft.role,
                                      approvalStatus: editUserDraft.approvalStatus,
                                    },
                                    `تم حفظ جميع تعديلات حساب (${editUserDraft.name}).`
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-4 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                              >
                                <Save className="h-3.5 w-3.5" />
                                <span>حفظ التغييرات</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {editingPassId === u.id && (
                        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] p-3">
                          <input
                            type="text"
                            dir="ltr"
                            value={newPassDraft}
                            onChange={(e) => setNewPassDraft(e.target.value)}
                            placeholder="الرمز الجديد (٣ أحرف فأكثر)"
                            className="flex-1 min-w-[160px] rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-3 py-1.5 font-mono text-xs"
                          />
                          <button
                            type="button"
                            disabled={isBusy || newPassDraft.trim().length < 3}
                            onClick={() =>
                              handleUpdateUser(
                                u.id,
                                {newPassword: newPassDraft.trim()},
                                `تم تحديث رمز الدخول لـ ${u.name}.`
                              )
                            }
                            className="rounded-md bg-[#9E7316] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                          >
                            حفظ الرمز
                          </button>
                        </div>
                      )}

                      {/* Per-User Section Visibility Editor */}
                      {isPermsOpen && u.role === 'user' && (
                        <div className="rounded-xl border border-[#D9A74A] dark:border-[#6B5A32] bg-[#FCF8E8] dark:bg-[#0F172A] p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                                التحكم بالأقسام والميزات الظاهرة لـ ({u.name})
                              </div>
                              <p className="text-[11px] text-[#6B5A32] dark:text-[#94A3B8]">
                                {currentAllowed === null
                                  ? 'الوضع الحالي: جميع الأقسام متاحة للمستخدم.'
                                  : `الوضع الحالي: يظهر له ${currentAllowed.length} قسم محدد فقط.`}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setSectionDrafts((prev) => ({
                                    ...prev,
                                    [u.id]: null,
                                  }))
                                }
                                className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#065F46] cursor-pointer"
                              >
                                إتاحة الكل (افتراضي)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSectionDrafts((prev) => ({
                                    ...prev,
                                    [u.id]: allSectionCatalog.map((s) => s.id),
                                  }))
                                }
                                className="rounded-md border border-[#E5D9AD] bg-[#FFFDF6] px-2.5 py-1 text-[11px] font-semibold text-[#5C4B24] cursor-pointer"
                              >
                                تحديد الكل للتخصيص
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSectionDrafts((prev) => ({
                                    ...prev,
                                    [u.id]: [],
                                  }))
                                }
                                className="rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 cursor-pointer"
                              >
                                إخفاء الكل
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-56 overflow-y-auto pt-1">
                            {allSectionCatalog.map((sec) => {
                              const checked =
                                currentAllowed === null || currentAllowed.includes(sec.id);
                              return (
                                <label
                                  key={sec.id}
                                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer ${
                                    checked
                                      ? 'border-[#9E7316] bg-[#FFFDF6] dark:bg-[#1E293B] text-[#241C0B] dark:text-[#FAF3DC]'
                                      : 'border-[#E5D9AD]/60 dark:border-[#334155] bg-transparent text-[#8A7548] opacity-75'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {
                                      const baseList =
                                        currentAllowed === null
                                          ? allSectionCatalog.map((s) => s.id)
                                          : currentAllowed;
                                      const next = baseList.includes(sec.id)
                                        ? baseList.filter((id) => id !== sec.id)
                                        : [...baseList, sec.id];
                                      setSectionDrafts((prev) => ({
                                        ...prev,
                                        [u.id]: next,
                                      }));
                                    }}
                                    className="accent-[#9E7316]"
                                  />
                                  <span className="truncate">{sec.label}</span>
                                </label>
                              );
                            })}
                          </div>

                          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5D9AD] dark:border-[#334155]">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedPermissionsIds((prev) => ({...prev, [u.id]: false}))
                              }
                              className="rounded-lg border border-[#E5D9AD] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] cursor-pointer"
                            >
                              إغلاق
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleUpdateUser(
                                  u.id,
                                  {allowedSections: currentAllowed},
                                  `تم حفظ صلاحيات ظهور الأقسام لـ ${u.name}.`
                                )
                              }
                              className="rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-4 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                            >
                              حفظ الصلاحيات
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Expandable Activity & Usage Tracking Panel */}
                      {isActivityOpen && (
                        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] p-4 space-y-3">
                          <div>
                            <div className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24] mb-2">
                              الأقسام والميزات التي استخدمها:
                            </div>
                            {u.usageBreakdown.length === 0 ? (
                              <p className="text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                                لم يستخدم أي قسم بعد.
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {u.usageBreakdown.map((item) => (
                                  <span
                                    key={item.actionKey + item.actionLabel}
                                    className="rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-2.5 py-1 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC]"
                                  >
                                    {item.actionLabel}:{' '}
                                    <span className="font-mono text-[#9E7316]">{item.count}</span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {u.recentActivities.length > 0 && (
                            <div className="border-t border-[#E5D9AD] dark:border-[#334155] pt-2.5">
                              <div className="text-xs font-bold text-[#5C4B24] dark:text-[#CBD5E1] mb-1.5">
                                آخر العمليات المسجّلة:
                              </div>
                              <ul className="max-h-44 overflow-y-auto space-y-1 text-xs">
                                {u.recentActivities.map((act) => (
                                  <li
                                    key={act.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#FFFDF6] dark:bg-[#1E293B] px-2.5 py-1.5"
                                  >
                                    <span className="text-[#241C0B] dark:text-[#FAF3DC]">
                                      <strong>{act.actionLabel}</strong>
                                      {act.detail ? ` — ${act.detail}` : ''}
                                    </span>
                                    <span className="font-mono text-[11px] text-[#6B5A32] dark:text-[#94A3B8]">
                                      {formatDateTime(act.createdAt)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Admin Custom Features Manager Panel */}
      <section className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#334155] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#241C0B] dark:text-[#FAF3DC] flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#9E7316]" />
              <span>إدارة الميزات الإضافية والأقسام المخصصة</span>
            </h2>
            <p className="mt-1 text-xs text-[#6B5A32] dark:text-[#94A3B8]">
              أضف ميزات أو روابط أو أقساماً مخصصة للمنصة أو احذفها، ويمكنك إظهارها أو إخفاؤها عن أي مستخدم من زر «صلاحية الأقسام» أعلاه.
            </p>
          </div>
          <span className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1 text-xs font-semibold text-[#7D5A0E] dark:text-[#FBBF24]">
            {features.length} ميزة مضافة
          </span>
        </div>

        <form onSubmit={handleCreateFeature} className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] mb-1">
              اسم الميزة (عربي) *
            </label>
            <input
              type="text"
              required
              value={featTitleAr}
              onChange={(e) => setFeatTitleAr(e.target.value)}
              placeholder="مثال: بنك الأسئلة السريرية"
              className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] mb-1">
              الاسم بالإنجليزية
            </label>
            <input
              type="text"
              dir="ltr"
              value={featTitleEn}
              onChange={(e) => setFeatTitleEn(e.target.value)}
              placeholder="Q-Bank"
              className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] mb-1">
              الوصف المختصر
            </label>
            <input
              type="text"
              value={featDesc}
              onChange={(e) => setFeatDesc(e.target.value)}
              placeholder="وصف تظهر للمستخدم في البطاقة"
              className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] mb-1">
              الرابط أو القسم *
            </label>
            <input
              type="text"
              dir="ltr"
              required
              value={featUrl}
              onChange={(e) => setFeatUrl(e.target.value)}
              placeholder="https://... أو #osce"
              className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-2 text-xs font-mono text-[#241C0B] dark:text-[#FAF3DC]"
            />
          </div>
          <div className="sm:col-span-2 flex gap-2">
            <select
              value={featIcon}
              onChange={(e) => setFeatIcon(e.target.value)}
              className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
            >
              {FEATURE_ICONS.map((ic) => (
                <option key={ic.value} value={ic.value}>
                  {ic.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={featSaving}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-3 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>إضافة</span>
            </button>
          </div>
        </form>

        {featuresLoading ? (
          <div className="text-xs text-[#6B5A32]">جاري تحميل الميزات...</div>
        ) : features.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E5D9AD] dark:border-[#334155] p-5 text-center text-xs text-[#6B5A32] dark:text-[#94A3B8]">
            لا توجد ميزات مخصصة مضافة حالياً. يمكنك إضافة روابط أو بوابات مخصصة أعلاه.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feat) => (
              <div
                key={feat.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] p-3.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-[#9E7316] shrink-0" />
                    <span className="font-display text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC] truncate">
                      {feat.titleAr}
                    </span>
                  </div>
                  {feat.description && (
                    <p className="text-[11px] text-[#5C4B24] dark:text-[#CBD5E1] line-clamp-2">
                      {feat.description}
                    </p>
                  )}
                  <div className="font-mono text-[10px] text-[#8A6212] dark:text-[#FBBF24] truncate" dir="ltr">
                    {feat.sectionUrl} · {feat.slug}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteFeature(feat)}
                  title="حذف الميزة"
                  className="shrink-0 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 p-1.5 text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Site-Wide Admin Control Center & Persistent User Vault Backup */}
      <section className="rounded-2xl border-2 border-[#D9A74A]/70 dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#334155] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#241C0B] dark:text-[#F8FAFC] flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-[#9E7316]" />
              <span>التحكم الشامل للمدير بالمنصة وخزنة حفظ المستخدمين</span>
            </h2>
            <p className="mt-1 text-xs text-[#6B5A32] dark:text-[#94A3B8]">
              تحكم بالإعلانات العامة، نظام الموافقة التلقائية أو اليدوية، وضع الصيانة، إيقاف أو تفعيل أي قسم بالكامل، وتصدير/استيراد خزنة بيانات المستخدمين لضمان عدم ضياعها أبداً.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={cloudSyncBusy}
              onClick={() => void handleCloudSync(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] px-3.5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${cloudSyncBusy ? 'animate-spin' : ''}`} />
              <span>تحديث ومزامنة الحسابات الآن</span>
            </button>
            <input
              ref={vaultFileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportVaultFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={vaultBusy}
              onClick={handleExportVault}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-3.5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تصدير خزنة المستخدمين JSON</span>
            </button>
            <button
              type="button"
              disabled={sourceZipBusy}
              onClick={handleExportSourceZip}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-3.5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              {sourceZipBusy ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{sourceZipBusy ? 'جاري ضغط الكود...' : 'تحميل كود البرنامج الكامل ZIP'}</span>
            </button>
            <button
              type="button"
              disabled={vaultBusy}
              onClick={() => vaultFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#9E7316] bg-[#FCF8E8] dark:bg-[#0F172A] px-3.5 py-2 text-xs font-bold text-[#8A6212] dark:text-[#FBBF24] cursor-pointer disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>استيراد واستعادة المستخدمين</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveSiteSettings} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#5C4B24] dark:text-[#CBD5E1] mb-1.5">
                <Megaphone className="h-4 w-4 text-[#9E7316]" />
                <span>شريط الإعلان والتنبيه العام لجميع المستخدمين</span>
              </label>
              <input
                type="text"
                value={siteSettings.announcementBanner}
                onChange={(e) =>
                  setSiteSettings((s) => ({...s, announcementBanner: e.target.value}))
                }
                placeholder="اتركه فارغاً لإخفائه، أو اكتب تنبيهاً يظهر أعلى الموقع..."
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-2 text-xs sm:text-sm text-[#241C0B] dark:text-[#F8FAFC]"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#5C4B24] dark:text-[#CBD5E1] mb-1.5">
                <Database className="h-4 w-4 text-[#9E7316]" />
                <span>رسالة وضع الصيانة (تظهر لغير المدير عند التفعيل)</span>
              </label>
              <input
                type="text"
                value={siteSettings.maintenanceMessage}
                onChange={(e) =>
                  setSiteSettings((s) => ({...s, maintenanceMessage: e.target.value}))
                }
                placeholder="الموقع قيد التحديث السريع..."
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-2 text-xs sm:text-sm text-[#241C0B] dark:text-[#F8FAFC]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-4 py-2.5 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={siteSettings.requireManualApproval}
                onChange={(e) =>
                  setSiteSettings((s) => ({...s, requireManualApproval: e.target.checked}))
                }
                className="h-4 w-4 accent-[#9E7316]"
              />
              <span>التسجيل الجديد يتطلب موافقة المدير يدوياً (عند الإلغاء يتفعل تلقائياً)</span>
            </label>

            <label className="inline-flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-2.5 text-xs font-bold text-rose-800 dark:text-rose-200 cursor-pointer">
              <input
                type="checkbox"
                checked={siteSettings.maintenanceMode}
                onChange={(e) =>
                  setSiteSettings((s) => ({...s, maintenanceMode: e.target.checked}))
                }
                className="h-4 w-4 accent-rose-600"
              />
              <span>تفعيل وضع الصيانة (إيقاف دخول المشتركين مؤقتاً مع بقاء دخول المدير)</span>
            </label>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#5C4B24] dark:text-[#CBD5E1]">
              تعطيل أو إخفاء أي قسم رئيسي على مستوى الموقع بالكامل (يبقى متاحاً للمدير فقط):
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {BUILTIN_SECTION_OPTIONS.map((sec) => {
                const isDisabled = siteSettings.disabledBuiltInSections.includes(sec.id);
                return (
                  <label
                    key={sec.id}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer ${
                      isDisabled
                        ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-bold'
                        : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isDisabled}
                      onChange={() => {
                        setSiteSettings((s) => ({
                          ...s,
                          disabledBuiltInSections: isDisabled
                            ? s.disabledBuiltInSections.filter((x) => x !== sec.id)
                            : [...s.disabledBuiltInSections, sec.id],
                        }));
                      }}
                      className="accent-rose-600"
                    />
                    <span className="truncate">{isDisabled ? `معطّل: ${sec.label}` : sec.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={settingsSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825E10] px-5 py-2.5 text-xs sm:text-sm font-bold text-white cursor-pointer disabled:opacity-50"
          >
            {settingsSaving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>حفظ وتطبيق إعدادات الموقع الشاملة</span>
          </button>
        </form>
      </section>
    </div>
  );
}
