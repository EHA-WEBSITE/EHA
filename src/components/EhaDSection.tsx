import {useEffect, useRef, useState} from 'react';
import {
  ArrowRight,
  Building2,
  CreditCard,
  Download,
  Eye,
  FileText,
  FileUp,
  Image as ImageIcon,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {EHA_INSTITUTIONS, EhaInstitution} from '../data/ehaInstitutions';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {AuthUser} from './AuthGate';
import {EhaBrandBadge} from './EhaBrandBadge';
import {EhaIdentityBuilders} from './EhaIdentityBuilders';
import {EhaInstitutionEmblem} from './EhaMinistryLogos';
import {EhaOfficialLetterBuilder} from './EhaOfficialLetterBuilder';

interface EhaDItem {
  id: string;
  departmentId: string;
  title: string;
  originalName: string;
  mimeType: string;
  kind: 'image' | 'document';
  sizeBytes: number;
  uploadedByEmail: string;
  createdAt: string;
}

interface EhaDSectionProps {
  currentUser: AuthUser;
  initialDepartmentId?: string | null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف المختار.'));
    reader.readAsDataURL(file);
  });
}

function AuthBlobImage({
  itemId,
  alt,
  className,
}: {
  itemId: string;
  alt: string;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    apiFetch(`/api/eha-d/items/${encodeURIComponent(itemId)}/file`)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        objUrl = URL.createObjectURL(blob);
        setSrc(objUrl);
      })
      .catch(() => {});

    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [itemId]);

  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#F7F0D4] dark:bg-[#2C2415] text-[#8A6212]">
        <ImageIcon className="h-5 w-5" />
      </div>
    );
  }

  return <img src={src} alt={alt} className={className} />;
}

