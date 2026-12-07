import {ChangeEvent, FormEvent, useEffect, useRef, useState} from 'react';
import {
  Check,
  Clock,
  Copy,
  Download,
  FileText,
  Film,
  Globe,
  Link2,
  ListChecks,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ToolHistoryDrawer} from './ToolHistoryDrawer';
import {ZeroStorageBar} from './ZeroStorageBar';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {uploadAudioToServerSession} from '../utils/audioChunker';
import {
  MedicalSummaryData,
  buildExportFilename,
  exportMedicalDocx,
  exportMedicalPdf,
} from '../utils/documentExporters';
import {
  BackgroundJobRecord,
  clearLocalDraft,
  dismissServerJob,
  fetchLatestServerJobs,
  fetchServerJob,
  loadLocalDraft,
  saveLocalDraft,
} from '../utils/jobPersistence';

type OutputLanguage = 'ar' | 'en' | 'mixed';
type SummaryLength = 'brief' | 'medium' | 'detailed';
type InputMode = 'file' | 'url';

interface VideoChapter {
  heading: string;
  timestampHint: string;
  points: string[];
  keyTakeaway: string;
}

interface VideoSummaryResult {
  title: string;
  executiveSummary: string;
  chapters: VideoChapter[];
  keyTakeaways: string[];
  estimatedDurationNote: string;
  direction?: 'rtl' | 'ltr';
  outputLanguage?: OutputLanguage;
  summaryLength?: SummaryLength;
}

interface VideoSummaryJobResult {
  summary: VideoSummaryResult;
  transcript: string;
}

interface VideoSummaryJobPartial {
  transcriptPreview?: string;
  completedSegments?: number;
  totalSegments?: number;
}

const DRAFT_KEY = 'video_summary_state';

function toMedicalExportPayload(res: VideoSummaryResult): MedicalSummaryData {
  const dir = res.direction === 'ltr' ? 'ltr' : 'rtl';
  return {
    title: res.title || 'تلخيص الفيديو',
    subtitle: `${res.estimatedDurationNote || 'ملخص فيديو'} · ${
      res.summaryLength === 'brief'
        ? 'تلخيص قليل'
        : res.summaryLength === 'detailed'
        ? 'تلخيص مفصل'
        : 'تلخيص وسط'
    }`,
    overview: res.executiveSummary || '',
    sections: (res.chapters || []).map((ch) => ({
      heading: ch.timestampHint ? `${ch.heading} (${ch.timestampHint})` : ch.heading,
      points: ch.points || [],
      highlight: ch.keyTakeaway || '',
    })),
    comparisonTable: {
      title: dir === 'ltr' ? 'Video Chapter Timeline' : 'تسلسل محاور الفيديو',
      headers:
        dir === 'ltr'
          ? ['Topic / Chapter', 'Time', 'Key Takeaway']
          : ['المحور', 'التوقيت التقريبي', 'الخلاصة'],
      rows: (res.chapters || []).map((ch) => [
        ch.heading,
        ch.timestampHint || '—',
        ch.keyTakeaway || '—',
      ]),
    },
    clinicalPearls: res.keyTakeaways || [],
    slides: [],
    disclaimer: 'تم توليد هذا الملخص عبر أداة تلخيص الفيديوهات الطويلة في منصة EHA.',
    direction: dir,
  };
}

