import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Download,
  ImagePlus,
  Layers,
  RefreshCw,
  Search,
  Send,
  Volume2,
} from 'lucide-react';
import {DISCIPLINE_BY_ID} from '../data/curriculumRegistry';
import {CURRICULUM_ENGLISH_PACK, ENGLISH_DISCIPLINE_META} from '../data/curriculumEnglishPack';
import {CurriculumDisciplineId, CurriculumTopic} from '../data/curriculumTypes';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {
  exportMedicalDocx,
  exportMedicalPdf,
  exportSvgElementAsPng,
  MedicalSummaryData,
} from '../utils/documentExporters';
import {CurriculumDiagramView} from './CurriculumDiagrams';
import {EcgSection} from './EcgSection';
import {EhaBrandBadge} from './EhaBrandBadge';

function sanitizeSvgString(rawSvg: string): string {
  const cleaned = rawSvg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed|link|meta)[\s\S]*?(?:<\/\1>|\/?>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');
  const match = cleaned.match(/<svg[\s\S]*<\/svg>/i);
  return match ? match[0] : '';
}

interface TutorLesson {
  title: string;
  subtitle: string;
  simplifiedExplanation: string;
  sections: Array<{
    heading: string;
    points: string[];
    highlight: string;
  }>;
  comparisonTable: {
    title: string;
    headers: string[];
    rows: string[][];
  };
  examPearls: string[];
  mnemonics: string[];
  quickQuiz: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
  svgDiagram?: string;
  diagramCaption?: string;
  direction?: 'rtl' | 'ltr';
}

interface CurriculumStudioSectionProps {
  disciplineId: CurriculumDisciplineId;
  initialTopicId?: string | null;
  onCreateFlashcards: (title: string, sourceText: string) => void;
}