export function EhaDSection({currentUser, initialDepartmentId}: EhaDSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [ehaDView, setEhaDView] = useState<'archive' | 'letter' | 'passport' | 'idcard'>('archive');
  const [selectedDept, setSelectedDept] = useState<EhaInstitution | null>(
    () => EHA_INSTITUTIONS.find((d) => d.id === initialDepartmentId) || null
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [items, setItems] = useState<EhaDItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  const [customTitle, setCustomTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<{
    title: string;
    mimeType: string;
    url: string;
  } | null>(null);

  const loadCounts = async () => {
    try {
      const res = await apiFetch('/api/eha-d/summary');
      const data = await safeReadJson<{counts?: Record<string, number>}>(res);
      if (res.ok && data?.counts) {
        setCounts(data.counts);
      }
    } catch {
      // ignore non-fatal count load errors
    }
  };

  const loadDepartmentItems = async (deptId: string) => {
    setLoadingItems(true);
    setErrorMessage(null);
    try {
      const res = await apiFetch(
        `/api/eha-d/items?departmentId=${encodeURIComponent(deptId)}`
      );
      const data = await safeReadJson<{items?: EhaDItem[]; error?: string}>(res);
      if (!res.ok || !data?.items) {
        throw new Error(data?.error || 'تعذر تحميل ملفات الجهة.');
      }
      setItems(data.items);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'حدث خطأ أثناء التحميل.');
    } finally {
      setLoadingItems(false);
    }
  };

  useEffect(() => {
    loadCounts();
  }, []);

  useEffect(() => {
    if (initialDepartmentId) {
      const found = EHA_INSTITUTIONS.find((d) => d.id === initialDepartmentId);
      if (found) setSelectedDept(found);
    }
  }, [initialDepartmentId]);

  useEffect(() => {
    if (selectedDept) {
      loadDepartmentItems(selectedDept.id);
    } else {
      setItems([]);
    }
  }, [selectedDept]);

  useEffect(() => {
    return () => {
      if (previewData?.url) {
        URL.revokeObjectURL(previewData.url);
      }
    };
  }, [previewData]);

  const handleUploadFile = async (file: File | undefined) => {
    if (!file || !selectedDept) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    if (file.size > 44 * 1024 * 1024) {
      setErrorMessage('الحد الأقصى للرفع المباشر للمستند الواحد هو 44 MB.');
      return;
    }

    setUploading(true);
    try {
      const base64 = await fileToBase64(file);
      const res = await apiFetch('/api/eha-d/items', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          departmentId: selectedDept.id,
          title: customTitle.trim() || file.name,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          fileBase64: base64,
        }),
      });
      const data = await safeReadJson<{item?: EhaDItem; error?: string}>(res);
      if (!res.ok || !data?.item) {
        throw new Error(data?.error || 'تعذر حفظ المستند أو الصورة.');
      }
      setItems((prev) => [data.item!, ...prev]);
      setCounts((prev) => ({
        ...prev,
        [selectedDept.id]: (prev[selectedDept.id] || 0) + 1,
      }));
      setCustomTitle('');
      setSuccessMessage(`تم رفع وحفظ «${data.item.title}» في ${selectedDept.name}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'فشل رفع الملف.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadItem = async (item: EhaDItem) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch(
        `/api/eha-d/items/${encodeURIComponent(item.id)}/file?download=1`
      );
      if (!res.ok) throw new Error('تعذر تنزيل الملف.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = item.originalName || item.title;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تنزيل الملف.');
    }
  };

  const handlePreviewItem = async (item: EhaDItem) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch(
        `/api/eha-d/items/${encodeURIComponent(item.id)}/file`
      );
      if (!res.ok) throw new Error('تعذر فتح المعاينة.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (previewData?.url) URL.revokeObjectURL(previewData.url);
      setPreviewData({title: item.title, mimeType: item.mimeType, url});
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر عرض الملف.');
    }
  };

  const handleDeleteItem = async (item: EhaDItem) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch(`/api/eha-d/items/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
      const data = await safeReadJson<{ok?: boolean; error?: string}>(res);
      if (!res.ok) {
        throw new Error(data?.error || 'تعذر حذف الملف.');
      }
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      if (selectedDept) {
        setCounts((prev) => ({
          ...prev,
          [selectedDept.id]: Math.max(0, (prev[selectedDept.id] || 1) - 1),
        }));
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حذف الملف.');
    }
  };

  const filteredInstitutions = EHA_INSTITUTIONS.filter((inst) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return inst.name.toLowerCase().includes(q) || inst.code.toLowerCase().includes(q);
  });

  if (selectedDept) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedDept(null);
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#5C4B24] dark:text-[#E5D9AD] hover:bg-[#F7F0D4] dark:hover:bg-[#2C2415] cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" />
              <span>رجوع إلى EHA-D</span>
            </button>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#9E7316] bg-[#FCF8E8] dark:bg-[#161209] text-[#9E7316]">
              <EhaInstitutionEmblem id={selectedDept.id} className="h-7 w-7" />
            </div>
            <div>
              <span className="font-mono text-xs font-bold text-[#9E7316]">
                {selectedDept.code ? `EHA-D · ${selectedDept.code}` : 'EHA-D'}
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                {selectedDept.name}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <EhaBrandBadge variant="corner" />
            <span className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] tabular-nums">
              {items.length} ملف محفوظ
            </span>
          </div>
        </div>

        {/* Upload Card */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!uploading) handleUploadFile(e.dataTransfer.files?.[0]);
          }}
          className="rounded-xl border border-dashed border-[#C7AC68] dark:border-[#6B5A32] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-4"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,image/*"
            onChange={(e) => handleUploadFile(e.target.files?.[0])}
            className="hidden"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-7">
              <label
                htmlFor="eha-d-doc-title"
                className="block text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] mb-1.5"
              >
                عنوان المستند أو الصورة (اختياري)
              </label>
              <input
                id="eha-d-doc-title"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="مثال: كتاب رسمي / قرار وزاري / صورة وثيقة..."
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2.5 text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                {uploading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>جاري الرفع والحفظ...</span>
                  </>
                ) : (
                  <>
                    <FileUp className="h-4 w-4" />
                    <span>رفع مستند أو صورة إلى هذه الجهة</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
            يمكنك سحب وإفلات ملف PDF أو Word أو PowerPoint أو Excel أو أي صورة (JPG / PNG) ليتم حفظها وأرشفتها ضمن {selectedDept.name}.
          </p>
        </div>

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

        {/* Saved Items Grid */}
        {loadingItems ? (
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-8 text-center text-sm text-[#6B5A32] dark:text-[#C5B488]">
            جاري تحميل ملفات {selectedDept.name}...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-10 text-center">
            <Building2 className="mx-auto h-8 w-8 text-[#9E7316]" />
            <p className="mt-3 font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              لا توجد مستندات أو صور مرفوعة بعد
            </p>
            <p className="mt-1 text-xs text-[#6B5A32] dark:text-[#C5B488]">
              استخدم زر الرفع أعلاه لإضافة مستندات وصور خاصة بـ {selectedDept.name}.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const canDelete =
                currentUser.role === 'admin' ||
                item.uploadedByEmail.toLowerCase() === currentUser.email.toLowerCase();
              const isPreviewable =
                item.kind === 'image' || item.mimeType === 'application/pdf';
              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#F7F0D4] dark:bg-[#2C2415] flex items-center justify-center">
                      {item.kind === 'image' ? (
                        <AuthBlobImage
                          itemId={item.id}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <FileText className="h-6 w-6 text-[#9E7316]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC] truncate">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-[#6B5A32] dark:text-[#C5B488] truncate">
                        {item.originalName}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-[#8A6212] dark:text-[#D4C59A] tabular-nums">
                        {formatBytes(item.sizeBytes)} · {item.kind === 'image' ? 'صورة' : 'مستند'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-3">
                    <div className="flex items-center gap-1.5">
                      {isPreviewable && (
                        <button
                          type="button"
                          onClick={() => handlePreviewItem(item)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] hover:bg-[#F7F0D4] cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>معاينة</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownloadItem(item)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#2E6B3E] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#235430] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>تنزيل</span>
                      </button>
                    </div>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item)}
                        aria-label={`حذف ${item.title}`}
                        className="inline-flex items-center gap-1 rounded-md border border-[#F5B7B1] dark:border-[#7F1D1D] px-2 py-1.5 text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Modal Preview */}
        {previewData && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-4xl rounded-2xl border border-[#E5D9AD] bg-[#FFFDF6] dark:bg-[#1E190E] overflow-hidden shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] px-5 py-3.5">
                <h3 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC] truncate">
                  {previewData.title}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(previewData.url);
                    setPreviewData(null);
                  }}
                  className="rounded-lg p-1.5 text-[#5C4B24] hover:bg-[#F7F0D4] dark:text-[#E5D9AD] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="max-h-[78vh] overflow-auto p-4 bg-[#FCF8E8] dark:bg-[#161209] flex justify-center">
                {previewData.mimeType.startsWith('image/') ? (
                  <img
                    src={previewData.url}
                    alt={previewData.title}
                    className="max-h-[70vh] w-auto rounded-lg object-contain"
                  />
                ) : (
                  <iframe
                    src={previewData.url}
                    title={previewData.title}
                    className="h-[70vh] w-full rounded-lg border border-[#E5D9AD]"
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="font-mono text-xs font-bold tracking-wider text-[#9E7316]">
            EHA-D
          </p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            أرشيف ومستندات EHA-D ({EHA_INSTITUTIONS.length})
          </h1>
          <p className="mt-2 text-sm text-[#5C4B24] dark:text-[#D4C59A]">
            اختر أي قسم أو وزارة داخل EHA-D لرفع المستندات والصور الخاصة به وتنزيلها ومعاينتها في أي وقت.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {ehaDView === 'archive' && (
            <div className="relative flex-1 sm:w-72">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث داخل EHA-D..."
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] py-2.5 pr-9 pl-3 text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
              />
            </div>
          )}
          <EhaBrandBadge variant="corner" />
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#D9A74A]/70 dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] p-3">
        <button
          type="button"
          onClick={() => setEhaDView('archive')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer transition ${
            ehaDView === 'archive'
              ? 'bg-[#9E7316] text-white shadow-xs'
              : 'bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#F7F0D4]'
          }`}
        >
          <Building2 className="h-4 w-4" />
          <span>أرشيف EHA-D ({EHA_INSTITUTIONS.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setEhaDView('letter')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer transition ${
            ehaDView === 'letter'
              ? 'bg-[#7D5A0E] text-[#FDE68A] shadow-xs ring-1 ring-[#D9A74A]'
              : 'bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#F7F0D4]'
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>إنشاء قالب رسمي (كتاب / أمر إداري)</span>
        </button>

        {currentUser.role === 'admin' && (
          <>
            <button
              type="button"
              onClick={() => setEhaDView('passport')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer transition ${
                ehaDView === 'passport'
                  ? 'bg-[#0A2249] text-[#F3D278] shadow-xs'
                  : 'bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#F7F0D4]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>إصدار جواز EHA (40 صفحة)</span>
            </button>
            <button
              type="button"
              onClick={() => setEhaDView('idcard')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer transition ${
                ehaDView === 'idcard'
                  ? 'bg-[#0B4D3E] text-white shadow-xs'
                  : 'bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#F7F0D4]'
              }`}
            >
              <CreditCard className="h-4 w-4" />
              <span>إصدار البطاقة الموحدة (كاميرا + PDF)</span>
            </button>
          </>
        )}
      </div>

      {ehaDView === 'letter' ? (
        <EhaOfficialLetterBuilder />
      ) : currentUser.role === 'admin' && ehaDView !== 'archive' ? (
        <EhaIdentityBuilders key={ehaDView} initialMode={ehaDView} />
      ) : (
      <div className="space-y-4">
        {/* 1. Royal Court at the very top (No numeric prefix) */}
        {filteredInstitutions
          .filter((inst) => inst.category === 'royal')
          .map((inst) => {
            const itemCount = counts[inst.id] || 0;
            return (
              <button
                key={inst.id}
                type="button"
                onClick={() => setSelectedDept(inst)}
                className="group flex w-full items-center justify-between gap-4 rounded-2xl border-2 border-[#9E7316] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 text-right shadow-sm hover:bg-[#F7F0D4]/80 dark:hover:bg-[#2C2415] cursor-pointer"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-[#9E7316] bg-[#FCF8E8] dark:bg-[#161209] text-[#9E7316] group-hover:bg-[#9E7316] group-hover:text-white transition-colors shadow-inner">
                    <EhaInstitutionEmblem id={inst.id} className="h-8 w-8" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#9E7316]">
                      المقام السامي
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                      {inst.name}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg border border-[#9E7316] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] tabular-nums">
                  {itemCount} ملف
                </span>
              </button>
            );
          })}

        {/* 2. Cabinet on Right and Shura Council on Left (No numeric prefix) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filteredInstitutions
            .filter((inst) => inst.category === 'cabinet' || inst.category === 'shura')
            .map((inst) => {
              const itemCount = counts[inst.id] || 0;
              return (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => setSelectedDept(inst)}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-[#9E7316]/70 dark:border-[#6B5A32] bg-[#FFFDF6] dark:bg-[#1E190E] p-4.5 text-right transition-colors hover:border-[#9E7316] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#2C2415] cursor-pointer shadow-xs"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#9E7316] bg-[#FCF8E8] dark:bg-[#161209] text-[#9E7316] group-hover:bg-[#9E7316] group-hover:text-white transition-colors">
                      <EhaInstitutionEmblem id={inst.id} className="h-7 w-7" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC] truncate">
                        {inst.name}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1 font-mono text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] tabular-nums">
                    {itemCount}
                  </span>
                </button>
              );
            })}
        </div>

        {/* 3. Ministries ONLY numbered 01 to 16 */}
        <div className="border-t border-[#E5D9AD] dark:border-[#3A301A] pt-4 mt-4">
          <h3 className="font-display text-base font-bold text-[#7D5A0E] dark:text-[#FBBF24] mb-3">
            وزارات EHA-D (01 – 16)
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredInstitutions
              .filter((inst) => inst.category === 'ministry')
              .map((inst) => {
                const itemCount = counts[inst.id] || 0;
                return (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => setSelectedDept(inst)}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 text-right transition-colors hover:border-[#9E7316] hover:bg-[#F7F0D4]/60 dark:hover:bg-[#2C2415] cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#9E7316] group-hover:bg-[#9E7316] group-hover:text-white transition-colors">
                        <EhaInstitutionEmblem id={inst.id} className="h-6 w-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] font-bold text-[#8A6212] dark:text-[#FBBF24]">
                          {inst.code}
                        </div>
                        <div className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC] truncate">
                          {inst.name}
                        </div>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1 font-mono text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] tabular-nums">
                      {itemCount}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
