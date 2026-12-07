import {useEffect, useRef, useState} from 'react';
import {
  FileImage,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  PenTool,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  exportTypedDocumentDocx,
  exportTypedDocumentPdf,
  exportTypedDocumentPng,
  renderTypedDocumentPng,
  TypedBlock,
  TypedDocumentData,
} from '../utils/documentExporters';
import {EncodedImagePayload, readImageFileAsPayload} from '../utils/imageFileHelper';
import {
  clearLocalDraft,
  dismissServerJob,
  fetchLatestServerJobs,
  fetchServerJob,
  loadLocalDraft,
  saveLocalDraft,
  startServerBackgroundJob,
} from '../utils/jobPersistence';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ToolHistoryDrawer} from './ToolHistoryDrawer';
import {ZeroStorageBar} from './ZeroStorageBar';

interface HandwritingDraftState {
  languageHint: 'auto' | 'ar' | 'en';
  typedDoc: TypedDocumentData | null;
  previewPngUrl: string | null;
  activeJobId: string | null;
}

const HANDWRITING_DRAFT_KEY = 'handwriting_v1';

export function HandwritingConverterSection() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);

  const [images, setImages] = useState<EncodedImagePayload[]>([]);
  const [languageHint, setLanguageHint] = useState<'auto' | 'ar' | 'en'>('auto');
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [typedDoc, setTypedDoc] = useState<TypedDocumentData | null>(null);
  const [previewPngUrl, setPreviewPngUrl] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [autoClear, setAutoClear] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const applyCompletedDocument = async (
    rawDoc: TypedDocumentData,
    langHint: 'auto' | 'ar' | 'en'
  ) => {
    const normalizedDoc: TypedDocumentData = {
      ...rawDoc,
      direction:
        langHint === 'en'
          ? 'ltr'
          : langHint === 'ar'
          ? 'rtl'
          : rawDoc.direction === 'ltr'
          ? 'ltr'
          : 'rtl',
      blocks: Array.isArray(rawDoc.blocks) ? rawDoc.blocks : [],
    };
    setTypedDoc(normalizedDoc);
    try {
      const rendered = await renderTypedDocumentPng(normalizedDoc);
      setPreviewPngUrl(rendered);
    } catch {
      setPreviewPngUrl(null);
    }
  };

  const startPollingHandwriting = (
    jobId: string,
    langHint: 'auto' | 'ar' | 'en'
  ) => {
    stopPolling();
    setActiveJobId(jobId);
    setIsProcessing(true);

    const pollOnce = async () => {
      const job = await fetchServerJob<unknown, {document?: TypedDocumentData}>(
        jobId
      );
      if (!job) return;
      if (job.status === 'completed' && job.resultData?.document) {
        stopPolling();
        setIsProcessing(false);
        setActiveJobId(null);
        setHistoryRefreshTick((t) => t + 1);
        await applyCompletedDocument(job.resultData.document, langHint);
      } else if (job.status === 'failed') {
        stopPolling();
        setIsProcessing(false);
        setActiveJobId(null);
        setErrorMessage(job.errorMessage || 'تعذر قراءة الخط اليدوي وتحويله.');
      }
    };

    void pollOnce();
    pollTimerRef.current = window.setInterval(() => {
      void pollOnce();
    }, 700);
  };

  useEffect(() => {
    const draft = loadLocalDraft<HandwritingDraftState>(HANDWRITING_DRAFT_KEY);
    if (draft) {
      if (draft.languageHint) setLanguageHint(draft.languageHint);
      if (draft.typedDoc) setTypedDoc(draft.typedDoc);
      if (draft.previewPngUrl) setPreviewPngUrl(draft.previewPngUrl);
      if (draft.activeJobId) {
        startPollingHandwriting(draft.activeJobId, draft.languageHint || 'auto');
      }
    } else {
      void (async () => {
        const jobs = await fetchLatestServerJobs<
          unknown,
          {document?: TypedDocumentData}
        >('handwriting', 1);
        const latest = jobs[0];
        if (!latest) return;
        if (latest.status === 'running' || latest.status === 'pending') {
          startPollingHandwriting(latest.id, languageHint);
        } else if (
          latest.status === 'completed' &&
          latest.resultData?.document &&
          !typedDoc
        ) {
          await applyCompletedDocument(latest.resultData.document, languageHint);
        }
      })();
    }
    hydratedRef.current = true;
    return () => stopPolling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveLocalDraft<HandwritingDraftState>(HANDWRITING_DRAFT_KEY, {
      languageHint,
      typedDoc,
      previewPngUrl,
      activeJobId,
    });
  }, [languageHint, typedDoc, previewPngUrl, activeJobId]);

  const clearMemory = (notice?: string) => {
    stopPolling();
    if (activeJobId) {
      void dismissServerJob(activeJobId);
    }
    setActiveJobId(null);
    setIsProcessing(false);
    setImages([]);
    setTypedDoc(null);
    setPreviewPngUrl(null);
    clearLocalDraft(HANDWRITING_DRAFT_KEY);
    if (notice) setStatusMessage(notice);
  };

  const scheduleAutoClear = () => {
    if (!autoClear) return;
    setTimeout(() => {
      clearMemory('تم تنزيل المستند المطبوع ومسح الصور من الذاكرة تلقائياً.');
    }, 1500);
  };

  const handlePickFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const added: EncodedImagePayload[] = [];
    for (const file of Array.from(fileList).slice(0, 4 - images.length)) {
      try {
        const encoded = await readImageFileAsPayload(file);
        added.push(encoded);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'تعذر قراءة الصورة.');
      }
    }
    if (added.length > 0) {
      setImages((prev) => [...prev, ...added].slice(0, 4));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConvert = async () => {
    if (images.length === 0) {
      setErrorMessage('يرجى رفع صورة واحدة على الأقل لملاحظات مكتوبة بخط اليد.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const titleHint = images[0]?.name.replace(/\.[^.]+$/, '') || 'تحويل خط اليد';
      const job = await startServerBackgroundJob('handwriting', titleHint, {
        images: images.map((img) => ({
          base64: img.base64,
          mimeType: img.mimeType,
        })),
        languageHint,
      });

      startPollingHandwriting(job.id, languageHint);
    } catch (err) {
      setIsProcessing(false);
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ أثناء تحويل الكتابة اليدوية.'
      );
    }
  };

  const handlePlainTextEdit = (nextText: string) => {
    if (!typedDoc) return;
    const rebuiltBlocks: TypedBlock[] = nextText
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) =>
        line.startsWith('•') || line.startsWith('-')
          ? {type: 'bullet', text: line.replace(/^[•\-]\s*/, '')}
          : {type: 'paragraph', text: line}
      );
    setTypedDoc({
      ...typedDoc,
      plainText: nextText,
      blocks: rebuiltBlocks,
    });
  };

  const handleRefreshPreview = async () => {
    if (!typedDoc) return;
    const url = await renderTypedDocumentPng(typedDoc);
    setPreviewPngUrl(url);
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · تحويل خط اليد إلى طباعة رقمية أنيقة · يحمل شعار EHA في الزاوية العلوية اليمنى
          </p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            تحويل صور الكتابة اليدوية إلى ملف PDF أو صورة مطبوعة
          </h1>
          <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5C4B24] dark:text-[#D4C59A]">
            ارفع صورة أو عدة صور لدفتر أو ورقة مكتوبة بخط اليد، وسيتم استخراج النص بدقة وإخراجه كصفحة رقمية مطبوعة بالكمبيوتر جاهزة للتعديل والتحميل بصيغة PNG أو PDF أو Word.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <ZeroStorageBar
        autoClearOnDownload={autoClear}
        onToggleAutoClear={setAutoClear}
        onClearNow={() => clearMemory('تم مسح صور خط اليد والمستند المطبوع من الذاكرة.')}
        hasData={Boolean(images.length > 0 || typedDoc)}
      />

      {statusMessage && (
        <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-3 text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">
          {statusMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Upload & Language Controls */}
        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5 lg:col-span-5">
          <div>
            <h2 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              ١. ارفع صور الكتابة اليدوية (حتى ٤ صور)
            </h2>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handlePickFiles(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handlePickFiles(e.dataTransfer.files);
              }}
              className="mt-3 flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#C7AC68] dark:border-[#6B5A32] bg-[#FCF8E8] dark:bg-[#161209] px-4 py-7 text-center hover:border-[#9E7316] cursor-pointer"
            >
              <ImagePlus className="h-8 w-8 text-[#9E7316]" />
              <span className="mt-2.5 text-sm font-semibold text-[#241C0B] dark:text-[#FAF3DC]">
                اضغط لاختيار صور الورقة أو اسحبها هنا
              </span>
              <span className="mt-1 text-xs text-[#6B5A32] dark:text-[#C5B488]">
                يدعم التصوير من الهاتف بالخط العربي أو الإنكليزي أو المختلط
              </span>
            </button>

            {images.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {images.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative overflow-hidden rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-1.5"
                  >
                    <img
                      src={img.dataUrl}
                      alt={img.name}
                      className="h-24 w-full rounded object-cover"
                    />
                    <div className="mt-1 flex items-center justify-between gap-1 px-1">
                      <span className="truncate text-[11px] text-[#5C4B24] dark:text-[#D4C59A]">
                        {img.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#B91C1C] p-0.5 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[#E5D9AD] dark:border-[#3A301A] pt-4">
            <h2 className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC] mb-2">
              ٢. لغة الكتابة في الورقة
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {[
                {id: 'auto' as const, label: 'كشف تلقائي'},
                {id: 'ar' as const, label: 'عربي'},
                {id: 'en' as const, label: 'English'},
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguageHint(opt.id)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold cursor-pointer ${
                    languageHint === opt.id
                      ? 'border-[#9E7316] bg-[#9E7316] text-white'
                      : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={isProcessing || images.length === 0}
            onClick={handleConvert}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-5 py-3.5 text-sm sm:text-base font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>جاري قراءة خط اليد وتحويله...</span>
              </>
            ) : (
              <>
                <PenTool className="h-4 w-4" />
                <span>تحويل إلى كتابة مطبوعة الآن</span>
              </>
            )}
          </button>
        </div>

        {/* Result & Typed Exports */}
        <div className="space-y-5 lg:col-span-7">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-[#F5B7B1] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/40 px-4 py-3 text-sm text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {errorMessage}
            </div>
          )}

          {!typedDoc ? (
            <div className="rounded-xl border border-dashed border-[#C7AC68] dark:border-[#6B5A32] bg-[#FFFDF6] dark:bg-[#1E190E] p-10 text-center">
              <PenTool className="mx-auto h-8 w-8 text-[#9E7316]" />
              <p className="mt-3 font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                جاهز لتحويل الملاحظات المكتوبة باليد إلى نص مطبوع
              </p>
              <p className="mt-1.5 text-sm text-[#6B5A32] dark:text-[#C5B488]">
                بعد التحويل يمكنك تعديل أي كلمة ثم تنزيل النتيجة بصيغة صورة PNG مطبوعة أو ملف PDF أو Word.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Export Action Bar */}
              <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                  تصدير المستند المطبوع:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(exporting)}
                    onClick={async () => {
                      setExporting('png');
                      await exportTypedDocumentPng(typedDoc)
                        .then(() => scheduleAutoClear())
                        .finally(() => setExporting(null));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#825D10] cursor-pointer"
                  >
                    <FileImage className="h-4 w-4" />
                    <span>{exporting === 'png' ? '...' : 'صورة مطبوعة PNG'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(exporting)}
                    onClick={async () => {
                      setExporting('pdf');
                      await exportTypedDocumentPdf(typedDoc)
                        .then(() => scheduleAutoClear())
                        .finally(() => setExporting(null));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6B3E] px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#235430] cursor-pointer"
                  >
                    <FileText className="h-4 w-4" />
                    <span>{exporting === 'pdf' ? '...' : 'ملف PDF مطبوع'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(exporting)}
                    onClick={async () => {
                      setExporting('docx');
                      await exportTypedDocumentDocx(typedDoc)
                        .then(() => scheduleAutoClear())
                        .finally(() => setExporting(null));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-[#9E7316]" />
                    <span>{exporting === 'docx' ? '...' : 'Word (.docx)'}</span>
                  </button>
                </div>
              </div>

              {/* Editable Typed Output */}
              <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="typed-doc-title"
                    className="text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD]"
                  >
                    عنوان المستند (قابل للتعديل)
                  </label>
                  <button
                    type="button"
                    onClick={handleRefreshPreview}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] px-2.5 py-1 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>تحديث معاينة الصفحة</span>
                  </button>
                </div>
                <input
                  id="typed-doc-title"
                  type="text"
                  dir={typedDoc.direction}
                  value={typedDoc.title}
                  onChange={(e) =>
                    setTypedDoc({...typedDoc, title: e.target.value})
                  }
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2 font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
                />

                <textarea
                  rows={8}
                  dir={typedDoc.direction}
                  value={typedDoc.plainText}
                  onChange={(e) => handlePlainTextEdit(e.target.value)}
                  className={`w-full resize-y rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4 text-sm sm:text-base leading-relaxed text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none ${
                    typedDoc.direction === 'ltr' ? 'text-left' : 'text-right'
                  }`}
                />
              </div>

              {/* Rendered Typed PNG Preview */}
              {previewPngUrl && (
                <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 space-y-2">
                  <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                    معاينة الصفحة الرقمية المطبوعة (مع شعار EHA العلوي):
                  </p>
                  <img
                    src={previewPngUrl}
                    alt={typedDoc.title}
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22]"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ToolHistoryDrawer<{document?: TypedDocumentData}>
        toolKey="handwriting"
        title="سجل أوراق الكتابة اليدوية المحوّلة"
        refreshTrigger={historyRefreshTick}
        onRestore={(job) => {
          if (job.resultData?.document) {
            void applyCompletedDocument(job.resultData.document, languageHint);
          } else if (job.status === 'running' || job.status === 'pending') {
            startPollingHandwriting(job.id, languageHint);
          }
        }}
      />
    </div>
  );
}
