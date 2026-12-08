import {FormEvent, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpenCheck,
  Check,
  CheckSquare,
  Copy,
  ExternalLink,
  FileImage,
  FileSpreadsheet,
  FileText,
  Film,
  Globe2,
  Languages,
  Presentation,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Stethoscope,
} from 'lucide-react';
import {apiFetch, safeReadJson} from '../utils/apiClient';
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
import {clearLocalDraft, loadLocalDraft, saveLocalDraft} from '../utils/jobPersistence';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ZeroStorageBar} from './ZeroStorageBar';

export type ResearchSourceId =
  | 'all'
  | 'top_journals'
  | 'cochrane_guidelines'
  | 'cardiology'
  | 'internal_med'
  | 'surgery_obgyn_peds';

export type ResearchReadMode = 'en' | 'mixed' | 'ar';

export interface ResearchArticle {
  id: string;
  pmid: string | null;
  pmcid: string | null;
  doi: string | null;
  title: string;
  authors: string;
  journal: string;
  pubDate: string;
  pubYear: string;
  abstract: string;
  citedByCount: number;
  isOpenAccess: boolean;
  pubType: string;
  pubmedUrl: string | null;
  doiUrl: string | null;
  pmcUrl: string | null;
  sourceLabel: string;
}

interface ArticleTranslation {
  id: string;
  titleAr: string;
  abstractAr: string;
  keyTakeawayAr: string;
  titleMixed: string;
  abstractMixed: string;
  keyTakeawayMixed: string;
}

interface EvidenceReference {
  id: string;
  pmid: string | null;
  doi: string | null;
  title: string;
  journal: string;
  pubDate: string;
  pubmedUrl: string | null;
  doiUrl: string | null;
  pmcUrl: string | null;
}

interface LatestResearchSectionProps {
  externalQuery?: {text: string; token: number} | null;
  onSendToVideo?: (title: string, slides: EducationalSlide[]) => void;
}

const SOURCE_OPTIONS: Array<{id: ResearchSourceId; label: string}> = [
  {id: 'all', label: 'كل المجلات المحكمة (PubMed)'},
  {id: 'top_journals', label: 'NEJM · Lancet · JAMA · BMJ'},
  {id: 'cochrane_guidelines', label: 'Cochrane & الإرشادات'},
  {id: 'cardiology', label: 'القلب والأوعية'},
  {id: 'internal_med', label: 'الباطنية والغدد والصدرية'},
  {id: 'surgery_obgyn_peds', label: 'الجراحة · النسائية · الأطفال'},
];

const TOPIC_PRESETS: Array<{label: string; query: string}> = [
  {label: 'أحدث الإرشادات السريرية', query: 'clinical practice guideline 2025 2026'},
  {label: 'قصور القلب والضغط', query: 'heart failure hypertension guideline'},
  {label: 'السكري والسمنة', query: 'type 2 diabetes SGLT2 GLP-1'},
  {label: 'المضادات الحيوية والعدوى', query: 'antimicrobial stewardship sepsis guideline'},
  {label: 'النسائية والتوليد', query: 'preeclampsia postpartum hemorrhage obstetrics'},
  {label: 'طب الأطفال', query: 'pediatrics bronchiolitis RSV guideline'},
  {label: 'الجراحة والطوارئ', query: 'trauma emergency surgery TXA management'},
  {label: 'الأورام والمناعة', query: 'immunotherapy oncology phase 3 trial'},
];

const RESEARCH_DRAFT_KEY = 'eha_latest_research_v1';

interface ResearchDraft {
  queryInput: string;
  source: ResearchSourceId;
  sort: 'date' | 'citations';
  readMode: ResearchReadMode;
  summaryLang: 'ar' | 'bilingual' | 'en';
  summaryDepth: 'concise' | 'detailed';
}

