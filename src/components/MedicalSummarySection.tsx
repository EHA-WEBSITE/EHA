import {useEffect, useRef, useState} from 'react';
import {
  Check,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileUp,
  Film,
  Globe2,
  ImagePlus,
  Presentation,
  RefreshCw,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {extractTextFromLargeFile} from '../utils/fileExtractor';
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
import {renderSvgMarkupToPngDataUrl} from '../utils/svgToPng';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ToolHistoryDrawer} from './ToolHistoryDrawer';
import {ZeroStorageBar} from './ZeroStorageBar';
import {
  buildExportFilename,
  ContentDirection,
  EducationalSlide,
  exportMedicalDocx,
  exportMedicalPdf,
  exportMedicalPptx,
  MedicalSummaryData,
  renderMedicalInfographicDataUrl,
} from '../utils/documentExporters';

const MEDICAL_TOPIC_PRESETS = [
  {
    id: 'htn',
    label: 'ارتفاع ضغط الدم',
    topic:
      'ارتفاع ضغط الدم (Hypertension): التعريف، الأسباب الأولية والثانوية، الأعراض الصامتة، المضاعفات على القلب والكلى، الفحوصات الأساسية، وخطة العلاج الدوائي وتعديل نمط الحياة.',
  },
  {
    id: 'dm2',
    label: 'السكري النوع الثاني',
    topic:
      'مرض السكري من النوع الثاني (Type 2 Diabetes): مقاومة الإنسولين، عوامل الخطورة، معايير التشخيص (HbA1c والسكر الصائم)، المضاعفات المزمنة، وأحدث خطط العلاج (Metformin، SGLT2i، GLP-1).',
  },
  {
    id: 'anemia',
    label: 'فقر الدم بعوز الحديد',
    topic:
      'فقر الدم بسبب نقص الحديد (Iron Deficiency Anemia): الأسباب الشائعة، الأعراض السريرية، قراءة صورة الدم (MCV, Ferritin, TIBC)، وطرق العلاج الفموي والوريدي.',
  },
  {
    id: 'asthma',
    label: 'الربو القصبي',
    topic:
      'الربو القصبي (Bronchial Asthma): الآلية المرضية، المحفزات، العلامات السريرية، تصنيف الشدة، وبروتوكول العلاج الطارئ والوقائي.',
  },
];

const CARD_ACCENTS = [
  'border-[#E5D9AD] dark:border-[#4B3E22]',
  'border-[#C8DFCE] dark:border-[#1E4D2B]',
  'border-[#E5C98E] dark:border-[#6B5A32]',
  'border-[#D9CBB8] dark:border-[#4B3E22]',
  'border-[#E5D9AD] dark:border-[#4B3E22]',
  'border-[#C8DFCE] dark:border-[#1E4D2B]',
];

interface MedicalSummarySectionProps {
  onSendToVideo: (title: string, slides: EducationalSlide[]) => void;
  externalPubMedSeed?: {topic: string; token: number} | null;
  onOpenResearch?: (topic?: string) => void;
}

interface MedicalDraftState {
  topicInput: string;
  depth: 'concise' | 'detailed';
  outputLanguage: 'bilingual' | 'ar' | 'en';
  generateAiVisual: boolean;
  includePubMed?: boolean;
  uploadedDocMeta: {name: string; sizeMb: number; pages: number} | null;
  summary: MedicalSummaryData | null;
  infographicUrl: string | null;
  activeJobId: string | null;
}

const MEDICAL_DRAFT_KEY = 'medical_summary_v1';