export function CurriculumStudioSection({
  disciplineId,
  initialTopicId,
  onCreateFlashcards,
}: CurriculumStudioSectionProps) {
  const discipline = DISCIPLINE_BY_ID[disciplineId];
  const engMeta = ENGLISH_DISCIPLINE_META[disciplineId];
  const [contentLang, setContentLang] = useState<'en' | 'ar'>('en');
  const isEn = contentLang === 'en';
  const [topicFilter, setTopicFilter] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    initialTopicId || discipline.topics[0]?.id || ''
  );

  // Interactive ECG mode + Rate & QTc Quick Calculator (only shown in ECG section)
  const [ecgViewMode, setEcgViewMode] = useState<'simulator' | 'topics'>(
    initialTopicId ? 'topics' : 'simulator'
  );
  const [ecgLargeBoxes, setEcgLargeBoxes] = useState<number>(4);
  const [ecgQtMs, setEcgQtMs] = useState<number>(380);

  // English Pronunciation / Speech Coach state
  const [speakText, setSpeakText] = useState(
    'Good morning doctor, the patient has been experiencing chest pain since yesterday.'
  );
  const [isSpeaking, setIsSpeaking] = useState(false);

  // AI Tutor + Custom Diagram Studio state
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [tutorLangMode, setTutorLangMode] = useState<'mixed' | 'ar' | 'en'>('en');
  const [includeDiagram, setIncludeDiagram] = useState(true);
  const [isLoadingTutor, setIsLoadingTutor] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [tutorLesson, setTutorLesson] = useState<TutorLesson | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const builtInDiagramWrapRef = useRef<HTMLDivElement | null>(null);
  const customDiagramWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTopicFilter('');
    setTutorLesson(null);
    setTutorError(null);
    setTutorQuestion('');
    setExportNotice(null);
    setSelectedTopicId(initialTopicId || discipline.topics[0]?.id || '');
    if (disciplineId === 'ecg') {
      setEcgViewMode(initialTopicId ? 'topics' : 'simulator');
    }
  }, [disciplineId, initialTopicId, discipline]);

  const filteredTopics = useMemo(() => {
    const q = topicFilter.trim().toLowerCase();
    if (!q) return discipline.topics;
    return discipline.topics.filter((t) => {
      const enPack = CURRICULUM_ENGLISH_PACK[t.id];
      const hay = `${t.titleAr} ${t.titleEn} ${t.category} ${t.summarySimple} ${enPack?.summarySimple || ''} ${enPack?.category || ''} ${t.keywords.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [discipline.topics, topicFilter]);

  const activeTopic: CurriculumTopic | undefined = useMemo(
    () =>
      discipline.topics.find((t) => t.id === selectedTopicId) ||
      filteredTopics[0] ||
      discipline.topics[0],
    [discipline.topics, filteredTopics, selectedTopicId]
  );

  const activeEn = activeTopic ? CURRICULUM_ENGLISH_PACK[activeTopic.id] : undefined;

  const handleAskTutor = async (customPrompt?: string) => {
    const q = (customPrompt ?? tutorQuestion).trim();
    const targetTopic = activeTopic ? `${activeTopic.titleAr} (${activeTopic.titleEn})` : '';
    if (!q && !targetTopic) return;

    setIsLoadingTutor(true);
    setTutorError(null);
    setQuizAnswers({});

    try {
      const response = await apiFetch('/api/curriculum/tutor', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          discipline: disciplineId,
          topic: targetTopic,
          question: q || `اشرح هذا الموضوع بالتفصيل وبأسلوب مبسط مع رسم توضيحي وأسئلة مراجعة`,
          languageMode: tutorLangMode,
          includeDiagram,
        }),
      });
      const data = await safeReadJson<{
        lesson?: TutorLesson;
        error?: string;
      }>(response);
      if (!response.ok || !data.lesson) {
        throw new Error(data.error || 'تعذر تحضير الشرح التفصيلي.');
      }
      setTutorLesson(data.lesson);
    } catch (err) {
      setTutorError(err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setIsLoadingTutor(false);
    }
  };

  const handlePlayEnglishAudio = async () => {
    const clean = speakText.trim();
    if (!clean) return;
    setIsSpeaking(true);
    try {
      const response = await apiFetch('/api/tts', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text: clean,
          voiceName: 'Zephyr',
          language: 'en',
          dialect: 'msa',
          gender: 'female',
          personaStyle: 'Clear educational native pronunciation at natural speed',
          deliveryStyle: 'Articulate and clear for English learners',
        }),
      });
      const data = await safeReadJson<{
        audioBase64?: string;
        mimeType?: string;
      }>(response);
      if (response.ok && data.audioBase64) {
        const audio = new Audio(
          `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
        );
        audio.onended = () => setIsSpeaking(false);
        audio.onerror = () => setIsSpeaking(false);
        await audio.play();
        return;
      }
    } catch {
      // ignore audio play failure
    }
    setIsSpeaking(false);
  };

  const buildSummaryExportPayload = (): MedicalSummaryData | null => {
    if (tutorLesson) {
      return {
        title: tutorLesson.title,
        subtitle: tutorLesson.subtitle || (isEn ? engMeta.title : discipline.titleAr),
        overview: tutorLesson.simplifiedExplanation,
        sections: tutorLesson.sections || [],
        comparisonTable: tutorLesson.comparisonTable || {
          title: '',
          headers: [],
          rows: [],
        },
        clinicalPearls: [...(tutorLesson.examPearls || []), ...(tutorLesson.mnemonics || [])],
        slides: [],
        disclaimer: isEn ? engMeta.source : discipline.curriculumSource,
        direction: tutorLesson.direction || (isEn ? 'ltr' : 'rtl'),
      };
    }
    if (!activeTopic) return null;
    const topicTitle = isEn ? activeTopic.titleEn : activeTopic.titleAr;
    const topicOverview = isEn && activeEn ? activeEn.summarySimple : activeTopic.summarySimple;
    const topicKeyPts = isEn && activeEn ? activeEn.keyPoints : activeTopic.keyPoints;
    const topicRules = isEn && activeEn ? activeEn.managementOrRules : activeTopic.managementOrRules;
    const topicPearls = isEn && activeEn ? activeEn.examPearls : activeTopic.examPearls;
    const topicDiagTitle = isEn && activeEn ? activeEn.diagramTitle : activeTopic.diagramTitle;
    const topicCat = isEn && activeEn ? activeEn.category : activeTopic.category;
    const topicComp = isEn && activeEn ? activeEn.comparison : activeTopic.comparison;

    return {
      title: topicTitle,
      subtitle: `${isEn ? engMeta.badgeLabel : discipline.badgeLabel} · ${isEn ? activeTopic.titleAr : activeTopic.titleEn}`,
      overview: topicOverview,
      sections: [
        {
          heading: isEn ? 'Scientific & Clinical Details' : 'النقاط التفصيلية والآليات',
          points: topicKeyPts,
          highlight: topicDiagTitle,
        },
        {
          heading: isEn ? 'Clinical Rules & Management' : 'القواعد السريرية والعلاجية',
          points: topicRules,
          highlight: topicCat,
        },
      ],
      comparisonTable: topicComp || {
        title: isEn ? 'Quick Differential Matrix' : 'نقاط التمييز السريع',
        headers: isEn ? ['Item', 'Detail'] : ['البند', 'التفصيل'],
        rows: topicPearls.map((p, idx) => [isEn ? `Pearl ${idx + 1}` : `نقطة ${idx + 1}`, p]),
      },
      clinicalPearls: topicPearls,
      slides: [],
      disclaimer: isEn ? engMeta.source : discipline.curriculumSource,
      direction: isEn ? 'ltr' : 'rtl',
    };
  };

  const handleExportDocument = async (format: 'pdf' | 'docx') => {
    const payload = buildSummaryExportPayload();
    if (!payload) return;
    setExportNotice(isEn ? 'Preparing high-resolution export...' : 'جاري تجهيز الملف...');
    try {
      if (format === 'pdf') await exportMedicalPdf(payload);
      else await exportMedicalDocx(payload);
      setExportNotice(isEn ? 'Export downloaded with EHA seal.' : 'تم تنزيل الملف بنجاح مع ختم شعار EHA.');
    } catch {
      setExportNotice(isEn ? 'Failed to export document.' : 'تعذر تصدير الملف.');
    }
  };

  const ecgRateBpm = Math.round(300 / Math.max(1, ecgLargeBoxes));
  const ecgRrSec = ecgLargeBoxes * 0.2;
  const ecgQtcMs = Math.round(ecgQtMs / Math.sqrt(ecgRrSec));

  const topicCategory = isEn && activeEn ? activeEn.category : activeTopic?.category || '';
  const topicSummary = isEn && activeEn ? activeEn.summarySimple : activeTopic?.summarySimple || '';
  const topicKeyPoints = isEn && activeEn ? activeEn.keyPoints : activeTopic?.keyPoints || [];
  const topicRules = isEn && activeEn ? activeEn.managementOrRules : activeTopic?.managementOrRules || [];
  const topicPearls = isEn && activeEn ? activeEn.examPearls : activeTopic?.examPearls || [];
  const topicComparison = isEn && activeEn ? activeEn.comparison : activeTopic?.comparison;
  const topicDiagramTitle = isEn && activeEn ? activeEn.diagramTitle : activeTopic?.diagramTitle || '';
  const topicDiagramExplain = isEn && activeEn ? activeEn.diagramExplain : activeTopic?.diagramExplain || '';
  const quickPrompts = isEn ? engMeta.quickPrompts : discipline.quickPrompts;

  return (
    <div dir={isEn ? 'ltr' : 'rtl'} className="space-y-7">
      {/* Header */}
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · {isEn ? engMeta.badgeLabel : discipline.badgeLabel} ·{' '}
            {isEn ? engMeta.source : discipline.curriculumSource}
          </p>
          <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            {isEn ? engMeta.title : discipline.titleAr}
          </h2>
          <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5C4B24] dark:text-[#D4C59A]">
            {isEn ? engMeta.subtitle : discipline.subtitle}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2.5">
          <div className="inline-flex rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-1">
            <button
              type="button"
              onClick={() => {
                setContentLang('en');
                setTutorLangMode('en');
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                isEn
                  ? 'bg-[#9E7316] text-white'
                  : 'text-[#5C4B24] dark:text-[#D4C59A] hover:text-[#241C0B]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => {
                setContentLang('ar');
                setTutorLangMode('mixed');
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                !isEn
                  ? 'bg-[#9E7316] text-white'
                  : 'text-[#5C4B24] dark:text-[#D4C59A] hover:text-[#241C0B]'
              }`}
            >
              العربية
            </button>
          </div>
          <EhaBrandBadge variant="corner" />
        </div>
      </section>

      {/* Specialized Helper Widgets per Discipline */}
      {disciplineId === 'ecg' && (
        <div className="space-y-4">
          <div
            dir="rtl"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setEcgViewMode('simulator')}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                  ecgViewMode === 'simulator'
                    ? 'bg-[#DC2626] text-white shadow-sm'
                    : 'bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1] border border-[#E5D9AD] dark:border-[#475569]'
                }`}
              >
                <Activity className="h-4 w-4" />
                <span>شاشة ECG ومحطات أصوات القلب والتنفس 3D</span>
              </button>
              <button
                type="button"
                onClick={() => setEcgViewMode('topics')}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                  ecgViewMode === 'topics'
                    ? 'bg-[#9E7316] text-white shadow-sm'
                    : 'bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1] border border-[#E5D9AD] dark:border-[#475569]'
                }`}
              >
                <BookOpen className="h-4 w-4" />
                <span>مواضيع منهج الـ ECG والحاسبة والشارح الذكي</span>
              </button>
            </div>
          </div>

          {ecgViewMode === 'simulator' ? (
            <div dir="rtl">
              <EcgSection />
            </div>
          ) : (
            <section className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-[#DC2626]" />
                  <span className="font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                    حاسبة سريعة لنبض الـ ECG و الـ QTc
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
                  <label className="flex items-center gap-2">
                    <span className="text-[#5C4B24] dark:text-[#CBD5E1]">المربعات الكبيرة بين R–R:</span>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      step={0.5}
                      value={ecgLargeBoxes}
                      onChange={(e) => setEcgLargeBoxes(Math.max(1, Number(e.target.value) || 1))}
                      className="w-16 rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2 py-1 text-center font-mono"
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="text-[#5C4B24] dark:text-[#CBD5E1]">QT (ms):</span>
                    <input
                      type="number"
                      min={200}
                      max={700}
                      step={10}
                      value={ecgQtMs}
                      onChange={(e) => setEcgQtMs(Math.max(200, Number(e.target.value) || 360))}
                      className="w-20 rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2 py-1 text-center font-mono"
                    />
                  </label>
                  <div className="font-mono font-bold text-[#9E7316] tabular-nums">
                    HR: {ecgRateBpm} bpm · QTc: {ecgQtcMs} ms{' '}
                    {ecgQtcMs > 460 ? '(مُطاوَل!)' : '(طبيعي)'}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {disciplineId === 'english' && (
        <section className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <Volume2 className="h-5 w-5 text-[#9E7316]" />
              <span className="font-display text-sm sm:text-base font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                مختبر النطق الإنجليزي:
              </span>
            </div>
            <input
              type="text"
              dir="ltr"
              value={speakText}
              onChange={(e) => setSpeakText(e.target.value)}
              className="flex-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm text-[#241C0B] dark:text-[#FAF3DC]"
              placeholder="Write any English sentence or medical word to hear exact pronunciation..."
            />
            <button
              type="button"
              disabled={isSpeaking}
              onClick={handlePlayEnglishAudio}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-4 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Volume2 className="h-4 w-4" />
              <span>{isSpeaking ? 'جاري النطق...' : 'استمع للنطق'}</span>
            </button>
          </div>
        </section>
      )}

      {(disciplineId !== 'ecg' || ecgViewMode === 'topics') && (
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Sidebar: Topics Directory */}
        <aside className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 space-y-3 lg:col-span-4">
          <div className="flex items-center gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2">
            <Search className="h-4 w-4 text-[#9E7316]" />
            <input
              type="text"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              placeholder={isEn ? 'Search topics in this curriculum...' : 'ابحث داخل مواضيع القسم...'}
              className="w-full bg-transparent text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 max-h-[540px] overflow-y-auto">
            {filteredTopics.map((topic, idx) => {
              const isSelected = activeTopic?.id === topic.id;
              const enItem = CURRICULUM_ENGLISH_PACK[topic.id];
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => {
                    setSelectedTopicId(topic.id);
                    setTutorLesson(null);
                  }}
                  className={`w-full rounded-lg border p-3 transition-colors cursor-pointer ${
                    isEn ? 'text-left' : 'text-right'
                  } ${
                    isSelected
                      ? 'border-[#9E7316] bg-[#F7F0D4] dark:bg-[#3A301A] text-[#7D5A0E] dark:text-[#FDE68A]'
                      : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#241C0B] dark:text-[#FAF3DC] hover:border-[#9E7316]'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                    {idx + 1}. {isEn && enItem ? enItem.category : topic.category}
                  </div>
                  <div className="mt-0.5 font-display text-sm font-bold leading-snug">
                    {isEn ? topic.titleEn : topic.titleAr}
                  </div>
                  <div
                    dir={isEn ? 'rtl' : 'ltr'}
                    className={`mt-0.5 text-[11px] text-[#6B5A32] dark:text-[#C5B488] truncate ${
                      isEn ? 'text-left' : 'text-right'
                    }`}
                  >
                    {isEn ? topic.titleAr : topic.titleEn}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Content Area: Structured Topic + Explanatory SVG + AI Deep-Dive Tutor */}
        <div className="space-y-6 lg:col-span-8">
          {activeTopic && (
            <article className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-4">
                <div>
                  <span className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                    {topicCategory} · {isEn ? activeTopic.titleAr : activeTopic.titleEn}
                  </span>
                  <h3 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                    {isEn ? activeTopic.titleEn : activeTopic.titleAr}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onCreateFlashcards(
                        isEn ? activeTopic.titleEn : activeTopic.titleAr,
                        `${topicSummary}\n\n${topicKeyPoints.join('\n')}\n\n${topicRules.join('\n')}\n\n${topicPearls.join('\n')}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Create Flashcards' : 'تحويل لفلاش كارد'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportDocument('pdf')}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] hover:border-[#9E7316] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#9E7316]" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportDocument('docx')}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] hover:border-[#9E7316] cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#1E40AF]" />
                    <span>Word</span>
                  </button>
                </div>
              </div>

              {exportNotice && (
                <p className="text-xs font-semibold text-[#2E6B3E] dark:text-[#6EE7B7]">
                  {exportNotice}
                </p>
              )}

              {/* Simplified Core Concept */}
              <div className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4">
                <div className="text-xs font-bold text-[#8A6212] dark:text-[#FBBF24] mb-1">
                  {isEn ? 'Core Concept & Overview:' : 'الفكرة المبسطة:'}
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-[#241C0B] dark:text-[#FAF3DC]">
                  {topicSummary}
                </p>
              </div>

              {/* Explanatory Visual Diagram */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                    {isEn ? `Diagram: ${topicDiagramTitle}` : `الرسم التوضيحي: ${topicDiagramTitle}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const svg = builtInDiagramWrapRef.current?.querySelector('svg') || null;
                      exportSvgElementAsPng(svg, activeTopic.titleEn || activeTopic.id);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Save Diagram PNG' : 'حفظ الرسم كصورة PNG'}</span>
                  </button>
                </div>
                <div ref={builtInDiagramWrapRef}>
                  <CurriculumDiagramView diagramId={activeTopic.diagramId} />
                </div>
                <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
                  {topicDiagramExplain}
                </p>
              </div>

              {/* Key Detailed Points */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] p-4 space-y-2">
                  <h4 className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                    {isEn ? 'Scientific & Clinical Details' : 'التفاصيل العلمية والسريرية'}
                  </h4>
                  <ul className="space-y-2 text-xs sm:text-sm text-[#5C4B24] dark:text-[#D4C59A] leading-relaxed">
                    {topicKeyPoints.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <span className="text-[#9E7316] font-bold">•</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] p-4 space-y-2">
                  <h4 className="font-display text-base font-bold text-[#065F46] dark:text-[#6EE7B7]">
                    {isEn ? 'Clinical Management & Rules' : 'القواعد العلاجية والعملية'}
                  </h4>
                  <ul className="space-y-2 text-xs sm:text-sm text-[#5C4B24] dark:text-[#D4C59A] leading-relaxed">
                    {topicRules.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[#2E6B3E] shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Comparison Table if available */}
              {topicComparison && (
                <div className="overflow-x-auto rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22]">
                  <div className="bg-[#FCF8E8] dark:bg-[#161209] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24] border-b border-[#E5D9AD] dark:border-[#4B3E22]">
                    {topicComparison.title}
                  </div>
                  <table className={`w-full text-xs sm:text-sm ${isEn ? 'text-left' : 'text-right'}`}>
                    <thead className="bg-[#FFFDF6] dark:bg-[#1E190E] text-[#5C4B24] dark:text-[#D4C59A] border-b border-[#E5D9AD] dark:border-[#4B3E22]">
                      <tr>
                        {topicComparison.headers.map((h) => (
                          <th key={h} className="px-3.5 py-2.5 font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5D9AD]/60 dark:divide-[#3A301A]">
                      {topicComparison.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className="px-3.5 py-2.5 text-[#241C0B] dark:text-[#FAF3DC]"
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* High Yield Exam Pearls */}
              <div className="rounded-lg border border-[#FCD34D] dark:border-[#78350F] bg-[#FFFBEB] dark:bg-[#78350F]/25 p-4 space-y-1.5">
                <div className="text-xs font-bold text-[#92400E] dark:text-[#FDE68A]">
                  {isEn ? 'High-Yield Exam & OSCE Pearls' : 'درر الامتحان والـ OSCE'}
                </div>
                {topicPearls.map((pearl) => (
                  <p key={pearl} className="text-xs sm:text-sm text-[#5C4B24] dark:text-[#FAF3DC]">
                    • {pearl}
                  </p>
                ))}
              </div>
            </article>
          )}

          {/* Custom AI Tutor + Interactive Explanatory Diagram Generator */}
          <section className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                  {isEn
                    ? 'Ask for Any Custom Topic Breakdown + Interactive Diagram'
                    : 'اسأل أو اطلب تفصيل أي موضوع إضافي + رسم توضيحي مخصص'}
                </h3>
                <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
                  {isEn
                    ? 'Enter any subtopic, drug, clinical scenario, grammar rule, or OSCE case for a detailed explanation, diagram, and quick quiz.'
                    : 'اكتب أي موضوع فرعي، دواء، مرض، قاعدة إنكليزية، أو حالة OSCE وسيشرحها لك بأسلوب مبسط مع رسم توضيحي واختبار سريع.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => {
                    setTutorQuestion(qp);
                    handleAskTutor(qp);
                  }}
                  className={`rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 text-xs font-medium text-[#5C4B24] dark:text-[#D4C59A] hover:border-[#9E7316] cursor-pointer ${
                    isEn ? 'text-left' : 'text-right'
                  }`}
                >
                  {qp}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={tutorQuestion}
                onChange={(e) => setTutorQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAskTutor();
                }}
                placeholder={isEn ? 'Type any medical topic or detailed question...' : 'اكتب موضوعاً معيناً أو سؤالاً تفصيلياً هنا...'}
                className="flex-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2.5 text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
              />
              <select
                value={tutorLangMode}
                onChange={(e) => setTutorLangMode(e.target.value as 'mixed' | 'ar' | 'en')}
                className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
              >
                <option value="en">English (Medical Standard)</option>
                <option value="mixed">Arabic + English Terms</option>
                <option value="ar">العربية</option>
              </select>
              <button
                type="button"
                disabled={isLoadingTutor}
                onClick={() => handleAskTutor()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isLoadingTutor ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>{isEn ? 'Generating...' : 'جاري الشرح والرسم...'}</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>{isEn ? 'Explain & Illustrate' : 'شرح وتوضيح بالرسم'}</span>
                  </>
                )}
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#5C4B24] dark:text-[#D4C59A] cursor-pointer">
              <input
                type="checkbox"
                checked={includeDiagram}
                onChange={(e) => setIncludeDiagram(e.target.checked)}
                className="accent-[#9E7316]"
              />
              <ImagePlus className="h-3.5 w-3.5 text-[#9E7316]" />
              <span>{isEn ? 'Include Custom Vector Diagram (SVG)' : 'توليد رسم توضيحي متجهي (SVG) مع الشرح'}</span>
            </label>

            {tutorError && (
              <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200">
                {tutorError}
              </div>
            )}

            {tutorLesson && (
              <div
                dir={tutorLesson.direction === 'ltr' ? 'ltr' : 'rtl'}
                className="mt-4 rounded-xl border border-[#9E7316] bg-[#FCF8E8] dark:bg-[#161209] p-5 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
                  <div>
                    <div className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                      {tutorLesson.subtitle}
                    </div>
                    <h4 className="font-display text-xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                      {tutorLesson.title}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onCreateFlashcards(
                          tutorLesson.title,
                          `${tutorLesson.simplifiedExplanation}\n${tutorLesson.sections.map((s) => `${s.heading}: ${s.points.join(' | ')}`).join('\n')}`
                        )
                      }
                      className="rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2.5 py-1 text-xs font-semibold text-[#8A6212] cursor-pointer"
                    >
                      تحويل لفلاش كارد
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportDocument('pdf')}
                      className="rounded-md bg-[#9E7316] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportDocument('docx')}
                      className="rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2.5 py-1 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer"
                    >
                      Word
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[#241C0B] dark:text-[#FAF3DC]">
                  {tutorLesson.simplifiedExplanation}
                </p>

                {tutorLesson.svgDiagram && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#8A6212] dark:text-[#FBBF24]">
                        الرسم التوضيحي المولّد:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const svg =
                            customDiagramWrapRef.current?.querySelector('svg') || null;
                          exportSvgElementAsPng(svg, `eha-diagram-${disciplineId}`);
                        }}
                        className="text-xs font-semibold text-[#8A6212] underline cursor-pointer"
                      >
                        تنزيل الرسم PNG
                      </button>
                    </div>
                    <div
                      ref={customDiagramWrapRef}
                      className="overflow-hidden rounded-lg border border-[#E5D9AD] bg-[#FFFDF6] p-2"
                      dangerouslySetInnerHTML={{__html: sanitizeSvgString(tutorLesson.svgDiagram)}}
                    />
                    {tutorLesson.diagramCaption && (
                      <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
                        {tutorLesson.diagramCaption}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  {tutorLesson.sections.map((sec) => (
                    <div
                      key={sec.heading}
                      className="rounded-lg border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-3.5 space-y-1.5"
                    >
                      <div className="font-display text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                        {sec.heading}
                      </div>
                      <ul className="space-y-1 text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC]">
                        {sec.points.map((pt) => (
                          <li key={pt}>• {pt}</li>
                        ))}
                      </ul>
                      {sec.highlight && (
                        <div className="text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7]">
                          خلاصة: {sec.highlight}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {tutorLesson.quickQuiz && tutorLesson.quickQuiz.length > 0 && (
                  <div className="space-y-3 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-3">
                    <div className="text-xs font-bold text-[#8A6212] dark:text-[#FBBF24]">
                      اختبار سريع للتثبيت
                    </div>
                    {tutorLesson.quickQuiz.map((q, qIdx) => {
                      const picked = quizAnswers[qIdx];
                      return (
                        <div
                          key={q.question}
                          className="rounded-lg border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-3 space-y-2"
                        >
                          <div className="text-xs sm:text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                            {qIdx + 1}. {q.question}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {q.options.map((opt, oIdx) => {
                              const answered = picked !== undefined;
                              const isCorrect = oIdx === q.correctIndex;
                              const isChosen = oIdx === picked;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() =>
                                    setQuizAnswers((prev) => ({...prev, [qIdx]: oIdx}))
                                  }
                                  className={`rounded-md border px-2.5 py-1.5 text-xs text-right cursor-pointer ${
                                    answered
                                      ? isCorrect
                                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-semibold'
                                        : isChosen
                                        ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
                                        : 'border-[#E5D9AD] dark:border-[#4B3E22] opacity-70'
                                      : 'border-[#E5D9AD] dark:border-[#4B3E22] hover:border-[#9E7316]'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {picked !== undefined && (
                            <p className="text-xs text-[#065F46] dark:text-[#6EE7B7]">
                              التفسير: {q.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
      )}
    </div>
  );
}
