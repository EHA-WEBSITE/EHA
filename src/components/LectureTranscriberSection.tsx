import {Fragment, useEffect, useRef, useState} from 'react';
import {
  AudioLines,
  Check,
  CheckCircle2,
  Download,
  FileAudio,
  FileImage,
  FileSpreadsheet,
  FileText,
  Film,
  HelpCircle,
  Highlighter,
  ListChecks,
  Mic,
  Presentation,
  RefreshCw,
  Search,
  Square,
  XCircle,
} from 'lucide-react';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {uploadAudioToServerSession} from '../utils/audioChunker';
import {
  clearLocalDraft,
  dismissServerJob,
  fetchLatestServerJobs,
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
  buildExportFilename,
  ContentDirection,
  EducationalSlide,
  exportLectureDocx,
  exportMedicalPdf,
  exportMedicalPptx,
  exportQuizDocx,
  exportQuizImagePng,
  exportQuizPdf,
  exportQuizPptx,
  exportTranscriptDocx,
  exportTranscriptImagePng,
  exportTranscriptPdf,
  HighlightCategory,
  LectureAnalysisResult,
  renderMedicalInfographicDataUrl,
} from '../utils/documentExporters';

interface LectureTranscriberSectionProps {
  onSendToVideo: (title: string, slides: EducationalSlide[]) => void;
}

type TranscriptLanguageMode = 'mixed' | 'ar' | 'en';

const CARD_ACCENTS = [
  'border-[#E5D9AD] dark:border-[#4B3E22]',
  'border-[#C8DFCE] dark:border-[#1E4D2B]',
  'border-[#E5C98E] dark:border-[#6B5A32]',
  'border-[#D9CBB8] dark:border-[#4B3E22]',
  'border-[#E5D9AD] dark:border-[#4B3E22]',
  'border-[#C8DFCE] dark:border-[#1E4D2B]',
];

