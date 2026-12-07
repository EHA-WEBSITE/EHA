import {useEffect, useState} from 'react';
import {getTransparentCrestDataUrl} from '../utils/crestBrand';

const FALLBACK_CREST = '/assets/aistudio/IMG_20261130_224100_908_eeb78407.png';

let cachedResolvedCrestUrl: string | null = null;

interface EhaBrandBadgeProps {
  variant?: 'inline' | 'stacked' | 'corner';
  className?: string;
}

export function EhaBrandBadge({variant = 'inline', className = ''}: EhaBrandBadgeProps) {
  const [crestUrl, setCrestUrl] = useState<string>(cachedResolvedCrestUrl || FALLBACK_CREST);

  useEffect(() => {
    if (cachedResolvedCrestUrl) return;
    let active = true;
    getTransparentCrestDataUrl()
      .then((url) => {
        if (url) {
          cachedResolvedCrestUrl = url;
          if (active) setCrestUrl(url);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (variant === 'stacked') {
    return (
      <span className={`inline-flex flex-col items-center leading-none select-none ${className}`}>
        <span className="font-display text-sm font-bold tracking-wider text-[#8A6212] dark:text-[#FBBF24]">
          EHA
        </span>
        <img
          src={crestUrl}
          alt="شعار EHA"
          className="mt-0.5 h-8 w-auto object-contain"
        />
      </span>
    );
  }

  if (variant === 'corner') {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1.5 select-none shrink-0 ${className}`}
      >
        <div className="flex flex-col items-center leading-none">
          <span className="font-display text-xs font-bold tracking-wider text-[#8A6212] dark:text-[#FBBF24]">
            EHA
          </span>
          <img
            src={crestUrl}
            alt="شعار EHA"
            className="mt-0.5 h-7 w-auto object-contain"
          />
        </div>
      </div>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <img
        src={crestUrl}
        alt="شعار EHA"
        className="h-9 w-auto object-contain shrink-0"
      />
      <span className="font-display text-2xl font-bold tracking-wider text-[#8A6212] dark:text-[#FBBF24]">
        EHA
      </span>
    </span>
  );
}