export function MedicalSummarySection({
  onSendToVideo,
  externalPubMedSeed,
  onOpenResearch,
}: MedicalSummarySectionProps) {
  const docInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);
  const lastSeedTokenRef = useRef<number | null>(null);

  const [topicInput, setTopicInput] = useState(MEDICAL_TOPIC_PRESETS[0].topic);
  const [depth, setDepth] = useState<'concise' | 'detailed'>('concise');
  const [outputLanguage, setOutputLanguage] = useState<'bilingual' | 'ar' | 'en'>(
    'bilingual'
  );
  const [generateAiVisual, setGenerateAiVisual] = useState(false);
  const [includePubMed, setIncludePubMed] = useState(true);

  const [uploadedDocMeta, setUploadedDocMeta] = useState<{
    name: string;
    sizeMb: number;
    pages: number;
  } | null>(null);
  const [uploadedImages, setUploadedImages] = useState<EncodedImagePayload[]>([]);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [fileStatus, setFileStatus] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [summary, setSummary] = useState<MedicalSummaryData | null>(null);
  const [infographicUrl, setInfographicUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'summary' | 'image'>('summary');
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [autoClearOnDownload, setAutoClearOnDownload] = useState(false);
  const [clearedNotice, setClearedNotice] = useState<string | null>(null);
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const applyCompletedSummary = async (
    raw: MedicalSummaryData,
    lang: 'bilingual' | 'ar' | 'en',
    wantAiVisual: boolean
  ) => {
    const finalSummary: MedicalSummaryData = {...raw};
    finalSummary.direction = finalSummary.direction || (lang === 'en' ? 'ltr' : 'rtl');

    // Render summary immediately without blocking on optional artwork/infographic
    setSummary(finalSummary);
    setActiveTab('summary');

    void (async () => {
      let enriched = finalSummary;
      if (wantAiVisual && !finalSummary.illustrationDataUrl) {
        try {
          const imgRes = await apiFetch('/api/generate-image', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              prompt: `Clean luxury medical educational illustration diagram for: ${finalSummary.title}. ${finalSummary.subtitle}`,
              style: 'human_organs',
              aspectRatio: '1:1',
            }),
          });
          if (imgRes.ok) {
            const imgData = await safeReadJson<{
              svgMarkup?: string;
              aspectRatio?: string;
              imageUrl?: string;
            }>(imgRes);
            const url =
              imgData.imageUrl ||
              (imgData.svgMarkup
                ? await renderSvgMarkupToPngDataUrl(
                    imgData.svgMarkup,
                    imgData.aspectRatio || '1:1'
                  )
                : undefined);
            if (url) {
              enriched = {...finalSummary, illustrationDataUrl: url};
              setSummary((prev) =>
                prev && prev.title === finalSummary.title
                  ? {...prev, illustrationDataUrl: url}
                  : prev
              );
            }
          }
        } catch {
          // Non-fatal fallback
        }
      }

      try {
        const imgUrl = await renderMedicalInfographicDataUrl(
          enriched,
          enriched.direction as ContentDirection
        );
        setInfographicUrl(imgUrl);
      } catch {
        setInfographicUrl(null);
      }
    })();
  };

  const startPollingMedical = (
    jobId: string,
    lang: 'bilingual' | 'ar' | 'en',
    wantAiVisual: boolean
  ) => {
    stopPolling();
    setActiveJobId(jobId);
    setIsGenerating(true);

    const pollOnce = async () => {
      const job = await fetchServerJob<unknown, {summary?: MedicalSummaryData}>(
        jobId
      );
      if (!job) return;
      if (job.status === 'completed' && job.resultData?.summary) {
        stopPolling();
        setIsGenerating(false);
        setActiveJobId(null);
        setHistoryRefreshTick((t) => t + 1);
        await applyCompletedSummary(job.resultData.summary, lang, wantAiVisual);
      } else if (job.status === 'failed') {
        stopPolling();
        setIsGenerating(false);
        setActiveJobId(null);
        setErrorMessage(job.errorMessage || 'تعذر إنشاء الملخص الطبي.');
      }
    };

    void pollOnce();
    pollTimerRef.current = window.setInterval(() => {
      void pollOnce();
    }, 700);
  };

  useEffect(() => {
    const draft = loadLocalDraft<MedicalDraftState>(MEDICAL_DRAFT_KEY);
    if (draft) {
      if (typeof draft.topicInput === 'string') setTopicInput(draft.topicInput);
      if (draft.depth) setDepth(draft.depth);
      if (draft.outputLanguage) setOutputLanguage(draft.outputLanguage);
      if (typeof draft.generateAiVisual === 'boolean')
        setGenerateAiVisual(draft.generateAiVisual);
      if (typeof draft.includePubMed === 'boolean')
        setIncludePubMed(draft.includePubMed);
      if (draft.uploadedDocMeta) setUploadedDocMeta(draft.uploadedDocMeta);
      if (draft.summary) setSummary(draft.summary);
      if (draft.infographicUrl) setInfographicUrl(draft.infographicUrl);
      if (draft.activeJobId) {
        startPollingMedical(
          draft.activeJobId,
          draft.outputLanguage || 'bilingual',
          Boolean(draft.generateAiVisual)
        );
      }
    } else {
      void (async () => {
        const jobs = await fetchLatestServerJobs<
          unknown,
          {summary?: MedicalSummaryData}
        >('medical', 1);
        const latest = jobs[0];
        if (!latest) return;
        if (latest.status === 'running' || latest.status === 'pending') {
          startPollingMedical(latest.id, outputLanguage, generateAiVisual);
        } else if (
          latest.status === 'completed' &&
          latest.resultData?.summary &&
          !summary
        ) {
          await applyCompletedSummary(
            latest.resultData.summary,
            outputLanguage,
            false
          );
        }
      })();
    }
    hydratedRef.current = true;
    return () => stopPolling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (
      externalPubMedSeed &&
      externalPubMedSeed.topic.trim() &&
      externalPubMedSeed.token !== lastSeedTokenRef.current
    ) {
      lastSeedTokenRef.current = externalPubMedSeed.token;
      setTopicInput(externalPubMedSeed.topic.trim());
      setIncludePubMed(true);
      setClearedNotice('تم تجهيز الموضوع مع تفعيل الربط التلقائي بأحدث أبحاث PubMed والمجلات العلمية.');
    }
  }, [externalPubMedSeed]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveLocalDraft<MedicalDraftState>(MEDICAL_DRAFT_KEY, {
      topicInput,
      depth,
      outputLanguage,
      generateAiVisual,
      includePubMed,
      uploadedDocMeta,
      summary,
      infographicUrl,
      activeJobId,
    });
  }, [
    topicInput,
    depth,
    outputLanguage,
    generateAiVisual,
    includePubMed,
    uploadedDocMeta,
    summary,
    infographicUrl,
    activeJobId,
  ]);

  const clearMedicalMemory = (notice?: string) => {
    stopPolling();
    if (activeJobId) {
      void dismissServerJob(activeJobId);
    }
    setActiveJobId(null);
    setIsGenerating(false);
    setSummary(null);
    setInfographicUrl(null);
    setUploadedDocMeta(null);
    setUploadedImages([]);
    setTopicInput('');
    setExportStatus(null);
    clearLocalDraft(MEDICAL_DRAFT_KEY);
    if (notice) setClearedNotice(notice);
  };

  const scheduleAutoClearIfEnabled = () => {
    if (!autoClearOnDownload) return;
    setTimeout(() => {
      clearMedicalMemory(
        'تم تنزيل الملف ومسح الملخص من ذاكرة الموقع تلقائياً حتى لا يأخذ أي مساحة.'
      );
    }, 1500);
  };

  const handleDocUpload = async (file: File | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.webp')
    ) {
      return handleImageUpload(file);
    }

    setIsReadingFile(true);
    setErrorMessage(null);
    setFileStatus(`جاري قراءة الملف ${file.name}...`);
    try {
      const res = await extractTextFromLargeFile(file, (_c, _t, label) => {
        setFileStatus(label);
      });
      setTopicInput(res.text);
      setUploadedDocMeta({
        name: file.name,
        sizeMb: res.fileSizeMb,
        pages: res.pageOrSlideCount,
      });
      setFileStatus('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر قراءة الملف.');
      setFileStatus('');
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    try {
      const encoded = await readImageFileAsPayload(file);
      setUploadedImages((prev) => [...prev.slice(0, 3), encoded]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر قراءة الصورة.');
    }
  };

  const handleGenerate = async () => {
    const trimmed = topicInput.trim();
    if (!trimmed && uploadedImages.length === 0) {
      setErrorMessage('من فضلك اكتب الموضوع الطبي أو ارفع ملف PDF / PPTX / صورة.');
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);
    setClearedNotice(null);

    try {
      const titleHint =
        uploadedDocMeta?.name.replace(/\.[^.]+$/, '') ||
        trimmed.slice(0, 60) ||
        'ملخص طبي';

      const job = await startServerBackgroundJob('medical', titleHint, {
        topic: trimmed,
        depth,
        dialect: 'iraqi',
        language: outputLanguage,
        includePubMed,
        images: uploadedImages.map((img) => ({
          base64: img.base64,
          mimeType: img.mimeType,
        })),
      });

      startPollingMedical(job.id, outputLanguage, generateAiVisual);
    } catch (err) {
      setIsGenerating(false);
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ أثناء إعداد الملخص الطبي.'
      );
    }
  };

  const summaryDir: ContentDirection =
    summary?.direction || (outputLanguage === 'en' ? 'ltr' : 'rtl');
  const isLtr = summaryDir === 'ltr';

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-7">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · الملخصات الطبية الأكاديمية الشاملة · نص أو PDF أو PPTX أو صور · تصدير PNG و PDF و Word و PPT
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC] [text-wrap:balance]">
            أنشئ ملخصاً طبياً سريرياً شاملاً ومتكاملاً
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base leading-relaxed text-[#5C4B24] dark:text-[#D4C59A]">
            تغطية علمية محدثة وفق أحدث الطبعات (Bailey &amp; Love 28th · Davidson 24th · Macleod 15th · Ten Teachers 21st &amp; Williams 26th · Nelson 22nd) تشمل المقدمة والتعريف والآلية المرضية والتشخيص والفحوصات والتشخيص التفريقي والعلاج الكامل بالجرعات والوقاية — جاهز للتنزيل كملف PDF أو Word أو PowerPoint أو إنفوجرافيك PNG.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap gap-2">
            {MEDICAL_TOPIC_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setTopicInput(preset.topic)}
                className="rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#111827] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#334155] dark:text-[#E2E8F0] hover:border-[#1E40AF] cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Upload PDF / PPTX / Images Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleDocUpload(e.dataTransfer.files?.[0]);
            }}
            className="rounded-xl border-2 border-dashed border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#111827] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
          >
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,.pptx,.txt,.md,image/*"
              onChange={(e) => handleDocUpload(e.target.files?.[0])}
              className="hidden"
            />
            <input
              ref={imgInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleImageUpload(e.target.files?.[0])}
              className="hidden"
            />

            <div className="text-xs sm:text-sm text-[#475569] dark:text-[#CBD5E1]">
              <strong className="text-[#0F172A] dark:text-[#F8FAFC]">
                ارفع مصدراً طبياً (اختياري):
              </strong>{' '}
              ملف PDF أو PPTX أو صور أشعة/تحاليل/ملاحظات
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isReadingFile}
                onClick={() => docInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3 py-2 text-xs font-semibold text-[#1E40AF] dark:text-[#93C5FD] cursor-pointer"
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>{isReadingFile ? 'جاري القراءة...' : 'رفع PDF / PPTX'}</span>
              </button>

              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3 py-2 text-xs font-semibold text-[#047857] dark:text-[#6EE7B7] cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>إرفاق صور طبية</span>
              </button>
            </div>
          </div>

          {fileStatus && (
            <p className="text-xs font-medium text-[#1E40AF] dark:text-[#60A5FA]">
              {fileStatus}
            </p>
          )}

          {uploadedDocMeta && (
            <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] dark:bg-[#064E3B]/30 dark:border-[#047857] px-3.5 py-2 text-xs text-[#166534] dark:text-[#6EE7B7] flex items-center justify-between">
              <span>
                تم تحميل: {uploadedDocMeta.name} ({uploadedDocMeta.pages} صفحة/شريحة)
              </span>
              <Check className="h-4 w-4" />
            </div>
          )}

          {uploadedImages.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {uploadedImages.map((img, i) => (
                <div
                  key={i}
                  className="relative overflow-hidden rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#111827] p-1.5 flex items-center gap-2"
                >
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="h-12 w-12 rounded object-cover"
                  />
                  <span className="max-w-[120px] truncate text-xs text-[#334155] dark:text-[#E2E8F0]">
                    {img.name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setUploadedImages((prev) => prev.filter((_, idx) => idx !== i))
                    }
                    className="text-[#DC2626] p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] p-5 sm:p-6">
            <label
              htmlFor="medical-quick-input"
              className="block text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-3"
            >
              الموضوع الطبي أو النص المستخرج
            </label>
            <textarea
              id="medical-quick-input"
              rows={5}
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="اكتب اسم المرض أو الموضوع الطبي أو ارفع PDF / صورة..."
              className="w-full resize-y rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] p-4 text-sm sm:text-base leading-relaxed text-[#0F172A] dark:text-[#F8FAFC] focus:border-[#1E40AF] focus:outline-none"
            />
          </div>
        </div>

        <aside className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] p-5 sm:p-6 space-y-5 lg:col-span-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              لغة الملخص واتجاه الكتابة
            </h2>
            <div className="mt-2.5 grid grid-cols-1 gap-2">
              {[
                {id: 'bilingual' as const, label: 'عربي + مصطلحات إنكليزية'},
                {id: 'ar' as const, label: 'عربي بالكامل'},
                {id: 'en' as const, label: 'English'},
              ].map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setOutputLanguage(l.id)}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-semibold text-right cursor-pointer ${
                    outputLanguage === l.id
                      ? 'border-[#1E40AF] bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 text-[#1E40AF] dark:text-[#93C5FD]'
                      : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1]'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4">
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              مستوى التفصيل
            </h2>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {[
                {id: 'concise', label: 'مراجعة مركّز'},
                {id: 'detailed', label: 'شرح مفصّل'},
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDepth(opt.id as 'concise' | 'detailed')}
                  className={`rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium text-center cursor-pointer ${
                    depth === opt.id
                      ? 'border-[#1E40AF] bg-[#1E40AF] text-white'
                      : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-2 rounded-lg border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-3.5 py-2.5 cursor-pointer">
            <div className="space-y-0.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#065F46] dark:text-[#6EE7B7]">
                <Globe2 className="h-3.5 w-3.5" />
                <span>تضمين أبحاث PubMed والمجلات العلمية</span>
              </span>
              <span className="block text-[11px] text-[#047857] dark:text-[#A7F3D0]">
                جلب أحدث الدراسات الموثقة وتضمين أرقام PMID داخل الملخص
              </span>
            </div>
            <input
              type="checkbox"
              checked={includePubMed}
              onChange={(e) => setIncludePubMed(e.target.checked)}
              className="h-4 w-4 accent-[#2E6B3E]"
            />
          </label>

          {onOpenResearch && (
            <button
              type="button"
              onClick={() => onOpenResearch(topicInput.trim().slice(0, 80))}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-bold text-[#8A6212] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer"
            >
              <Globe2 className="h-3.5 w-3.5" />
              <span>تصفح وترجمة أبحاث PubMed مباشرة</span>
            </button>
          )}

          <label className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] px-3.5 py-2.5 cursor-pointer">
            <span className="text-xs font-semibold text-[#0F172A] dark:text-[#E2E8F0]">
              إضافة رسمة/صورة طبية بالذكاء الاصطناعي داخل الملخص
            </span>
            <input
              type="checkbox"
              checked={generateAiVisual}
              onChange={(e) => setGenerateAiVisual(e.target.checked)}
              className="h-4 w-4 accent-[#1E40AF]"
            />
          </label>

          <button
            type="button"
            disabled={isGenerating || (!topicInput.trim() && uploadedImages.length === 0)}
            onClick={handleGenerate}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E40AF] px-5 py-3.5 text-sm sm:text-base font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>جاري إعداد الملخص...</span>
              </>
            ) : (
              <>
                <Stethoscope className="h-4 w-4" />
                <span>توليد الملخص الطبي</span>
              </>
            )}
          </button>
        </aside>
      </div>

      <ToolHistoryDrawer<{summary?: MedicalSummaryData}>
        toolKey="medical"
        title="سجل الملخصات الطبية المحفوظة"
        refreshTrigger={historyRefreshTick}
        onRestore={(job) => {
          if (job.resultData?.summary) {
            void applyCompletedSummary(job.resultData.summary, outputLanguage, false);
          } else if (job.status === 'running' || job.status === 'pending') {
            startPollingMedical(job.id, outputLanguage, generateAiVisual);
          }
        }}
      />

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#450A0A]/40 dark:border-[#991B1B] p-4 text-sm font-medium text-[#991B1B] dark:text-[#FCA5A5]"
        >
          {errorMessage}
        </div>
      )}

      <ZeroStorageBar
        autoClearOnDownload={autoClearOnDownload}
        onToggleAutoClear={setAutoClearOnDownload}
        onClearNow={() =>
          clearMedicalMemory('تم تفريغ ذاكرة الملخص الطبي والصور المرفوعة.')
        }
        hasData={Boolean(summary || uploadedDocMeta || uploadedImages.length > 0)}
      />

      {clearedNotice && (
        <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 p-3.5 text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">
          {clearedNotice}
        </div>
      )}

      {summary && (
        <div
          dir={summaryDir}
          className={`space-y-6 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-8 ${
            isLtr ? 'text-left' : 'text-right'
          }`}
        >
          <div className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-4">
                {summary.illustrationDataUrl && (
                  <img
                    src={summary.illustrationDataUrl}
                    alt={summary.title}
                    className="h-16 w-16 shrink-0 rounded-xl border border-[#CBD5E1] object-cover"
                  />
                )}
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {summary.title}
                  </h2>
                  <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
                    {summary.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {infographicUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      const link = document.createElement('a');
                      link.href = infographicUrl;
                      link.download = buildExportFilename(summary.title, 'ملخص-طبي', 'png');
                      link.click();
                      scheduleAutoClearIfEnabled();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#1E40AF] cursor-pointer"
                  >
                    <FileImage className="h-4 w-4 text-[#1E40AF]" />
                    <span>{isLtr ? 'PNG Image' : 'صورة PNG'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={Boolean(exportStatus)}
                  onClick={async () => {
                    setExportStatus('pdf');
                    await exportMedicalPdf(summary, summaryDir)
                      .then(() => scheduleAutoClearIfEnabled())
                      .finally(() => setExportStatus(null));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#1E40AF] cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-[#DC2626]" />
                  <span>{exportStatus === 'pdf' ? '...' : 'PDF'}</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(exportStatus)}
                  onClick={async () => {
                    setExportStatus('docx');
                    await exportMedicalDocx(summary, summaryDir)
                      .then(() => scheduleAutoClearIfEnabled())
                      .finally(() => setExportStatus(null));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#1E40AF] cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#2563EB]" />
                  <span>{exportStatus === 'docx' ? '...' : 'Word'}</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(exportStatus)}
                  onClick={async () => {
                    setExportStatus('pptx');
                    await exportMedicalPptx(summary, summaryDir)
                      .then(() => scheduleAutoClearIfEnabled())
                      .finally(() => setExportStatus(null));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#1E40AF] cursor-pointer"
                >
                  <Presentation className="h-4 w-4 text-[#D97706]" />
                  <span>{exportStatus === 'pptx' ? '...' : 'PPT'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSendToVideo(summary.title, summary.slides)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] dark:bg-[#1E40AF] px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:opacity-90 cursor-pointer"
                >
                  <Film className="h-4 w-4 text-[#60A5FA]" />
                  <span>{isLtr ? 'Create Video' : 'تحويل لفيديو تعليمي'}</span>
                </button>
              </div>
            </div>

            <div className="mt-5 flex gap-2 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4">
              <button
                type="button"
                onClick={() => setActiveTab('summary')}
                className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                  activeTab === 'summary'
                    ? 'bg-[#1E40AF] text-white'
                    : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#475569] dark:text-[#CBD5E1]'
                }`}
              >
                {isLtr ? 'Structured Summary' : 'الملخص المقروء والجدول'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('image')}
                className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                  activeTab === 'image'
                    ? 'bg-[#1E40AF] text-white'
                    : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#475569] dark:text-[#CBD5E1]'
                }`}
              >
                {isLtr ? 'Infographic Preview' : 'معاينة صورة الإنفوجرافيك'}
              </button>
            </div>
          </div>

          {activeTab === 'summary' ? (
            <div className="space-y-6">
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] dark:bg-[#1E3A8A]/25 dark:border-[#1E40AF] p-5">
                <h3 className="font-display text-lg font-bold text-[#1E40AF] dark:text-[#93C5FD]">
                  {isLtr ? 'Clinical & Scientific Overview' : 'نظرة سريرية عامة'}
                </h3>
                <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#1E293B] dark:text-[#E2E8F0]">
                  {summary.overview}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {summary.sections.map((sec, idx) => (
                  <article
                    key={idx}
                    className={`flex flex-col justify-between rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] p-6 ${
                      CARD_ACCENTS[idx % CARD_ACCENTS.length]
                    }`}
                  >
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        {sec.heading}
                      </h3>
                      <ul className="mt-4 space-y-2.5 text-sm sm:text-base text-[#0F172A] dark:text-[#E2E8F0]">
                        {sec.points.map((pt, pIdx) => (
                          <li key={pIdx} className="flex items-start gap-2">
                            <span className="text-[#1E40AF] dark:text-[#60A5FA] font-bold">
                              •
                            </span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {sec.highlight && (
                      <div className="mt-4 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] p-3 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                        {sec.highlight}
                      </div>
                    )}
                  </article>
                ))}
              </div>

              {summary.clinicalPearls.length > 0 && (
                <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/25 dark:border-[#059669] p-6">
                  <h3 className="font-display text-xl font-bold text-[#065F46] dark:text-[#6EE7B7]">
                    {isLtr ? 'High-Yield Clinical Pearls' : 'نقاط ذهبية للمراجعة'}
                  </h3>
                  <ul
                    className="mt-3 space-y-2 text-base text-[#064E3B] dark:text-[#D1FAE5]"
                    style={{fontFamily: isLtr ? 'Georgia, serif' : '"Amiri", serif'}}
                  >
                    {summary.clinicalPearls.map((pearl, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-[#059669]" />
                        <span>{pearl}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            infographicUrl && (
              <div className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] p-5">
                <img
                  src={infographicUrl}
                  alt={summary.title}
                  className="mx-auto max-w-3xl w-full rounded-lg border border-[#E2E8F0]"
                />
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
