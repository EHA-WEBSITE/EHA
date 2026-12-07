import {useEffect, useRef, useState} from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileUp,
  Film,
  HelpCircle,
  ListChecks,
  Presentation,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {extractTextFromLargeFile} from '../utils/fileExtractor';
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
  exportQuizDocx,
  exportQuizImagePng,
  exportQuizPdf,
  exportQuizPptx,
  HandoutSummaryResult,
  renderMedicalInfographicDataUrl,
} from '../utils/documentExporters';

const CARD_ACCENTS = [
  'border-[#E5D9AD] dark:border-[#4B3E22]',
  'border-[#C8DFCE] dark:border-[#1E4D2B]',
  'border-[#E5C98E] dark:border-[#6B5A32]',
  'border-[#D9CBB8] dark:border-[#4B3E22]',
  'border-[#E5D9AD] dark:border-[#4B3E22]',
  'border-[#C8DFCE] dark:border-[#1E4D2B]',
];

interface HandoutSummarizerSectionProps {
  onSendToVideo: (title: string, slides: EducationalSlide[]) => void;
}

interface HandoutDraftState {
  extractedText: string;
  selectedFileMeta: {name: string; sizeMb: number; pagesOrSlides: number} | null;
  includeBullets: boolean;
  includeVisual: boolean;
  includeQuiz: boolean;
  generateAiVisual: boolean;
  questionCount: number;
  detailLevel: 'brief' | 'medium' | 'comprehensive';
  outputLanguage: 'ar' | 'bilingual' | 'en';
  medicalBranch?: 'auto' | 'surgery' | 'medicine' | 'obgyn' | 'pediatrics';
  result: HandoutSummaryResult | null;
  infographicUrl: string | null;
  activeJobId: string | null;
}

const HANDOUT_DRAFT_KEY = 'handout_v1';