export function LatestResearchSection({
  externalQuery,
  onSendToVideo,
}: LatestResearchSectionProps) {
  const savedDraft = useMemo(() => loadLocalDraft<ResearchDraft>(RESEARCH_DRAFT_KEY), []);

  const [queryInput, setQueryInput] = useState(savedDraft?.queryInput || '');
  const [activeQuery, setActiveQuery] = useState(savedDraft?.queryInput || '');
  const [resolvedEnglishQuery, setResolvedEnglishQuery] = useState('');
  const [source, setSource] = useState<ResearchSourceId>(savedDraft?.source || 'all');
  const [sort, setSort] = useState<'date' | 'citations'>(savedDraft?.sort || 'date');
  const [readMode, setReadMode] = useState<ResearchReadMode>(savedDraft?.readMode || 'mixed');

  const [articles, setArticles] = useState<ResearchArticle[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [fetchedAt, setFetchedAt] = useState('');
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [translations, setTranslations] = useState<Record<string, ArticleTranslation>>({});
  const [translatingIds, setTranslatingIds] = useState<Record<string, boolean>>({});
  const [articleModeOverrides, setArticleModeOverrides] = useState<
    Record<string, ResearchReadMode>
  >({});

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [summaryLang, setSummaryLang] = useState<'ar' | 'bilingual' | 'en'>(
    savedDraft?.summaryLang || 'bilingual'
  );
  const [summaryDepth, setSummaryDepth] = useState<'concise' | 'detailed'>(
    savedDraft?.summaryDepth || 'concise'
  );
  const [summarizing, setSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [evidenceSummary, setEvidenceSummary] = useState<MedicalSummaryData | null>(null);
  const [evidenceRefs, setEvidenceRefs] = useState<EvidenceReference[]>([]);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [autoClearOnDownload, setAutoClearOnDownload] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const summaryPanelRef = useRef<HTMLDivElement | null>(null);
  const lastExternalTokenRef = useRef<number | null>(null);

  useEffect(() => {
    saveLocalDraft<ResearchDraft>(RESEARCH_DRAFT_KEY, {
      queryInput,
      source,
      sort,
      readMode,
      summaryLang,
      summaryDepth,
    });
  }, [queryInput, source, sort, readMode, summaryLang, summaryDepth]);

  const translateMissingArticles = useCallback(
    async (list: ResearchArticle[]) => {
      const missing = list.filter((a) => !translations[a.id] && !translatingIds[a.id]);
      if (missing.length === 0) return;

      const targetSlice = missing.slice(0, 9);
      setTranslatingIds((prev) => {
        const next = {...prev};
        targetSlice.forEach((a) => {
          next[a.id] = true;
        });
        return next;
      });

      try {
        for (let i = 0; i < targetSlice.length; i += 3) {
          const chunk = targetSlice.slice(i, i + 3);
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              const res = await apiFetch('/api/research/translate-batch', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                  articles: chunk.map((a) => ({
                    id: a.id,
                    title: a.title,
                    abstract: a.abstract,
                  })),
                }),
              });
              const data = await safeReadJson<{
                translations?: ArticleTranslation[];
              }>(res, {});
              if (res.ok && Array.isArray(data.translations)) {
                setTranslations((prev) => {
                  const next = {...prev};
                  for (const t of data.translations!) {
                    if (t && t.id) next[t.id] = t;
                  }
                  return next;
                });
                break;
              }
              if (attempt < 2) {
                await new Promise((r) => setTimeout(r, 2200 * (attempt + 1)));
              }
            } catch {
              if (attempt < 2) {
                await new Promise((r) => setTimeout(r, 2200 * (attempt + 1)));
              }
            }
          }
          setTranslatingIds((prev) => {
            const next = {...prev};
            chunk.forEach((a) => {
              delete next[a.id];
            });
            return next;
          });
        }
      } finally {
        setTranslatingIds((prev) => {
          const next = {...prev};
          targetSlice.forEach((a) => {
            delete next[a.id];
          });
          return next;
        });
      }
    },
    [translations, translatingIds]
  );

  const loadResearchFeed = useCallback(
    async (opts?: {q?: string; src?: ResearchSourceId; s?: 'date' | 'citations'; mode?: ResearchReadMode}) => {
      const targetQ = opts?.q !== undefined ? opts.q : activeQuery;
      const targetSrc = opts?.src !== undefined ? opts.src : source;
      const targetSort = opts?.s !== undefined ? opts.s : sort;
      const targetMode = opts?.mode !== undefined ? opts.mode : readMode;

      setLoadingFeed(true);
      setFeedError(null);
      try {
        const params = new URLSearchParams({
          q: targetQ,
          source: targetSrc,
          sort: targetSort,
          limit: '10',
        });
        const res = await apiFetch(`/api/research/search?${params.toString()}`);
        const data = await safeReadJson<{
          query?: string;
          resolvedEnglishQuery?: string;
          totalCount?: number;
          articles?: ResearchArticle[];
          fetchedAt?: string;
          error?: string;
        }>(res, {});
        if (!res.ok) {
          throw new Error(data.error || 'تعذر جلب الأبحاث العلمية حالياً.');
        }
        const list = Array.isArray(data.articles) ? data.articles : [];
        setArticles(list);
        setTotalCount(Number(data.totalCount || list.length));
        setResolvedEnglishQuery(data.resolvedEnglishQuery || '');
        setFetchedAt(data.fetchedAt || '');
        setSelectedIds([]);

        if (list.length > 0 && targetMode !== 'en') {
          void translateMissingArticles(list);
        }
      } catch (err) {
        setFeedError(
          err instanceof Error ? err.message : 'تعذر الاتصال بقاعدة بيانات الأبحاث.'
        );
      } finally {
        setLoadingFeed(false);
      }
    },
    [activeQuery, source, sort, readMode, translateMissingArticles]
  );

  useEffect(() => {
    void loadResearchFeed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (
      externalQuery &&
      externalQuery.text.trim() &&
      externalQuery.token !== lastExternalTokenRef.current
    ) {
      lastExternalTokenRef.current = externalQuery.token;
      const q = externalQuery.text.trim();
      setQueryInput(q);
      setActiveQuery(q);
      void loadResearchFeed({q});
    }
  }, [externalQuery, loadResearchFeed]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = queryInput.trim();
    setActiveQuery(clean);
    void loadResearchFeed({q: clean});
  };

  const handleGlobalModeChange = (nextMode: ResearchReadMode) => {
    setReadMode(nextMode);
    setArticleModeOverrides({});
    if (nextMode !== 'en' && articles.length > 0) {
      void translateMissingArticles(articles);
    }
  };

  const handlePerArticleMode = (article: ResearchArticle, mode: ResearchReadMode) => {
    setArticleModeOverrides((prev) => ({...prev, [article.id]: mode}));
    if (mode !== 'en' && !translations[article.id]) {
      void translateMissingArticles([article]);
    }
  };

  const handleSourceChange = (nextSource: ResearchSourceId) => {
    setSource(nextSource);
    void loadResearchFeed({src: nextSource});
  };

  const handleSortChange = (nextSort: 'date' | 'citations') => {
    setSort(nextSort);
    void loadResearchFeed({s: nextSort});
  };

  const toggleSelectArticle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(0, 8)
    );
  };

  const handleSummarizePapers = async (explicitArticles?: ResearchArticle[]) => {
    const chosen =
      explicitArticles && explicitArticles.length > 0
        ? explicitArticles
        : selectedIds.length > 0
        ? articles.filter((a) => selectedIds.includes(a.id))
        : articles.slice(0, 6);

    setSummarizing(true);
    setSummaryError(null);
    setExportStatus(null);
    try {
      let lastErrMsg = 'تعذر بناء الملخص البحثي.';
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await apiFetch('/api/research/summarize-evidence', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            topic: activeQuery || queryInput.trim() || undefined,
            articles: chosen,
            source,
            language: summaryLang,
            depth: summaryDepth,
          }),
        });
        const data = await safeReadJson<{
          summary?: MedicalSummaryData;
          references?: EvidenceReference[];
          error?: string;
        }>(res, {});
        if (res.ok && data.summary) {
          setEvidenceSummary(data.summary);
          setEvidenceRefs(Array.isArray(data.references) ? data.references : []);
          setTimeout(() => {
            summaryPanelRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
          }, 80);
          lastErrMsg = '';
          break;
        }
        lastErrMsg = data.error || 'تعذر بناء الملخص البحثي.';
        if (attempt === 0 && res.status >= 500) {
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
        throw new Error(lastErrMsg);
      }
      if (lastErrMsg) {
        throw new Error(lastErrMsg);
      }
    } catch (err) {
      setSummaryError(
        err instanceof Error ? err.message : 'تعذر تلخيص الأبحاث المحددة.'
      );
    } finally {
      setSummarizing(false);
    }
  };

  const handleCopySummaryText = async () => {
    if (!evidenceSummary) return;
    const lines = [
      evidenceSummary.title,
      evidenceSummary.subtitle,
      '',
      evidenceSummary.overview,
      '',
      ...(evidenceSummary.sections || []).flatMap((sec) => [
        `## ${sec.heading}`,
        ...sec.points.map((p) => `- ${p}`),
        sec.highlight ? `الخلاصة: ${sec.highlight}` : '',
        '',
      ]),
      ...(evidenceSummary.clinicalPearls?.length
        ? ['## نقاط سريرية', ...evidenceSummary.clinicalPearls.map((p) => `• ${p}`)]
        : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setExportStatus('تم نسخ الملخص العلمي مع المراجع بنجاح.');
      setTimeout(() => setExportStatus(null), 2500);
    } catch {
      // ignore
    }
  };

  const handleClearAll = () => {
    setEvidenceSummary(null);
    setEvidenceRefs([]);
    setSelectedIds([]);
    setQueryInput('');
    setActiveQuery('');
    clearLocalDraft(RESEARCH_DRAFT_KEY);
  };

  const summaryDir: ContentDirection =
    evidenceSummary?.direction || (summaryLang === 'en' ? 'ltr' : 'rtl');

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-7">
      {/* Header */}
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · PubMed &amp; Europe PMC · تحديثات المجلات العلمية المحكمة · قراءة بالعربية أو الإنجليزية أو مكس
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC] [text-wrap:balance]">
            مركز الأبحاث العلمية المحكمة وآخر التحديثات
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base leading-relaxed text-[#5C4B24] dark:text-[#D4C59A]">
            اطّلع مباشرة على أحدث الدراسات والإرشادات السريرية من PubMed و Europe PMC والمجلات الطبية العالمية الكبرى (NEJM، Lancet، JAMA، BMJ، Cochrane)، مع ترجمة فورية إلى العربية الكاملة أو المكس أو القراءة بالإنجليزية الأصلية، وتوليد ملخص طبي موثّق برقم PMID بنقرة واحدة.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <ZeroStorageBar
        autoClearOnDownload={autoClearOnDownload}
        onToggleAutoClear={setAutoClearOnDownload}
        onClearNow={handleClearAll}
        hasData={Boolean(evidenceSummary || selectedIds.length > 0 || activeQuery)}
      />

      {/* Search & Filter Toolbar */}
      <section className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="ابحث بالعربية أو الإنجليزية في PubMed: مثال (قصور القلب، SGLT2، تسمم الحمل، Sepsis 2025)..."
              className="w-full rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] py-2.5 pr-10 pl-4 text-sm text-[#241C0B] dark:text-[#FAF3DC] placeholder:text-[#8A7548] focus:border-[#9E7316] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={loadingFeed}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825D10] px-5 py-2.5 text-sm font-bold text-white transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {loadingFeed ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              <span>بحث في الأبحاث</span>
            </button>
            <button
              type="button"
              disabled={loadingFeed}
              onClick={() => {
                setQueryInput('');
                setActiveQuery('');
                void loadResearchFeed({q: ''});
              }}
              title="تحديث أحدث الأبحاث المنشورة الآن"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
              <span>أحدث المنشورات الآن</span>
            </button>
          </div>
        </form>

        {/* Source Journal Filters */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
            <span className="flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5 text-[#9E7316]" />
              <span>المصادر والمجلات العلمية المعتمدة:</span>
            </span>
            <div className="flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-0.5">
              <button
                type="button"
                onClick={() => handleSortChange('date')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  sort === 'date'
                    ? 'bg-[#9E7316] text-white'
                    : 'text-[#5C4B24] dark:text-[#D4C59A]'
                }`}
              >
                الأحدث نشراً
              </button>
              <button
                type="button"
                onClick={() => handleSortChange('citations')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  sort === 'citations'
                    ? 'bg-[#9E7316] text-white'
                    : 'text-[#5C4B24] dark:text-[#D4C59A]'
                }`}
              >
                الأكثر استشهاداً
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {SOURCE_OPTIONS.map((opt) => {
              const active = source === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSourceChange(opt.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-[#9E7316] bg-[#9E7316] text-white'
                      : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A] hover:border-[#9E7316]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reading Mode Selector + Quick Presets */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
              <Languages className="h-3.5 w-3.5 text-[#9E7316]" />
              <span>لغة قراءة الأبحاث:</span>
            </span>
            <div className="inline-flex rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-1 gap-1">
              {(
                [
                  {id: 'en', label: 'English (الأصل)'},
                  {id: 'mixed', label: 'مكس (عربي + مصطلح علمي)'},
                  {id: 'ar', label: 'العربية الكاملة'},
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleGlobalModeChange(m.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    readMode === m.id
                      ? 'bg-[#2E6B3E] text-white'
                      : 'text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#F3E9C6] dark:hover:bg-[#2A2212]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* 1-Click Evidence Summary Trigger */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={summaryLang}
              onChange={(e) => setSummaryLang(e.target.value as 'ar' | 'bilingual' | 'en')}
              aria-label="لغة الملخص العلمي"
              className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-2 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC]"
            >
              <option value="bilingual">ملخص مكس (عربي + مصطلح)</option>
              <option value="ar">ملخص عربي كامل</option>
              <option value="en">ملخص إنجليزي</option>
            </select>
            <select
              value={summaryDepth}
              onChange={(e) => setSummaryDepth(e.target.value as 'concise' | 'detailed')}
              aria-label="عمق الملخص العلمي"
              className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-2 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC]"
            >
              <option value="concise">مكثّف ومركز</option>
              <option value="detailed">مفصّل بالبروتوكولات</option>
            </select>
            <button
              type="button"
              disabled={summarizing || articles.length === 0}
              onClick={() => void handleSummarizePapers()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2E6B3E] hover:bg-[#235430] px-4 py-2 text-xs sm:text-sm font-bold text-white transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {summarizing ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>
                {selectedIds.length > 0
                  ? `تلخيص الأبحاث المحددة (${selectedIds.length})`
                  : 'تلخيص أحدث أبحاث القائمة علمياً'}
              </span>
            </button>
          </div>
        </div>

        {/* Quick Medical Specialty Topic Presets */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] font-semibold text-[#6B5A32] dark:text-[#C5B488] ml-1">
            تخصصات سريعة:
          </span>
          {TOPIC_PRESETS.map((preset) => (
            <button
              key={preset.query}
              type="button"
              onClick={() => {
                setQueryInput(preset.label);
                setActiveQuery(preset.query);
                void loadResearchFeed({q: preset.query});
              }}
              className="rounded-md border border-[#E5D9AD]/80 dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1 text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A] hover:border-[#9E7316] cursor-pointer whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {(resolvedEnglishQuery || totalCount > 0) && !loadingFeed && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5A32] dark:text-[#C5B488]">
            <span>
              تم العثور على{' '}
              <strong className="font-mono tabular-nums text-[#241C0B] dark:text-[#FAF3DC]">
                {totalCount.toLocaleString('en-US')}
              </strong>{' '}
              دراسة محكمة
            </span>
            {resolvedEnglishQuery && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  كلمات PubMed المستخدمة:{' '}
                  <span dir="ltr" className="font-mono font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                    {resolvedEnglishQuery}
                  </span>
                </span>
              </>
            )}
            {fetchedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  آخر تحديث:{' '}
                  {new Date(fetchedAt).toLocaleTimeString('ar-IQ', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </>
            )}
          </div>
        )}
      </section>

      {feedError && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 px-4 py-3 text-sm font-medium text-rose-800 dark:text-rose-200">
          {feedError}
        </div>
      )}

      {summaryError && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 px-4 py-3 text-sm font-medium text-rose-800 dark:text-rose-200">
          {summaryError}
        </div>
      )}

      {/* Evidence-Based Synthesized Summary Output */}
      {evidenceSummary && (
        <section
          ref={summaryPanelRef}
          className="rounded-2xl border border-[#C8DFCE] dark:border-[#1E4D2B] bg-[#FFFDF6] dark:bg-[#151E18] p-6 space-y-6 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#2C3E32] pb-4">
            <div dir={summaryDir}>
              <div className="text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7]">
                ملخص علمي مبني على الأدلة من أبحاث PubMed الموثقة ({evidenceRefs.length} دراسة)
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                {evidenceSummary.title}
              </h2>
              <p className="mt-1 text-sm text-[#5C4B24] dark:text-[#CBD5E1]">
                {evidenceSummary.subtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopySummaryText()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#1E293B] px-3 py-1.5 text-xs font-bold text-[#5C4B24] dark:text-[#E2E8F0] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>نسخ</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setExportStatus('جاري إنشاء PDF...');
                  await exportMedicalPdf(evidenceSummary, summaryDir);
                  setExportStatus('تم تنزيل ملف PDF بنجاح.');
                  if (autoClearOnDownload) handleClearAll();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setExportStatus('جاري إنشاء Word...');
                  await exportMedicalDocx(evidenceSummary, summaryDir);
                  setExportStatus('تم تنزيل ملف Word بنجاح.');
                  if (autoClearOnDownload) handleClearAll();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Word</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setExportStatus('جاري إنشاء PowerPoint...');
                  await exportMedicalPptx(evidenceSummary, summaryDir);
                  setExportStatus('تم تنزيل عرض PowerPoint بنجاح.');
                  if (autoClearOnDownload) handleClearAll();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#1E293B] px-3 py-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24] cursor-pointer"
              >
                <Presentation className="h-3.5 w-3.5" />
                <span>PPTX</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setExportStatus('جاري إنشاء صورة PNG...');
                  const url = await renderMedicalInfographicDataUrl(evidenceSummary, summaryDir);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = buildExportFilename(evidenceSummary.title, 'pubmed', 'png');
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  setExportStatus('تم تنزيل الصورة بنجاح.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#1E293B] px-3 py-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24] cursor-pointer"
              >
                <FileImage className="h-3.5 w-3.5" />
                <span>PNG</span>
              </button>
              {onSendToVideo && evidenceSummary.slides?.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onSendToVideo(evidenceSummary.title, evidenceSummary.slides || [])
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/40 px-3 py-1.5 text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7] cursor-pointer"
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>تحويل لفيديو</span>
                </button>
              )}
            </div>
          </div>

          {exportStatus && (
            <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-3.5 py-2 text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7]">
              {exportStatus}
            </div>
          )}

          <div dir={summaryDir} className="space-y-5">
            <p className="text-sm sm:text-base leading-relaxed text-[#241C0B] dark:text-[#E2E8F0]">
              {evidenceSummary.overview}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(evidenceSummary.sections || []).map((sec, idx) => (
                <div
                  key={`${sec.heading}-${idx}`}
                  className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] p-4 space-y-2.5"
                >
                  <h3 className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                    {sec.heading}
                  </h3>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#3F3316] dark:text-[#CBD5E1] list-disc list-inside">
                    {(sec.points || []).map((pt, pIdx) => (
                      <li key={pIdx} className="leading-relaxed">
                        {pt}
                      </li>
                    ))}
                  </ul>
                  {sec.highlight && (
                    <p className="pt-1 text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7]">
                      الخلاصة: {sec.highlight}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {evidenceSummary.clinicalPearls && evidenceSummary.clinicalPearls.length > 0 && (
              <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#1E190E] p-4 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#9E7316] dark:text-[#FBBF24]">
                  أبرز النقاط السريرية المستخلصة (Clinical Pearls)
                </h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#241C0B] dark:text-[#E2E8F0]">
                  {evidenceSummary.clinicalPearls.map((pearl, idx) => (
                    <li key={idx}>• {pearl}</li>
                  ))}
                </ul>
              </div>
            )}

            {evidenceRefs.length > 0 && (
              <div className="border-t border-[#E5D9AD] dark:border-[#334155] pt-4 space-y-2">
                <h3 className="text-xs font-bold text-[#8A6212] dark:text-[#FBBF24]">
                  الأبحاث العلمية الموثقة المستخدمة في هذا الملخص:
                </h3>
                <ul className="space-y-1.5 text-xs text-[#5C4B24] dark:text-[#CBD5E1]">
                  {evidenceRefs.map((r, i) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold">[{i + 1}]</span>
                      <span className="font-medium">{r.title}</span>
                      <span aria-hidden="true">·</span>
                      <span>{r.journal} ({r.pubDate})</span>
                      {r.pubmedUrl && (
                        <a
                          href={r.pubmedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono font-bold text-[#2E6B3E] dark:text-[#6EE7B7] hover:underline"
                        >
                          PMID:{r.pmid}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Articles Feed */}
      <section className="space-y-4">
        {loadingFeed ? (
          <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] py-16 text-center space-y-3">
            <RefreshCw className="h-8 w-8 text-[#9E7316] animate-spin mx-auto" />
            <p className="text-sm font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
              جاري جلب أحدث الأبحاث المحكمة من PubMed و Europe PMC...
            </p>
          </div>
        ) : articles.length === 0 ? (
          <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] py-14 text-center space-y-2 px-4">
            <BookOpenCheck className="h-9 w-9 text-[#9E7316] mx-auto" />
            <p className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              لم يُعثر على أبحاث مطابقة في هذا الفلتر
            </p>
            <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
              جرّب توسيع الفلتر إلى «كل المجلات المحكمة» أو البحث بمصطلح طبي عام.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {articles.map((article) => {
              const effectiveMode = articleModeOverrides[article.id] || readMode;
              const tr = translations[article.id];
              const isTranslating = Boolean(translatingIds[article.id]);
              const isSelected = selectedIds.includes(article.id);

              const displayTitle =
                effectiveMode === 'ar' && tr?.titleAr
                  ? tr.titleAr
                  : effectiveMode === 'mixed' && tr?.titleMixed
                  ? tr.titleMixed
                  : article.title;

              const displayAbstract =
                effectiveMode === 'ar' && tr?.abstractAr
                  ? tr.abstractAr
                  : effectiveMode === 'mixed' && tr?.abstractMixed
                  ? tr.abstractMixed
                  : article.abstract;

              const displayTakeaway =
                effectiveMode === 'ar' && tr?.keyTakeawayAr
                  ? tr.keyTakeawayAr
                  : effectiveMode === 'mixed' && tr?.keyTakeawayMixed
                  ? tr.keyTakeawayMixed
                  : '';

              const articleDir =
                effectiveMode === 'en' || !tr ? 'ltr' : 'rtl';

              return (
                <article
                  key={article.id}
                  className={`rounded-2xl border transition-colors bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-3.5 ${
                    isSelected
                      ? 'border-[#2E6B3E] ring-1 ring-[#2E6B3E]/40'
                      : 'border-[#E5D9AD] dark:border-[#3A301A]'
                  }`}
                >
                  {/* Unboxed Clean Typographic Metadata Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B5A32] dark:text-[#C5B488]">
                      <span className="font-bold text-[#8A6212] dark:text-[#FBBF24]">
                        {article.journal}
                      </span>
                      {article.pubDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr" className="font-mono tabular-nums">
                            {article.pubDate}
                          </span>
                        </>
                      )}
                      {article.pmid && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr" className="font-mono tabular-nums">
                            PMID {article.pmid}
                          </span>
                        </>
                      )}
                      {article.citedByCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {article.citedByCount} استشهاد
                          </span>
                        </>
                      )}
                      {article.isOpenAccess && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#2E6B3E] dark:text-[#6EE7B7]">
                            نص كامل مجاني (Open Access)
                          </span>
                        </>
                      )}
                    </div>

                    {/* Per-Article Mode Quick Toggle */}
                    <div className="flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-0.5 shrink-0">
                      {(
                        [
                          {id: 'en', label: 'EN'},
                          {id: 'mixed', label: 'مكس'},
                          {id: 'ar', label: 'عربي'},
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handlePerArticleMode(article, m.id)}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                            effectiveMode === m.id
                              ? 'bg-[#9E7316] text-white'
                              : 'text-[#5C4B24] dark:text-[#D4C59A]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Title & Authors */}
                  <div dir={articleDir} className="space-y-1.5">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#241C0B] dark:text-[#FAF3DC] leading-snug">
                      {displayTitle}
                    </h2>
                    {effectiveMode !== 'en' && tr && (
                      <p dir="ltr" className="text-xs text-[#6B5A32] dark:text-[#94A3B8] text-left">
                        {article.title}
                      </p>
                    )}
                    <p dir="ltr" className="text-xs text-[#8A7548] dark:text-[#94A3B8] text-left">
                      {article.authors}
                    </p>
                  </div>

                  {/* Key Clinical Takeaway when translated */}
                  {isTranslating && effectiveMode !== 'en' && !tr && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#9E7316] dark:text-[#FBBF24]">
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>جاري ترجمة هذا البحث وإعداده للقراءة...</span>
                    </div>
                  )}

                  {displayTakeaway && (
                    <div
                      dir="rtl"
                      className="rounded-xl border border-[#C8DFCE] dark:border-[#1E4D2B] bg-[#ECFDF5]/60 dark:bg-[#064E3B]/25 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#166534] dark:text-[#6EE7B7]"
                    >
                      الخلاصة السريرية السريعة: {displayTakeaway}
                    </div>
                  )}

                  {/* Abstract Body */}
                  <div
                    dir={articleDir}
                    className="text-xs sm:text-sm leading-relaxed text-[#3F3316] dark:text-[#CBD5E1]"
                  >
                    {displayAbstract}
                  </div>

                  {/* Action Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5D9AD]/70 dark:border-[#3A301A] pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSelectArticle(article.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          isSelected
                            ? 'border-[#2E6B3E] bg-[#2E6B3E] text-white'
                            : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
                        }`}
                      >
                        {isSelected ? (
                          <CheckSquare className="h-3.5 w-3.5" />
                        ) : (
                          <Square className="h-3.5 w-3.5" />
                        )}
                        <span>{isSelected ? 'محدد للتلخيص' : 'تحديد للتلخيص المجمع'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={summarizing}
                        onClick={() => void handleSummarizePapers([article])}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                      >
                        <Stethoscope className="h-3.5 w-3.5" />
                        <span>تلخيص هذا البحث</span>
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              `${article.title}\n${article.journal} (${article.pubDate})\n${article.pubmedUrl || article.doiUrl || ''}`
                            );
                            setCopiedId(article.id);
                            setTimeout(() => setCopiedId(null), 2000);
                          } catch {
                            // ignore
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] cursor-pointer"
                      >
                        {copiedId === article.id ? (
                          <Check className="h-3.5 w-3.5 text-[#2E6B3E]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedId === article.id ? 'نُسخ' : 'نسخ المرجع'}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                      {article.pubmedUrl && (
                        <a
                          href={article.pubmedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#8A6212] dark:text-[#FBBF24] hover:underline"
                        >
                          <span>PubMed</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {article.pmcUrl && (
                        <a
                          href={article.pmcUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#2E6B3E] dark:text-[#6EE7B7] hover:underline"
                        >
                          <span>النص الكامل (PMC)</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {article.doiUrl && (
                        <a
                          href={article.doiUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#5C4B24] dark:text-[#CBD5E1] hover:underline"
                        >
                          <span>DOI</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
