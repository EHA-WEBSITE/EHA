import {useMemo, useState} from 'react';
import {Copy, Check, Share2, MessageCircle, ExternalLink, AlertCircle} from 'lucide-react';

export function EhaShortLinkWidget() {
  const [copied, setCopied] = useState(false);

  const {shareUrl, isDevPreviewHost, canonicalSharedHint} = useMemo(() => {
    if (typeof window === 'undefined') {
      return {
        shareUrl: 'https://ais-pre-ov6qo6ydj4rx2tf377nmd2-701226215171.europe-west3.run.app/EHA',
        isDevPreviewHost: false,
        canonicalSharedHint: '',
      };
    }
    const origin = window.location.origin.replace(/\/+$/, '');
    const host = window.location.hostname.toLowerCase();
    const isDevHost = host.startsWith('ais-dev-');
    const sharedOriginGuess = isDevHost
      ? origin.replace('://ais-dev-', '://ais-pre-')
      : origin;
    return {
      shareUrl: `${sharedOriginGuess}/EHA`,
      isDevPreviewHost: isDevHost,
      canonicalSharedHint: `${sharedOriginGuess}/EHA`,
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // fallback
    }
  };

  const shareText = `انضم الآن إلى منصة EHA التعليمية الشاملة للأدوات الطبية والدراسة:\n${shareUrl}`;
  const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent('منصة EHA التعليمية الطبية')}`;

  return (
    <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 shadow-sm space-y-4">




      <div className="flex flex-col sm:flex-row items-center gap-2.5">
        <div
          dir="ltr"
          className="flex-1 w-full rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-4 py-3 font-mono text-xs sm:text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24] flex items-center justify-between overflow-x-auto select-all"
        >
          <span className="truncate">{shareUrl}</span>
          <span className="text-[10px] font-sans font-normal opacity-80 bg-[#E5D9AD]/30 px-2 py-0.5 rounded shrink-0 mr-2">
            رابط EHA
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825D10] px-5 py-3 text-sm font-semibold text-white transition-colors cursor-pointer shrink-0"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4" />
              <span>تم نسخ الرابط</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>نسخ رابط EHA</span>
            </>
          )}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5D9AD] dark:border-[#334155]">
        <span className="text-xs font-semibold text-[#6B5A32] dark:text-[#CBD5E1]">مشاركة عبر:</span>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#25D366]/40 bg-[#25D366]/10 px-3 py-1.5 text-xs font-semibold text-[#1B5E20] dark:text-[#4ADE80] hover:bg-[#25D366]/20 transition-colors cursor-pointer"
        >
          <MessageCircle className="h-4 w-4 text-[#25D366]" />
          <span>واتساب</span>
        </a>
        <a
          href={telegramHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0088cc]/40 bg-[#0088cc]/10 px-3 py-1.5 text-xs font-semibold text-[#01579B] dark:text-[#38BDF8] hover:bg-[#0088cc]/20 transition-colors cursor-pointer"
        >
          <Share2 className="h-4 w-4 text-[#0088cc]" />
          <span>تلغرام</span>
        </a>
        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#E2E8F0] hover:border-[#9E7316] transition-colors cursor-pointer mr-auto"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>فتح رابط EHA</span>
        </a>
      </div>
    </div>
  );
}
