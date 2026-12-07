import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  CloudUpload,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Music,
  Play,
  Plus,
  Presentation,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {AuthUser} from './AuthGate';
import {EhaBrandBadge} from './EhaBrandBadge';
import {apiFetch, safeReadJson} from '../utils/apiClient';

interface SharedLectureItem {
  id: string;
  title: string;
  subject: string;
  description: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploaderId: string;
  uploaderName: string;
  createdAt: string;
  mediaToken?: string;
}

function buildLectureFileUrl(
  item: Pick<SharedLectureItem, 'id' | 'mediaToken'>,
  inline: boolean
): string {
  const params = new URLSearchParams();
  if (inline) params.set('inline', '1');
  if (item.mediaToken) params.set('mt', item.mediaToken);
  const qs = params.toString();
  return `/api/shared-lectures/${encodeURIComponent(item.id)}/download${qs ? `?${qs}` : ''}`;
}

interface SharedLecturesSectionProps {
  currentUser: AuthUser;
}

type MediaKind = 'video' | 'image' | 'pdf' | 'ppt' | 'audio' | 'doc';
type MediaFilter = 'all' | MediaKind;

const SUBJECT_OPTIONS: string[] = [
  'الكل',
  'Internal Medicine',
  'General Surgery',
  'Pediatrics',
  'Obstetrics & Gynecology',
  'Pharmacology',
  'ECG',
  'OSCE',
  'English',
  'عام / أخرى',
];

const MEDIA_TABS: Array<{id: MediaFilter; label: string}> = [
  {id: 'all', label: 'الكل'},
  {id: 'video', label: 'فيديو'},
  {id: 'image', label: 'صور'},
  {id: 'pdf', label: 'PDF'},
  {id: 'ppt', label: 'عروض PPT'},
  {id: 'doc', label: 'مستندات وصوت'},
];

const CHUNK_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB binary chunks for multi-GB reliability

function detectMediaKind(item: Pick<SharedLectureItem, 'mimeType' | 'originalName'>): MediaKind {
  const mime = (item.mimeType || '').toLowerCase();
  const name = (item.originalName || '').toLowerCase();
  if (mime.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|m4v)$/.test(name)) return 'video';
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/.test(name)) return 'image';
  if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (
    mime.includes('presentation') ||
    mime.includes('powerpoint') ||
    /\.(ppt|pptx|key)$/.test(name)
  ) {
    return 'ppt';
  }
  if (mime.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac)$/.test(name)) return 'audio';
  return 'doc';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ar-IQ', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