export function HandoutSummarizerSection({
  onSendToVideo,
}: HandoutSummarizerSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);

  const [selectedFileMeta, setSelectedFileMeta] = useState<{
    name: string;
    sizeMb: number;
    pagesOrSlides: number;
  } | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [extractProgress, setExtractProgress] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);

  // Output Modes
  const [includeBullets, setIncludeBullets] = useState(true);
  const [includeVisual, setIncludeVisual] = useState(true);
  const [includeQuiz, setIncludeQuiz] = useState(true);
  const [generateAiVisual, setGenerateAiVisual] = useState(false);
  const [questionCount, setQuestionCount] = useState(8);
  const [detailLevel, setDetailLevel] = useState<'brief' | 'medium' | 'comprehensive'>(
    'medium'
  );
  const [outputLanguage, setOutputLanguage] = useState<'ar' | 'bilingual' | 'en'>(
    'bilingual'
  );
  const [medicalBranch, setMedicalBranch] = useState<
    'auto' | 'surgery' | 'medicine' | 'obgyn' | 'pediatrics'
  >('auto');

  const [isSummarizing, setIsSummarizing] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [result, setResult] = useState<HandoutSummaryResult | null>(null);
  const [infographicUrl, setInfographicUrl] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'bullets' | 'visual' | 'quiz'>(
    'bullets'
  );

  const [mcqAnswers, setMcqAnswers] = useState<Record<number, number>>({});
  const [showAllAnswers, setShowAllAnswers] = useState(false);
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

  const applyCompletedHandout = async (
    raw: HandoutSummaryResult,
    lang: 'ar' | 'bilingual' | 'en',
    wantAiVisual: boolean,
    wantVisual: boolean,
    wantBullets: boolean
  ) => {
    const finalResult: HandoutSummaryResult = {
      ...raw,
      direction: raw.direction || (lang === 'en' ? 'ltr' : 'rtl'),
    };

    // Show summary & quiz immediately without waiting for optional artwork
    setResult(finalResult);
    if (wantBullets) setActiveView('bullets');
    else if (wantVisual) setActiveView('visual');
    else setActiveView('quiz');

    void (async () => {
      let enriched = finalResult;
      if (wantAiVisual && !finalResult.illustrationDataUrl) {
        try {
          const imgRes = await apiFetch('/api/generate-image', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              prompt: `Clean academic visual study diagram for: ${finalResult.title}. ${finalResult.subtitle}`,
              style: 'infographic',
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
              enriched = {...finalResult, illustrationDataUrl: url};
              setResult((prev) =>
                prev && prev.title === finalResult.title
                  ? {...prev, illustrationDataUrl: url}
                  : prev
              );
            }
          }
        } catch {
          // Graceful fallback
        }
      }

      if (wantVisual) {
        try {
          const imgUrl = await renderMedicalInfographicDataUrl(
            enriched,
            enriched.direction
          );
          setInfographicUrl(imgUrl);
        } catch {
          setInfographicUrl(null);
        }
      } else {
        setInfographicUrl(null);
      }
    })();
  };

  const startPollingHandout = (
    jobId: string,
    lang: 'ar' | 'bilingual' | 'en',
    wantAiVisual: boolean,
    wantVisual: boolean,
    wantBullets: boolean
  ) => {
    stopPolling();
    setActiveJobId(jobId);
    setIsSummarizing(true);

    const pollOnce = async () => {
      const job = await fetchServerJob<unknown, {result?: HandoutSummaryResult}>(
        jobId
      );
      if (!job) return;
      if (job.status === 'completed' && job.resultData?.result) {
        stopPolling();
        setIsSummarizing(false);
        setActiveJobId(null);
        setHistoryRefreshTick((t) => t + 1);
        await applyCompletedHandout(
          job.resultData.result,
          lang,
          wantAiVisual,
          wantVisual,
          wantBullets
        );
      } else if (job.status === 'failed') {
        stopPolling();
        setIsSummarizing(false);
        setActiveJobId(null);
        setErrorMessage(job.errorMessage || 'تعذر تلخيص الملزمة.');
      }
    };

    void pollOnce();
    pollTimerRef.current = window.setInterval(() => {
      void pollOnce();
    }, 700);
  };

  useEffect(() => {
    const draft = loadLocalDraft<HandoutDraftState>(HANDOUT_DRAFT_KEY);
    if (draft) {
      if (draft.extractedText) setExtractedText(draft.extractedText);
      if (draft.selectedFileMeta) setSelectedFileMeta(draft.selectedFileMeta);
      if (typeof draft.includeBullets === 'boolean')
        setIncludeBullets(draft.includeBullets);
      if (typeof draft.includeVisual === 'boolean')
        setIncludeVisual(draft.includeVisual);
      if (typeof draft.includeQuiz === 'boolean') setIncludeQuiz(draft.includeQuiz);
      if (typeof draft.generateAiVisual === 'boolean')
        setGenerateAiVisual(draft.generateAiVisual);
      if (typeof draft.questionCount === 'number')
        setQuestionCount(draft.questionCount);
      if (draft.detailLevel) setDetailLevel(draft.detailLevel);
      if (draft.outputLanguage) setOutputLanguage(draft.outputLanguage);
      if (draft.medicalBranch) setMedicalBranch(draft.medicalBranch);
      if (draft.result) setResult(draft.result);
      if (draft.infographicUrl) setInfographicUrl(draft.infographicUrl);
      if (draft.activeJobId) {
        startPollingHandout(
          draft.activeJobId,
          draft.outputLanguage || 'bilingual',
          Boolean(draft.generateAiVisual),
          draft.includeVisual ?? true,
          draft.includeBullets ?? true
        );
      }
    } else {
      void (async () => {
        const jobs = await fetchLatestServerJobs<
          unknown,
          {result?: HandoutSummaryResult}
        >('handout', 1);
        const latest = jobs[0];
        if (!latest) return;
        if (latest.status === 'running' || latest.status === 'pending') {
          startPollingHandout(
            latest.id,
            outputLanguage,
            generateAiVisual,
            includeVisual,
            includeBullets
          );
        } else if (
          latest.status === 'completed' &&
          latest.resultData?.result &&
          !result
        ) {
          await applyCompletedHandout(
            latest.resultData.result,
            outputLanguage,
            false,
            includeVisual,
            includeBullets
          );
        }
      })();
    }
    hydratedRef.current = true;
    return () => stopPolling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveLocalDraft<HandoutDraftState>(HANDOUT_DRAFT_KEY, {
      extractedText,
      selectedFileMeta,
      includeBullets,
      includeVisual,
      includeQuiz,
      generateAiVisual,
      questionCount,
      detailLevel,
      outputLanguage,
      medicalBranch,
      result,
      infographicUrl,
      activeJobId,
    });
  }, [
    extractedText,
    selectedFileMeta,
    includeBullets,
    includeVisual,
    includeQuiz,
    generateAiVisual,
    questionCount,
    detailLevel,
    outputLanguage,
    medicalBranch,
    result,
    infographicUrl,
    activeJobId,
  ]);

  const clearHandoutMemory = (notice?: string) => {
    stopPolling();
    if (activeJobId) {
      void dismissServerJob(activeJobId);
    }
    setActiveJobId(null);
    setIsSummarizing(false);
    setResult(null);
    setInfographicUrl(null);
    setExtractedText('');
    setSelectedFileMeta(null);
    setMcqAnswers({});
    setShowAllAnswers(false);
    setExportStatus(null);
    clearLocalDraft(HANDOUT_DRAFT_KEY);
    if (notice) setClearedNotice(notice);
  };

  const scheduleAutoClearIfEnabled = () => {
    if (!autoClearOnDownload) return;
    setTimeout(() => {
      clearHandoutMemory(
        'تم تنزيل الملف ومسح الملزمة والملخص من ذاكرة الموقع تلقائياً (لم يُحفظ أي شيء).'
      );
    }, 1500);
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    setIsExtracting(true);
    setExtractProgress(`جاري فتح الملف ${file.name}...`);

    try {
      const res = await extractTextFromLargeFile(file, (_curr, _tot, label) => {
        setExtractProgress(label);
      });
      setExtractedText(res.text);
      setSelectedFileMeta({
        name: file.name,
        sizeMb: res.fileSizeMb,
        pagesOrSlides: res.pageOrSlideCount,
      });
      setExtractProgress('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذر قراءة الملف المرفوع.'
      );
      setExtractProgress('');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleRunSummarization = async () => {
    const cleanText = extractedText.trim();
    if (!cleanText) {
      setErrorMessage('من فضلك ارفع ملزمة PDF أو PPTX أو الصق النص أولاً.');
      return;
    }
    if (!includeBullets && !includeVisual && !includeQuiz) {
      setErrorMessage('اختر خياراً واحداً على الأقل (نقاط أو صور أو أسئلة).');
      return;
    }

    setIsSummarizing(true);
    setErrorMessage(null);
    setClearedNotice(null);
    setMcqAnswers({});
    setShowAllAnswers(false);

    try {
      const fileTitle = selectedFileMeta?.name || 'الملزمة الدراسية';
      const job = await startServerBackgroundJob('handout', fileTitle, {
        extractedText: cleanText,
        fileName: fileTitle,
        includeBullets,
        includeVisual,
        includeQuiz,
        questionCount,
        outputLanguage,
        detailLevel,
        medicalBranch,
      });

      startPollingHandout(
        job.id,
        outputLanguage,
        generateAiVisual,
        includeVisual,
        includeBullets
      );
    } catch (err) {
      setIsSummarizing(false);
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ أثناء تلخيص الملزمة.'
      );
    }
  };

  const mcqScore = result?.mcqs
    ? result.mcqs.reduce(
        (acc, q, idx) => (mcqAnswers[idx] === q.correctIndex ? acc + 1 : acc),
        0
      )
    : 0;

  const resultDir: ContentDirection =
    result?.direction || (outputLanguage === 'en' ? 'ltr' : 'rtl');
  const isLtr = resultDir === 'ltr';

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-7">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · تلخيص الملازم والملفات · PDF و PPTX · نقاط + صور + أسئلة
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC] [text-wrap:balance]">
            لخّص أي ملزمة PDF أو PowerPoint وحوّلها لنقاط وصور وأسئلة
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base leading-relaxed text-[#5C4B24] dark:text-[#D4C59A]">
            ارفع ملزمتك أو كتابك الدراسي مهما كان حجمه؛ يتم استخراج النصوص والشرائح محلياً بتقنية القراءة المباشرة دون تعليق، ثم توليد تلخيص نقاط، وتلخيص صور إنفوجرافيك، وبنك أسئلة مع تنزيل PDF / Word / PPT / PNG.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      {/* Upload & Options Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Dropzone + Extracted Text Preview (7 cols) */}
        <div className="space-y-5 lg:col-span-7">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            className="rounded-xl border-2 border-dashed border-[#C7AC68] dark:border-[#6B5A32] bg-[#FFFDF6] dark:bg-[#1E190E] p-6 sm:p-8 text-center transition-colors hover:border-[#9E7316]"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.pptx,.txt,.md"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="hidden"
            />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F7F0D4] dark:bg-[#2C2415] text-[#9E7316]">
              <FileUp className="h-6 w-6" />
            </div>
            <h2 className="mt-3 font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              اختر ملف الملزمة (PDF أو PPTX)
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#6B5A32] dark:text-[#C5B488]">
              يتم قراءة النص من الملف مباشرة على جهازك بسرعة وأمان بدون انتظار الرفع عبر الإنترنت.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                disabled={isExtracting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer"
              >
                {isExtracting ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>جاري قراءة الملف...</span>
                  </>
                ) : (
                  <>
                    <FileUp className="h-4 w-4" />
                    <span>اختيار ملف PDF / PPTX</span>
                  </>
                )}
              </button>
            </div>

            {extractProgress && (
              <p className="mt-4 text-xs sm:text-sm font-medium text-[#1E40AF] dark:text-[#60A5FA] tabular-nums">
                {extractProgress}
              </p>
            )}

            {selectedFileMeta && !isExtracting && (
              <div className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-lg bg-[#ECFDF5] dark:bg-[#064E3B]/40 px-4 py-2 text-xs sm:text-sm font-medium text-[#065F46] dark:text-[#6EE7B7] tabular-nums">
                <Check className="h-4 w-4" />
                <span>{selectedFileMeta.name}</span>
                <span>·</span>
                <span>{selectedFileMeta.sizeMb} MB</span>
                <span>·</span>
                <span>{selectedFileMeta.pagesOrSlides} صفحة/شريحة</span>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-5">
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="handout-extracted-text"
                className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
              >
                النص المستخرج من الملزمة (أو الصق نصاً مباشرة)
              </label>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {extractedText.length.toLocaleString('en-US')} حرف
              </span>
            </div>
            <textarea
              id="handout-extracted-text"
              rows={7}
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              placeholder="سيظهر هنا النص المستخرج من ملف PDF أو PPTX تلقائياً، أو يمكنك لصق محتوى المحاضرة مباشرة..."
              className="w-full resize-y rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] p-3.5 text-sm leading-relaxed text-[#0F172A] dark:text-[#F8FAFC] focus:border-[#1E40AF] dark:focus:border-[#60A5FA] focus:outline-none"
            />
          </div>
        </div>

        {/* Options Panel (5 cols) */}
        <aside className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-5 sm:p-6 space-y-5 lg:col-span-5">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              ١. اختر نوع التلخيص والمخرجات
            </h2>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
              يمكنك تفعيل خيار واحد أو جميع الخيارات معاً:
            </p>

            <div className="mt-3 space-y-2.5">
              <button
                type="button"
                onClick={() => setIncludeBullets((v) => !v)}
                className={`flex w-full items-center justify-between rounded-lg border p-3.5 text-right transition-colors cursor-pointer ${
                  includeBullets
                    ? 'border-[#1E40AF] dark:border-[#60A5FA] bg-[#EFF6FF]/70 dark:bg-[#1E3A8A]/30'
                    : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <ListChecks className="h-5 w-5 text-[#1E40AF] dark:text-[#60A5FA]" />
                  <div>
                    <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      تلخيص نقاط
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      أقسام ملونة ونقاط وجداول مقارنة (PDF / Word / PPT / PNG)
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#1E40AF] dark:text-[#60A5FA]">
                  {includeBullets ? 'مُفعّل' : 'إضافة'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIncludeVisual((v) => !v)}
                className={`flex w-full items-center justify-between rounded-lg border p-3.5 text-right transition-colors cursor-pointer ${
                  includeVisual
                    ? 'border-[#1E40AF] dark:border-[#60A5FA] bg-[#EFF6FF]/70 dark:bg-[#1E3A8A]/30'
                    : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <FileImage className="h-5 w-5 text-[#1E40AF] dark:text-[#60A5FA]" />
                  <div>
                    <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      تلخيص صور (إنفوجرافيك فخم)
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      بوستر بصري متعدد الألوان والخطوط بصيغة PNG
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#1E40AF] dark:text-[#60A5FA]">
                  {includeVisual ? 'مُفعّل' : 'إضافة'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIncludeQuiz((v) => !v)}
                className={`flex w-full items-center justify-between rounded-lg border p-3.5 text-right transition-colors cursor-pointer ${
                  includeQuiz
                    ? 'border-[#1E40AF] dark:border-[#60A5FA] bg-[#EFF6FF]/70 dark:bg-[#1E3A8A]/30'
                    : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <HelpCircle className="h-5 w-5 text-[#1E40AF] dark:text-[#60A5FA]" />
                  <div>
                    <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      توليد أسئلة وامتحان تفاعلي
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      PDF / Word / PPT / PNG (الأسئلة أولاً والحلول المرقّمة بنهاية الملف)
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#1E40AF] dark:text-[#60A5FA]">
                  {includeQuiz ? 'مُفعّل' : 'إضافة'}
                </span>
              </button>
            </div>
          </div>

          {includeQuiz && (
            <div className="border-t border-[#E2E8F0] dark:border-[#334155] pt-4">
              <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-2">
                عدد أسئلة الاختيار من متعدد: {questionCount} أسئلة
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[5, 8, 12].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setQuestionCount(cnt)}
                    className={`rounded-lg border py-2 text-xs font-medium cursor-pointer tabular-nums ${
                      questionCount === cnt
                        ? 'border-[#1E40AF] bg-[#1E40AF] text-white'
                        : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {cnt} أسئلة
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-[#E2E8F0] dark:border-[#334155] pt-4">
            <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
              ٢. حجم ومستوى التلخيص
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {[
                {id: 'brief' as const, label: 'تلخيص قليل', sub: 'نقاط أساسية سريعة'},
                {id: 'medium' as const, label: 'تلخيص متوسط', sub: 'توازن وتفاصيل مهمة'},
                {id: 'comprehensive' as const, label: 'تلخيص كثير', sub: 'شامل لكل المعلومات'},
              ].map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setDetailLevel(lvl.id)}
                  className={`rounded-lg border px-2 py-2 text-center transition-colors cursor-pointer ${
                    detailLevel === lvl.id
                      ? 'border-[#1E40AF] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 text-[#1E40AF] dark:text-[#93C5FD]'
                      : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1]'
                  }`}
                >
                  <div className="text-xs font-bold">{lvl.label}</div>
                  <div className="text-[10px] opacity-80 mt-0.5">{lvl.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] dark:border-[#334155] pt-4">
            <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
              ٣. لغة الملخص والأسئلة
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {[
                {id: 'bilingual', label: 'عربي + مصطلحات'},
                {id: 'ar', label: 'عربي بالكامل'},
                {id: 'en', label: 'English'},
              ].map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() =>
                    setOutputLanguage(lang.id as 'ar' | 'bilingual' | 'en')
                  }
                  className={`rounded-lg border px-2 py-2 text-xs font-medium cursor-pointer ${
                    outputLanguage === lang.id
                      ? 'border-[#1E40AF] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 text-[#1E40AF] dark:text-[#93C5FD]'
                      : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] dark:border-[#334155] pt-4">
            <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
              ٤. مطابقة وتحديث المعلومة على أحدث إصدار للمصدر
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {[
                {id: 'auto' as const, label: 'كشف تلقائي (كل المصادر الحديثة)'},
                {id: 'surgery' as const, label: 'الجراحة · Bailey & Love 28th'},
                {id: 'medicine' as const, label: 'الباطنية · Davidson 24th'},
                {id: 'obgyn' as const, label: 'النسائية · Ten Teachers 21st & Williams 26th'},
                {id: 'pediatrics' as const, label: 'الأطفال · Nelson 22nd'},
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setMedicalBranch(b.id)}
                  className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold text-right cursor-pointer ${
                    b.id === 'auto' ? 'sm:col-span-2' : ''
                  } ${
                    medicalBranch === b.id
                      ? 'border-[#1E40AF] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 text-[#1E40AF] dark:text-[#93C5FD]'
                      : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1]'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] p-3 cursor-pointer">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#D97706]" />
              <span className="text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                توليد رسم إنفوجرافيك بالذكاء الاصطناعي داخل الملخص
              </span>
            </div>
            <input
              type="checkbox"
              checked={generateAiVisual}
              onChange={(e) => setGenerateAiVisual(e.target.checked)}
              className="h-4 w-4 accent-[#1E40AF]"
            />
          </label>

          <div className="border-t border-[#E2E8F0] dark:border-[#334155] pt-4">
            <button
              type="button"
              disabled={isSummarizing || isExtracting || !extractedText.trim()}
              onClick={handleRunSummarization}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E40AF] px-5 py-3.5 text-sm sm:text-base font-semibold text-white transition-colors hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer"
            >
              {isSummarizing ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>جاري تلخيص الملزمة وإعداد الأسئلة...</span>
                </>
              ) : (
                <>
                  <ListChecks className="h-4 w-4" />
                  <span>بدء التلخيص الآن</span>
                </>
              )}
            </button>
          </div>
        </aside>
      </div>

      <ToolHistoryDrawer<{result?: HandoutSummaryResult}>
        toolKey="handout"
        title="سجل تلخيص الملازم والملفات"
        refreshTrigger={historyRefreshTick}
        onRestore={(job) => {
          if (job.resultData?.result) {
            void applyCompletedHandout(
              job.resultData.result,
              outputLanguage,
              false,
              includeVisual,
              includeBullets
            );
          } else if (job.status === 'running' || job.status === 'pending') {
            startPollingHandout(
              job.id,
              outputLanguage,
              generateAiVisual,
              includeVisual,
              includeBullets
            );
          }
        }}
      />

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/40 p-4 text-sm font-medium text-[#991B1B] dark:text-[#FCA5A5]"
        >
          {errorMessage}
        </div>
      )}

      <ZeroStorageBar
        autoClearOnDownload={autoClearOnDownload}
        onToggleAutoClear={setAutoClearOnDownload}
        onClearNow={() =>
          clearHandoutMemory('تم تفريغ ذاكرة الملزمة والملخصات والأسئلة فوراً.')
        }
        hasData={Boolean(result || extractedText.trim() || selectedFileMeta)}
      />

      {clearedNotice && (
        <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 p-3.5 text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">
          {clearedNotice}
        </div>
      )}

      {/* Results Workspace */}
      {result && (
        <div className="space-y-6 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-8">
          <div className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div dir={resultDir} className={isLtr ? 'text-left' : 'text-right'}>
                <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {result.title}
                </h2>
                <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
                  {result.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {infographicUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      const link = document.createElement('a');
                      link.href = infographicUrl;
                      link.download = buildExportFilename(result.title, 'صورة-الملخص', 'png');
                      link.click();
                      scheduleAutoClearIfEnabled();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#1E40AF] cursor-pointer"
                  >
                    <FileImage className="h-4 w-4 text-[#1E40AF] dark:text-[#60A5FA]" />
                    <span>صورة PNG</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={Boolean(exportStatus)}
                  onClick={async () => {
                    setExportStatus('pdf');
                    await exportMedicalPdf(result, resultDir)
                      .then(() => scheduleAutoClearIfEnabled())
                      .finally(() => setExportStatus(null));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#1E40AF] cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-[#DC2626]" />
                  <span>{exportStatus === 'pdf' ? 'جاري...' : 'PDF'}</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(exportStatus)}
                  onClick={async () => {
                    setExportStatus('docx');
                    await exportMedicalDocx(result, resultDir)
                      .then(() => scheduleAutoClearIfEnabled())
                      .finally(() => setExportStatus(null));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#1E40AF] cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#2563EB]" />
                  <span>{exportStatus === 'docx' ? 'جاري...' : 'Word'}</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(exportStatus)}
                  onClick={async () => {
                    setExportStatus('pptx');
                    await exportMedicalPptx(result, resultDir)
                      .then(() => scheduleAutoClearIfEnabled())
                      .finally(() => setExportStatus(null));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#1E40AF] cursor-pointer"
                >
                  <Presentation className="h-4 w-4 text-[#D97706]" />
                  <span>{exportStatus === 'pptx' ? 'جاري...' : 'PPT'}</span>
                </button>

                {result.slides.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSendToVideo(result.title, result.slides)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] dark:bg-[#1E40AF] px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#1E293B] cursor-pointer"
                  >
                    <Film className="h-4 w-4 text-[#60A5FA]" />
                    <span>حوّله لفيديو تعليمي</span>
                  </button>
                )}
              </div>
            </div>

            {/* Output Tabs */}
            <div className="mt-5 flex flex-wrap gap-2 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4">
              <button
                type="button"
                onClick={() => setActiveView('bullets')}
                className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                  activeView === 'bullets'
                    ? 'bg-[#1E40AF] text-white'
                    : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#475569] dark:text-[#CBD5E1]'
                }`}
              >
                تلخيص النقاط
              </button>
              {infographicUrl && (
                <button
                  type="button"
                  onClick={() => setActiveView('visual')}
                  className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                    activeView === 'visual'
                      ? 'bg-[#1E40AF] text-white'
                      : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  تلخيص الصور (الإنفوجرافيك)
                </button>
              )}
              {(result.mcqs.length > 0 || result.shortQuestions.length > 0) && (
                <button
                  type="button"
                  onClick={() => setActiveView('quiz')}
                  className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer tabular-nums ${
                    activeView === 'quiz'
                      ? 'bg-[#1E40AF] text-white'
                      : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  الأسئلة والاختبار ({result.mcqs.length + result.shortQuestions.length})
                </button>
              )}
            </div>
          </div>

          {/* Bullets View */}
          {activeView === 'bullets' && (
            <div
              dir={resultDir}
              className={`space-y-6 ${isLtr ? 'text-left' : 'text-right'}`}
            >
              {result.illustrationDataUrl && (
                <div className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-4 flex flex-col sm:flex-row items-center gap-4">
                  <img
                    src={result.illustrationDataUrl}
                    alt={result.title}
                    className="h-44 w-44 rounded-xl object-cover border border-[#E2E8F0] dark:border-[#334155] shrink-0"
                  />
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[#D97706]">
                      {isLtr ? 'AI Study Illustration' : 'رسم توضيحي مدمج داخل الملخص'}
                    </span>
                    <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                      {result.title}
                    </h3>
                    <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                      {result.overview}
                    </p>
                  </div>
                </div>
              )}

              {!result.illustrationDataUrl && (
                <div className="rounded-xl border border-[#BFDBFE] dark:border-[#1E3A8A] bg-[#EFF6FF] dark:bg-[#1E3A8A]/30 p-5">
                  <h3 className="font-display text-lg font-bold text-[#1E40AF] dark:text-[#93C5FD]">
                    {isLtr ? 'Executive Overview' : 'الخلاصة العامة للملزمة'}
                  </h3>
                  <p className="mt-2 font-serif text-sm sm:text-base leading-relaxed text-[#1E293B] dark:text-[#E2E8F0]">
                    {result.overview}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {result.sections.map((sec, idx) => (
                  <article
                    key={idx}
                    className={`flex flex-col justify-between rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-6 ${
                      CARD_ACCENTS[idx % CARD_ACCENTS.length]
                    }`}
                  >
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        {sec.heading}
                      </h3>
                      <ul className="mt-4 space-y-2.5 text-sm sm:text-base leading-relaxed text-[#0F172A] dark:text-[#E2E8F0]">
                        {sec.points.map((pt, pIdx) => (
                          <li key={pIdx} className="flex items-start gap-2">
                            <span className="text-[#1E40AF] dark:text-[#60A5FA] font-bold">•</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {sec.highlight && (
                      <div className="mt-4 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] p-3 font-serif text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                        {sec.highlight}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Visual Infographic View */}
          {activeView === 'visual' && infographicUrl && (
            <div className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  صورة التلخيص البصري الجاهزة للحفظ والمشاركة
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const link = document.createElement('a');
                    link.href = infographicUrl;
                    link.download = buildExportFilename(result.title, 'صورة-الملخص', 'png');
                    link.click();
                    scheduleAutoClearIfEnabled();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#1E3A8A] cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>تحميل الصورة PNG</span>
                </button>
              </div>
              <img
                src={infographicUrl}
                alt={result.title}
                className="mx-auto max-w-3xl w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155]"
              />
            </div>
          )}

          {/* Interactive Quiz View */}
          {activeView === 'quiz' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-5">
                <div className="tabular-nums">
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    نتيجتك الحالية: {mcqScore} / {result.mcqs.length}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    التنزيل يضع الأسئلة أولاً ثم نموذج الإجابات المرقّمة في نهاية الملف
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAllAnswers((v) => !v)}
                    className="rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                  >
                    {showAllAnswers ? 'إخفاء الحلول' : 'كشف جميع الإجابات'}
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(exportStatus)}
                    onClick={async () => {
                      setExportStatus('quiz-pdf');
                      await exportQuizPdf(result, resultDir)
                        .then(() => scheduleAutoClearIfEnabled())
                        .finally(() => setExportStatus(null));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{exportStatus === 'quiz-pdf' ? 'جاري...' : 'PDF (مع الحلول بالنهاية)'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(exportStatus)}
                    onClick={async () => {
                      setExportStatus('quiz-docx');
                      await exportQuizDocx(result, resultDir)
                        .then(() => scheduleAutoClearIfEnabled())
                        .finally(() => setExportStatus(null));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3 py-2 text-xs font-medium text-white hover:bg-[#1E3A8A] cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>Word</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(exportStatus)}
                    onClick={async () => {
                      setExportStatus('quiz-pptx');
                      await exportQuizPptx(result, resultDir)
                        .then(() => scheduleAutoClearIfEnabled())
                        .finally(() => setExportStatus(null));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                  >
                    <Presentation className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>PPT</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(exportStatus)}
                    onClick={async () => {
                      setExportStatus('quiz-png');
                      await exportQuizImagePng(result, resultDir)
                        .then(() => scheduleAutoClearIfEnabled())
                        .finally(() => setExportStatus(null));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                  >
                    <FileImage className="h-3.5 w-3.5 text-[#047857]" />
                    <span>PNG</span>
                  </button>
                </div>
              </div>

              <div
                dir={resultDir}
                className={`space-y-4 ${isLtr ? 'text-left' : 'text-right'}`}
              >
                {result.mcqs.map((q, qIdx) => {
                  const chosen = mcqAnswers[qIdx];
                  const isAnswered = chosen !== undefined || showAllAnswers;
                  return (
                    <div
                      key={qIdx}
                      className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-5 sm:p-6 space-y-4"
                    >
                      <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        {qIdx + 1}. {q.question}
                      </h3>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {q.options.map((opt, oIdx) => {
                          const isCorrectOpt = oIdx === q.correctIndex;
                          const isUserChoice = chosen === oIdx;

                          let btnClass =
                            'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-[#0F172A] dark:text-[#E2E8F0] hover:border-[#1E40AF]';
                          if (isAnswered) {
                            if (isCorrectOpt) {
                              btnClass =
                                'border-[#10B981] bg-[#ECFDF5] dark:bg-[#064E3B]/40 text-[#065F46] dark:text-[#6EE7B7] font-semibold';
                            } else if (isUserChoice && !isCorrectOpt) {
                              btnClass =
                                'border-[#EF4444] bg-[#FEF2F2] dark:bg-[#7F1D1D]/40 text-[#991B1B] dark:text-[#FCA5A5]';
                            }
                          }

                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() =>
                                setMcqAnswers((prev) => ({...prev, [qIdx]: oIdx}))
                              }
                              className={`flex items-center justify-between gap-2 rounded-lg border p-3.5 text-sm transition-colors cursor-pointer ${
                                isLtr ? 'text-left' : 'text-right'
                              } ${btnClass}`}
                            >
                              <span>{opt}</span>
                              {isAnswered && isCorrectOpt && (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />
                              )}
                              {isAnswered && isUserChoice && !isCorrectOpt && (
                                <XCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {isAnswered && q.explanation && (
                        <p className="rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] p-3 text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1]">
                          {isLtr ? `Explanation: ${q.explanation}` : `التوضيح: ${q.explanation}`}
                        </p>
                      )}
                    </div>
                  );
                })}

                {result.shortQuestions.length > 0 && (
                  <div className="space-y-4 border-t border-[#E2E8F0] dark:border-[#334155] pt-6">
                    <h3 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                      {isLtr ? 'Short Answer Questions' : 'أسئلة مقالية للمراجعة'}
                    </h3>
                    {result.shortQuestions.map((sq, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-5 space-y-2"
                      >
                        <p className="font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">
                          {idx + 1}. {sq.question}
                        </p>
                        <p className="rounded-lg bg-[#ECFDF5] dark:bg-[#064E3B]/40 p-3 text-sm text-[#065F46] dark:text-[#6EE7B7]">
                          {isLtr ? `Model Answer: ${sq.answer}` : `الإجابة النموذجية: ${sq.answer}`}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
