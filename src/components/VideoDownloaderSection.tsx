import {useState} from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  Film,
  Globe,
  Image as ImageIcon,
  Music,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ZeroStorageBar} from './ZeroStorageBar';
import {apiFetch, safeReadJson} from '../utils/apiClient';

type DownloadMode = 'video_audio' | 'image';

interface DownloadedMediaItem {
  id: string;
  title: string;
  sourceUrl: string;
  mediaType: 'video' | 'image' | 'audio';
  downloadUrl: string;
  proxyDownloadUrl?: string;
  audioDownloadUrl?: string;
  thumbnailUrl?: string;
  fileSize?: string;
  extension?: string;
  note?: string;
}

interface YouTubeBotGuardFallback {
  title: string;
  sourceUrl: string;
  thumbnailUrl: string;
  thumbnailProxyUrl: string;
  error: string;
}

export function VideoDownloaderSection({
  onSendToVideoSummary,
}: {
  onSendToVideoSummary?: (url: string, title?: string) => void;
} = {}) {
  const [downloadMode, setDownloadMode] = useState<DownloadMode>('video_audio');
  const [urlInput, setUrlInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [downloadItems, setDownloadItems] = useState<DownloadedMediaItem[]>([]);
  const [youtubeFallback, setYoutubeFallback] = useState<YouTubeBotGuardFallback | null>(null);
  const [autoClear, setAutoClear] = useState(false);

  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadProgressText, setDownloadProgressText] = useState<string | null>(null);

  const handleFetchMedia = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setErrorMessage(
        downloadMode === 'image'
          ? 'يرجى لصق رابط الصورة أو الصفحة المحتوية على الصورة أولاً.'
          : 'يرجى لصق رابط الفيديو أو الصوت أولاً.'
      );
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setYoutubeFallback(null);

    try {
      const res = await apiFetch('/api/universal-download', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({url: trimmed, mode: downloadMode}),
      });

      const data = await safeReadJson<{
        title?: string;
        downloadUrl?: string;
        proxyDownloadUrl?: string;
        audioDownloadUrl?: string;
        thumbnailUrl?: string;
        thumbnailProxyUrl?: string;
        sourceUrl?: string;
        youtubeBotGuard?: boolean;
        mediaType?: 'video' | 'image' | 'audio';
        fileSize?: string;
        extension?: string;
        note?: string;
        error?: string;
      }>(res);

      if (!res.ok && !data.title && !data.downloadUrl && !data.proxyDownloadUrl) {
        throw new Error(
          data.error ||
            'تعذر استخراج الميديا من هذا الرابط؛ تأكد أن الرابط عام ومباشر أو غير محمي بتسجيل دخول.'
        );
      }

      const newItem: DownloadedMediaItem = {
        id: String(Date.now()),
        title: data.title || 'فيديو مستخرج — EHA',
        sourceUrl: trimmed,
        mediaType: data.mediaType || (downloadMode === 'image' ? 'image' : 'video'),
        downloadUrl: data.downloadUrl || trimmed,
        proxyDownloadUrl: data.proxyDownloadUrl,
        audioDownloadUrl: data.audioDownloadUrl,
        thumbnailUrl: data.thumbnailUrl || data.thumbnailProxyUrl,
        fileSize: data.fileSize || 'جودة كاملة',
        extension: data.extension,
        note: data.note,
      };

      setDownloadItems((prev) => [newItem, ...prev]);
      setSuccessMessage(
        data.note || 'تم فحص الرابط واستخراج ملف الفيديو والصوت بنجاح وهو جاهز للتنزيل المباشر.'
      );
      setUrlInput('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء معالجة الرابط، تأكد من صلاحية الرابط والمحاولة مجدداً.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const triggerHrefDownload = async (
    item: DownloadedMediaItem,
    href: string,
    extOverride?: string
  ) => {
    const ext =
      extOverride ||
      item.extension ||
      (item.mediaType === 'image' ? 'jpg' : item.mediaType === 'audio' ? 'mp3' : 'mp4');
    const cleanBase = item.title
      .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')
      .slice(0, 60);
    const key = `${item.id}:${ext}`;
    setDownloadingKey(key);
    setDownloadProgressText('جاري بدء التنزيل...');
    setErrorMessage(null);

    try {
      const isInternalApi = href.startsWith('/');
      const resp = isInternalApi ? await apiFetch(href) : await fetch(href);
      const ctype = (resp.headers.get('content-type') || '').toLowerCase();
      if (!resp.ok || ctype.includes('application/json')) {
        const errBody = await safeReadJson<{error?: string}>(resp).catch(() => ({error: undefined}));
        throw new Error(
          errBody.error || `تعذر تحميل الملف من الخادم (HTTP ${resp.status}).`
        );
      }

      let blob: Blob;
      const totalBytes = Number(resp.headers.get('content-length') || '0');
      if (resp.body) {
        const reader = resp.body.getReader();
        const chunks: BlobPart[] = [];
        let received = 0;
        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            const mb = (received / (1024 * 1024)).toFixed(1);
            if (totalBytes > 0) {
              const pct = Math.min(100, Math.round((received / totalBytes) * 100));
              setDownloadProgressText(`جاري التنزيل ${pct}% (${mb} MB)`);
            } else {
              setDownloadProgressText(`جاري التنزيل (${mb} MB)...`);
            }
          }
        }
        blob = new Blob(chunks, {type: ctype || 'application/octet-stream'});
      } else {
        blob = await resp.blob();
      }

      if (!blob || blob.size < 128) {
        throw new Error('الملف المستلم فارغ أو تالف، يرجى المحاولة برابط آخر.');
      }
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${cleanBase || 'EHA-Media'}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);

      if (autoClear) {
        setTimeout(() => {
          setDownloadItems((prev) => prev.filter((x) => x.id !== item.id));
        }, 2200);
      }
    } catch (dlErr) {
      setErrorMessage(
        dlErr instanceof Error
          ? dlErr.message
          : 'تعذر إكمال تنزيل الملف، حاول مرة أخرى.'
      );
    } finally {
      setDownloadingKey((curr) => (curr === key ? null : curr));
      setDownloadProgressText(null);
    }
  };

  const clearHistory = () => {
    setDownloadItems([]);
    setYoutubeFallback(null);
    setErrorMessage(null);
    setSuccessMessage('تم مسح جميع العناصر من القائمة وإفراغ الذاكرة.');
  };

  return (
    <div className="space-y-7">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#334155] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · أداة التنزيل الشاملة (فيديو وصوت مستقل عن الصور)
          </p>
          <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#F8FAFC]">
            تنزيل الفيديوهات والصوتيات أو الصور بجودة كاملة
          </h2>
          <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5C4B24] dark:text-[#CBD5E1]">
            اختر نوع التنزيل المطلوب (تنزيل الفيديو / الصوت أو تنزيل الصور بشكل منفصل). يدعم روابط TikTok (بدون علامة مائية + MP3) وVimeo وDailymotion وX/Twitter وGoogle Drive وصفحات الويب وروابط الفيديو والصوت المباشرة (MP4 · WebM · MP3).
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <ZeroStorageBar
        autoClearOnDownload={autoClear}
        onToggleAutoClear={setAutoClear}
        onClearNow={clearHistory}
        hasData={downloadItems.length > 0 || youtubeFallback !== null}
      />

      {/* Separated Mode Tabs: Video/Audio vs Images */}
      <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-6 space-y-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setDownloadMode('video_audio');
              setErrorMessage(null);
              setSuccessMessage(null);
              setYoutubeFallback(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              downloadMode === 'video_audio'
                ? 'border-[#9E7316] bg-[#9E7316] text-white'
                : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
            }`}
          >
            <Film className="h-4 w-4" />
            <span>تنزيل الفيديو / الصوت (MP4 · MP3)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDownloadMode('image');
              setErrorMessage(null);
              setSuccessMessage(null);
              setYoutubeFallback(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              downloadMode === 'image'
                ? 'border-[#2E6B3E] bg-[#2E6B3E] text-white'
                : 'border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
            }`}
          >
            <ImageIcon className="h-4 w-4" />
            <span>تنزيل الصور المستقل (PNG · JPG)</span>
          </button>
        </div>

        <div>
          <label
            htmlFor="downloader-url"
            className="block text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC] mb-2"
          >
            {downloadMode === 'image'
              ? 'أدخل رابط الصورة أو صفحة الصورة (URL):'
              : 'أدخل رابط الفيديو أو الصوت (TikTok أو Vimeo أو Dailymotion أو X أو Google Drive أو رابط MP4/MP3 مباشر):'}
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Globe className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
              <input
                id="downloader-url"
                type="url"
                dir="ltr"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleFetchMedia();
                }}
                placeholder={
                  downloadMode === 'image'
                    ? 'https://example.com/photo.jpg أو رابط منشور يحتوي على صورة'
                    : 'https://www.tiktok.com/... أو https://vimeo.com/... أو https://dai.ly/... أو رابط مباشر'
                }
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] py-3 pr-10 pl-3.5 text-sm text-[#241C0B] dark:text-[#F8FAFC] focus:border-[#9E7316] focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={isProcessing || !urlInput.trim()}
              onClick={() => void handleFetchMedia()}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer shrink-0 ${
                downloadMode === 'image'
                  ? 'bg-[#2E6B3E] hover:bg-[#235430]'
                  : 'bg-[#9E7316] hover:bg-[#825D10]'
              }`}
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>{downloadMode === 'image' ? 'جاري جلب الصورة...' : 'جاري تجهيز الفيديو...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{downloadMode === 'image' ? 'استخراج الصورة الآن' : 'استخراج الفيديو والصوت'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {youtubeFallback && (
          <div className="rounded-xl border border-[#F59E0B]/50 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/30 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3 items-start">
              <img
                src={youtubeFallback.thumbnailProxyUrl}
                alt={youtubeFallback.title}
                className="h-24 w-40 rounded-lg border border-[#E5D9AD] dark:border-[#475569] object-cover shrink-0"
              />
              <div className="flex-1 space-y-1.5">
                <h4 className="font-display text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                  {youtubeFallback.title}
                </h4>
                <p className="text-xs leading-relaxed text-[#78350F] dark:text-amber-200">
                  {youtubeFallback.error}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={downloadingKey !== null}
                onClick={() =>
                  void triggerHrefDownload(
                    {
                      id: 'yt-cover',
                      title: `${youtubeFallback.title}-Cover`,
                      sourceUrl: youtubeFallback.sourceUrl,
                      mediaType: 'image',
                      downloadUrl: youtubeFallback.thumbnailUrl,
                      proxyDownloadUrl: youtubeFallback.thumbnailProxyUrl,
                      extension: 'jpg',
                    },
                    youtubeFallback.thumbnailProxyUrl,
                    'jpg'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {downloadingKey === 'yt-cover:jpg'
                    ? 'جاري تنزيل الصورة...'
                    : 'تنزيل صورة الغلاف (JPG)'}
                </span>
              </button>
              {onSendToVideoSummary && (
                <button
                  type="button"
                  onClick={() =>
                    onSendToVideoSummary(
                      youtubeFallback.sourceUrl,
                      youtubeFallback.title
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>تلخيص هذا الفيديو مباشرة في الملخّص الآن</span>
                </button>
              )}
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs font-medium text-red-800 dark:text-red-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div className="rounded-lg border border-[#A7F3D0] dark:border-emerald-700 bg-[#ECFDF5] dark:bg-emerald-950/40 p-3 text-xs font-medium text-[#065F46] dark:text-emerald-200">
            {successMessage}
          </div>
        )}
      </div>

      {downloadItems.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-display text-xl font-bold text-[#241C0B] dark:text-[#F8FAFC]">
            الملفات المستخرجة الجاهزة للتنزيل ({downloadItems.length})
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {downloadItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316]">
                      {item.mediaType === 'image' ? (
                        <ImageIcon className="h-5 w-5" />
                      ) : item.mediaType === 'audio' ? (
                        <Music className="h-5 w-5" />
                      ) : (
                        <Film className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-display text-base font-bold text-[#241C0B] dark:text-[#F8FAFC] truncate">
                        {item.title}
                      </h4>
                      <p dir="ltr" className="mt-0.5 truncate text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                        {item.sourceUrl}
                      </p>
                      <span className="mt-1 inline-block text-[11px] font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                        {item.mediaType === 'video'
                          ? 'فيديو كامل MP4'
                          : item.mediaType === 'audio'
                          ? 'ملف صوتي MP3'
                          : 'صورة عالية الدقة'}{' '}
                        · {item.fileSize}
                      </span>
                    </div>
                  </div>

                  {item.mediaType === 'image' && item.proxyDownloadUrl && (
                    <img
                      src={item.proxyDownloadUrl}
                      alt={item.title}
                      className="max-h-48 w-full rounded-lg border border-[#E5D9AD] dark:border-[#334155] object-contain bg-black/5"
                    />
                  )}
                  {item.thumbnailUrl && item.mediaType !== 'image' && (
                    <div className="relative overflow-hidden rounded-lg border border-[#E5D9AD] dark:border-[#334155]">
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        className="max-h-40 w-full object-cover"
                      />
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">
                        معاينة الفيديو فقط — أزرار التنزيل بالأسفل
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5D9AD] dark:border-[#334155]">
                  {(() => {
                    const primaryExt =
                      item.mediaType === 'image'
                        ? item.extension || 'jpg'
                        : item.mediaType === 'audio'
                        ? 'mp3'
                        : 'mp4';
                    const isPrimaryBusy = downloadingKey === `${item.id}:${primaryExt}`;
                    const isAudioBusy = downloadingKey === `${item.id}:mp3`;
                    return (
                      <>
                        <button
                          type="button"
                          disabled={downloadingKey !== null}
                          onClick={() =>
                            void triggerHrefDownload(
                              item,
                              item.proxyDownloadUrl || item.downloadUrl,
                              primaryExt
                            )
                          }
                          className="inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] disabled:opacity-60 px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          {isPrimaryBusy ? (
                            <RefreshCw className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                          <span>
                            {isPrimaryBusy
                              ? downloadProgressText || 'جاري التنزيل...'
                              : item.mediaType === 'image'
                              ? 'تنزيل الصورة للجهاز'
                              : item.mediaType === 'audio'
                              ? 'تنزيل الصوت (MP3)'
                              : 'تنزيل الفيديو الكامل (MP4)'}
                          </span>
                        </button>

                        {item.audioDownloadUrl && (
                          <button
                            type="button"
                            disabled={downloadingKey !== null}
                            onClick={() =>
                              void triggerHrefDownload(item, item.audioDownloadUrl!, 'mp3')
                            }
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] disabled:opacity-60 px-3.5 py-2.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            {isAudioBusy ? (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Music className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {isAudioBusy
                                ? downloadProgressText || 'جاري التحميل...'
                                : 'تنزيل صوت فقط (MP3)'}
                            </span>
                          </button>
                        )}
                      </>
                    );
                  })()}

                  <a
                    href={item.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-2.5 text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#9E7316]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>المصدر</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
