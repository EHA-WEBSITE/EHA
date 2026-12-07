import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  Flag,
  Image as ImageIcon,
  Layers,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Shuffle,
  Undo2,
} from 'lucide-react';
import {apiFetch} from '../utils/apiClient';
import {
  exportFlashcardsAsApkg,
  exportFlashcardsAsCsv,
  exportFlashcardsAsDocx,
  exportFlashcardsAsImage,
  exportFlashcardsAsPdf,
  FlashcardDeck,
  FlashcardItem,
} from '../utils/documentExporters';
import {extractTextFromLargeFile} from '../utils/fileExtractor';
import {readImageFileAsPayload} from '../utils/imageFileHelper';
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

interface FlashcardsSectionProps {
  importedSeed?: {
    title: string;
    sourceText: string;
  } | null;
}

type AnkiStage = 'new' | 'learning' | 'review';
type AnkiRating = 'again' | 'hard' | 'good' | 'easy';

interface AnkiCardProgress {
  stage: AnkiStage;
  reps: number;
  intervalDays: number;
  easeFactor: number;
  lapses: number;
  learningStep: number;
  dueSeq: number;
  flagged?: boolean;
  lastRatedAt?: number;
}

interface AnkiHistorySnapshot {
  progressMap: Record<string, AnkiCardProgress>;
  sessionSeq: number;
  activeCardId: string | null;
  masteredIds: Record<string, boolean>;
}

interface FlashcardsDraftState {
  title: string;
  sourceText: string;
  languageMode: 'ar' | 'en' | 'mixed';
  focusStyle: 'high_yield' | 'exam_traps' | 'clinical_cases';
  cardCount: number;
  deck: FlashcardDeck | null;
  currentIndex: number;
  masteredIds: Record<string, boolean>;
  ankiProgress: Record<string, AnkiCardProgress>;
  ankiSeq: number;
  studyMode: 'anki' | 'browse';
  activeJobId: string | null;
}

const FLASHCARDS_DRAFT_KEY = 'flashcards_v1';

function createInitialAnkiMap(cards: FlashcardItem[]): Record<string, AnkiCardProgress> {
  const map: Record<string, AnkiCardProgress> = {};
  cards.forEach((c, idx) => {
    map[c.id] = {
      stage: 'new',
      reps: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      lapses: 0,
      learningStep: 0,
      dueSeq: idx + 1,
      flagged: false,
    };
  });
  return map;
}

function computeNextAnkiState(
  prev: AnkiCardProgress,
  rating: AnkiRating,
  currentSeq: number
): {next: AnkiCardProgress; label: string} {
  const ease = prev.easeFactor || 2.5;
  const curIvl = prev.intervalDays || 0;

  if (rating === 'again') {
    return {
      label: '<1m',
      next: {
        ...prev,
        stage: 'learning',
        reps: 0,
        learningStep: 0,
        lapses: prev.stage === 'review' ? prev.lapses + 1 : prev.lapses,
        intervalDays: 0,
        easeFactor: Math.max(1.3, +(ease - 0.2).toFixed(2)),
        dueSeq: currentSeq + 1,
        lastRatedAt: Date.now(),
      },
    };
  }

  if (rating === 'hard') {
    if (prev.stage === 'new' || prev.stage === 'learning') {
      return {
        label: prev.learningStep === 0 ? '<6m' : '<10m',
        next: {
          ...prev,
          stage: 'learning',
          learningStep: Math.max(1, prev.learningStep),
          easeFactor: Math.max(1.3, +(ease - 0.15).toFixed(2)),
          dueSeq: currentSeq + 2,
          lastRatedAt: Date.now(),
        },
      };
    }
    const nextDays = Math.max(1, Math.round(Math.max(1, curIvl) * 1.2));
    return {
      label: `${nextDays}d`,
      next: {
        ...prev,
        stage: 'review',
        reps: prev.reps + 1,
        intervalDays: nextDays,
        easeFactor: Math.max(1.3, +(ease - 0.15).toFixed(2)),
        dueSeq: currentSeq + nextDays * 1000,
        lastRatedAt: Date.now(),
      },
    };
  }

  if (rating === 'good') {
    if (prev.stage === 'new') {
      return {
        label: '<10m',
        next: {
          ...prev,
          stage: 'learning',
          learningStep: 1,
          dueSeq: currentSeq + 3,
          lastRatedAt: Date.now(),
        },
      };
    }
    if (prev.stage === 'learning' && prev.learningStep < 2) {
      return {
        label: '1d',
        next: {
          ...prev,
          stage: 'review',
          reps: prev.reps + 1,
          learningStep: 2,
          intervalDays: 1,
          dueSeq: currentSeq + 1000,
          lastRatedAt: Date.now(),
        },
      };
    }
    const nextDays =
      prev.reps <= 0 ? 1 : prev.reps === 1 ? 3 : Math.max(2, Math.round(curIvl * ease));
    return {
      label: formatIntervalDays(nextDays),
      next: {
        ...prev,
        stage: 'review',
        reps: prev.reps + 1,
        intervalDays: nextDays,
        dueSeq: currentSeq + nextDays * 1000,
        lastRatedAt: Date.now(),
      },
    };
  }

  // Easy
  const nextDays =
    prev.stage === 'new' || prev.reps === 0
      ? 3
      : Math.max(4, Math.round(Math.max(1, curIvl) * ease * 1.3));
  return {
    label: formatIntervalDays(nextDays),
    next: {
      ...prev,
      stage: 'review',
      reps: prev.reps + 1,
      learningStep: 2,
      intervalDays: nextDays,
      easeFactor: Math.min(3.2, +(ease + 0.15).toFixed(2)),
      dueSeq: currentSeq + nextDays * 1000,
      lastRatedAt: Date.now(),
    },
  };
}

