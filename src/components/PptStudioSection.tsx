import {ChangeEvent, FormEvent, useEffect, useRef, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  FileUp,
  Languages,
  Layers,
  Palette,
  Presentation,
  RefreshCw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {extractTextFromLargeFile} from '../utils/fileExtractor';
import {
  clearLocalDraft,
  dismissServerJob,
  fetchServerJob,
  loadLocalDraft,
  saveLocalDraft,
  saveServerSnapshot,
  startServerBackgroundJob,
} from '../utils/jobPersistence';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ToolHistoryDrawer} from './ToolHistoryDrawer';
import {ZeroStorageBar} from './ZeroStorageBar';
import {
  EducationalSlide,
  MedicalSummaryData,
  VisualReplicaDeck,
  VisualReplicaSlide,
  exportVisualReplicaSlidesPdf,
  exportVisualReplicaSlidesPptx,
} from '../utils/documentExporters';
import {
  getTransparentCrestDataUrl,
  isExportBrandingHidden,
  subscribeExportBranding,
} from '../utils/crestBrand';

interface PptDraftState {
  sourceText: string;
  templateStyle: string;
  aspectRatio: '16:9' | '4:3';
  language: 'ar' | 'en';
  slideCount: number;
  morphEnabled: boolean;
  includeThankYou: boolean;
  slides: EducationalSlide[];
  deckTitle: string;
  activeJobId: string | null;
}

interface CanvaTemplateDef {
  id: string;
  name: string;
  subtitle: string;
  style: 'canva_editorial' | 'canva_modern' | 'canva_executive' | 'canva_organic';
  bg: string;
  cardBg: string;
  header: string;
  accent: string;
  secondaryAccent: string;
  title: string;
  body: string;
}

const PPT_DRAFT_KEY = 'eha_ppt_studio_v2';

const CANVA_TEMPLATES: CanvaTemplateDef[] = [
  {
    id: 'canva_ivory_gold',
    name: 'Canva Royal Editorial',
    subtitle: 'عاجي فاخر + ذهبي ملكي',
    style: 'canva_editorial',
    bg: '#FAF6EB',
    cardBg: '#FFFFFF',
    header: '#7D5A0E',
    accent: '#C69214',
    secondaryAccent: '#EAB308',
    title: '#241C0B',
    body: '#3F3216',
  },
  {
    id: 'canva_midnight_luxe',
    name: 'Canva Midnight Executive',
    subtitle: 'كحلي ليلي + ذهبي عصري',
    style: 'canva_executive',
    bg: '#0B1120',
    cardBg: '#162033',
    header: '#1E293B',
    accent: '#F59E0B',
    secondaryAccent: '#38BDF8',
    title: '#F8FAFC',
    body: '#E2E8F0',
  },
  {
    id: 'canva_emerald_studio',
    name: 'Canva Clinical Emerald',
    subtitle: 'أخضر زمردي نقي + نعناعي',
    style: 'canva_modern',
    bg: '#F0FDF4',
    cardBg: '#FFFFFF',
    header: '#064E3B',
    accent: '#059669',
    secondaryAccent: '#34D399',
    title: '#022C22',
    body: '#1F2937',
  },
  {
    id: 'canva_terracotta_warm',
    name: 'Canva Warm Terracotta',
    subtitle: 'تيراكوتا دافئ + كريمي',
    style: 'canva_organic',
    bg: '#FDF6F0',
    cardBg: '#FFFFFF',
    header: '#9A3412',
    accent: '#EA580C',
    secondaryAccent: '#FDBA74',
    title: '#431407',
    body: '#374151',
  },
  {
    id: 'canva_rose_editorial',
    name: 'Canva Blush Editorial',
    subtitle: 'وردي ناعم + عنابي أنيق',
    style: 'canva_editorial',
    bg: '#FFF1F5',
    cardBg: '#FFFFFF',
    header: '#881337',
    accent: '#E11D48',
    secondaryAccent: '#FB7185',
    title: '#4C0519',
    body: '#334155',
  },
  {
    id: 'canva_ocean_modern',
    name: 'Canva Ocean Pitch',
    subtitle: 'أزرق سماوي + تركواز متدرج',
    style: 'canva_modern',
    bg: '#F0F9FF',
    cardBg: '#FFFFFF',
    header: '#0369A1',
    accent: '#0284C7',
    secondaryAccent: '#06B6D4',
    title: '#0C4A6E',
    body: '#1E293B',
  },
  {
    id: 'canva_lavender_pitch',
    name: 'Canva Violet Minimal',
    subtitle: 'بنفسجي هادئ + أبيض ناصع',
    style: 'canva_modern',
    bg: '#F5F3FF',
    cardBg: '#FFFFFF',
    header: '#4C1D95',
    accent: '#7C3AED',
    secondaryAccent: '#A78BFA',
    title: '#2E1065',
    body: '#1F2937',
  },
  {
    id: 'canva_obsidian_mono',
    name: 'Canva Swiss Dark',
    subtitle: 'فحمي أنيق + أبيض جريء',
    style: 'canva_executive',
    bg: '#111827',
    cardBg: '#1F2937',
    header: '#374151',
    accent: '#10B981',
    secondaryAccent: '#6EE7B7',
    title: '#FFFFFF',
    body: '#E5E7EB',
  },
];