function formatFileSize(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${mb.toFixed(1)} MB`;
}

function stripTranscriptTimestamps(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*[-–:]?\s*/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function downloadUtf8TextFile(filename: string, content: string) {
  const blob = new Blob([`\uFEFF${content}`], {type: 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function renderHighlightedText(text: string, highlights: string[]) {
  const clean = (highlights || [])
    .map((h) => h.trim())
    .filter((h) => h.length >= 2)
    .sort((a, b) => b.length - a.length);

  if (clean.length === 0) {
    return text;
  }

  const escaped = clean.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const isHit = clean.some((h) => h.toLowerCase() === part.toLowerCase());
    if (isHit) {
      return (
        <mark
          key={idx}
          className="rounded bg-[#FEF08A] px-1 py-0.5 font-semibold text-[#0F172A]"
        >
          {part}
        </mark>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function getCategoryBadge(category: HighlightCategory, isLtr: boolean) {
  switch (category) {
    case 'exam_hint':
      return {
        label: isLtr ? 'Exam Hint' : 'مهم جداً للامتحان',
        cardClass:
          'bg-[#FFFBEB]/80 dark:bg-[#78350F]/20 border-[#FDE68A] dark:border-[#92400E]',
        badgeClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
      };
    case 'definition':
      return {
        label: isLtr ? 'Key Definition' : 'تعريف / مصطلح',
        cardClass:
          'bg-[#FFFDF6] dark:bg-[#2C2415]/40 border-[#D9A74A] dark:border-[#8A6212]',
        badgeClass: 'bg-[#F7F0D4] text-[#7D5A0E] border-[#D9A74A]',
      };
    case 'high_yield':
      return {
        label: isLtr ? 'High Yield' : 'نقطة ذهبية',
        cardClass:
          'bg-[#ECFDF5]/60 dark:bg-[#064E3B]/20 border-[#A7F3D0] dark:border-[#047857]',
        badgeClass: 'bg-[#D1FAE5] text-[#065F46] border-[#6EE7B7]',
      };
    default:
      return null;
  }
}

interface TranscriberDraftState {
  rawTranscript: string;
  languageMode: TranscriptLanguageMode;
  includeHighlights: boolean;
  includeBullets: boolean;
  includeQuiz: boolean;
  questionCount: number;
  analysis: LectureAnalysisResult | null;
  infographicUrl: string | null;
  activeJobId: string | null;
}

const TRANSCRIBER_DRAFT_KEY = 'transcriber_v1';

export function LectureTranscriberSection({
  onSendToVideo,
}: LectureTranscriberSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const transcriptBoxRef = useRef<HTMLTextAreaElement>(null);
  const pollTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [languageMode, setLanguageMode] = useState<TranscriptLanguageMode>('mixed');
  const [includeHighlights, setIncludeHighlights] = useState(true);
  const [includeBullets, setIncludeBullets] = useState(true);
  const [includeQuiz, setIncludeQuiz] = useState(true);
  const [questionCount, setQuestionCount] = useState(8);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isPolishing, setIsPolishing] = useState(false);
  const [progressStage, setProgressStage] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [rawTranscript, setRawTranscript] = useState('');
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0);

  const [analysis, setAnalysis] = useState<LectureAnalysisResult | null>(null);
  const [infographicUrl, setInfographicUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'transcript' | 'bullets' | 'quiz'>(
    'transcript'
  );
  const [onlyImportantFilter, setOnlyImportantFilter] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [mcqAnswers, setMcqAnswers] = useState<Record<number, number>>({});
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [autoClearOnDownload, setAutoClearOnDownload] = useState(false);
  const [clearedNotice, setClearedNotice] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const applyCompletedJobResult = async (
    rawAnalysis: LectureAnalysisResult | null | undefined,
    transcriptText: string | undefined,
    langHint: TranscriptLanguageMode
  ) => {
    if (typeof transcriptText === 'string' && transcriptText.trim()) {
      setRawTranscript(transcriptText);
    }
    if (rawAnalysis) {
      const dir: ContentDirection =
        rawAnalysis.direction || (langHint === 'en' ? 'ltr' : 'rtl');
      const finalAnalysis: LectureAnalysisResult = {
        ...rawAnalysis,
        direction: dir,
      };
      setAnalysis(finalAnalysis);
      try {
        const imgUrl = await renderMedicalInfographicDataUrl(finalAnalysis, dir);
        setInfographicUrl(imgUrl);
      } catch {
        // Non-fatal if canvas unavailable
      }
      setActiveTab('transcript');
    }
  };

  const startPollingJob = (jobId: string, langHint: TranscriptLanguageMode) => {
    stopPolling();
    setActiveJobId(jobId);
    setIsProcessing(true);
    let missedPollCount = 0;

    const pollOnce = async () => {
      const job = await fetchServerJob<
        {transcript?: string; completedSegments?: number; totalSegments?: number},
        {transcript?: string; analysis?: LectureAnalysisResult | null}
      >(jobId);

      if (!job) {
        missedPollCount += 1;
        if (missedPollCount >= 25) {
          stopPolling();
          setIsProcessing(false);
          setActiveJobId(null);
          setProgressStage('');
        }
        return;
      }
      missedPollCount = 0;

      if (job.progressLabel) setProgressStage(job.progressLabel);
      if (typeof job.progress === 'number') setProgressPct(job.progress);

      if (job.partialData?.transcript) {
        setRawTranscript(job.partialData.transcript);
        window.requestAnimationFrame(() => {
          if (transcriptBoxRef.current) {
            transcriptBoxRef.current.scrollTop = transcriptBoxRef.current.scrollHeight;
          }
        });
      }

      if (job.status === 'completed') {
        stopPolling();
        setIsProcessing(false);
        setActiveJobId(null);
        setProgressPct(100);
        setProgressStage('');
        setHistoryRefreshTick((t) => t + 1);
        await applyCompletedJobResult(
          job.resultData?.analysis,
          job.resultData?.transcript || job.partialData?.transcript,
          langHint
        );
      } else if (job.status === 'failed') {
        stopPolling();
        setIsProcessing(false);
        setActiveJobId(null);
        setProgressStage('');
        setErrorMessage(job.errorMessage || 'تعذر إكمال التفريغ والتحليل.');
      }
    };

    void pollOnce();
    pollTimerRef.current = window.setInterval(() => {
      void pollOnce();
    }, 700);
  };

  useEffect(() => {
    const draft = loadLocalDraft<TranscriberDraftState>(TRANSCRIBER_DRAFT_KEY);
    if (draft) {
      if (draft.rawTranscript) setRawTranscript(draft.rawTranscript);
      if (draft.languageMode) setLanguageMode(draft.languageMode);
      if (typeof draft.includeHighlights === 'boolean')
        setIncludeHighlights(draft.includeHighlights);
      if (typeof draft.includeBullets === 'boolean')
        setIncludeBullets(draft.includeBullets);
      if (typeof draft.includeQuiz === 'boolean') setIncludeQuiz(draft.includeQuiz);
      if (typeof draft.questionCount === 'number')
        setQuestionCount(draft.questionCount);
      if (draft.analysis) setAnalysis(draft.analysis);
      if (draft.infographicUrl) setInfographicUrl(draft.infographicUrl);
      if (draft.activeJobId) {
        startPollingJob(draft.activeJobId, draft.languageMode || 'mixed');
      }
    } else {
      void (async () => {
        const [audioJobs, analyzeJobs] = await Promise.all([
          fetchLatestServerJobs<
            {transcript?: string},
            {transcript?: string; analysis?: LectureAnalysisResult | null}
          >('transcribe_audio', 1),
          fetchLatestServerJobs<
            unknown,
            {analysis?: LectureAnalysisResult | null}
          >('transcribe_analyze', 1),
        ]);
        const latestAudio = audioJobs[0];
        const latestAnalyze = analyzeJobs[0];
        const candidate =
          latestAudio && latestAudio.status !== 'failed'
            ? latestAudio
            : latestAnalyze && latestAnalyze.status !== 'failed'
            ? latestAnalyze
            : null;
        if (!candidate) return;
        if (candidate.status === 'running' || candidate.status === 'pending') {
          startPollingJob(candidate.id, languageMode);
        } else if (candidate.status === 'completed' && !analysis) {
          await applyCompletedJobResult(
            candidate.resultData?.analysis,
            (candidate.resultData as {transcript?: string} | null)?.transcript,
            languageMode
          );
        }
      })();
    }
    hydratedRef.current = true;
    return () => {
      stopPolling();
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      recordStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveLocalDraft<TranscriberDraftState>(TRANSCRIBER_DRAFT_KEY, {
      rawTranscript,
      languageMode,
      includeHighlights,
      includeBullets,
      includeQuiz,
      questionCount,
      analysis,
      infographicUrl,
      activeJobId,
    });
  }, [
    rawTranscript,
    languageMode,
    includeHighlights,
    includeBullets,
    includeQuiz,
    questionCount,
    analysis,
    infographicUrl,
    activeJobId,
  ]);

  const clearLectureMemory = (notice?: string) => {
    stopPolling();
    if (activeJobId) {
      void dismissServerJob(activeJobId);
    }
    setActiveJobId(null);
    setIsProcessing(false);
    setProgressStage('');
    setProgressPct(0);
    setAnalysis(null);
    setInfographicUrl(null);
    setRawTranscript('');
    setSelectedFile(null);
    setMcqAnswers({});
    setShowAllAnswers(false);
    setExportStatus(null);
    clearLocalDraft(TRANSCRIBER_DRAFT_KEY);
    if (notice) setClearedNotice(notice);
  };

  const scheduleAutoClearIfEnabled = () => {
    if (!autoClearOnDownload) return;
    setTimeout(() => {
      clearLectureMemory(
        'تم تنزيل الملف ومسح تفريغ المحاضرة والأسئلة من ذاكرة الموقع تلقائياً حتى لا يأخذ أي مساحة.'
      );
    }, 1500);
  };

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    setSelectedFile(file);
    if (!isProcessing) {
      void handleStartTranscription(file);
    }
  };

  const startMicRecording = async () => {
    if (isRecording || isProcessing) return;
    setErrorMessage(null);
    setClearedNotice(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMessage('المتصفح الحالي لا يدعم التسجيل المباشر بالميكروفون؛ يمكنك رفع الملف الصوتي بدلاً من ذلك.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      recordStreamRef.current = stream;
      recordChunksRef.current = [];

      const candidateMimes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime =
        candidateMimes.find((m) => {
          try {
            return MediaRecorder.isTypeSupported(m);
          } catch {
            return false;
          }
        }) || '';

      const recorder = chosenMime
        ? new MediaRecorder(stream, {mimeType: chosenMime})
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        if (recordTimerRef.current !== null) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        recordStreamRef.current = null;
        setIsRecording(false);

        const actualMime = recorder.mimeType || chosenMime || 'audio/webm';
        const blob = new Blob(recordChunksRef.current, {type: actualMime});
        recordChunksRef.current = [];

        if (blob.size < 256) {
          setErrorMessage('التسجيل قصير جداً أو لم يُلتقط أي صوت، حاول التحدث بوضوح وإعادة المحاولة.');
          return;
        }

        const ext = actualMime.includes('mp4')
          ? 'm4a'
          : actualMime.includes('ogg')
          ? 'ogg'
          : 'webm';
        const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '-');
        const recordedFile = new File([blob], `voice-recording-${stamp}.${ext}`, {
          type: actualMime,
        });
        setSelectedFile(recordedFile);
        void handleStartTranscription(recordedFile);
      };

      recorder.start(250);
      setRecordingSeconds(0);
      setIsRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setIsRecording(false);
      setErrorMessage('تعذر الوصول إلى الميكروفون. يرجى السماح بصلاحية الميكروفون في المتصفح ثم المحاولة.');
    }
  };

  const stopMicRecording = () => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      recordStreamRef.current?.getTracks().forEach((t) => t.stop());
      setIsRecording(false);
    }
  };

  const handleStartTranscription = async (fileOverride?: File) => {
    const targetFile = fileOverride || selectedFile;
    if (!targetFile && !rawTranscript.trim()) {
      setErrorMessage('من فضلك ارفع ملف صوتي أو فيديو للمحاضرة، أو الصق نصاً لتحليله.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setClearedNotice(null);
    setMcqAnswers({});
    setShowAllAnswers(false);
    setProgressPct(4);

    try {
      if (targetFile) {
        setRawTranscript('');
        const cleanTitle =
          targetFile.name.replace(/\.[^.]+$/, '') || 'محاضرة صوتية مفرّغة';

        const {sessionId, fileName} = await uploadAudioToServerSession(
          targetFile,
          (label, pct) => {
            setProgressStage(label);
            setProgressPct(Math.min(18, Math.max(4, Math.round(pct * 0.18))));
          }
        );

        setProgressStage('تم استلام الصوت وبدأ التفريغ المباشر الآن...');
        setProgressPct(20);

        const res = await apiFetch('/api/jobs/transcribe-audio', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            sessionId,
            fileName,
            title: cleanTitle,
            languageMode,
            autoAnalyze: true,
            includeHighlights,
            includeBullets,
            includeQuiz,
            questionCount,
          }),
        });

        const data = await safeReadJson<{
          job?: {id: string};
          error?: string;
        }>(res);
        if (!res.ok || !data.job?.id) {
          throw new Error(data.error || 'تعذر بدء مهمة التفريغ الصوتي.');
        }

        startPollingJob(data.job.id, languageMode);
        return;
      }

      const fullTranscriptText = rawTranscript.trim();
      const cleanTitle = 'محاضرة صوتية مفرّغة';
      setProgressStage('جاري تأشير وتظليل النقاط المهمة واستخراج الأسئلة...');
      setProgressPct(25);

      const job = await startServerBackgroundJob('transcribe_analyze', cleanTitle, {
        transcript: fullTranscriptText,
        title: cleanTitle,
        languageMode,
        includeHighlights,
        includeBullets,
        includeQuiz,
        questionCount,
      });

      startPollingJob(job.id, languageMode);
    } catch (err) {
      setIsProcessing(false);
      setProgressStage('');
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ أثناء تفريغ المحاضرة.'
      );
    }
  };

  const handlePolishVerbatimText = async () => {
    const clean = rawTranscript.trim();
    if (!clean || isPolishing) return;
    setIsPolishing(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch('/api/proofread', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text: clean,
          mode: 'proofread_only',
          preserveAllWords: true,
        }),
      });
      const data = await safeReadJson<{
        result?: {correctedText?: string};
        error?: string;
      }>(response);
      if (!response.ok || !data.result?.correctedText) {
        throw new Error(data.error || 'تعذر تنسيق النص المفرّغ.');
      }
      setRawTranscript(data.result.correctedText);
      const snapTitle =
        selectedFile?.name.replace(/\.[^.]+$/, '') || analysis?.title || 'تفريغ منسق';
      await saveServerSnapshot('transcribe_audio', snapTitle, {
        transcript: data.result.correctedText,
        analysis,
      });
      setHistoryRefreshTick((t) => t + 1);
      setExportStatus('تم ضبط إملاء وتنسيق النص الكامل دون حذف أي معلومة.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تنسيق النص.');
    } finally {
      setIsPolishing(false);
    }
  };

  const mcqScore = analysis?.mcqs
    ? analysis.mcqs.reduce(
        (acc, q, idx) => (mcqAnswers[idx] === q.correctIndex ? acc + 1 : acc),
        0
      )
    : 0;

  const filteredSegments = (analysis?.annotatedSegments || []).filter((seg) => {
    if (
      onlyImportantFilter &&
      seg.category === 'normal' &&
      (!seg.highlights || seg.highlights.length === 0)
    ) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        seg.text.toLowerCase().includes(q) ||
        (seg.note || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const analysisDir: ContentDirection =
    analysis?.direction || (languageMode === 'en' ? 'ltr' : 'rtl');
  const isLtr = analysisDir === 'ltr';

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-7">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · تحويل صوت المحاضرات إلى كتابة · مكس عربي وإنكليزي · مع تصدير PNG و PDF و Word
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC] [text-wrap:balance]">
            حوّل تسجيل المحاضرة الصوتي لكتابة مظلّلة مع النقاط والأسئلة
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base leading-relaxed text-[#5C4B24] dark:text-[#D4C59A]">
            ارفع تسجيلاً صوتياً أو فيديو لمحاضرة (MP3، WAV، M4A، OGG، OPUS، MP4) ليتم تفريغه بدقة سواء كان عربياً أو إنكليزياً أو مكس، مع خيارات تصدير النص المفرّغ مباشرة إلى صورة PNG أو PDF أو Word.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Upload + Settings Panel */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                ١. ارفع ملف المحاضرة الصوتي أو المرئي
              </h2>

              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac,.webm,.mp4,.mov,.mkv,.3gp,.amr,.wma,.mpeg"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  e.currentTarget.value = '';
                  handleFilePick(picked);
                }}
                className="hidden"
              />

              <button
                type="button"
                disabled={isProcessing || isRecording}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!isProcessing && !isRecording) handleFilePick(e.dataTransfer.files?.[0]);
                }}
                className="mt-3 flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#C7AC68] dark:border-[#6B5A32] bg-[#FCF8E8] dark:bg-[#161209] px-4 py-7 text-center transition-colors hover:border-[#9E7316] disabled:opacity-50 cursor-pointer"
              >
                <FileAudio className="h-8 w-8 text-[#9E7316]" />
                <span className="mt-2.5 text-sm font-semibold text-[#241C0B] dark:text-[#FAF3DC]">
                  اضغط لاختيار تسجيل أو ريكورد المحاضرة أو اسحبه هنا
                </span>
                <span className="mt-1 text-xs text-[#6B5A32] dark:text-[#C5B488]">
                  MP3 · WAV · M4A · OGG · OPUS · AAC · MP4 · WEBM (بدون حد للحجم)
                </span>
              </button>

              <div className="mt-3">
                {!isRecording ? (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void startMicRecording()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#C7AC68] dark:border-[#6B5A32] bg-[#FCF8E8] dark:bg-[#161209] hover:border-[#9E7316] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24] disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <Mic className="h-4 w-4" />
                    <span>تسجيل ريكورد صوتي مباشر بالميكروفون</span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#450A0A]/40 px-4 py-2.5">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#DC2626] dark:text-[#FCA5A5]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626] animate-pulse" />
                      <span>جاري التسجيل...</span>
                      <span className="font-mono tabular-nums">
                        {String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:
                        {String(recordingSeconds % 60).padStart(2, '0')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={stopMicRecording}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                      <span>إيقاف وتفريغ</span>
                    </button>
                  </div>
                )}
              </div>

              {selectedFile && (
                <div className="mt-3 rounded-lg border border-[#BBF7D0] dark:border-[#047857] bg-[#F0FDF4] dark:bg-[#064E3B]/40 p-3 text-xs text-[#166534] dark:text-[#6EE7B7] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{selectedFile.name}</div>
                    <div className="mt-0.5 text-[11px] tabular-nums">
                      الحجم: {formatFileSize(selectedFile.size)} · جاهز للتفريغ الكامل بدون قص
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const url = URL.createObjectURL(selectedFile);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = selectedFile.name;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[#166534]/30 bg-white/80 dark:bg-[#0F172A] px-2 py-1 text-[11px] font-bold text-[#166534] dark:text-[#6EE7B7] hover:bg-white cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      <span>حفظ الصوت</span>
                    </button>
                    <Check className="h-4 w-4 shrink-0" />
                  </div>
                </div>
              )}
            </div>

            {/* Language spoken in lecture */}
            <div className="border-t border-[#E2E8F0] dark:border-[#334155] pt-5">
              <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                ٢. لغة الكلام داخل الصوت
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-2">
                {[
                  {
                    id: 'mixed' as const,
                    title: 'مكس عربي + إنكليزي (حسب ما يُقال في الصوت)',
                    desc: 'يحفظ الشرح العربي مع المصطلحات الطبية والعلمية الإنكليزية كما نُطقت',
                  },
                  {
                    id: 'ar' as const,
                    title: 'عربي فقط',
                    desc: 'تفريغ كامل باللغة العربية',
                  },
                  {
                    id: 'en' as const,
                    title: 'English',
                    desc: 'تفريغ وتصدير كامل باللغة الإنجليزية مع التظليل والملاحظات',
                  },
                ].map((opt) => {
                  const active = languageMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLanguageMode(opt.id)}
                      className={`rounded-lg border p-3 text-right transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1E40AF] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 text-[#1E40AF] dark:text-[#93C5FD]'
                          : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-semibold">{opt.title}</div>
                      <div className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Output Options */}
            <div className="border-t border-[#E2E8F0] dark:border-[#334155] pt-5 space-y-2.5">
              <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                ٣. خيارات التظليل والملخص
              </h2>

              <label className="flex items-center justify-between rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2.5 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <Highlighter className="h-4 w-4 text-[#B45309]" />
                  <span className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                    تأشير وتظليل الهايلايتد داخل النص
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={includeHighlights}
                  onChange={(e) => setIncludeHighlights(e.target.checked)}
                  className="h-4 w-4 accent-[#1E40AF]"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2.5 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <ListChecks className="h-4 w-4 text-[#1E40AF] dark:text-[#60A5FA]" />
                  <span className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                    استخراج ملخص النقاط المهمة
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={includeBullets}
                  onChange={(e) => setIncludeBullets(e.target.checked)}
                  className="h-4 w-4 accent-[#1E40AF]"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3.5 py-2.5 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <HelpCircle className="h-4 w-4 text-[#1E40AF] dark:text-[#60A5FA]" />
                  <span className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                    توليد أسئلة المحاضرة الامتحانية
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={includeQuiz}
                  onChange={(e) => setIncludeQuiz(e.target.checked)}
                  className="h-4 w-4 accent-[#1E40AF]"
                />
              </label>

              {includeQuiz && (
                <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] px-3.5 py-2">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1]">
                    عدد أسئلة الاختيار من متعدد المطلوبة:
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Math.min(50, Math.max(1, Number(e.target.value) || 8)))}
                    className="w-20 rounded-md border border-[#CBD5E1] dark:border-[#475569] bg-[#F8FAFC] dark:bg-[#0F172A] px-2.5 py-1 text-center text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
                  />
                </div>
              )}
            </div>

            {isProcessing && (
              <div className="rounded-lg border border-[#BFDBFE] dark:border-[#1E3A8A] bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
                  <span>{progressStage || 'جاري المعالجة...'}</span>
                  <span className="tabular-nums">{progressPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#DBEAFE] dark:bg-[#1E293B]">
                  <div
                    className="h-full bg-[#1E40AF] transition-all duration-300"
                    style={{width: `${Math.min(100, progressPct)}%`}}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleStartTranscription()}
              disabled={isProcessing || (!selectedFile && !rawTranscript.trim())}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E40AF] px-5 py-3.5 text-sm sm:text-base font-semibold text-white transition-colors hover:bg-[#1E3A8A] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>جاري التفريغ والتظليل...</span>
                </>
              ) : (
                <>
                  <AudioLines className="h-4 w-4" />
                  <span>تفريغ الصوت وتظليل المهم الآن</span>
                </>
              )}
            </button>
          </div>

          <ToolHistoryDrawer<
            {transcript?: string; analysis?: LectureAnalysisResult | null},
            {transcript?: string}
          >
            toolKey="transcribe_audio"
            title="سجل التفريغات الصوتية المحفوظة"
            refreshTrigger={historyRefreshTick}
            onRestore={(job) => {
              const t = job.resultData?.transcript || job.partialData?.transcript || '';
              if (t) setRawTranscript(t);
              if (job.resultData?.analysis) {
                void applyCompletedJobResult(job.resultData.analysis, t, languageMode);
              } else if (job.status === 'running' || job.status === 'pending') {
                startPollingJob(job.id, languageMode);
              }
            }}
          />

          <ToolHistoryDrawer<
            {analysis?: LectureAnalysisResult | null},
            unknown
          >
            toolKey="transcribe_analyze"
            title="سجل تحليلات النصوص المحفوظة"
            refreshTrigger={historyRefreshTick}
            onRestore={(job) => {
              if (job.resultData?.analysis) {
                void applyCompletedJobResult(job.resultData.analysis, undefined, languageMode);
              } else if (job.status === 'running' || job.status === 'pending') {
                startPollingJob(job.id, languageMode);
              }
            }}
          />
        </div>

        {/* Live Transcript + Annotated Result Column */}
        <div className="space-y-6 lg:col-span-7">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/40 px-4 py-3 text-sm text-[#B91C1C] dark:text-[#FCA5A5]"
            >
              {errorMessage}
            </div>
          )}

          {/* Raw Transcript Box (Live Preview & Editable + Direct Image/PDF/Word Export) */}
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="raw-lecture-transcript"
                  className="text-sm font-semibold text-[#241C0B] dark:text-[#FAF3DC]"
                >
                  النص المفرّغ المباشر (أو الصق نص محاضرة جاهزاً للتحليل والتظليل)
                </label>
                {isProcessing && (
                  <span className="inline-flex items-center gap-1 rounded bg-[#ECFDF5] dark:bg-[#064E3B]/40 px-2 py-0.5 text-[11px] font-bold text-[#065F46] dark:text-[#6EE7B7]">
                    <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
                    <span>تفريغ مباشر</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {rawTranscript.trim() && !isProcessing && (
                  <button
                    type="button"
                    disabled={isPolishing}
                    onClick={() => void handlePolishVerbatimText()}
                    className="rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1 text-[11px] font-semibold text-[#8A6212] dark:text-[#FBBF24] hover:border-[#9E7316] disabled:opacity-50 cursor-pointer"
                  >
                    {isPolishing ? 'جاري التنسيق...' : 'تعديل وضبط الإملاء (بدون اختصار)'}
                  </button>
                )}
                <span className="text-xs text-[#6B5A32] dark:text-[#C5B488] tabular-nums">
                  {rawTranscript.length.toLocaleString()} حرف
                </span>
              </div>
            </div>
            <textarea
              ref={transcriptBoxRef}
              id="raw-lecture-transcript"
              rows={9}
              dir={languageMode === 'en' ? 'ltr' : 'rtl'}
              value={rawTranscript}
              onChange={(e) => setRawTranscript(e.target.value)}
              placeholder="بمجرد رفع الصوت أو الفيديو، سيبدأ التفريغ بالكتابة هنا مباشرة مقطعاً بمقطع..."
              className={`w-full resize-y bg-transparent text-sm leading-relaxed text-[#241C0B] dark:text-[#FAF3DC] placeholder:text-[#9C8854] focus:outline-none ${
                languageMode === 'en' ? 'text-left' : 'text-right'
              }`}
            />

            {rawTranscript.trim() && (
              <div className="space-y-3 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-3">
                <div className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  تنزيل التفريغ الصوتي الحرفي كما هو بالضبط (بدون أي تغيير أو اختصار):
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {/* Verbatim WITH Timestamps */}
                  <div className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3 space-y-2">
                    <div className="text-[11px] font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                      ١. التفريغ الحرفي مع التوقيت [00:00] (للرجوع السريع لكل جملة)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const base =
                            selectedFile?.name.replace(/\.[^.]+$/, '') ||
                            analysis?.title ||
                            'التفريغ-مع-الوقت';
                          downloadUtf8TextFile(`${base}-verbatim-timestamps.txt`, rawTranscript);
                          setExportStatus('تم تنزيل التفريغ الحرفي مع الوقت بصيغة TXT.');
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#9E7316] bg-white dark:bg-[#0F172A] px-2.5 py-1 text-[11px] font-bold text-[#7D5A0E] dark:text-[#FBBF24] cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        <span>TXT</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const title =
                            selectedFile?.name.replace(/\.[^.]+$/, '') ||
                            analysis?.title ||
                            'التفريغ الصوتي (مع التوقيت)';
                          await exportTranscriptPdf(
                            {
                              title: `${title} — حرفي مع التوقيت`,
                              transcriptText: rawTranscript,
                              direction: analysisDir,
                            },
                            analysisDir
                          );
                          setExportStatus('تم تنزيل التفريغ الحرفي مع الوقت بصيغة PDF.');
                          scheduleAutoClearIfEnabled();
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-[#2E6B3E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#235430] cursor-pointer"
                      >
                        <FileText className="h-3 w-3" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const title =
                            selectedFile?.name.replace(/\.[^.]+$/, '') ||
                            analysis?.title ||
                            'التفريغ الصوتي (مع التوقيت)';
                          await exportTranscriptDocx(
                            {
                              title: `${title} — حرفي مع التوقيت`,
                              transcriptText: rawTranscript,
                              direction: analysisDir,
                            },
                            analysisDir
                          );
                          setExportStatus('تم تنزيل التفريغ الحرفي مع الوقت بصيغة Word.');
                          scheduleAutoClearIfEnabled();
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-white dark:bg-[#0F172A] px-2.5 py-1 text-[11px] font-bold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3 w-3 text-[#9E7316]" />
                        <span>Word</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const title =
                            selectedFile?.name.replace(/\.[^.]+$/, '') ||
                            analysis?.title ||
                            'التفريغ الصوتي (مع التوقيت)';
                          await exportTranscriptImagePng(
                            {
                              title: `${title} — حرفي مع التوقيت`,
                              transcriptText: rawTranscript,
                              direction: analysisDir,
                            },
                            analysisDir
                          );
                          setExportStatus('تم تنزيل التفريغ الحرفي مع الوقت كصورة PNG.');
                          scheduleAutoClearIfEnabled();
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-[#9E7316] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#825D10] cursor-pointer"
                      >
                        <FileImage className="h-3 w-3" />
                        <span>PNG</span>
                      </button>
                    </div>
                  </div>

                  {/* Verbatim WITHOUT Timestamps */}
                  <div className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3 space-y-2">
                    <div className="text-[11px] font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                      ٢. التفريغ الحرفي بدون توقيت (نص صافي متواصل)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const base =
                            selectedFile?.name.replace(/\.[^.]+$/, '') ||
                            analysis?.title ||
                            'التفريغ-بدون-وقت';
                          downloadUtf8TextFile(
                            `${base}-verbatim-clean.txt`,
                            stripTranscriptTimestamps(rawTranscript)
                          );
                          setExportStatus('تم تنزيل التفريغ الحرفي بدون وقت بصيغة TXT.');
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#9E7316] bg-white dark:bg-[#0F172A] px-2.5 py-1 text-[11px] font-bold text-[#7D5A0E] dark:text-[#FBBF24] cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        <span>TXT</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const title =
                            selectedFile?.name.replace(/\.[^.]+$/, '') ||
                            analysis?.title ||
                            'التفريغ الصوتي (بدون التوقيت)';
                          await exportTranscriptPdf(
                            {
                              title: `${title} — حرفي بدون توقيت`,
                              transcriptText: stripTranscriptTimestamps(rawTranscript),
                              direction: analysisDir,
                            },
                            analysisDir
                          );
                          setExportStatus('تم تنزيل التفريغ الحرفي بدون وقت بصيغة PDF.');
                          scheduleAutoClearIfEnabled();
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-[#2E6B3E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#235430] cursor-pointer"
                      >
                        <FileText className="h-3 w-3" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const title =
                            selectedFile?.name.replace(/\.[^.]+$/, '') ||
                            analysis?.title ||
                            'التفريغ الصوتي (بدون التوقيت)';
                          await exportTranscriptDocx(
                            {
                              title: `${title} — حرفي بدون توقيت`,
                              transcriptText: stripTranscriptTimestamps(rawTranscript),
                              direction: analysisDir,
                            },
                            analysisDir
                          );
                          setExportStatus('تم تنزيل التفريغ الحرفي بدون وقت بصيغة Word.');
                          scheduleAutoClearIfEnabled();
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-white dark:bg-[#0F172A] px-2.5 py-1 text-[11px] font-bold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3 w-3 text-[#9E7316]" />
                        <span>Word</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const title =
                            selectedFile?.name.replace(/\.[^.]+$/, '') ||
                            analysis?.title ||
                            'التفريغ الصوتي (بدون التوقيت)';
                          await exportTranscriptImagePng(
                            {
                              title: `${title} — حرفي بدون توقيت`,
                              transcriptText: stripTranscriptTimestamps(rawTranscript),
                              direction: analysisDir,
                            },
                            analysisDir
                          );
                          setExportStatus('تم تنزيل التفريغ الحرفي بدون وقت كصورة PNG.');
                          scheduleAutoClearIfEnabled();
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-[#9E7316] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#825D10] cursor-pointer"
                      >
                        <FileImage className="h-3 w-3" />
                        <span>PNG</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {!analysis && !isProcessing && (
            <div className="rounded-xl border border-dashed border-[#C7AC68] dark:border-[#6B5A32] bg-[#FFFDF6] dark:bg-[#1E190E] p-10 text-center">
              <Highlighter className="mx-auto h-8 w-8 text-[#9E7316]" />
              <p className="mt-3 font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                جاهز لتفريغ المحاضرات الطويلة وتظليل المهم
              </p>
              <p className="mt-1.5 text-sm text-[#6B5A32] dark:text-[#C5B488]">
                ارفع تسجيلاً صوتياً ثم اضغط «تفريغ الصوت وتظليل المهم الآن» للحصول على النص مظللاً بالأصفر مع إمكانية حفظه كصورة أو PDF أو Word.
              </p>
            </div>
          )}

          <ZeroStorageBar
            autoClearOnDownload={autoClearOnDownload}
            onToggleAutoClear={setAutoClearOnDownload}
            onClearNow={() =>
              clearLectureMemory('تم تفريغ ذاكرة المحاضرة والملف الصوتي فوراً.')
            }
            hasData={Boolean(analysis || rawTranscript.trim() || selectedFile)}
          />

          {clearedNotice && (
            <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 p-3.5 text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">
              {clearedNotice}
            </div>
          )}

          {analysis && (
            <div className="space-y-5">
              {/* Export Action Bar */}
              <div className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await exportLectureDocx(analysis, analysisDir);
                      setExportStatus('تم تنزيل ملف Word مع التظليل الأصفر.');
                      scheduleAutoClearIfEnabled();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] px-3 py-2 text-xs font-semibold text-[#1E40AF] dark:text-[#60A5FA] hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>Word (.docx) بالتظليل</span>
                  </button>

                  {infographicUrl && (
                    <a
                      href={infographicUrl}
                      download={buildExportFilename(analysis.title, 'ملخص-المحاضرة', 'png')}
                      onClick={() => scheduleAutoClearIfEnabled()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] px-3 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F8FAFC]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>صورة الملخص PNG</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      await exportMedicalPdf(analysis, analysisDir);
                      setExportStatus('تم تنزيل ملف PDF.');
                      scheduleAutoClearIfEnabled();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] px-3 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#DC2626]" />
                    <span>PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await exportMedicalPptx(analysis, analysisDir);
                      setExportStatus('تم تنزيل عرض PowerPoint.');
                      scheduleAutoClearIfEnabled();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] px-3 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <Presentation className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>PPTX</span>
                  </button>
                </div>

                {analysis.slides?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSendToVideo(analysis.title, analysis.slides)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] dark:bg-[#1E40AF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>تحويل إلى فيديو تعليمي</span>
                  </button>
                )}
              </div>

              {exportStatus && (
                <p className="text-xs font-medium text-[#15803D] dark:text-[#6EE7B7]">
                  {exportStatus}
                </p>
              )}

              {/* View Tabs */}
              <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] dark:border-[#334155] pb-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('transcript')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                    activeTab === 'transcript'
                      ? 'bg-[#1E40AF] text-white'
                      : 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#475569] dark:text-[#CBD5E1] border border-[#CBD5E1] dark:border-[#334155]'
                  }`}
                >
                  <Highlighter className="h-4 w-4" />
                  <span>النص المفرّغ المظلّل ({analysis.annotatedSegments.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('bullets')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                    activeTab === 'bullets'
                      ? 'bg-[#1E40AF] text-white'
                      : 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#475569] dark:text-[#CBD5E1] border border-[#CBD5E1] dark:border-[#334155]'
                  }`}
                >
                  <ListChecks className="h-4 w-4" />
                  <span>النقاط والملخص</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('quiz')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                    activeTab === 'quiz'
                      ? 'bg-[#1E40AF] text-white'
                      : 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#475569] dark:text-[#CBD5E1] border border-[#CBD5E1] dark:border-[#334155]'
                  }`}
                >
                  <HelpCircle className="h-4 w-4" />
                  <span>الأسئلة ({analysis.mcqs.length + analysis.shortQuestions.length})</span>
                </button>
              </div>

              {/* TAB 1: Highlighted Transcript */}
              {activeTab === 'transcript' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-3.5">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="ابحث داخل تفريغ المحاضرة..."
                        className="w-full rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] py-1.5 pr-9 pl-3 text-xs sm:text-sm text-[#0F172A] dark:text-[#F8FAFC] focus:border-[#1E40AF] focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => setOnlyImportantFilter((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        onlyImportantFilter
                          ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                          : 'border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1]'
                      }`}
                    >
                      <Highlighter className="h-3.5 w-3.5" />
                      <span>
                        {onlyImportantFilter ? 'عرض الكل' : 'عرض المظلّل والمهم فقط'}
                      </span>
                    </button>
                  </div>

                  <div
                    dir={analysisDir}
                    className={`space-y-3 ${isLtr ? 'text-left' : 'text-right'}`}
                  >
                    {filteredSegments.map((seg, idx) => {
                      const badge = getCategoryBadge(seg.category, isLtr);
                      return (
                        <article
                          key={idx}
                          className={`rounded-xl border p-4 sm:p-5 ${
                            badge
                              ? badge.cardClass
                              : 'border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <span className="rounded bg-[#F1F5F9] dark:bg-[#1E293B] px-2 py-0.5 font-mono text-xs font-semibold text-[#1E40AF] dark:text-[#60A5FA]">
                              {seg.timestamp || '00:00'}
                            </span>
                            {badge && (
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${badge.badgeClass}`}
                              >
                                {badge.label}
                              </span>
                            )}
                          </div>

                          <p className="text-sm sm:text-base leading-[1.9] text-[#0F172A] dark:text-[#E2E8F0]">
                            {renderHighlightedText(seg.text, seg.highlights || [])}
                          </p>

                          {seg.note && (
                            <p className="mt-2.5 rounded-lg bg-[#FFFFFF]/80 dark:bg-[#1E293B] px-3 py-2 font-serif text-xs font-medium text-[#475569] dark:text-[#CBD5E1] border border-[#E2E8F0] dark:border-[#334155]">
                              {isLtr ? `Note: ${seg.note}` : `ملاحظة مركّزة: ${seg.note}`}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: Bullets + Infographic */}
              {activeTab === 'bullets' && (
                <div
                  dir={analysisDir}
                  className={`space-y-4 ${isLtr ? 'text-left' : 'text-right'}`}
                >
                  <div className="rounded-xl bg-[#0F172A] p-6 text-white">
                    <h2 className="font-display text-2xl font-bold">{analysis.title}</h2>
                    <p className="mt-1 text-sm text-[#CBD5E1]">{analysis.subtitle}</p>
                    <p className="mt-3 text-sm leading-relaxed text-[#E2E8F0]">
                      {analysis.overview}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {analysis.sections.map((sec, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-5 flex flex-col justify-between ${
                          CARD_ACCENTS[idx % CARD_ACCENTS.length]
                        }`}
                      >
                        <div>
                          <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                            {sec.heading}
                          </h3>
                          <ul className="mt-3 space-y-2 text-sm text-[#1E293B] dark:text-[#E2E8F0]">
                            {sec.points.map((pt, pIdx) => (
                              <li key={pIdx} className="flex items-start gap-2">
                                <span className="mt-1 text-[#1E40AF] dark:text-[#60A5FA]">•</span>
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        {sec.highlight && (
                          <div className="mt-4 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] px-3 py-2 font-serif text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                            {sec.highlight}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {analysis.clinicalPearls.length > 0 && (
                    <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 p-5">
                      <h3 className="font-display text-base font-bold text-[#065F46] dark:text-[#6EE7B7]">
                        {isLtr ? 'Key Lecture Pearls' : 'أهم النقاط الذهبية في المحاضرة'}
                      </h3>
                      <ul className="mt-2.5 space-y-1.5 font-serif text-sm text-[#064E3B] dark:text-[#D1FAE5]">
                        {analysis.clinicalPearls.map((p, idx) => (
                          <li key={idx}>★ {p}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {infographicUrl && (
                    <div className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          <FileImage className="h-4 w-4 text-[#1E40AF] dark:text-[#60A5FA]" />
                          <span>صورة ملخص المحاضرة</span>
                        </span>
                        <a
                          href={infographicUrl}
                          download={buildExportFilename(analysis.title, 'صورة-الملخص', 'png')}
                          className="text-xs font-semibold text-[#1E40AF] dark:text-[#60A5FA] hover:underline"
                        >
                          تحميل PNG
                        </a>
                      </div>
                      <img
                        src={infographicUrl}
                        alt={analysis.title}
                        className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155]"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Questions & Interactive Quiz */}
              {activeTab === 'quiz' && (
                <div className="space-y-6">
                  {analysis.mcqs.length > 0 && (
                    <div className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-5 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#334155] pb-3">
                        <div>
                          <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                            اختبار تفاعلي من محتوى المحاضرة
                          </h3>
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                            النتيجة الحالية: {mcqScore} / {analysis.mcqs.length} · التحميل يضع الحلول المرقّمة بنهاية الملف
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowAllAnswers((v) => !v)}
                            className="rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-3 py-1.5 text-xs font-semibold text-[#1E40AF] dark:text-[#60A5FA] cursor-pointer"
                          >
                            {showAllAnswers ? 'إخفاء الحلول' : 'كشف جميع الحلول'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await exportQuizPdf(analysis, analysisDir);
                              scheduleAutoClearIfEnabled();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-2.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await exportQuizDocx(analysis, analysisDir);
                              scheduleAutoClearIfEnabled();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#1E40AF] px-2.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            <span>Word</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await exportQuizPptx(analysis, analysisDir);
                              scheduleAutoClearIfEnabled();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                          >
                            <Presentation className="h-3.5 w-3.5 text-[#D97706]" />
                            <span>PPT</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await exportQuizImagePng(analysis, analysisDir);
                              scheduleAutoClearIfEnabled();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                          >
                            <FileImage className="h-3.5 w-3.5 text-[#047857]" />
                            <span>PNG</span>
                          </button>
                        </div>
                      </div>

                      <div
                        dir={analysisDir}
                        className={`space-y-4 ${isLtr ? 'text-left' : 'text-right'}`}
                      >
                        {analysis.mcqs.map((q, qIdx) => {
                          const chosen = mcqAnswers[qIdx];
                          const isAnswered = chosen !== undefined || showAllAnswers;
                          return (
                            <div
                              key={qIdx}
                              className="rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] p-4 space-y-3"
                            >
                              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                                {qIdx + 1}. {q.question}
                              </p>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {q.options.map((opt, oIdx) => {
                                  const isCorrect = oIdx === q.correctIndex;
                                  const isChosen = chosen === oIdx;
                                  let cls =
                                    'border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-[#334155] dark:text-[#E2E8F0] hover:border-[#1E40AF]';
                                  if (isAnswered) {
                                    if (isCorrect) {
                                      cls =
                                        'border-[#16A34A] bg-[#DCFCE7] dark:bg-[#064E3B]/40 text-[#14532D] dark:text-[#6EE7B7] font-semibold';
                                    } else if (isChosen && !isCorrect) {
                                      cls =
                                        'border-[#DC2626] bg-[#FEE2E2] dark:bg-[#7F1D1D]/40 text-[#7F1D1D] dark:text-[#FCA5A5]';
                                    }
                                  }
                                  return (
                                    <button
                                      key={oIdx}
                                      type="button"
                                      onClick={() =>
                                        setMcqAnswers((prev) => ({
                                          ...prev,
                                          [qIdx]: oIdx,
                                        }))
                                      }
                                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs sm:text-sm transition-colors cursor-pointer ${
                                        isLtr ? 'text-left' : 'text-right'
                                      } ${cls}`}
                                    >
                                      <span>{opt}</span>
                                      {isAnswered && isCorrect && (
                                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                                      )}
                                      {isAnswered && isChosen && !isCorrect && (
                                        <XCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                              {isAnswered && q.explanation && (
                                <p className="text-xs text-[#475569] dark:text-[#CBD5E1] bg-[#FFFFFF] dark:bg-[#0F172A] rounded p-2.5 border border-[#E2E8F0] dark:border-[#334155]">
                                  {isLtr ? `Explanation: ${q.explanation}` : `التوضيح: ${q.explanation}`}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {analysis.shortQuestions.length > 0 && (
                    <div
                      dir={analysisDir}
                      className={`rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-5 space-y-4 ${
                        isLtr ? 'text-left' : 'text-right'
                      }`}
                    >
                      <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        {isLtr ? 'Short Answer Review' : 'أسئلة مقالية سريعة من المحاضرة'}
                      </h3>
                      {analysis.shortQuestions.map((sq, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] p-4 space-y-1.5"
                        >
                          <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                            {idx + 1}. {sq.question}
                          </p>
                          <p className="text-xs sm:text-sm text-[#065F46] dark:text-[#6EE7B7]">
                            {isLtr ? `Answer: ${sq.answer}` : `الإجابة: ${sq.answer}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