export function VideoSummarizerSection({
  importedUrlSeed,
}: {
  importedUrlSeed?: {url: string; title?: string; nonce: number} | null;
} = {}) {
  const [inputMode, setInputMode] = useState<InputMode>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('mixed');
  const [summaryLength, setSummaryLength] = useState<SummaryLength>('medium');

  const [uploading, setUploading] = useState(false);
  const [uploadLabel, setUploadLabel] = useState('');
  const [uploadPct, setUploadPct] = useState(0);

  const [activeJob, setActiveJob] = useState<
    BackgroundJobRecord<VideoSummaryJobPartial, VideoSummaryJobResult> | null
  >(null);
  const [result, setResult] = useState<VideoSummaryJobResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'pdf' | 'docx' | 'txt' | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [autoClearOnDownload, setAutoClearOnDownload] = useState(false);
  const [historyRefresh, setHistoryRefresh] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Restore saved draft & check latest job on mount
  useEffect(() => {
    const draft = loadLocalDraft<{
      inputMode?: InputMode;
      videoUrl?: string;
      customTitle?: string;
      outputLanguage?: OutputLanguage;
      summaryLength?: SummaryLength;
      result?: VideoSummaryJobResult;
    }>(DRAFT_KEY);
    if (draft) {
      if (draft.inputMode) setInputMode(draft.inputMode);
      if (typeof draft.videoUrl === 'string') setVideoUrl(draft.videoUrl);
      if (typeof draft.customTitle === 'string') setCustomTitle(draft.customTitle);
      if (draft.outputLanguage) setOutputLanguage(draft.outputLanguage);
      if (draft.summaryLength) setSummaryLength(draft.summaryLength);
      if (draft.result) setResult(draft.result);
    }

    void fetchLatestServerJobs<VideoSummaryJobPartial, VideoSummaryJobResult>('video_summary', 1).then(
      (jobs) => {
        const latest = jobs[0];
        if (!latest) return;
        if (latest.status === 'pending' || latest.status === 'running') {
          setActiveJob(latest);
        } else if (latest.status === 'completed' && latest.resultData && !draft?.result) {
          setResult(latest.resultData);
        }
      }
    );
  }, []);

  // Persist local draft
  useEffect(() => {
    saveLocalDraft(DRAFT_KEY, {
      inputMode,
      videoUrl,
      customTitle,
      outputLanguage,
      summaryLength,
      result: result ?? undefined,
    });
  }, [inputMode, videoUrl, customTitle, outputLanguage, summaryLength, result]);

  // Apply URL seed pushed from VideoDownloaderSection
  useEffect(() => {
    if (!importedUrlSeed?.url) return;
    setInputMode('url');
    setVideoUrl(importedUrlSeed.url);
    if (importedUrlSeed.title) {
      setCustomTitle(importedUrlSeed.title);
    }
    setErrorMsg(null);
  }, [importedUrlSeed?.nonce]);

  // Poll active background job
  useEffect(() => {
    if (!activeJob?.id || (activeJob.status !== 'pending' && activeJob.status !== 'running')) {
      return;
    }
    let missedCount = 0;
    const interval = setInterval(async () => {
      const updated = await fetchServerJob<VideoSummaryJobPartial, VideoSummaryJobResult>(
        activeJob.id!
      );
      if (!updated) {
        missedCount += 1;
        if (missedCount >= 3) {
          setActiveJob(null);
        }
        return;
      }
      missedCount = 0;
      setActiveJob(updated);
      if (updated.status === 'completed' && updated.resultData) {
        setResult(updated.resultData);
        setHistoryRefresh((n) => n + 1);
      } else if (updated.status === 'failed') {
        setErrorMsg(updated.errorMessage || 'تعذر إكمال تلخيص الفيديو.');
      }
    }, 700);
    return () => clearInterval(interval);
  }, [activeJob?.id, activeJob?.status]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    e.currentTarget.value = '';
    setSelectedFile(file);
    setErrorMsg(null);
    if (file && !customTitle.trim()) {
      setCustomTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleClearAll = () => {
    setResult(null);
    setActiveJob(null);
    setSelectedFile(null);
    setVideoUrl('');
    setCustomTitle('');
    setErrorMsg(null);
    clearLocalDraft(DRAFT_KEY);
    if (activeJob?.id) {
      void dismissServerJob(activeJob.id);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (inputMode === 'file' && !selectedFile) {
      setErrorMsg('يرجى اختيار ملف فيديو من جهازك أولاً.');
      return;
    }
    if (inputMode === 'url' && !videoUrl.trim()) {
      setErrorMsg('يرجى إدخال رابط الفيديو المباشر للتلخيص.');
      return;
    }

    try {
      let sessionId = '';
      let fileName = 'video.mp4';

      if (inputMode === 'file' && selectedFile) {
        setUploading(true);
        setUploadPct(2);
        setUploadLabel('جاري تجهيز رفع ملف الفيديو...');
        const uploaded = await uploadAudioToServerSession(selectedFile, (label, pct) => {
          setUploadLabel(label);
          setUploadPct(pct);
        });
        sessionId = uploaded.sessionId;
        fileName = uploaded.fileName;
        setUploading(false);
      }

      const res = await apiFetch('/api/jobs/summarize-video', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          sessionId: sessionId || undefined,
          videoUrl: inputMode === 'url' ? videoUrl.trim() : undefined,
          fileName,
          title: customTitle.trim() || undefined,
          outputLanguage,
          summaryLength,
        }),
      });

      const data = await safeReadJson<{
        job?: BackgroundJobRecord<VideoSummaryJobPartial, VideoSummaryJobResult>;
        error?: string;
      }>(res);
      if (!res.ok || !data.job) {
        throw new Error(data.error || 'تعذر بدء مهمة تلخيص الفيديو.');
      }
      setActiveJob(data.job);
      setResult(null);
      setHistoryRefresh((n) => n + 1);
    } catch (err) {
      setUploading(false);
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء معالجة الفيديو.');
    }
  };

  const buildPlainTextReport = (res: VideoSummaryJobResult): string => {
    const s = res.summary;
    const lines: string[] = [
      s.title || 'تلخيص الفيديو',
      s.estimatedDurationNote ? `المدة / النطاق: ${s.estimatedDurationNote}` : '',
      '',
      '=== الملخص العام ===',
      s.executiveSummary || '',
      '',
      '=== محاور الفيديو ===',
    ];
    for (const ch of s.chapters || []) {
      lines.push(`\n## ${ch.heading}${ch.timestampHint ? ` [${ch.timestampHint}]` : ''}`);
      for (const pt of ch.points || []) {
        lines.push(`- ${pt}`);
      }
      if (ch.keyTakeaway) {
        lines.push(`الخلاصة: ${ch.keyTakeaway}`);
      }
    }
    if (s.keyTakeaways?.length) {
      lines.push('\n=== أبرز الخلاصات ===');
      s.keyTakeaways.forEach((k, i) => lines.push(`${i + 1}. ${k}`));
    }
    if (res.transcript) {
      lines.push('\n=== التفريغ النصي الكامل ===\n', res.transcript);
    }
    return lines.filter((x) => x !== undefined).join('\n');
  };

  const handleCopySummary = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(buildPlainTextReport({summary: result.summary, transcript: ''}));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleCopyTranscript = async () => {
    if (!result?.transcript) return;
    await navigator.clipboard.writeText(result.transcript);
    setCopiedTranscript(true);
    setTimeout(() => setCopiedTranscript(false), 2000);
  };

  const handleExport = async (kind: 'pdf' | 'docx' | 'txt') => {
    if (!result) return;
    setExporting(kind);
    try {
      const payload = toMedicalExportPayload(result.summary);
      if (kind === 'pdf') {
        await exportMedicalPdf(payload, payload.direction);
      } else if (kind === 'docx') {
        await exportMedicalDocx(payload, payload.direction);
      } else {
        const blob = new Blob([buildPlainTextReport(result)], {
          type: 'text/plain;charset=utf-8',
        });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = buildExportFilename(result.summary.title, 'summary', 'txt');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      }
      if (autoClearOnDownload) {
        handleClearAll();
      }
    } finally {
      setExporting(null);
    }
  };

  const isRunning = uploading || activeJob?.status === 'pending' || activeJob?.status === 'running';
  const summary = result?.summary;
  const isLtr = summary?.direction === 'ltr';

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#334155] pb-5">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            أدوات الإنتاج والتلخيص · تحليل المحاضرات الطويلة
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#F8FAFC] flex items-center gap-2.5">
            <Film className="h-8 w-8 text-[#9E7316]" />
            <span>ملخّص الفيديوهات الطويلة (Video Summarizer)</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#5C4B24] dark:text-[#CBD5E1]">
            ارفع أي محاضرة أو فيديو طويل (أو ألصق رابطه المباشر)، واختر لغة التلخيص (عربي أو إنجليزي أو مكس) وحجم التلخيص (قليل أو وسط أو كثير) ليتم تفريغه وتلخيصه بدقة عالية.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <ZeroStorageBar
        autoClearOnDownload={autoClearOnDownload}
        onToggleAutoClear={setAutoClearOnDownload}
        onClearNow={handleClearAll}
        hasData={Boolean(result || selectedFile || videoUrl)}
      />

      {/* Configuration & Input Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-6 space-y-5 shadow-sm"
      >
        {/* Source Mode Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setInputMode('file')}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              inputMode === 'file'
                ? 'border-[#9E7316] bg-[#9E7316] text-white'
                : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
            }`}
          >
            <Upload className="h-4 w-4" />
            <span>رفع ملف فيديو من الجهاز</span>
          </button>
          <button
            type="button"
            onClick={() => setInputMode('url')}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              inputMode === 'url'
                ? 'border-[#9E7316] bg-[#9E7316] text-white'
                : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
            }`}
          >
            <Link2 className="h-4 w-4" />
            <span>رابط فيديو (YouTube أو مباشر URL)</span>
          </button>
        </div>

        {inputMode === 'file' ? (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,.mp4,.mkv,.mov,.avi,.webm,.m4a,.mp3"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#D9A74A] dark:border-[#475569] bg-[#FCF8E8]/70 dark:bg-[#0F172A]/70 px-4 py-7 text-center hover:border-[#9E7316] cursor-pointer transition-colors"
            >
              <Film className="h-9 w-9 text-[#9E7316]" />
              {selectedFile ? (
                <>
                  <span className="font-display text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                    {selectedFile.name}
                  </span>
                  <span className="text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                    الحجم: {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB · اضغط لتغيير الملف
                  </span>
                </>
              ) : (
                <>
                  <span className="font-display text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                    اضغط لاختيار ملف الفيديو (MP4, MKV, MOV, WebM...)
                  </span>
                  <span className="text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                    يدعم الفيديوهات والمحاضرات الطويلة جداً عبر الرفع المجزأ الآمن حتى ٢ جيجابايت
                  </span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div>
            <label
              htmlFor="video-url-input"
              className="block text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] mb-1.5"
            >
              رابط الفيديو (YouTube أو TikTok أو Vimeo أو Dailymotion أو Google Drive أو رابط MP4/WebM مباشر)
            </label>
            <input
              id="video-url-input"
              type="url"
              dir="ltr"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... أو https://www.tiktok.com/... أو رابط MP4 مباشر"
              className="w-full rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3.5 py-2.5 text-left font-mono text-sm text-[#241C0B] dark:text-[#F8FAFC] focus:border-[#9E7316] focus:outline-none"
            />
          </div>
        )}

        {/* Title + Output Language + Summary Length */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div>
            <label
              htmlFor="video-title-input"
              className="block text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] mb-1.5"
            >
              عنوان المحاضرة / الفيديو (اختياري)
            </label>
            <input
              id="video-title-input"
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="مثال: محاضرة أمراض الكلى المزمنة"
              className="w-full rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3.5 py-2.5 text-sm text-[#241C0B] dark:text-[#F8FAFC] focus:border-[#9E7316] focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] mb-1.5">
              <Globe className="h-3.5 w-3.5 text-[#9E7316]" />
              <span>لغة ونوع التلخيص</span>
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  {id: 'ar', label: 'عربي'},
                  {id: 'en', label: 'إنكليزي'},
                  {id: 'mixed', label: 'مكس'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOutputLanguage(opt.id)}
                  className={`rounded-xl border py-2.5 text-xs font-bold cursor-pointer transition-colors ${
                    outputLanguage === opt.id
                      ? 'border-[#9E7316] bg-[#9E7316] text-white'
                      : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] mb-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#9E7316]" />
              <span>حجم ومقدار التلخيص</span>
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  {id: 'brief', label: 'قليل'},
                  {id: 'medium', label: 'وسط'},
                  {id: 'detailed', label: 'كثير (شامل)'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSummaryLength(opt.id)}
                  className={`rounded-xl border py-2.5 text-xs font-bold cursor-pointer transition-colors ${
                    summaryLength === opt.id
                      ? 'border-[#2E6B3E] bg-[#2E6B3E] text-white'
                      : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isRunning}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825E10] px-6 py-3 text-sm font-bold text-white transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isRunning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>جاري تحليل وتلخيص الفيديو...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>ابدأ تلخيص الفيديو الآن</span>
            </>
          )}
        </button>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        {/* Upload or Processing Progress */}
        {isRunning && (
          <div className="rounded-xl border border-[#D9A74A] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
              <span className="flex items-center gap-2">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>{uploading ? uploadLabel : activeJob?.progressLabel || 'جاري المعالجة...'}</span>
              </span>
              <span className="font-mono">
                {uploading ? uploadPct : activeJob?.progress ?? 0}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E5D9AD] dark:bg-[#334155]">
              <div
                className="h-full rounded-full bg-[#9E7316] transition-all duration-300"
                style={{width: `${uploading ? uploadPct : activeJob?.progress ?? 5}%`}}
              />
            </div>
            {activeJob?.partialData?.transcriptPreview && (
              <div className="mt-2 rounded-lg border border-[#E5D9AD] dark:border-[#334155] bg-white/70 dark:bg-[#1E293B] p-2.5 text-xs text-[#5C4B24] dark:text-[#CBD5E1] max-h-28 overflow-y-auto">
                <div className="text-[10px] font-bold text-[#9E7316] mb-1">
                  معاينة التفريغ المباشر:
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">
                  {activeJob.partialData.transcriptPreview}
                </p>
              </div>
            )}
          </div>
        )}
      </form>

      {/* Summary Output */}
      {summary && (
        <section
          dir={isLtr ? 'ltr' : 'rtl'}
          className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 sm:p-7 space-y-6 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#334155] pb-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#8A6212] dark:text-[#FBBF24]">
                <Clock className="h-3.5 w-3.5" />
                <span>{summary.estimatedDurationNote}</span>
                <span>·</span>
                <span>
                  {summary.summaryLength === 'brief'
                    ? 'تلخيص قليل'
                    : summary.summaryLength === 'detailed'
                    ? 'تلخيص كثير ومفصل'
                    : 'تلخيص وسط'}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                {summary.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2" dir="rtl">
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-[#5C4B24] dark:text-[#F8FAFC] hover:border-[#9E7316] cursor-pointer"
              >
                {copiedSummary ? <Check className="h-3.5 w-3.5 text-[#2E6B3E]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedSummary ? 'تم النسخ' : 'نسخ الملخص'}</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExport('pdf')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825E10] px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{exporting === 'pdf' ? 'جاري التصدير...' : 'PDF'}</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExport('docx')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{exporting === 'docx' ? 'جاري التصدير...' : 'Word (.docx)'}</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExport('txt')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-[#5C4B24] dark:text-[#F8FAFC] cursor-pointer disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>TXT</span>
              </button>
            </div>
          </div>

          {/* Executive Overview */}
          <div className="rounded-xl border border-[#D9A74A]/50 dark:border-[#475569] bg-[#FCF8E8]/80 dark:bg-[#0F172A] p-4 sm:p-5">
            <h3 className="font-display text-sm font-bold text-[#8A6212] dark:text-[#FBBF24] mb-2">
              {isLtr ? 'Executive Overview' : 'الملخص التنفيذي العام'}
            </h3>
            <p className="text-sm sm:text-base leading-relaxed text-[#241C0B] dark:text-[#F8FAFC] whitespace-pre-wrap">
              {summary.executiveSummary}
            </p>
          </div>

          {/* Chapters / Sections */}
          <div className="space-y-4">
            <h3 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC] flex items-center gap-2">
              <ListChecks className="h-5 w-5 text-[#9E7316]" />
              <span>{isLtr ? 'Detailed Video Breakdown' : 'محاور الفيديو بالتفصيل'}</span>
            </h3>
            <div className="grid grid-cols-1 gap-4">
              {(summary.chapters || []).map((ch, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-white dark:bg-[#0F172A]/80 p-4 sm:p-5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-base sm:text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                      {idx + 1}. {ch.heading}
                    </h4>
                    {ch.timestampHint && (
                      <span
                        dir="ltr"
                        className="rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#1E293B] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#8A6212] dark:text-[#FBBF24]"
                      >
                        {ch.timestampHint}
                      </span>
                    )}
                  </div>
                  <ul className="space-y-1.5 text-sm text-[#4B3E22] dark:text-[#CBD5E1] list-disc list-inside">
                    {(ch.points || []).map((pt, pIdx) => (
                      <li key={pIdx} className="leading-relaxed">
                        {pt}
                      </li>
                    ))}
                  </ul>
                  {ch.keyTakeaway && (
                    <div className="rounded-lg bg-[#ECFDF5] dark:bg-[#064E3B]/30 border border-[#A7F3D0] dark:border-[#047857] px-3 py-2 text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7]">
                      {isLtr ? 'Key Point: ' : 'الخلاصة: '}
                      {ch.keyTakeaway}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Key Takeaways */}
          {summary.keyTakeaways?.length > 0 && (
            <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5]/60 dark:bg-[#064E3B]/20 p-4 sm:p-5 space-y-2">
              <h3 className="font-display text-base font-bold text-[#065F46] dark:text-[#6EE7B7]">
                {isLtr ? 'Golden Key Takeaways' : 'أهم الخلاصات والنقاط الذهبية'}
              </h3>
              <ul className="space-y-1.5 text-sm text-[#064E3B] dark:text-[#D1FAE5] list-decimal list-inside">
                {summary.keyTakeaways.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Collapsible Full Transcript */}
          {result?.transcript && (
            <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] overflow-hidden" dir="rtl">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FCF8E8] dark:bg-[#0F172A] px-4 py-3">
                <button
                  type="button"
                  onClick={() => setShowTranscript((v) => !v)}
                  className="text-xs sm:text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC] cursor-pointer"
                >
                  {showTranscript ? 'إخفاء التفريغ النصي الكامل' : 'عرض التفريغ النصي الكامل للفيديو'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyTranscript}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#475569] px-2.5 py-1 text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] cursor-pointer"
                >
                  {copiedTranscript ? <Check className="h-3.5 w-3.5 text-[#2E6B3E]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedTranscript ? 'نُسخ التفريغ' : 'نسخ التفريغ'}</span>
                </button>
              </div>
              {showTranscript && (
                <div className="max-h-96 overflow-y-auto bg-white dark:bg-[#0F172A]/60 p-4 text-xs sm:text-sm leading-relaxed text-[#241C0B] dark:text-[#CBD5E1] whitespace-pre-wrap">
                  {result.transcript}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* History Drawer */}
      <ToolHistoryDrawer<VideoSummaryJobResult, VideoSummaryJobPartial>
        toolKey="video_summary"
        title="سجل الفيديوهات الملخصة سابقاً"
        refreshTrigger={historyRefresh}
        onRestore={(job) => {
          if (job.status === 'running' || job.status === 'pending') {
            setActiveJob(job);
          } else if (job.resultData) {
            setResult(job.resultData);
            setActiveJob(job);
          }
        }}
      />
    </div>
  );
}