function isPureThankYouSlide(slide?: EducationalSlide): boolean {
  if (!slide) return false;
  return (
    slide.title.trim().toLowerCase() === 'thank you' &&
    (!slide.bullets || slide.bullets.length === 0) &&
    !slide.takeaway
  );
}

export function PptStudioSection() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);

  const [sourceText, setSourceText] = useState(
    'الدورة الدموية الصغرى والكبرى: وظيفة القلب والشرايين والأوردة وتبادل الغازات داخل الحويصلات الهوائية في الرئتين.'
  );
  const [templateStyle, setTemplateStyle] = useState('canva_ivory_gold');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '4:3'>('16:9');
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');
  const [slideCount, setSlideCount] = useState<number>(8);
  const [morphEnabled, setMorphEnabled] = useState<boolean>(true);
  const [includeThankYou, setIncludeThankYou] = useState(true);

  const [uploadedDocMeta, setUploadedDocMeta] = useState<{name: string; pages: number} | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [fileStatus, setFileStatus] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [progressLabel, setProgressLabel] = useState('');
  const [deckTitle, setDeckTitle] = useState('عرض تقديمي — EHA');
  const [slides, setSlides] = useState<EducationalSlide[]>([]);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  const [autoClearOnDownload, setAutoClearOnDownload] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0);
  const [isExportingPptx, setIsExportingPptx] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [hideBranding, setHideBranding] = useState<boolean>(() => isExportBrandingHidden());

  useEffect(() => {
    const sync = () => setHideBranding(isExportBrandingHidden());
    sync();
    return subscribeExportBranding(sync);
  }, []);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const applyCompletedDeck = (
    summary: MedicalSummaryData,
    nextLang?: 'ar' | 'en',
    skipSnapshot = false
  ) => {
    if (nextLang) setLanguage(nextLang);
    else if (summary.direction === 'ltr') setLanguage('en');
    else if (summary.direction === 'rtl') setLanguage('ar');

    // Clean any accidental AI-generated Thank You slide before optionally appending pure Thank You
    const finalSlides = [...(summary.slides || [])].filter(
      (s) => s.title.trim().toLowerCase() !== 'thank you'
    );
    if (includeThankYou) {
      finalSlides.push({
        title: 'Thank You',
        bullets: [],
        takeaway: '',
        narration: '',
      });
    }
    setDeckTitle(summary.title || (language === 'en' ? 'Presentation' : 'عرض تقديمي'));
    setSlides(finalSlides);
    setActiveSlideIndex(0);
    if (!skipSnapshot) {
      void saveServerSnapshot('ppt_studio', summary.title || 'عرض تقديمي', {
        title: summary.title,
        direction: summary.direction || (nextLang === 'en' ? 'ltr' : 'rtl'),
        slides: finalSlides,
      }).then(() => setHistoryRefreshTick((t) => t + 1));
    }
  };

  const startPollingPpt = (jobId: string) => {
    stopPolling();
    setActiveJobId(jobId);
    setIsGenerating(true);

    const pollOnce = async () => {
      const job = await fetchServerJob<unknown, {summary?: MedicalSummaryData}>(jobId);
      if (!job) return;
      if (job.progressLabel) setProgressLabel(job.progressLabel);
      if (job.status === 'completed' && job.resultData?.summary) {
        stopPolling();
        setIsGenerating(false);
        setActiveJobId(null);
        setProgressLabel('');
        applyCompletedDeck(job.resultData.summary);
      } else if (job.status === 'failed') {
        stopPolling();
        setIsGenerating(false);
        setActiveJobId(null);
        setProgressLabel('');
        setErrorMessage(job.errorMessage || 'تعذر توليد العرض التقديمي.');
      }
    };

    void pollOnce();
    pollTimerRef.current = window.setInterval(() => {
      void pollOnce();
    }, 700);
  };

  useEffect(() => {
    const draft = loadLocalDraft<PptDraftState>(PPT_DRAFT_KEY);
    if (draft) {
      if (draft.sourceText) setSourceText(draft.sourceText);
      if (draft.templateStyle && CANVA_TEMPLATES.some((t) => t.id === draft.templateStyle)) {
        setTemplateStyle(draft.templateStyle);
      }
      if (draft.aspectRatio) setAspectRatio(draft.aspectRatio);
      if (draft.language === 'en' || draft.language === 'ar') setLanguage(draft.language);
      if (typeof draft.slideCount === 'number') setSlideCount(draft.slideCount);
      if (typeof draft.morphEnabled === 'boolean') setMorphEnabled(draft.morphEnabled);
      if (typeof draft.includeThankYou === 'boolean') setIncludeThankYou(draft.includeThankYou);
      if (Array.isArray(draft.slides)) setSlides(draft.slides);
      if (draft.deckTitle) setDeckTitle(draft.deckTitle);
      if (draft.activeJobId) {
        startPollingPpt(draft.activeJobId);
      }
    }
    hydratedRef.current = true;
    return () => stopPolling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveLocalDraft<PptDraftState>(PPT_DRAFT_KEY, {
      sourceText,
      templateStyle,
      aspectRatio,
      language,
      slideCount,
      morphEnabled,
      includeThankYou,
      slides,
      deckTitle,
      activeJobId,
    });
  }, [
    sourceText,
    templateStyle,
    aspectRatio,
    language,
    slideCount,
    morphEnabled,
    includeThankYou,
    slides,
    deckTitle,
    activeJobId,
  ]);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;

    setIsReadingFile(true);
    setErrorMessage(null);
    setFileStatus(`جاري قراءة محتوى ${file.name}...`);
    try {
      const res = await extractTextFromLargeFile(file, (_c, _t, label) => {
        setFileStatus(label);
      });
      if (!res.text.trim()) {
        throw new Error('الملف فارغ أو لم نتمكن من استخراج نص قابل للقراءة منه.');
      }
      setSourceText(res.text);
      setUploadedDocMeta({name: file.name, pages: res.pageOrSlideCount});
      setFileStatus('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر استخراج النص من الملف.');
      setFileStatus('');
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleRunGenerate = async (e: FormEvent) => {
    e.preventDefault();
    const clean = sourceText.trim();
    if (!clean) {
      setErrorMessage('يرجى كتابة نص أو رفع ملف PDF / ملزمة لبناء العرض التقديمي.');
      return;
    }
    setErrorMessage(null);
    setIsGenerating(true);
    setProgressLabel(
      language === 'en'
        ? `Designing ${slideCount} slides in English...`
        : `جاري تصميم ${slideCount} شريحة عرض احترافية...`
    );

    try {
      const titleCandidate = uploadedDocMeta?.name || clean.slice(0, 50);
      const job = await startServerBackgroundJob<
        {
          text: string;
          template: string;
          includeThankYou: boolean;
          language: 'ar' | 'en';
          slideCount: number;
        },
        unknown,
        {summary?: MedicalSummaryData}
      >('ppt_generate', titleCandidate, {
        text: clean,
        template: templateStyle,
        includeThankYou,
        language,
        slideCount,
      });
      startPollingPpt(job.id);
    } catch (err) {
      setIsGenerating(false);
      setProgressLabel('');
      setErrorMessage(err instanceof Error ? err.message : 'تعذر بدء توليد العرض التقديمي.');
    }
  };

  const buildVisualDeckPayload = async (): Promise<VisualReplicaDeck> => {
    const tpl = CANVA_TEMPLATES.find((t) => t.id === templateStyle) || CANVA_TEMPLATES[0];
    const shouldIncludeBrand = !isExportBrandingHidden();
    const crestUrl = shouldIncludeBrand
      ? await getTransparentCrestDataUrl().catch(() => undefined)
      : undefined;
    const deckDir = language === 'en' ? 'ltr' : 'rtl';

    const vSlides: VisualReplicaSlide[] = slides.map((s, idx) => {
      const thankYou = isPureThankYouSlide(s);
      return {
        slideNumber: idx + 1,
        timestamp: `Slide ${idx + 1}`,
        direction: thankYou ? 'ltr' : deckDir,
        backgroundColorHex: tpl.bg,
        headerBarHex: tpl.header,
        accentColorHex: tpl.accent,
        secondaryAccentHex: tpl.secondaryAccent,
        cardBgHex: tpl.cardBg,
        titleColorHex: tpl.title,
        bodyColorHex: tpl.body,
        designerStyle: tpl.style,
        isThankYouSlide: thankYou,
        takeawayText: thankYou ? '' : s.takeaway || '',
        layout: thankYou ? 'thank_you' : idx === 0 ? 'title_slide' : 'content',
        title: thankYou ? 'Thank You' : s.title,
        subtitle: thankYou ? '' : s.narration || '',
        blocks: thankYou
          ? []
          : (s.bullets || []).map((b) => ({
              text: b,
              column: 'full',
              isBullet: true,
              isBold: false,
              textColorHex: tpl.body,
            })),
        tableHeaders: [],
        tableRows: [],
        diagramLabels: [],
      };
    });

    return {
      deckTitle,
      aspectRatio,
      morphTransition: morphEnabled,
      slides: vSlides,
      branding: shouldIncludeBrand
        ? {
            includeEhaLogo: true,
            ehaLogoDataUrl: crestUrl || undefined,
          }
        : undefined,
    };
  };

  const handleDownloadPptx = async () => {
    if (slides.length === 0) return;
    setIsExportingPptx(true);
    setErrorMessage(null);
    try {
      const deck = await buildVisualDeckPayload();
      await exportVisualReplicaSlidesPptx(deck);
      if (autoClearOnDownload) handleClearAll();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تصدير ملف PowerPoint.');
    } finally {
      setIsExportingPptx(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (slides.length === 0) return;
    setIsExportingPdf(true);
    setErrorMessage(null);
    try {
      const deck = await buildVisualDeckPayload();
      await exportVisualReplicaSlidesPdf(deck);
      if (autoClearOnDownload) handleClearAll();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تصدير ملف PDF للشرائح.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleClearAll = () => {
    stopPolling();
    if (activeJobId) void dismissServerJob(activeJobId);
    setActiveJobId(null);
    setIsGenerating(false);
    setSlides([]);
    setSourceText('');
    setUploadedDocMeta(null);
    setProgressLabel('');
    clearLocalDraft(PPT_DRAFT_KEY);
  };

  const currentTemplate = CANVA_TEMPLATES.find((t) => t.id === templateStyle) || CANVA_TEMPLATES[0];
  const activeSlide = slides[activeSlideIndex];
  const isThankYouActive = isPureThankYouSlide(activeSlide);
  const previewDir = language === 'en' ? 'ltr' : 'rtl';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-8 select-none">
      <style>{`
        @keyframes ehaMorphSlideIn {
          0% { opacity: 0; transform: translateY(10px) scale(0.985); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .eha-morph-stage {
          animation: ehaMorphSlideIn 420ms cubic-bezier(0.22, 1, 0.36, 1);
        }
      `}</style>

      {/* Unified Warm Royal EHA Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#9E7316] dark:text-[#FBBF24]">
            EHA · استوديو العروض التقديمية الاحترافية · قوالب Canva · Morph Transitions
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC] [text-wrap:balance]">
            مولد العروض التقديمية الاحترافي (PowerPoint)
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base leading-relaxed text-[#5C4B24] dark:text-[#D4C59A]">
            صمّم عروض PowerPoint بمستوى قوالب Canva مع دعم كامل للغة العربية (RTL) والإنجليزية (LTR)، وتحديد عدد الشرائح بدقة، وانتقالات Morph الحقيقية داخل ملف PPTX مع شريحة ختامية أنيقة «Thank You».
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <ZeroStorageBar
        autoClearOnDownload={autoClearOnDownload}
        onToggleAutoClear={setAutoClearOnDownload}
        onClearNow={handleClearAll}
        hasData={slides.length > 0 || Boolean(sourceText.trim()) || Boolean(uploadedDocMeta)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Input & Designer Options (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5D9AD] dark:border-[#3A301A]">
              <h2 className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC] flex items-center gap-2">
                <Presentation className="h-5 w-5 text-[#9E7316]" />
                <span>إعدادات التصميم واللغة</span>
              </h2>
              <ToolHistoryDrawer<
                {
                  summary?: MedicalSummaryData;
                  title?: string;
                  direction?: 'rtl' | 'ltr';
                  slides?: EducationalSlide[];
                },
                unknown
              >
                toolKey="ppt_studio"
                refreshTrigger={historyRefreshTick}
                onRestore={(job) => {
                  const data = job.resultData;
                  if (data?.summary) {
                    applyCompletedDeck(data.summary, undefined, true);
                  } else if (data?.slides && Array.isArray(data.slides)) {
                    applyCompletedDeck(
                      {
                        title: data.title || job.title || 'عرض تقديمي',
                        direction: data.direction || 'rtl',
                        slides: data.slides,
                      } as MedicalSummaryData,
                      data.direction === 'ltr' ? 'en' : 'ar',
                      true
                    );
                  }
                }}
              />
            </div>

            <form onSubmit={handleRunGenerate} className="space-y-4">
              {/* Language Direction Selector (AR RTL vs EN LTR) */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1.5">
                  <Languages className="h-3.5 w-3.5 text-[#9E7316]" />
                  <span>لغة العرض واتجاه الكتابة</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLanguage('ar')}
                    className={`rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer transition-colors ${
                      language === 'ar'
                        ? 'border-[#9E7316] bg-[#9E7316] text-white'
                        : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
                    }`}
                  >
                    العربية (يمين → يسار)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    className={`rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer transition-colors ${
                      language === 'en'
                        ? 'border-[#9E7316] bg-[#9E7316] text-white'
                        : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
                    }`}
                  >
                    English (Left → Right)
                  </button>
                </div>
              </div>

              {/* Slide Count Selector */}
              <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                    <Layers className="h-3.5 w-3.5 text-[#9E7316]" />
                    <span>عدد شرائح المحتوى (4 – 20 شريحة)</span>
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={20}
                    value={slideCount}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n)) {
                        setSlideCount(Math.max(4, Math.min(20, Math.round(n))));
                      }
                    }}
                    className="w-14 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#0F172A] px-2 py-0.5 text-center font-mono text-xs font-bold text-[#9E7316]"
                  />
                </div>
                <input
                  type="range"
                  min={4}
                  max={20}
                  value={slideCount}
                  onChange={(e) => setSlideCount(Number(e.target.value))}
                  className="w-full accent-[#9E7316]"
                />
                <div className="flex justify-between text-[10px] text-[#6B5A32] dark:text-[#C5B488] tabular-nums">
                  <span>4</span>
                  <span>8</span>
                  <span>12</span>
                  <span>16</span>
                  <span>20</span>
                </div>
              </div>

              {/* File Upload Dropzone */}
              <div>
                <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1.5">
                  رفع ملف PDF أو ملزمة (اختياري)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.doc,.pptx,.txt"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isReadingFile || isGenerating}
                  className="w-full flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] py-3 px-4 text-xs sm:text-sm font-semibold text-[#5C4B24] dark:text-[#D4C59A] hover:border-[#9E7316] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FileUp className="h-4 w-4 text-[#9E7316]" />
                  <span>
                    {uploadedDocMeta
                      ? `تم رفع: ${uploadedDocMeta.name} (${uploadedDocMeta.pages} صفحة)`
                      : 'اختر ملف PDF / Word / PPTX للاستخراج'}
                  </span>
                </button>
                {fileStatus && (
                  <p className="mt-1.5 text-xs text-[#9E7316] font-medium animate-pulse">
                    {fileStatus}
                  </p>
                )}
              </div>

              {/* Source Textarea */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                    النص أو المحتوى المطلوب
                  </label>
                  <span className="text-[11px] text-[#6B5A32] dark:text-[#C5B488] tabular-nums">
                    {sourceText.length.toLocaleString('en-US')} حرف
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="اكتب الموضوع أو الصق المحاضرة لتحويلها إلى سلايدات احترافية..."
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3 text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:outline-none focus:border-[#9E7316] resize-y"
                />
              </div>

              {/* Canva Designer Visual Template Picker */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-2">
                  <Palette className="h-3.5 w-3.5 text-[#9E7316]" />
                  <span>قوالب Canva الجاهزة (اضغط للمعاينة الفورية)</span>
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto p-0.5">
                  {CANVA_TEMPLATES.map((tpl) => {
                    const active = templateStyle === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setTemplateStyle(tpl.id)}
                        className={`rounded-xl border p-2.5 text-right transition-all cursor-pointer ${
                          active
                            ? 'border-[#9E7316] ring-2 ring-[#9E7316]/30'
                            : 'border-[#E5D9AD] dark:border-[#4B3E22] hover:border-[#9E7316]'
                        }`}
                        style={{backgroundColor: tpl.bg}}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1.5">
                          <div className="flex items-center gap-1">
                            <span
                              className="h-3 w-3 rounded-full"
                              style={{backgroundColor: tpl.header}}
                            />
                            <span
                              className="h-3 w-3 rounded-full"
                              style={{backgroundColor: tpl.accent}}
                            />
                            <span
                              className="h-3 w-3 rounded-full"
                              style={{backgroundColor: tpl.secondaryAccent}}
                            />
                          </div>
                          <span
                            className="h-1.5 w-8 rounded-full"
                            style={{backgroundColor: tpl.accent}}
                          />
                        </div>
                        <div
                          className="text-[11px] font-bold truncate"
                          style={{color: tpl.title}}
                        >
                          {tpl.name}
                        </div>
                        <div
                          className="text-[10px] opacity-80 truncate"
                          style={{color: tpl.body}}
                        >
                          {tpl.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ratio, Morph & Pure Thank You Options */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1.5">
                    أبعاد السلايد
                  </label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value as '16:9' | '4:3')}
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
                  >
                    <option value="16:9">عريضة 16:9 (Canva Standard)</option>
                    <option value="4:3">كلاسيكي 4:3</option>
                  </select>
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={morphEnabled}
                      onChange={(e) => setMorphEnabled(e.target.checked)}
                      className="h-4 w-4 accent-[#9E7316]"
                    />
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                      <Wand2 className="h-3 w-3 text-[#9E7316]" />
                      <span>انتقالات Morph</span>
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeThankYou}
                      onChange={(e) => setIncludeThankYou(e.target.checked)}
                      className="h-4 w-4 accent-[#9E7316]"
                    />
                    <span className="text-xs font-medium text-[#5C4B24] dark:text-[#D4C59A]">
                      ختام «Thank You» صافي
                    </span>
                  </label>
                </div>
              </div>

              {errorMessage && (
                <div className="rounded-lg bg-[#FEF2F2] dark:bg-[#450A0A]/40 border border-[#FCA5A5] dark:border-[#7F1D1D] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
                  {errorMessage}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={isGenerating || isReadingFile}
                  className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] py-3.5 px-5 text-sm font-semibold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>{progressLabel || 'جاري التصميم...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>توليد العرض التقديمي الآن</span>
                    </>
                  )}
                </button>
                {slides.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    title="مسح الكل"
                    className="p-3.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] text-[#6B5A32] hover:text-[#DC2626] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Right Output & Canva-Style Morph Preview (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pb-3 border-b border-[#E5D9AD] dark:border-[#3A301A]">
              <div>
                <h3 className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                  {deckTitle}
                </h3>
                <p className="text-xs text-[#6B5A32] dark:text-[#C5B488] mt-0.5">
                  {slides.length > 0
                    ? `${slides.length} شريحة · ${language === 'en' ? 'English LTR' : 'العربية RTL'}${morphEnabled ? ' · Morph Transition' : ''}`
                    : 'ستظهر هنا السلايدات بتصميم Canva فور التوليد'}
                </p>
              </div>
              {slides.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadPptx}
                    disabled={isExportingPptx}
                    className="flex items-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] py-2 px-3.5 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isExportingPptx ? 'جاري التصدير...' : 'تحميل PowerPoint (.pptx)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={isExportingPdf}
                    className="flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] py-2 px-3 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] hover:border-[#9E7316] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <FileText className="h-3.5 w-3.5 text-rose-500" />
                    <span>{isExportingPdf ? 'جاري التصدير...' : 'PDF'}</span>
                  </button>
                </div>
              )}
            </div>

            {slides.length > 0 && activeSlide ? (
              <div className="space-y-4">
                {/* Interactive Canva-Style Slide Frame with Morph Animation */}
                <div
                  key={`${activeSlideIndex}-${templateStyle}-${language}`}
                  dir={isThankYouActive ? 'ltr' : previewDir}
                  className="eha-morph-stage relative w-full overflow-hidden rounded-2xl shadow-md border border-[#E5D9AD] dark:border-[#4B3E22] flex flex-col justify-between transition-all duration-500"
                  style={{
                    backgroundColor: currentTemplate.bg,
                    aspectRatio: aspectRatio === '16:9' ? '16/9' : '4/3',
                    minHeight: '340px',
                  }}
                >
                  {/* Top decorative accent bar */}
                  <div
                    className="h-2 w-full shrink-0"
                    style={{backgroundColor: currentTemplate.header}}
                  />

                  {/* Decorative ambient circles matching Canva templates */}
                  <div
                    className="pointer-events-none absolute -top-12 -left-12 h-40 w-40 rounded-full opacity-15"
                    style={{backgroundColor: currentTemplate.accent}}
                  />
                  <div
                    className="pointer-events-none absolute -bottom-14 -right-14 h-44 w-44 rounded-full opacity-15"
                    style={{backgroundColor: currentTemplate.secondaryAccent}}
                  />

                  {/* EHA Corner Badge (automatically omitted if hidden by Admin / Authorized User) */}
                  {!hideBranding && (
                    <div className="absolute top-4 right-4 z-20 pointer-events-none">
                      <EhaBrandBadge
                        variant="corner"
                        className="!py-1 !px-2 scale-85 origin-top-right shadow-xs border-[#DFC989] bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-sm"
                      />
                    </div>
                  )}

                  {isThankYouActive ? (
                    <div className="flex-1 flex flex-col items-center justify-center px-6 text-center z-10">
                      <h4
                        className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight"
                        style={{color: currentTemplate.title}}
                      >
                        Thank You
                      </h4>
                      <span
                        className="mt-4 h-1.5 w-24 rounded-full"
                        style={{backgroundColor: currentTemplate.accent}}
                      />
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col justify-between p-5 sm:p-7 z-10 gap-3 overflow-hidden">
                      {/* Title & Slide Number */}
                      <div className={`flex items-center gap-3 ${!hideBranding && language === 'ar' ? 'pl-2' : ''}`}>
                        <span
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold text-white"
                          style={{backgroundColor: currentTemplate.header}}
                        >
                          {String(activeSlideIndex + 1).padStart(2, '0')}
                        </span>
                        <h4
                          className="font-display text-base sm:text-xl font-extrabold leading-snug line-clamp-2"
                          style={{color: currentTemplate.title}}
                        >
                          {activeSlide.title}
                        </h4>
                      </div>

                      {/* Elevated Canva Card Container */}
                      <div
                        className="flex-1 rounded-xl p-4 sm:p-5 border overflow-y-auto flex flex-col justify-center"
                        style={{
                          backgroundColor: currentTemplate.cardBg,
                          borderColor: `${currentTemplate.accent}44`,
                          borderInlineStartWidth: '5px',
                          borderInlineStartColor: currentTemplate.accent,
                        }}
                      >
                        <ul className="space-y-2">
                          {(activeSlide.bullets || []).map((bullet, bIdx) => (
                            <li
                              key={bIdx}
                              className="flex items-start gap-2.5 text-xs sm:text-sm font-medium leading-relaxed"
                              style={{color: currentTemplate.body}}
                            >
                              <span
                                className="h-2 w-2 rounded-full mt-2 shrink-0"
                                style={{backgroundColor: currentTemplate.accent}}
                              />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Bottom Takeaway Banner */}
                      {activeSlide.takeaway && (
                        <div
                          className="rounded-lg px-4 py-2 text-xs font-bold text-white truncate"
                          style={{backgroundColor: currentTemplate.header}}
                        >
                          {activeSlide.takeaway}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Minimal Footer */}
                  <div
                    className="px-5 py-2 flex items-center justify-between text-[10px] opacity-75 z-10"
                    style={{color: currentTemplate.body}}
                  >
                    <span>{currentTemplate.name}</span>
                    <span className="tabular-nums">
                      {activeSlideIndex + 1} / {slides.length}
                    </span>
                  </div>
                </div>

                {/* Prev/Next Morph Preview Controls */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={activeSlideIndex === 0}
                    onClick={() => setActiveSlideIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                    <span>الشريحة السابقة</span>
                  </button>
                  <span className="text-xs font-semibold text-[#6B5A32] dark:text-[#C5B488]">
                    معاينة {morphEnabled ? 'Morph ' : ''}({activeSlideIndex + 1}/{slides.length})
                  </span>
                  <button
                    type="button"
                    disabled={activeSlideIndex >= slides.length - 1}
                    onClick={() => setActiveSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] disabled:opacity-40 cursor-pointer"
                  >
                    <span>الشريحة التالية</span>
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Thumbnails Navigator */}
                <div>
                  <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-2">
                    تنقل سريع بين السلايدات ({slides.length} شريحة)
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-40 overflow-y-auto p-1">
                    {slides.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveSlideIndex(idx)}
                        className={`flex flex-col items-start p-2 rounded-lg border text-right transition-colors cursor-pointer ${
                          activeSlideIndex === idx
                            ? 'border-[#9E7316] bg-[#FCF8E8] dark:bg-[#3A301A] shadow-xs'
                            : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#161209] hover:border-[#9E7316]'
                        }`}
                      >
                        <span className="text-[10px] font-bold text-[#9E7316] dark:text-[#FBBF24]">
                          #{idx + 1}
                        </span>
                        <span className="text-xs font-medium text-[#241C0B] dark:text-[#FAF3DC] truncate w-full mt-0.5">
                          {s.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center space-y-3 rounded-lg border-2 border-dashed border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209]">
                <div className="h-12 w-12 rounded-xl bg-[#FFFDF6] dark:bg-[#3A301A] border border-[#E5D9AD] flex items-center justify-center text-[#9E7316] dark:text-[#FBBF24]">
                  <Presentation className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                    لم يتم توليد عرض تقديمي بعد
                  </h4>
                  <p className="text-xs text-[#6B5A32] dark:text-[#C5B488] max-w-xs">
                    اختر اللغة وعدد الشرائح وقالب Canva المناسب، ثم اضغط «توليد العرض التقديمي الآن».
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
