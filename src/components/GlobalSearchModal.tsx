import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowUpLeft, Globe2, RefreshCw, Search, Sparkles, X} from 'lucide-react';
import {searchSiteCatalog, SiteSearchResult} from '../data/curriculumRegistry';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {EhaBrandBadge} from './EhaBrandBadge';

interface QuickPubMedHit {
  id: string;
  pmid: string | null;
  title: string;
  journal: string;
  pubDate: string;
}

interface GlobalSearchModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  allowedSections?: string[] | null;
  disabledBuiltInSections?: string[];
  initialQuery?: string;
  onClose: () => void;
  onNavigate: (result: SiteSearchResult) => void;
  onSearchPubMed?: (query: string) => void;
  onSummarizePubMed?: (query: string) => void;
  onTrackSearch?: (query: string) => void;
}

export function GlobalSearchModal({
  isOpen,
  isAdmin,
  allowedSections,
  disabledBuiltInSections = [],
  initialQuery = '',
  onClose,
  onNavigate,
  onSearchPubMed,
  onSummarizePubMed,
  onTrackSearch,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState(initialQuery);
  const [pubmedHits, setPubmedHits] = useState<QuickPubMedHit[]>([]);
  const [pubmedLoading, setPubmedLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery(initialQuery);
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setPubmedHits([]);
    }
  }, [isOpen, initialQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const canUseResearch = useMemo(() => {
    if (isAdmin) return true;
    if (disabledBuiltInSections.includes('research')) return false;
    if (!allowedSections || allowedSections.length === 0) return true;
    return allowedSections.includes('research');
  }, [isAdmin, allowedSections, disabledBuiltInSections]);

  // Live PubMed quick lookup while searching inside the site (debounced)
  useEffect(() => {
    const clean = query.trim();
    if (!isOpen || !canUseResearch || clean.length < 3) {
      setPubmedHits([]);
      setPubmedLoading(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setPubmedLoading(true);
      try {
        const res = await apiFetch(
          `/api/research/search?q=${encodeURIComponent(clean)}&limit=4`
        );
        if (!res.ok || cancelled) return;
        const data = await safeReadJson<{articles?: QuickPubMedHit[]}>(res, {});
        if (!cancelled && Array.isArray(data.articles)) {
          setPubmedHits(data.articles.slice(0, 4));
        }
      } catch {
        // ignore transient search errors in quick modal
      } finally {
        if (!cancelled) setPubmedLoading(false);
      }
    }, 480);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, isOpen, canUseResearch]);

  const results = useMemo(() => {
    const raw = searchSiteCatalog(query, isAdmin);
    if (isAdmin) return raw;
    return raw.filter((item) => {
      if (disabledBuiltInSections.includes(item.sectionId)) return false;
      if (!allowedSections || allowedSections.length === 0) return true;
      return allowedSections.includes(item.sectionId);
    });
  }, [query, isAdmin, allowedSections, disabledBuiltInSections]);

  if (!isOpen) return null;

  const trimmedQuery = query.trim();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="البحث الشامل داخل موقع EHA وأبحاث PubMed"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-4 pt-14 sm:pt-20 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#E5D9AD] dark:border-[#334155] px-4 py-3.5 bg-[#FCF8E8] dark:bg-[#0F172A]">
          <EhaBrandBadge variant="stacked" className="shrink-0" />
          <Search className="h-5 w-5 text-[#9E7316] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && trimmedQuery) {
                onTrackSearch?.(trimmedQuery);
                if (results[0]) {
                  onNavigate(results[0]);
                  onClose();
                } else if (canUseResearch && onSearchPubMed) {
                  onSearchPubMed(trimmedQuery);
                  onClose();
                }
              }
            }}
            placeholder={
              isAdmin
                ? 'ابحث في الموقع وأبحاث PubMed: ECG، فارماكولوجي، باطنية، سكري، قصور القلب، أو وزارة...'
                : 'ابحث في الموقع وأبحاث PubMed: ECG، فارماكولوجي، باطنية، سكري، قصور القلب، فلاش كارد...'
            }
            className="w-full bg-transparent text-sm sm:text-base text-[#241C0B] dark:text-[#F8FAFC] placeholder:text-[#8A7548] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-md px-2 py-1 text-xs font-medium text-[#6B5A32] hover:text-[#241C0B] dark:hover:text-white cursor-pointer"
            >
              مسح
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق البحث"
            className="rounded-lg p-1.5 text-[#6B5A32] hover:bg-[#F7F0D4] dark:hover:bg-[#334155] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Instant PubMed & Evidence-Summary Shortcuts */}
        {canUseResearch && trimmedQuery.length >= 2 && (
          <div className="border-b border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8]/70 dark:bg-[#0F172A]/60 px-4 py-3 flex flex-wrap items-center gap-2">
            {onSearchPubMed && (
              <button
                type="button"
                onClick={() => {
                  onTrackSearch?.(trimmedQuery);
                  onSearchPubMed(trimmedQuery);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <Globe2 className="h-3.5 w-3.5" />
                <span>بحث في أبحاث PubMed عن «{trimmedQuery.slice(0, 28)}»</span>
              </button>
            )}
            {onSummarizePubMed && (
              <button
                type="button"
                onClick={() => {
                  onTrackSearch?.(trimmedQuery);
                  onSummarizePubMed(trimmedQuery);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>اصنع ملخصاً من الأبحاث فوراً</span>
              </button>
            )}
          </div>
        )}

        <div className="max-h-[62vh] overflow-y-auto divide-y divide-[#E5D9AD]/60 dark:divide-[#334155]">
          {/* Live PubMed Results Section */}
          {canUseResearch && trimmedQuery.length >= 3 && (pubmedLoading || pubmedHits.length > 0) && (
            <div className="bg-[#FFFDF6] dark:bg-[#172033]">
              <div className="flex items-center justify-between px-4 py-2 text-[11px] font-bold text-[#2E6B3E] dark:text-[#6EE7B7] border-b border-[#E5D9AD]/40 dark:border-[#334155]">
                <span className="flex items-center gap-1.5">
                  <Globe2 className="h-3.5 w-3.5" />
                  <span>نتائج مباشرة من أبحاث PubMed والمجلات المحكمة</span>
                </span>
                {pubmedLoading && <RefreshCw className="h-3 w-3 animate-spin" />}
              </div>
              {pubmedHits.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => {
                    onTrackSearch?.(trimmedQuery);
                    onSearchPubMed?.(hit.pmid || trimmedQuery);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-right hover:bg-[#FCF8E8] dark:hover:bg-[#334155] border-b border-[#E5D9AD]/30 dark:border-[#334155]/60 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div dir="ltr" className="text-xs sm:text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC] truncate text-left">
                      {hit.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#6B5A32] dark:text-[#94A3B8] truncate">
                      {hit.journal} {hit.pubDate ? `· ${hit.pubDate}` : ''}{' '}
                      {hit.pmid ? `· PMID ${hit.pmid}` : ''}
                    </div>
                  </div>
                  <ArrowUpLeft className="h-4 w-4 shrink-0 text-[#2E6B3E]" />
                </button>
              ))}
            </div>
          )}

          {results.length === 0 && pubmedHits.length === 0 && !pubmedLoading ? (
            <div className="p-8 text-center text-sm text-[#6B5A32] dark:text-[#94A3B8]">
              لا توجد نتائج محلية مطابقة لـ «{query}» — استخدم أزرار PubMed بالأعلى للبحث في الأبحاث العالمية أو تلخيصها فوراً.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (trimmedQuery) {
                    onTrackSearch?.(trimmedQuery);
                  }
                  onNavigate(item);
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-right transition-colors hover:bg-[#FCF8E8] dark:hover:bg-[#334155] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                    {item.groupLabel}
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold text-[#241C0B] dark:text-[#F8FAFC] truncate">
                    {item.title}
                  </div>
                  <div className="mt-0.5 text-xs text-[#6B5A32] dark:text-[#94A3B8] truncate">
                    {item.subtitle}
                  </div>
                </div>
                <ArrowUpLeft className="h-4 w-4 shrink-0 text-[#9E7316]" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