function StudioThumbnail({
  item,
  kind,
  onOpenPreview,
}: {
  item: SharedLectureItem;
  kind: MediaKind;
  onOpenPreview: (item: SharedLectureItem) => void;
}) {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const inlineUrl = buildLectureFileUrl(item, true);

  useEffect(() => {
    if (kind !== 'image') return;
    let active = true;
    let objUrl: string | null = null;
    apiFetch(inlineUrl)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        objUrl = URL.createObjectURL(blob);
        setImgSrc(objUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [inlineUrl, kind]);

  if (kind === 'image') {
    return (
      <button
        type="button"
        onClick={() => onOpenPreview(item)}
        className="group relative h-44 w-full overflow-hidden rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#F7F0D4] dark:bg-[#161209] cursor-pointer"
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[#9E7316]">
            <ImageIcon className="h-8 w-8" />
          </div>
        )}
        <span className="absolute bottom-2 left-2 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white flex items-center gap-1">
          <Eye className="h-3 w-3" />
          <span>معاينة الصورة</span>
        </span>
      </button>
    );
  }

  if (kind === 'video') {
    return (
      <div className="relative h-44 w-full overflow-hidden rounded-xl border border-[#D9A74A]/60 bg-slate-950">
        <video
          src={inlineUrl}
          preload="none"
          playsInline
          muted
          className="h-full w-full object-cover opacity-85"
        />
        <button
          type="button"
          onClick={() => onOpenPreview(item)}
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/35 hover:bg-black/20 transition cursor-pointer"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#9E7316] text-white shadow-lg">
            <Play className="h-5 w-5 fill-current mr-0.5" />
          </span>
          <span className="rounded-md bg-black/70 px-2.5 py-0.5 text-[11px] font-bold text-white">
            تشغيل الفيديو (بث مباشر)
          </span>
        </button>
      </div>
    );
  }

  const badgeConfig =
    kind === 'pdf'
      ? {
          bg: 'from-rose-50 to-amber-50 dark:from-rose-950/30 dark:to-[#1E190E]',
          icon: <FileText className="h-10 w-10 text-rose-700 dark:text-rose-400" />,
          tag: 'ملف PDF',
        }
      : kind === 'ppt'
      ? {
          bg: 'from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-[#1E190E]',
          icon: <Presentation className="h-10 w-10 text-amber-700 dark:text-amber-400" />,
          tag: 'عرض PowerPoint',
        }
      : kind === 'audio'
      ? {
          bg: 'from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-[#1E190E]',
          icon: <Music className="h-10 w-10 text-emerald-700 dark:text-emerald-400" />,
          tag: 'مقطع صوتي',
        }
      : {
          bg: 'from-sky-50 to-indigo-50 dark:from-sky-950/30 dark:to-[#1E190E]',
          icon: <FileSpreadsheet className="h-10 w-10 text-sky-700 dark:text-sky-400" />,
          tag: 'مستند / ملزمة',
        };

  return (
    <button
      type="button"
      onClick={() => onOpenPreview(item)}
      className={`flex h-44 w-full flex-col items-center justify-center gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-gradient-to-br ${badgeConfig.bg} p-4 cursor-pointer hover:border-[#9E7316] transition`}
    >
      {badgeConfig.icon}
      <span className="rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-white/80 dark:bg-[#161209] px-2.5 py-0.5 text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A]">
        {badgeConfig.tag}
      </span>
      <span className="max-w-full truncate text-[11px] font-mono text-[#786337] dark:text-[#C5B488]">
        {item.originalName}
      </span>
    </button>
  );
}

export function SharedLecturesSection({currentUser}: SharedLecturesSectionProps) {
  const [lectures, setLectures] = useState<SharedLectureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('الكل');
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showUploadModal, setShowUploadModal] = useState(false);

  const [titleInput, setTitleInput] = useState('');
  const [subjectInput, setSubjectInput] = useState('Internal Medicine');
  const [descInput, setDescInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    percent: number;
    uploadedBytes: number;
    totalBytes: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<SharedLectureItem | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortUploadRef = useRef<{aborted: boolean; uploadId: string | null}>({
    aborted: false,
    uploadId: null,
  });

  const fetchLectures = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/shared-lectures');
      if (res.ok) {
        const data = await safeReadJson<{lectures?: SharedLectureItem[]}>(res);
        setLectures(data.lectures || []);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLectures();
  }, []);

  useEffect(() => {
    if (!previewItem) {
      if (previewBlobUrl) {
        URL.revokeObjectURL(previewBlobUrl);
        setPreviewBlobUrl(null);
      }
      return;
    }

    const kind = detectMediaKind(previewItem);
    // Videos & audio stream directly with HTTP 206 Byte-Range requests via inline=1
    if (kind === 'video' || kind === 'audio') {
      setPreviewBlobUrl(null);
      setPreviewLoading(false);
      return;
    }

    if (kind === 'image' || kind === 'pdf') {
      let active = true;
      let createdUrl: string | null = null;
      setPreviewLoading(true);
      apiFetch(`/api/shared-lectures/${encodeURIComponent(previewItem.id)}/download?inline=1`)
        .then((res) => (res.ok ? res.blob() : null))
        .then((blob) => {
          if (!active) return;
          if (blob) {
            createdUrl = URL.createObjectURL(blob);
            setPreviewBlobUrl(createdUrl);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setPreviewLoading(false);
        });
      return () => {
        active = false;
        if (createdUrl) URL.revokeObjectURL(createdUrl);
      };
    }

    setPreviewBlobUrl(null);
    setPreviewLoading(false);
  }, [previewItem]);

  const handleCancelUpload = async () => {
    abortUploadRef.current.aborted = true;
    const ulId = abortUploadRef.current.uploadId;
    if (ulId) {
      await apiFetch(`/api/shared-lectures/upload-chunk/${encodeURIComponent(ulId)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
    setUploading(false);
    setUploadProgress(null);
  };

  const handleUploadSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg('يرجى اختيار ملف المحاضرة أولاً.');
      return;
    }
    const cleanTitle = titleInput.trim();
    if (!cleanTitle) {
      setErrorMsg('يرجى كتابة عنوان المحاضرة.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);

    const uploadId = `ul_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    abortUploadRef.current = {aborted: false, uploadId};
    const totalBytes = selectedFile.size;
    setUploadProgress({percent: 0, uploadedBytes: 0, totalBytes});

    try {
      let offset = 0;
      while (offset < totalBytes) {
        if (abortUploadRef.current.aborted) {
          throw new Error('تم إلغاء الرفع.');
        }
        const nextEnd = Math.min(totalBytes, offset + CHUNK_SIZE_BYTES);
        const slice = selectedFile.slice(offset, nextEnd);
        const chunkRes = await apiFetch(
          `/api/shared-lectures/upload-chunk?uploadId=${encodeURIComponent(uploadId)}`,
          {
            method: 'POST',
            headers: {'Content-Type': 'application/octet-stream'},
            body: slice,
          }
        );
        if (!chunkRes.ok) {
          const err = await safeReadJson<{error?: string}>(chunkRes).catch(() => ({error: undefined}));
          throw new Error(err.error || 'فشل إرسال جزء من الملف.');
        }
        offset = nextEnd;
        const pct = totalBytes > 0 ? Math.min(99, Math.round((offset / totalBytes) * 100)) : 100;
        setUploadProgress({percent: pct, uploadedBytes: offset, totalBytes});
      }

      if (abortUploadRef.current.aborted) {
        throw new Error('تم إلغاء الرفع.');
      }

      const completeRes = await apiFetch('/api/shared-lectures/complete', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          uploadId,
          title: cleanTitle,
          subject: subjectInput,
          description: descInput.trim() || undefined,
          fileName: selectedFile.name,
          fileType: selectedFile.type || 'application/octet-stream',
        }),
      });
      if (!completeRes.ok) {
        const err = await safeReadJson<{error?: string}>(completeRes).catch(() => ({error: undefined}));
        throw new Error(err.error || 'فشل تثبيت المحاضرة بعد اكتمال الرفع.');
      }

      setUploadProgress({percent: 100, uploadedBytes: totalBytes, totalBytes});
      setTitleInput('');
      setDescInput('');
      setSelectedFile(null);
      setShowUploadModal(false);
      setUploadProgress(null);
      await fetchLectures();
    } catch (err) {
      await apiFetch(`/api/shared-lectures/upload-chunk/${encodeURIComponent(uploadId)}`, {
        method: 'DELETE',
      }).catch(() => {});
      if (!abortUploadRef.current.aborted) {
        setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء الرفع.');
      }
      setUploadProgress(null);
    } finally {
      setUploading(false);
      abortUploadRef.current = {aborted: false, uploadId: null};
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await apiFetch(`/api/shared-lectures/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setLectures((prev) => prev.filter((l) => l.id !== id));
        setConfirmDeleteId(null);
        if (previewItem?.id === id) setPreviewItem(null);
      }
    } catch {
      // ignore
    }
  };

  const stats = useMemo(() => {
    let totalBytes = 0;
    const counts: Record<MediaFilter, number> = {
      all: lectures.length,
      video: 0,
      image: 0,
      pdf: 0,
      ppt: 0,
      audio: 0,
      doc: 0,
    };
    for (const item of lectures) {
      totalBytes += item.sizeBytes || 0;
      const k = detectMediaKind(item);
      counts[k] = (counts[k] || 0) + 1;
    }
    return {totalBytes, counts};
  }, [lectures]);

  const filteredLectures = useMemo(() => {
    return lectures.filter((l) => {
      const kind = detectMediaKind(l);
      const matchMedia =
        mediaFilter === 'all' ||
        (mediaFilter === 'doc' ? kind === 'doc' || kind === 'audio' : kind === mediaFilter);
      const matchSubject =
        selectedSubject === 'الكل' ||
        l.subject.toLowerCase().includes(selectedSubject.toLowerCase());
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        l.title.toLowerCase().includes(q) ||
        l.uploaderName.toLowerCase().includes(q) ||
        l.subject.toLowerCase().includes(q) ||
        l.originalName.toLowerCase().includes(q);
      return matchMedia && matchSubject && matchQuery;
    });
  }, [lectures, mediaFilter, selectedSubject, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            أستوديو المحاضرات والملازم الطبية المشترك · يدعم رفع الملفات الكبيرة والبث المباشر
          </p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            أستوديو المحاضرات المشتركة
          </h1>
          <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5C4B24] dark:text-[#D4C59A]">
            استعرض مقاطع الفيديو التعليمية، الصور التوضيحية، ملفات الـ PDF، وعروض الـ PowerPoint في أستوديو منظم مع بث فوري ومشاركة لجميع المشتركين.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-[#6B5A32] dark:text-[#C5B488]">
            <span className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1">
              إجمالي الملفات: {lectures.length}
            </span>
            <span className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1 font-mono">
              المساحة المستخدمة: {formatFileSize(stats.totalBytes)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#9E7316] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md hover:bg-[#825D10] cursor-pointer"
          >
            <CloudUpload className="h-4 w-4" />
            <span>رفع محاضرة أو فيديو كبير</span>
          </button>
          <EhaBrandBadge variant="corner" />
        </div>
      </section>

      {/* Media Studio Tabs + View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {MEDIA_TABS.map((tab) => {
            const active = mediaFilter === tab.id;
            const count =
              tab.id === 'doc' ? stats.counts.doc + stats.counts.audio : stats.counts[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMediaFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer transition ${
                  active
                    ? 'border-[#9E7316] bg-[#9E7316] text-white shadow-xs'
                    : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#F7F0D4]'
                }`}
              >
                {tab.id === 'video' && <Film className="h-3.5 w-3.5" />}
                {tab.id === 'image' && <ImageIcon className="h-3.5 w-3.5" />}
                {tab.id === 'pdf' && <FileText className="h-3.5 w-3.5" />}
                {tab.id === 'ppt' && <Presentation className="h-3.5 w-3.5" />}
                <span>{tab.label}</span>
                <span
                  className={`rounded px-1.5 py-0.2 font-mono text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-[#FCF8E8] dark:bg-[#161209]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            title="عرض الأستوديو"
            className={`rounded-lg p-1.5 cursor-pointer ${
              viewMode === 'grid' ? 'bg-[#9E7316] text-white' : 'text-[#5C4B24] dark:text-[#D4C59A]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            title="عرض القائمة"
            className={`rounded-lg p-1.5 cursor-pointer ${
              viewMode === 'list' ? 'bg-[#9E7316] text-white' : 'text-[#5C4B24] dark:text-[#D4C59A]'
            }`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Search & Subject Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-4 py-2.5 shadow-xs max-w-md">
          <Search className="h-4 w-4 text-[#9E7316] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالعنوان، اسم الملف، المادة، أو الناشر..."
            className="w-full bg-transparent text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC] placeholder:text-[#8A7548] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto py-1">
          {SUBJECT_OPTIONS.map((sub) => {
            const active = selectedSubject === sub;
            return (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSubject(sub)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                  active
                    ? 'border-[#2E6B3E] bg-[#2E6B3E] text-white shadow-xs'
                    : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#F7F0D4]'
                }`}
              >
                {sub}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lectures Studio Gallery or List */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-sm font-medium text-[#7D5A0E] dark:text-[#FBBF24]">
          <RefreshCw className="h-6 w-6 animate-spin ml-2" />
          جاري تحميل أستوديو المحاضرات المشتركة...
        </div>
      ) : filteredLectures.length === 0 ? (
        <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-12 text-center space-y-3">
          <FolderOpen className="mx-auto h-12 w-12 text-[#9E7316]" />
          <h3 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            لا توجد ملفات مطابقة لهذا الفلتر حالياً
          </h3>
          <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
            يمكنك رفع محاضرات الفيديو أو الصور أو الملازم والـ PPT لتظهر منظمة في الأستوديو لجميع المستخدمين.
          </p>
          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] px-4 py-2 text-xs font-semibold text-white mt-2 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>رفع ملف جديد</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLectures.map((item) => {
            const canDelete =
              currentUser.role === 'admin' || item.uploaderId === currentUser.id;
            const kind = detectMediaKind(item);
            const isConfirming = confirmDeleteId === item.id;

            return (
              <div
                key={item.id}
                className="group flex flex-col justify-between rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 shadow-xs hover:border-[#9E7316] transition space-y-3"
              >
                <StudioThumbnail item={item} kind={kind} onOpenPreview={setPreviewItem} />

                <div className="space-y-2 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#FCF6DE] dark:bg-[#2C2415] px-2 py-0.5 text-[11px] font-bold text-[#8A6212] dark:text-[#FBBF24]">
                      {item.subject}
                    </span>
                    <span className="text-[11px] font-mono text-[#786337] dark:text-[#C5B488]">
                      {formatFileSize(item.sizeBytes)}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC] line-clamp-2">
                    {item.title}
                  </h3>

                  {item.description && (
                    <p className="text-xs text-[#5C4B24] dark:text-[#D4C59A] line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="border-t border-[#E5D9AD] dark:border-[#3A301A] pt-3 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-[#6B5A32] dark:text-[#C5B488] truncate">
                    <strong className="text-[#241C0B] dark:text-[#FAF3DC]">
                      {item.uploaderName}
                    </strong>
                    {item.createdAt ? ` · ${formatShortDate(item.createdAt)}` : ''}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] hover:border-[#9E7316] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>عرض</span>
                    </button>
                    <a
                      href={buildLectureFileUrl(item, false)}
                      download={item.originalName}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#9E7316] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#825D10] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>تنزيل</span>
                    </a>

                    {canDelete &&
                      (isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-bold text-white cursor-pointer"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-[#E5D9AD] px-2 py-1 text-[11px] font-semibold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          title="حذف المحاضرة"
                          className="inline-flex items-center justify-center rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 p-1.5 text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-[#E5D9AD] dark:divide-[#3A301A] rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] overflow-hidden">
          {filteredLectures.map((item) => {
            const canDelete =
              currentUser.role === 'admin' || item.uploaderId === currentUser.id;
            const kind = detectMediaKind(item);
            const isConfirming = confirmDeleteId === item.id;
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-[#FCF8E8] dark:hover:bg-[#161209]"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#9E7316]">
                    {kind === 'video' ? (
                      <Film className="h-5 w-5" />
                    ) : kind === 'image' ? (
                      <ImageIcon className="h-5 w-5" />
                    ) : kind === 'ppt' ? (
                      <Presentation className="h-5 w-5" />
                    ) : (
                      <FileText className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-[#241C0B] dark:text-[#FAF3DC] truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#6B5A32] dark:text-[#C5B488] truncate">
                      {item.subject} · {formatFileSize(item.sizeBytes)} · {item.uploaderName}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="rounded-lg border border-[#E5D9AD] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] cursor-pointer"
                  >
                    معاينة / تشغيل
                  </button>
                  <a
                    href={buildLectureFileUrl(item, false)}
                    download={item.originalName}
                    className="rounded-lg bg-[#9E7316] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    تنزيل
                  </a>
                  {canDelete &&
                    (isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-[#E5D9AD] px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          تراجع
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="rounded-lg border border-rose-300 bg-rose-50 p-1.5 text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Theater Preview Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-4xl rounded-2xl border border-[#D9A74A] bg-[#FFFDF6] dark:bg-[#1E190E] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC] truncate">
                  {previewItem.title}
                </h3>
                <p className="text-[11px] text-[#6B5A32] dark:text-[#C5B488] truncate">
                  {previewItem.subject} · {previewItem.originalName} ({formatFileSize(previewItem.sizeBytes)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg p-1.5 text-[#5C4B24] hover:bg-[#F7F0D4] dark:text-[#E5D9AD] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[76vh] overflow-auto bg-[#120F08] p-4 flex flex-col items-center justify-center">
              {(() => {
                const k = detectMediaKind(previewItem);
                const inlineUrl = buildLectureFileUrl(previewItem, true);
                if (k === 'video') {
                  return (
                    <video
                      src={inlineUrl}
                      controls
                      autoPlay
                      playsInline
                      className="max-h-[66vh] w-full rounded-xl bg-black"
                    />
                  );
                }
                if (k === 'audio') {
                  return (
                    <div className="w-full max-w-lg rounded-xl bg-[#FFFDF6] dark:bg-[#1E190E] p-6 space-y-3 text-center">
                      <Music className="mx-auto h-10 w-10 text-[#9E7316]" />
                      <audio src={inlineUrl} controls className="w-full" />
                    </div>
                  );
                }
                if (previewLoading) {
                  return (
                    <div className="py-12 text-xs text-[#FDE68A] flex items-center gap-2">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>جاري تحميل المعاينة...</span>
                    </div>
                  );
                }
                if (k === 'image' && previewBlobUrl) {
                  return (
                    <img
                      src={previewBlobUrl}
                      alt={previewItem.title}
                      className="max-h-[68vh] w-auto rounded-lg object-contain"
                    />
                  );
                }
                if (k === 'pdf' && previewBlobUrl) {
                  return (
                    <iframe
                      src={previewBlobUrl}
                      title={previewItem.title}
                      className="h-[68vh] w-full rounded-lg bg-white"
                    />
                  );
                }
                return (
                  <div className="rounded-xl bg-[#FFFDF6] dark:bg-[#1E190E] p-8 text-center space-y-3 max-w-md">
                    <FileText className="mx-auto h-10 w-10 text-[#9E7316]" />
                    <p className="text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                      ملف {previewItem.originalName} جاهز للتنزيل المباشر بكامل دقته
                    </p>
                    <a
                      href={buildLectureFileUrl(previewItem, false)}
                      download={previewItem.originalName}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#9E7316] px-5 py-2.5 text-xs font-bold text-white"
                    >
                      <Download className="h-4 w-4" />
                      <span>تنزيل الملف الآن</span>
                    </a>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Chunked Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
              <h2 className="font-display text-lg font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                رفع محاضرة أو فيديو كبير إلى الأستوديو
              </h2>
              <button
                type="button"
                disabled={uploading}
                onClick={() => setShowUploadModal(false)}
                className="text-xs font-bold text-[#6B5A32] hover:text-[#241C0B] cursor-pointer disabled:opacity-40"
              >
                ✕ إغلاق
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  عنوان المحاضرة أو الملف *
                </label>
                <input
                  type="text"
                  required
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="مثال: محاضرة أمراض الشريان التاجي - فيديو HD"
                  className="w-full rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2.5 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  المادة الدراسية *
                </label>
                <select
                  value={subjectInput}
                  onChange={(e) => setSubjectInput(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2.5 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
                >
                  {SUBJECT_OPTIONS.filter((s) => s !== 'الكل').map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  وصف مختصر (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={descInput}
                  onChange={(e) => setDescInput(e.target.value)}
                  placeholder="ملاحظات حول المحاضرة، رقم الفصل، أو المصدر..."
                  className="w-full rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
                />
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  required
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#C7AC68] bg-[#FCF8E8] dark:bg-[#161209] py-4 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] hover:bg-[#F7F0D4] cursor-pointer"
                >
                  <CloudUpload className="h-5 w-5" />
                  <span>
                    {selectedFile
                      ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                      : 'اختر ملف المحاضرة (فيديو MP4/MOV، صور، PDF، PPTX، Word، صوت)'}
                  </span>
                </button>
              </div>

              {uploadProgress && (
                <div className="space-y-1.5 rounded-xl border border-[#D9A74A] bg-[#FCF8E8] dark:bg-[#161209] p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                    <span>جاري الرفع المجزّأ الآمن...</span>
                    <span className="font-mono">{uploadProgress.percent}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E5D9AD] dark:bg-[#3A301A]">
                    <div
                      className="h-full bg-[#9E7316] transition-all duration-200"
                      style={{width: `${uploadProgress.percent}%`}}
                    />
                  </div>
                  <div className="text-[11px] font-mono text-[#6B5A32] dark:text-[#C5B488]">
                    {formatFileSize(uploadProgress.uploadedBytes)} / {formatFileSize(uploadProgress.totalBytes)}
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-lg border border-rose-300 bg-rose-50 p-2.5 text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                {uploading ? (
                  <button
                    type="button"
                    onClick={handleCancelUpload}
                    className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 cursor-pointer"
                  >
                    إلغاء الرفع
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(false)}
                    className="rounded-xl border border-[#E5D9AD] px-4 py-2 text-xs font-semibold text-[#5C4B24] hover:bg-[#FCF8E8] cursor-pointer"
                  >
                    إلغاء
                  </button>
                )}
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#9E7316] px-5 py-2 text-xs font-bold text-white hover:bg-[#825D10] disabled:opacity-50 cursor-pointer"
                >
                  {uploading ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>جاري الرفع...</span>
                    </>
                  ) : (
                    <span>رفع ونشر بالأستوديو</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