function formatIntervalDays(days: number): string {
  if (days < 1) return '<1d';
  if (days < 30) return `${days}d`;
  if (days < 365) {
    const months = +(days / 30).toFixed(1);
    return `${months}mo`;
  }
  const years = +(days / 365).toFixed(1);
  return `${years}y`;
}

export function FlashcardsSection({importedSeed}: FlashcardsSectionProps) {
  const [title, setTitle] = useState(importedSeed?.title || '');
  const [sourceText, setSourceText] = useState(importedSeed?.sourceText || '');
  const [languageMode, setLanguageMode] = useState<'ar' | 'en' | 'mixed'>('mixed');
  const [focusStyle, setFocusStyle] = useState<'high_yield' | 'exam_traps' | 'clinical_cases'>('high_yield');
  const [cardCount, setCardCount] = useState<number>(12);

  const [imagePayload, setImagePayload] = useState<{
    name: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const [uploadInfo, setUploadInfo] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [isExportingApkg, setIsExportingApkg] = useState(false);

  const [deck, setDeck] = useState<FlashcardDeck | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [masteredIds, setMasteredIds] = useState<Record<string, boolean>>({});
  const [studyMode, setStudyMode] = useState<'anki' | 'browse'>('anki');
  const [ankiProgress, setAnkiProgress] = useState<Record<string, AnkiCardProgress>>({});
  const [ankiSeq, setAnkiSeq] = useState(1);
  const [undoStack, setUndoStack] = useState<AnkiHistorySnapshot[]>([]);
  const [forcedActiveCardId, setForcedActiveCardId] = useState<string | null>(null);
  const [autoClear, setAutoClear] = useState(false);
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const initializeDeckState = useCallback((nextDeck: FlashcardDeck) => {
    setDeck(nextDeck);
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
    setMasteredIds({});
    setAnkiProgress(createInitialAnkiMap(nextDeck.cards));
    setAnkiSeq(1);
    setUndoStack([]);
    setForcedActiveCardId(null);
  }, []);

  const startPollingFlashcards = (jobId: string) => {
    stopPolling();
    setActiveJobId(jobId);
    setIsGenerating(true);

    const pollOnce = async () => {
      const job = await fetchServerJob<unknown, {deck?: FlashcardDeck}>(jobId);
      if (!job) return;
      if (job.status === 'completed' && job.resultData?.deck?.cards?.length) {
        stopPolling();
        setIsGenerating(false);
        setActiveJobId(null);
        setHistoryRefreshTick((t) => t + 1);
        initializeDeckState(job.resultData.deck);
      } else if (job.status === 'failed') {
        stopPolling();
        setIsGenerating(false);
        setActiveJobId(null);
        setErrorMessage(job.errorMessage || 'تعذر توليد البطاقات التعليمية.');
      }
    };

    void pollOnce();
    pollTimerRef.current = window.setInterval(() => {
      void pollOnce();
    }, 700);
  };

  useEffect(() => {
    if (!importedSeed) {
      const draft = loadLocalDraft<FlashcardsDraftState>(FLASHCARDS_DRAFT_KEY);
      if (draft) {
        if (draft.title) setTitle(draft.title);
        if (draft.sourceText) setSourceText(draft.sourceText);
        if (draft.languageMode) setLanguageMode(draft.languageMode);
        if (draft.focusStyle) setFocusStyle(draft.focusStyle);
        if (typeof draft.cardCount === 'number') setCardCount(draft.cardCount);
        if (draft.studyMode) setStudyMode(draft.studyMode);
        if (draft.deck) {
          setDeck(draft.deck);
          setAnkiProgress(
            draft.ankiProgress && Object.keys(draft.ankiProgress).length > 0
              ? draft.ankiProgress
              : createInitialAnkiMap(draft.deck.cards)
          );
          if (typeof draft.ankiSeq === 'number') setAnkiSeq(draft.ankiSeq);
        }
        if (typeof draft.currentIndex === 'number') setCurrentIndex(draft.currentIndex);
        if (draft.masteredIds) setMasteredIds(draft.masteredIds);
        if (draft.activeJobId) {
          startPollingFlashcards(draft.activeJobId);
        }
      } else {
        void (async () => {
          const jobs = await fetchLatestServerJobs<unknown, {deck?: FlashcardDeck}>(
            'flashcards',
            1
          );
          const latest = jobs[0];
          if (!latest) return;
          if (latest.status === 'running' || latest.status === 'pending') {
            startPollingFlashcards(latest.id);
          } else if (
            latest.status === 'completed' &&
            latest.resultData?.deck?.cards?.length &&
            !deck
          ) {
            initializeDeckState(latest.resultData.deck);
          }
        })();
      }
    }
    hydratedRef.current = true;
    return () => stopPolling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (importedSeed) {
      setTitle(importedSeed.title);
      setSourceText(importedSeed.sourceText);
      setErrorMessage(null);
    }
  }, [importedSeed]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveLocalDraft<FlashcardsDraftState>(FLASHCARDS_DRAFT_KEY, {
      title,
      sourceText,
      languageMode,
      focusStyle,
      cardCount,
      deck,
      currentIndex,
      masteredIds,
      ankiProgress,
      ankiSeq,
      studyMode,
      activeJobId,
    });
  }, [
    title,
    sourceText,
    languageMode,
    focusStyle,
    cardCount,
    deck,
    currentIndex,
    masteredIds,
    ankiProgress,
    ankiSeq,
    studyMode,
    activeJobId,
  ]);

  // Ensure every card in deck has an Anki progress entry
  const resolvedProgress = useMemo(() => {
    if (!deck) return {};
    const out: Record<string, AnkiCardProgress> = {...ankiProgress};
    deck.cards.forEach((c, idx) => {
      if (!out[c.id]) {
        out[c.id] = {
          stage: 'new',
          reps: 0,
          intervalDays: 0,
          easeFactor: 2.5,
          lapses: 0,
          learningStep: 0,
          dueSeq: idx + 1,
          flagged: false,
        };
      }
    });
    return out;
  }, [deck, ankiProgress]);

  // Anki queue counts (New / Learning / Review due in current session)
  const ankiCounts = useMemo(() => {
    if (!deck) return {newCount: 0, learningCount: 0, reviewCount: 0, totalDue: 0};
    let newCount = 0;
    let learningCount = 0;
    let reviewCount = 0;
    for (const c of deck.cards) {
      const p = resolvedProgress[c.id];
      if (!p) continue;
      if (p.stage === 'new') newCount++;
      else if (p.stage === 'learning') learningCount++;
      else if (p.stage === 'review' && p.dueSeq <= ankiSeq + 500) reviewCount++;
    }
    return {
      newCount,
      learningCount,
      reviewCount,
      totalDue: newCount + learningCount + reviewCount,
    };
  }, [deck, resolvedProgress, ankiSeq]);

  // Pick next card in Anki Study Mode (Learning cards due now -> New cards -> Due review cards)
  const nextAnkiCard: FlashcardItem | null = useMemo(() => {
    if (!deck || deck.cards.length === 0) return null;
    if (forcedActiveCardId) {
      const forced = deck.cards.find((c) => c.id === forcedActiveCardId);
      if (forced) return forced;
    }

    const learningDue = deck.cards
      .filter((c) => resolvedProgress[c.id]?.stage === 'learning')
      .sort((a, b) => resolvedProgress[a.id].dueSeq - resolvedProgress[b.id].dueSeq);
    if (learningDue.length > 0 && learningDue[0] && resolvedProgress[learningDue[0].id].dueSeq <= ankiSeq) {
      return learningDue[0];
    }

    const newCards = deck.cards
      .filter((c) => resolvedProgress[c.id]?.stage === 'new')
      .sort((a, b) => resolvedProgress[a.id].dueSeq - resolvedProgress[b.id].dueSeq);
    if (newCards.length > 0) return newCards[0];

    if (learningDue.length > 0) return learningDue[0];

    const reviewDue = deck.cards
      .filter((c) => resolvedProgress[c.id]?.stage === 'review' && resolvedProgress[c.id].dueSeq <= ankiSeq + 500)
      .sort((a, b) => resolvedProgress[a.id].dueSeq - resolvedProgress[b.id].dueSeq);
    if (reviewDue.length > 0) return reviewDue[0];

    return null;
  }, [deck, resolvedProgress, ankiSeq, forcedActiveCardId]);

  const activeCard: FlashcardItem | null = useMemo(() => {
    if (!deck || deck.cards.length === 0) return null;
    if (studyMode === 'anki') return nextAnkiCard;
    return deck.cards[currentIndex] || deck.cards[0] || null;
  }, [deck, studyMode, nextAnkiCard, currentIndex]);

  const activeProgress = activeCard ? resolvedProgress[activeCard.id] : undefined;

  const ratingPreviews = useMemo(() => {
    if (!activeProgress) {
      return {again: '<1m', hard: '<6m', good: '<10m', easy: '3d'};
    }
    return {
      again: computeNextAnkiState(activeProgress, 'again', ankiSeq).label,
      hard: computeNextAnkiState(activeProgress, 'hard', ankiSeq).label,
      good: computeNextAnkiState(activeProgress, 'good', ankiSeq).label,
      easy: computeNextAnkiState(activeProgress, 'easy', ankiSeq).label,
    };
  }, [activeProgress, ankiSeq]);

  const handleRateCard = useCallback(
    (rating: AnkiRating) => {
      if (!activeCard || !activeProgress) return;
      setUndoStack((prev) => [
        ...prev.slice(-29),
        {
          progressMap: resolvedProgress,
          sessionSeq: ankiSeq,
          activeCardId: activeCard.id,
          masteredIds,
        },
      ]);

      const {next} = computeNextAnkiState(activeProgress, rating, ankiSeq);
      setAnkiProgress({
        ...resolvedProgress,
        [activeCard.id]: next,
      });
      setMasteredIds((m) => ({
        ...m,
        [activeCard.id]: next.stage === 'review',
      }));
      setAnkiSeq((s) => s + 1);
      setForcedActiveCardId(null);
      setIsFlipped(false);
      setShowHint(false);
    },
    [activeCard, activeProgress, resolvedProgress, ankiSeq, masteredIds]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const snap = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setAnkiProgress(snap.progressMap);
    setAnkiSeq(snap.sessionSeq);
    setMasteredIds(snap.masteredIds);
    setForcedActiveCardId(snap.activeCardId);
    setIsFlipped(true);
  }, [undoStack]);

  const handleToggleFlag = () => {
    if (!activeCard || !activeProgress) return;
    setAnkiProgress({
      ...resolvedProgress,
      [activeCard.id]: {
        ...activeProgress,
        flagged: !activeProgress.flagged,
      },
    });
  };

  const handleResetAnkiSession = () => {
    if (!deck) return;
    const resetMap = createInitialAnkiMap(deck.cards);
    deck.cards.forEach((c) => {
      if (resolvedProgress[c.id]?.flagged && resetMap[c.id]) {
        resetMap[c.id].flagged = true;
      }
    });
    setAnkiProgress(resetMap);
    setAnkiSeq(1);
    setUndoStack([]);
    setForcedActiveCardId(null);
    setIsFlipped(false);
    setShowHint(false);
  };

  const handleFileUpload = async (file: File) => {
    setErrorMessage(null);
    setUploadInfo('جاري استخراج محتوى الملف...');
    try {
      if (file.type.startsWith('image/')) {
        const img = await readImageFileAsPayload(file);
        setImagePayload({name: img.name, base64: img.base64, mimeType: img.mimeType});
        setUploadInfo(`تم إرفاق الصورة: ${img.name}`);
        if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
        return;
      }

      const extracted = await extractTextFromLargeFile(file, (_c, _t, label) => {
        setUploadInfo(label);
      });
      setImagePayload(null);
      setSourceText(extracted.text);
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
      setUploadInfo(`تم استخراج ${extracted.pageOrSlideCount} صفحة/شريحة بنجاح.`);
    } catch (err) {
      setUploadInfo(null);
      setErrorMessage(err instanceof Error ? err.message : 'تعذر قراءة الملف.');
    }
  };

  const handleGenerate = async () => {
    if (!sourceText.trim() && !imagePayload) {
      setErrorMessage('اكتب موضوعاً أو نصاً أو ارفع ملفاً/صورة أولاً.');
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);
    setExportStatus(null);

    try {
      const cleanTitle = title.trim() || 'بطاقات المراجعة الدراسية';
      const job = await startServerBackgroundJob('flashcards', cleanTitle, {
        title: cleanTitle,
        sourceText: sourceText.trim(),
        fileDataBase64: imagePayload?.base64,
        mimeType: imagePayload?.mimeType,
        count: cardCount,
        languageMode,
        focusStyle,
      });

      startPollingFlashcards(job.id);
    } catch (err) {
      setIsGenerating(false);
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ أثناء توليد الفلاش كارد.'
      );
    }
  };

  const clearDeck = () => {
    stopPolling();
    if (activeJobId) {
      void dismissServerJob(activeJobId);
    }
    setActiveJobId(null);
    setIsGenerating(false);
    setDeck(null);
    setCurrentIndex(0);
    setIsFlipped(false);
    setMasteredIds({});
    setAnkiProgress({});
    setUndoStack([]);
    setForcedActiveCardId(null);
    setImagePayload(null);
    setUploadInfo(null);
    clearLocalDraft(FLASHCARDS_DRAFT_KEY);
    setExportStatus('تم مسح البطاقات من الذاكرة فوراً لإفراغ المساحة.');
  };

  const handleShuffle = () => {
    if (!deck) return;
    const shuffled = [...deck.cards];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setDeck({...deck, cards: shuffled});
    setCurrentIndex(0);
    setForcedActiveCardId(null);
    setIsFlipped(false);
  };

  const handleDownload = async (kind: 'apkg' | 'pdf' | 'docx' | 'csv' | 'png') => {
    if (!deck) return;
    setExportStatus(kind === 'apkg' ? 'جاري بناء حزمة Anki (.apkg)...' : 'جاري تجهيز الملف للتحميل...');
    try {
      if (kind === 'apkg') {
        setIsExportingApkg(true);
        await exportFlashcardsAsApkg(deck, apiFetch);
      } else if (kind === 'pdf') await exportFlashcardsAsPdf(deck);
      else if (kind === 'docx') await exportFlashcardsAsDocx(deck);
      else if (kind === 'csv') exportFlashcardsAsCsv(deck);
      else await exportFlashcardsAsImage(deck);

      setExportStatus(
        kind === 'apkg'
          ? 'تم تنزيل حزمة Anki (.apkg) — افتحها مباشرة ببرنامج Anki أو AnkiDroid!'
          : kind === 'csv'
          ? 'تم تنزيل ملف Anki Tab (.txt) المفصول بدقة (الوجه الأمامي والخلفي منفصلان تماماً).'
          : 'تم التنزيل بنجاح.'
      );
      if (autoClear) {
        setTimeout(() => {
          setDeck(null);
          setExportStatus('تم التنزيل وتفريغ البطاقات تلقائياً من الذاكرة.');
        }, 1600);
      }
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'تعذر تصدير الملف، حاول مجدداً.');
    } finally {
      setIsExportingApkg(false);
    }
  };

  const isLtrDeck = deck?.direction === 'ltr';
  const masteredCount = useMemo(
    () => Object.values(masteredIds).filter(Boolean).length,
    [masteredIds]
  );

  return (
    <div className="space-y-7">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · الاستوديو الذكي للاستذكار النشط (Active Recall · Anki SM-2)
          </p>
          <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            فلاش كارد
          </h2>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-[#5C4B24] dark:text-[#CBD5E1]">
            اكتب أي موضوع أو ألصق محاضرة أو ارفع ملزمة PDF/PPTX أو صورة، لتحويلها إلى بطاقات فلاش كارد تفاعلية مع نظام المراجعة المتباعدة مثل Anki (Again / Hard / Good / Easy مع التوقيت الزمني) وتصدير مباشر بصيغة Anki (.apkg) التي تفتح فوراً على AnkiDroid والكمبيوتر.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <ZeroStorageBar
        autoClearOnDownload={autoClear}
        onToggleAutoClear={setAutoClear}
        onClearNow={clearDeck}
        hasData={Boolean(deck || sourceText || imagePayload)}
      />

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Left: Input Controls */}
        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5 lg:col-span-5">
          <div>
            <label
              htmlFor="fc-title"
              className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1.5"
            >
              عنوان المجموعة / المادة
            </label>
            <input
              id="fc-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: أدوية القلب، ECG STEMI، أو النسائية والتوليد"
              className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2.5 text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="fc-text"
                className="text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]"
              >
                الموضوع أو النص أو ارفع ملفاً
              </label>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer"
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>رفع PDF / PPTX / صورة</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.pptx,.txt,.md,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f);
                  e.target.value = '';
                }}
              />
            </div>

            {uploadInfo && (
              <p className="mb-2 text-xs font-medium text-[#2E6B3E] dark:text-[#6EE7B7]">
                {uploadInfo}
              </p>
            )}

            <textarea
              id="fc-text"
              rows={6}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="اكتب موضوعاً (مثل: أشرح لي كل أدوية الضغط كبطاقات) أو ألصق نص المحاضرة هنا..."
              className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3 text-sm text-[#241C0B] dark:text-[#FAF3DC] leading-relaxed focus:border-[#9E7316] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1.5">
                لغة البطاقات
              </label>
              <select
                value={languageMode}
                onChange={(e) =>
                  setLanguageMode(e.target.value as 'ar' | 'en' | 'mixed')
                }
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC]"
              >
                <option value="mixed">مكس (عربي + مصطلحات إنكليزية)</option>
                <option value="ar">عربي كامل</option>
                <option value="en">English</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1]">
                  عدد البطاقات (5–200)
                </label>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={cardCount}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) {
                      setCardCount(Math.max(5, Math.min(200, Math.round(v))));
                    }
                  }}
                  className="w-16 rounded-md border border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] px-2 py-0.5 text-center font-mono text-xs font-bold text-[#9E7316]"
                />
              </div>
              <input
                type="range"
                min={5}
                max={200}
                value={cardCount}
                onChange={(e) => setCardCount(Number(e.target.value))}
                className="w-full accent-[#9E7316]"
              />
              <div className="flex justify-between text-[10px] text-[#6B5A32] dark:text-[#94A3B8] tabular-nums">
                <span>5</span>
                <span>50</span>
                <span>100</span>
                <span>150</span>
                <span>200</span>
              </div>
              <p className="mt-1 text-[10px] font-semibold text-[#2E6B3E] dark:text-[#6EE7B7]">
                سؤال واحد ومفهوم واحد فقط في كل بطاقة
              </p>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-2">
              أسلوب البطاقات
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                {id: 'high_yield', label: 'أساسيات مركزة'},
                {id: 'exam_traps', label: 'فخاخ الامتحان'},
                {id: 'clinical_cases', label: 'حالات سريرية'},
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setFocusStyle(
                      opt.id as 'high_yield' | 'exam_traps' | 'clinical_cases'
                    )
                  }
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold cursor-pointer ${
                    focusStyle === opt.id
                      ? 'border-[#9E7316] bg-[#9E7316] text-white'
                      : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {errorMessage && (
            <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 p-3 text-xs font-medium text-red-800 dark:text-red-200">
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] py-3 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>جاري بناء البطاقات...</span>
              </>
            ) : (
              <>
                <Layers className="h-4 w-4" />
                <span>إنشاء الفلاش كارد الآن</span>
              </>
            )}
          </button>
        </div>

        {/* Right: Anki Interactive Study Deck & Exports */}
        <div className="space-y-5 lg:col-span-7">
          {!deck ? (
            <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-10 text-center space-y-3">
              <Layers className="mx-auto h-10 w-10 text-[#9E7316]" />
              <h3 className="font-display text-xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                مساحة عرض الفلاش كارد ونظام Anki المتباعد
              </h3>
              <p className="text-sm text-[#6B5A32] dark:text-[#C5B488] max-w-md mx-auto">
                ستظهر هنا البطاقات مع عدادات Anki (جديدة / تعلّم / مراجعة) وأزرار التقييم الزمنية (Again · Hard · Good · Easy) مع زر تنزيل مباشر بصيغة Anki (.apkg).
              </p>
              {exportStatus && (
                <p className="text-xs font-semibold text-[#2E6B3E] dark:text-[#6EE7B7]">
                  {exportStatus}
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-4">
              {/* Deck Header + Mode Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3.5">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                    {deck.deckTitle}
                  </h3>
                  <div className="mt-1 flex items-center gap-2 text-xs text-[#6B5A32] dark:text-[#C5B488] tabular-nums">
                    <span>إجمالي {deck.cards.length} بطاقة</span>
                    <span aria-hidden="true">·</span>
                    <span>تم إتقان {masteredCount}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setStudyMode('anki');
                        setIsFlipped(false);
                      }}
                      className={`rounded-md px-2.5 py-1 cursor-pointer transition-colors ${
                        studyMode === 'anki'
                          ? 'bg-[#9E7316] text-white'
                          : 'text-[#5C4B24] dark:text-[#D4C59A]'
                      }`}
                    >
                      نظام Anki المتباعد
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStudyMode('browse');
                        setIsFlipped(false);
                      }}
                      className={`rounded-md px-2.5 py-1 cursor-pointer transition-colors ${
                        studyMode === 'browse'
                          ? 'bg-[#9E7316] text-white'
                          : 'text-[#5C4B24] dark:text-[#D4C59A]'
                      }`}
                    >
                      تصفح الكل
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleShuffle}
                    title="خلط البطاقات"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] hover:border-[#9E7316] cursor-pointer"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>خلط</span>
                  </button>
                </div>
              </div>

              {/* AnkiDroid-Style Top Bar: Counters (New / Learn / Review) + Undo + Flag */}
              {studyMode === 'anki' && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E5D9AD]/80 dark:border-[#3A301A] bg-[#111827] text-white px-4 py-2.5">
                  <div className="flex items-center gap-4 font-mono text-sm font-bold tabular-nums" dir="ltr">
                    <span
                      title="جديدة (New)"
                      className="text-[#38BDF8]"
                    >
                      {ankiCounts.newCount}
                    </span>
                    <span
                      title="قيد التعلّم (Learning)"
                      className="text-[#F87171] underline underline-offset-4 decoration-2"
                    >
                      {ankiCounts.learningCount}
                    </span>
                    <span
                      title="مراجعة (Review)"
                      className="text-[#4ADE80]"
                    >
                      {ankiCounts.reviewCount}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={undoStack.length === 0}
                      onClick={handleUndo}
                      title="تراجع عن آخر تقييم (Undo)"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-35 cursor-pointer"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      <span>تراجع</span>
                    </button>

                    {activeCard && (
                      <button
                        type="button"
                        onClick={handleToggleFlag}
                        title="تمييز البطاقة بعلم (Flag)"
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          activeProgress?.flagged
                            ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                            : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        <Flag className="h-3.5 w-3.5" />
                        <span>{activeProgress?.flagged ? 'معلّمة' : 'علم'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleResetAnkiSession}
                      title="إعادة جلسة المراجعة من الصفر"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>إعادة</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Card Body or Completed Session View */}
              {!activeCard ? (
                <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/25 p-8 text-center space-y-4">
                  <CheckCircle2 className="mx-auto h-11 w-11 text-[#2E6B3E] dark:text-[#6EE7B7]" />
                  <h4 className="font-display text-xl font-bold text-[#065F46] dark:text-[#FAF3DC]">
                    أحسنت! أنهيت مراجعة جميع بطاقات هذه الجلسة
                  </h4>
                  <p className="text-xs sm:text-sm text-[#2E6B3E] dark:text-[#A7F3D0]">
                    تم جدولة البطاقات حسب خوارزمية Anki المتباعدة. يمكنك إعادة الجلسة أو التبديل لوضع التصفح أو تنزيل الحزمة بصيغة .apkg لمتابعة المراجعة على AnkiDroid.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleResetAnkiSession}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>مراجعة الكل من جديد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudyMode('browse')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E6B3E] px-4 py-2 text-xs font-bold text-[#065F46] dark:text-[#6EE7B7] cursor-pointer"
                    >
                      <span>عرض جميع البطاقات</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Interactive Card matching AnkiDroid's Front / HR / Back Layout */}
                  <div
                    dir={isLtrDeck ? 'ltr' : 'rtl'}
                    onClick={() => setIsFlipped((f) => !f)}
                    className={`min-h-[280px] rounded-xl border-2 p-6 sm:p-8 flex flex-col justify-between cursor-pointer transition-colors ${
                      studyMode === 'anki'
                        ? 'border-[#334155] bg-[#0B0F19] text-[#F8FAFC]'
                        : isFlipped
                        ? 'border-[#2E6B3E] bg-[#ECFDF5]/60 dark:bg-[#064E3B]/25'
                        : 'border-[#9E7316] bg-[#FCF8E8] dark:bg-[#161209]'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between text-xs font-semibold ${
                        studyMode === 'anki'
                          ? 'text-[#FBBF24]'
                          : 'text-[#8A6212] dark:text-[#FBBF24]'
                      }`}
                    >
                      <span>{activeCard.category}</span>
                      <span className="inline-flex items-center gap-1">
                        <RotateCw className="h-3.5 w-3.5" />
                        {isFlipped ? 'السؤال والإجابة' : 'اضغط لإظهار الإجابة'}
                      </span>
                    </div>

                    <div className="my-5 text-center space-y-4">
                      {/* Front always stays crisp on top (like Anki {{FrontSide}}) */}
                      <div className="space-y-2">
                        <p
                          className={`font-display text-lg sm:text-2xl font-bold leading-snug ${
                            studyMode === 'anki'
                              ? 'text-white'
                              : 'text-[#241C0B] dark:text-[#FAF3DC]'
                          }`}
                        >
                          {activeCard.front}
                        </p>
                        {activeCard.hint && !isFlipped && (
                          <div className="pt-1">
                            {showHint ? (
                              <p className="text-xs text-[#94A3B8]">
                                تلميح: {activeCard.hint}
                              </p>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShowHint(true);
                                }}
                                className="text-[11px] font-semibold underline opacity-75 hover:opacity-100 cursor-pointer"
                              >
                                إظهار التلميح
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Horizontal Separator + Back Answer (matching AnkiDroid screenshot) */}
                      {isFlipped && (
                        <>
                          <hr
                            className={`border-t ${
                              studyMode === 'anki'
                                ? 'border-slate-500/70'
                                : 'border-[#E5D9AD] dark:border-[#3A301A]'
                            }`}
                          />
                          <div className="space-y-3">
                            <p
                              className={`text-base sm:text-xl font-semibold leading-relaxed ${
                                studyMode === 'anki'
                                  ? 'text-slate-100'
                                  : 'text-[#1E3A8A] dark:text-[#93C5FD]'
                              }`}
                            >
                              {activeCard.back}
                            </p>
                            {activeCard.pearl && (
                              <p
                                className={`pt-2 border-t text-xs sm:text-sm font-medium ${
                                  studyMode === 'anki'
                                    ? 'border-slate-700 text-[#6EE7B7]'
                                    : 'border-[#E5D9AD] dark:border-[#3A301A] text-[#065F46] dark:text-[#6EE7B7]'
                                }`}
                              >
                                ★ ملاحظة ذهبية: {activeCard.pearl}
                              </p>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    <div
                      className={`flex items-center justify-between text-xs ${
                        studyMode === 'anki'
                          ? 'text-slate-400'
                          : 'text-[#6B5A32] dark:text-[#C5B488]'
                      }`}
                    >
                      <span>
                        {studyMode === 'anki'
                          ? `الفاصل الحالي: ${activeProgress?.intervalDays ? formatIntervalDays(activeProgress.intervalDays) : 'جديدة'}`
                          : `بطاقة ${currentIndex + 1} من ${deck.cards.length}`}
                      </span>
                      {studyMode === 'browse' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMasteredIds((m) => ({
                              ...m,
                              [activeCard.id]: !m[activeCard.id],
                            }));
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                            masteredIds[activeCard.id]
                              ? 'bg-[#2E6B3E] text-white'
                              : 'border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E]'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{masteredIds[activeCard.id] ? 'تم الحفظ' : 'تعليم كمحفوظة'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bottom Controls: Anki 4-Button Rating Bar OR Browse Prev/Next */}
                  {studyMode === 'anki' ? (
                    !isFlipped ? (
                      <button
                        type="button"
                        onClick={() => setIsFlipped(true)}
                        className="w-full rounded-xl bg-[#1F2937] hover:bg-[#111827] dark:bg-[#9E7316] dark:hover:bg-[#825D10] py-3.5 text-sm font-bold text-white cursor-pointer transition-colors"
                      >
                        إظهار الإجابة (Show Answer)
                      </button>
                    ) : (
                      <div className="grid grid-cols-4 gap-2" dir="ltr">
                        <button
                          type="button"
                          onClick={() => handleRateCard('again')}
                          className="flex flex-col items-center justify-center rounded-xl border border-red-500/40 bg-[#18181B] hover:bg-red-950/60 py-2.5 px-2 text-center cursor-pointer transition-colors"
                        >
                          <span className="font-mono text-xs font-bold text-[#F87171]">
                            {ratingPreviews.again}
                          </span>
                          <span className="mt-0.5 text-xs sm:text-sm font-bold text-[#EF4444]">
                            Again
                          </span>
                          <span className="text-[10px] text-slate-400">أعد</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRateCard('hard')}
                          className="flex flex-col items-center justify-center rounded-xl border border-slate-600/60 bg-[#18181B] hover:bg-slate-800 py-2.5 px-2 text-center cursor-pointer transition-colors"
                        >
                          <span className="font-mono text-xs font-bold text-slate-300">
                            {ratingPreviews.hard}
                          </span>
                          <span className="mt-0.5 text-xs sm:text-sm font-bold text-slate-100">
                            Hard
                          </span>
                          <span className="text-[10px] text-slate-400">صعب</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRateCard('good')}
                          className="flex flex-col items-center justify-center rounded-xl border border-emerald-500/40 bg-[#18181B] hover:bg-emerald-950/60 py-2.5 px-2 text-center cursor-pointer transition-colors"
                        >
                          <span className="font-mono text-xs font-bold text-[#4ADE80]">
                            {ratingPreviews.good}
                          </span>
                          <span className="mt-0.5 text-xs sm:text-sm font-bold text-[#22C55E]">
                            Good
                          </span>
                          <span className="text-[10px] text-slate-400">جيد</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRateCard('easy')}
                          className="flex flex-col items-center justify-center rounded-xl border border-sky-500/40 bg-[#18181B] hover:bg-sky-950/60 py-2.5 px-2 text-center cursor-pointer transition-colors"
                        >
                          <span className="font-mono text-xs font-bold text-[#38BDF8]">
                            {ratingPreviews.easy}
                          </span>
                          <span className="mt-0.5 text-xs sm:text-sm font-bold text-[#38BDF8]">
                            Easy
                          </span>
                          <span className="text-[10px] text-slate-400">سهل</span>
                        </button>
                      </div>
                    )
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        disabled={currentIndex === 0}
                        onClick={() => {
                          setCurrentIndex((i) => Math.max(0, i - 1));
                          setIsFlipped(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-4 py-2 text-xs sm:text-sm font-semibold text-[#241C0B] dark:text-[#FAF3DC] disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" />
                        <span>السابقة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsFlipped((f) => !f)}
                        className="rounded-lg border border-[#9E7316] px-5 py-2 text-xs sm:text-sm font-semibold text-[#8A6212] dark:text-[#FBBF24] hover:bg-[#F7F0D4] cursor-pointer"
                      >
                        {isFlipped ? 'إظهار السؤال' : 'إظهار الإجابة'}
                      </button>

                      <button
                        type="button"
                        disabled={currentIndex >= deck.cards.length - 1}
                        onClick={() => {
                          setCurrentIndex((i) => Math.min(deck.cards.length - 1, i + 1));
                          setIsFlipped(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-4 py-2 text-xs sm:text-sm font-semibold text-[#241C0B] dark:text-[#FAF3DC] disabled:opacity-40 cursor-pointer"
                      >
                        <span>التالية</span>
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* Download As File Panel */}
              <div className="border-t border-[#E5D9AD] dark:border-[#3A301A] pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                  <span>تصدير البطاقات لبرنامج Anki أو للدراسة</span>
                  <span className="text-[11px] text-[#2E6B3E] dark:text-[#6EE7B7]">
                    صيغة .apkg تفتح مباشرة في AnkiDroid و Anki Desktop
                  </span>
                </div>

                {/* Primary Anki .apkg button */}
                <button
                  type="button"
                  disabled={isExportingApkg}
                  onClick={() => handleDownload('apkg')}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] py-3 px-4 text-xs sm:text-sm font-bold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isExportingApkg ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <PackageCheck className="h-4 w-4" />
                  )}
                  <span>
                    {isExportingApkg
                      ? 'جاري تجهيز حزمة Anki (.apkg)...'
                      : 'تنزيل لبرنامج Anki مباشرة (.apkg)'}
                  </span>
                </button>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownload('pdf')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-3 py-2.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload('docx')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2.5 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] hover:border-[#9E7316] cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#1E40AF]" />
                    <span>Word</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload('csv')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2.5 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] hover:border-[#9E7316] cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[#2E6B3E]" />
                    <span>Anki Tab (.txt)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload('png')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2.5 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] hover:border-[#9E7316] cursor-pointer"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-[#8A6212]" />
                    <span>صورة PNG</span>
                  </button>
                </div>
                {exportStatus && (
                  <p className="text-xs font-medium text-[#2E6B3E] dark:text-[#6EE7B7]">
                    {exportStatus}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <ToolHistoryDrawer<{deck?: FlashcardDeck}>
        toolKey="flashcards"
        title="سجل مجموعات الفلاش كارد المحفوظة"
        refreshTrigger={historyRefreshTick}
        onRestore={(job) => {
          if (job.resultData?.deck?.cards?.length) {
            initializeDeckState(job.resultData.deck);
            setTitle(job.resultData.deck.deckTitle || job.title);
          } else if (job.status === 'running' || job.status === 'pending') {
            startPollingFlashcards(job.id);
          }
        }}
      />
    </div>
  );
}
