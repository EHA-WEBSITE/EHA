import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowUpLeft, Search, X} from 'lucide-react';
import {searchSiteCatalog, SiteSearchResult} from '../data/curriculumRegistry';
import {EhaBrandBadge} from './EhaBrandBadge';

interface GlobalSearchModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  allowedSections?: string[] | null;
  disabledBuiltInSections?: string[];
  initialQuery?: string;
  onClose: () => void;
  onNavigate: (result: SiteSearchResult) => void;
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
  onTrackSearch,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery(initialQuery);
      setTimeout(() => inputRef.current?.focus(), 40);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="البحث الشامل داخل موقع EHA"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-4 pt-16 sm:pt-24 backdrop-blur-xs"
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
              if (e.key === 'Enter' && query.trim()) {
                onTrackSearch?.(query.trim());
                if (results[0]) {
                  onNavigate(results[0]);
                  onClose();
                }
              }
            }}
            placeholder={
              isAdmin
                ? 'ابحث داخل الموقع: ECG، فارماكولوجي، نسائية، باطنية، جراحة، أطفال، فلاش كارد، كارتون، أو وزارة...'
                : 'ابحث داخل الموقع: ECG، فارماكولوجي، نسائية، باطنية، جراحة، أطفال، فلاش كارد، أو فيلم كارتون...'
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

        <div className="max-h-[62vh] overflow-y-auto divide-y divide-[#E5D9AD]/60 dark:divide-[#334155]">
          {results.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#6B5A32] dark:text-[#94A3B8]">
              لا توجد نتائج مطابقة لـ «{query}» — جرّب كتابة اسم مرض، دواء، قاعدة إنكليزية، نمط ECG، أو اسم قسم.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (query.trim()) {
                    onTrackSearch?.(query.trim());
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
