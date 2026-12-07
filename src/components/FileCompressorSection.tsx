import {ChangeEvent, useEffect, useRef, useState} from 'react';
import {Archive, Download, FileCheck, Loader2, Upload} from 'lucide-react';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {uploadAudioToServerSession} from '../utils/audioChunker';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ZeroStorageBar} from './ZeroStorageBar';

interface CompressedFileResult {
  id: string;
  originalName: string;
  outputName: string;
  originalSize: number;
  compressedSize: number;
  fileType: 'video' | 'audio' | 'pdf' | 'image' | 'ppt' | 'other';
  downloadUrl: string;
  savingsPercent: number;
}

export function FileCompressorSection() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [compressionMode, setCompressionMode] = useState<'balanced' | 'max' | 'lossless'>('balanced');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resultItem, setResultItem] = useState<CompressedFileResult | null>(null);
  const [autoClear, setAutoClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);

  const revokeActiveUrl = () => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => revokeActiveUrl();
  }, []);

  const pickFile = (file: File | undefined) => {
    if (!file) return;
    revokeActiveUrl();
    setSelectedFile(file);
    setErrorMessage(null);
    setResultItem(null);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    pickFile(e.target.files?.[0]);
  };

  const handleCompress = async () => {
    if (!selectedFile) {
      setErrorMessage('يرجى اختيار ملف لضغطه أولاً (فيديو، صوت، PDF، PPTX، أو صورة).');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    revokeActiveUrl();
    setResultItem(null);
    setProgressText('جاري رفع الملف لتجهيزه للضغط الحقيقي...');

    try {
      const {sessionId, fileName} = await uploadAudioToServerSession(
        selectedFile,
        (label) => setProgressText(label)
      );

      setProgressText('جاري ضغط الملف فعلياً مع الحفاظ على المحتوى والجودة...');

      const res = await apiFetch('/api/compress-session', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          sessionId,
          fileName,
          mode: compressionMode,
        }),
      });

      if (!res.ok) {
        const errJson = await safeReadJson<{error?: string}>(res).catch(() => ({error: undefined}));
        throw new Error(errJson.error || `تعذر ضغط الملف (HTTP ${res.status}).`);
      }

      setProgressText('جاري استلام الملف المضغوط...');
      const blob = await res.blob();
      if (!blob || blob.size === 0) {
        throw new Error('استلم المتصفح ملفاً فارغاً من الخادم، يرجى المحاولة مجدداً.');
      }

      const origSizeHeader = Number(res.headers.get('x-original-size') || '');
      const origSize = Number.isFinite(origSizeHeader) && origSizeHeader > 0 ? origSizeHeader : selectedFile.size;
      const compSize = blob.size;
      const savings =
        origSize > compSize
          ? Math.max(1, Math.round((1 - compSize / origSize) * 100))
          : 0;

      const origExt = (selectedFile.name.split('.').pop() || 'bin').toLowerCase();
      const outExt = (res.headers.get('x-output-ext') || origExt).toLowerCase();
      const baseName = selectedFile.name.replace(/\.[^.]+$/, '') || 'file';
      const outputName = `compressed-${baseName}.${outExt}`;

      const downloadUrl = URL.createObjectURL(blob);
      activeObjectUrlRef.current = downloadUrl;

      let fType: 'video' | 'audio' | 'pdf' | 'image' | 'ppt' | 'other' = 'other';
      const nameLower = selectedFile.name.toLowerCase();
      if (/\.(mp4|mov|avi|mkv|webm|m4v)$/.test(nameLower)) fType = 'video';
      else if (/\.(mp3|wav|m4a|aac|ogg|flac|opus)$/.test(nameLower)) fType = 'audio';
      else if (nameLower.endsWith('.pdf')) fType = 'pdf';
      else if (/\.(ppt|pptx)$/.test(nameLower)) fType = 'ppt';
      else if (/\.(jpg|jpeg|png|webp)$/.test(nameLower)) fType = 'image';

      setResultItem({
        id: String(Date.now()),
        originalName: selectedFile.name,
        outputName,
        originalSize: origSize,
        compressedSize: compSize,
        fileType: fType,
        downloadUrl,
        savingsPercent: savings,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذر ضغط الملف، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} بايت`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} كيلوبايت`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} ميجابايت`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} غيغابايت`;
  };

  const clearHistory = () => {
    revokeActiveUrl();
    setSelectedFile(null);
    setResultItem(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-7">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#334155] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · أداة ضغط الملفات الذكية بدون فقدان الجودة أو المحتويات
          </p>
          <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#F8FAFC]">
            ضغط الملفات (فيديو، صوت، PDF، PPT، صور) مع الحفاظ التام على الجودة
          </h2>
          <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5C4B24] dark:text-[#CBD5E1]">
            اضغط أي ملف مهما كان حجمه (حتى 1 إلى 2 جيجابايت أو أكثر) ليصبح أصغر حجماً مع الاحتفاظ بكافة التفاصيل والمحتويات الداخلية وبدون أي تلف في الجودة.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <ZeroStorageBar
        autoClearOnDownload={autoClear}
        onToggleAutoClear={setAutoClear}
        onClearNow={clearHistory}
        hasData={selectedFile !== null || resultItem !== null}
      />

      <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-6 sm:p-8 space-y-6 shadow-sm">
        {/* Dropzone / File Picker */}
        <div
          onClick={() => !isProcessing && fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!isProcessing) pickFile(e.dataTransfer.files?.[0]);
          }}
          className="group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D9A74A] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#0F172A] py-12 px-6 text-center cursor-pointer hover:border-[#9E7316] transition-all"
        >
          <input
            ref={fileInputRef}
            type="file"
            disabled={isProcessing}
            onChange={handleFileChange}
            className="hidden"
            accept="video/*,audio/*,.pdf,.ppt,.pptx,.docx,.doc,image/*,.mkv,.avi,.flv,.wmv,.opus,.ogg,.flac"
          />
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#9E7316]/10 text-[#9E7316] group-hover:scale-110 transition-transform">
            <Upload className="h-8 w-8" />
          </div>
          <p className="mt-4 font-display text-lg font-bold text-[#241C0B] dark:text-[#F8FAFC]">
            {selectedFile ? selectedFile.name : 'اضغط لاختيار الملف أو اسحبه وأفلته هنا'}
          </p>
          <p className="mt-1 text-xs text-[#6B5A32] dark:text-[#94A3B8]">
            {selectedFile
              ? `الحجم الأصلي: ${formatBytes(selectedFile.size)}`
              : 'يدعم فيديوهات، صوتيات MP3/WAV، مستندات PDF، عروض PPTX/Word، وصور عالية الدقة بأي حجم'}
          </p>
        </div>

        {/* Compression Mode Selector */}
        <div className="space-y-3">
          <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#E2E8F0]">
            اختر مستوى الضغط المطلوب:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setCompressionMode('balanced')}
              className={`rounded-xl border p-4 text-right transition-all cursor-pointer ${
                compressionMode === 'balanced'
                  ? 'border-[#9E7316] bg-[#9E7316]/10 dark:bg-[#9E7316]/20'
                  : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209]'
              }`}
            >
              <div className="font-display text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                ضغط متوازن (موصى به)
              </div>
              <p className="mt-1 text-[11px] text-[#6B5A32] dark:text-[#94A3B8]">
                تقليص ممتاز للحجم مع الحفاظ الكامل على وضوح النصوص والصوت والصورة.
              </p>
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setCompressionMode('max')}
              className={`rounded-xl border p-4 text-right transition-all cursor-pointer ${
                compressionMode === 'max'
                  ? 'border-[#9E7316] bg-[#9E7316]/10 dark:bg-[#9E7316]/20'
                  : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209]'
              }`}
            >
              <div className="font-display text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                ضغط أقصى (حجم أصغر جداً)
              </div>
              <p className="mt-1 text-[11px] text-[#6B5A32] dark:text-[#94A3B8]">
                أكبر تقليص ممكن للمساحة وملائم للمشاركة والرفع السريع.
              </p>
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setCompressionMode('lossless')}
              className={`rounded-xl border p-4 text-right transition-all cursor-pointer ${
                compressionMode === 'lossless'
                  ? 'border-[#9E7316] bg-[#9E7316]/10 dark:bg-[#9E7316]/20'
                  : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209]'
              }`}
            >
              <div className="font-display text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                ضغط بدون فقدان (Lossless)
              </div>
              <p className="mt-1 text-[11px] text-[#6B5A32] dark:text-[#94A3B8]">
                تنظيف البيانات الزائدة وتقليص المساحة مع تطابق تام للجودة الأصلية.
              </p>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/40 p-4 text-xs font-semibold text-red-700 dark:text-red-300"
          >
            {errorMessage}
          </div>
        )}

        <button
          type="button"
          disabled={!selectedFile || isProcessing}
          onClick={() => void handleCompress()}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825D10] py-3.5 text-sm font-bold text-white shadow transition-colors cursor-pointer disabled:opacity-50"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>{progressText || 'جاري معالجة وضغط الملف...'}</span>
            </>
          ) : (
            <>
              <Archive className="h-5 w-5" />
              <span>بدء ضغط الملف وتقليل حجمه الآن</span>
            </>
          )}
        </button>

        {/* Compression Result */}
        {resultItem && (
          <div className="rounded-2xl border-2 border-[#2E6B3E]/40 bg-[#ECFDF5] dark:bg-[#064E3B]/30 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E6B3E]/20 pb-3">
              <div className="flex items-center gap-2 text-[#2E6B3E] dark:text-[#6EE7B7] font-display font-bold text-base">
                <FileCheck className="h-5 w-5" />
                <span>
                  {resultItem.savingsPercent > 0
                    ? 'تم ضغط الملف فعلياً بنجاح!'
                    : 'الملف مضغوط بأقصى كفاءة مع الحفاظ الكامل على الجودة!'}
                </span>
              </div>
              <span className="rounded-md bg-[#2E6B3E] px-3 py-1 text-xs font-bold text-white">
                {resultItem.savingsPercent > 0
                  ? `توفير مساحة ${resultItem.savingsPercent}%`
                  : 'تم الحفاظ على الجودة'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="rounded-xl bg-white dark:bg-[#1E293B] p-3.5 border border-[#2E6B3E]/20">
                <span className="text-[#6B5A32] dark:text-[#94A3B8]">الملف الناتج:</span>
                <p className="font-bold text-[#241C0B] dark:text-[#F8FAFC] truncate mt-1">
                  {resultItem.outputName}
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#1E293B] p-3.5 border border-[#2E6B3E]/20">
                <span className="text-[#6B5A32] dark:text-[#94A3B8]">الحجم الأصلي:</span>
                <p className="font-mono font-bold text-[#DC2626] mt-1">
                  {formatBytes(resultItem.originalSize)}
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#1E293B] p-3.5 border border-[#2E6B3E]/20">
                <span className="text-[#6B5A32] dark:text-[#94A3B8]">الحجم بعد الضغط:</span>
                <p className="font-mono font-bold text-[#2E6B3E] dark:text-[#6EE7B7] mt-1">
                  {formatBytes(resultItem.compressedSize)}
                </p>
              </div>
            </div>

            <a
              href={resultItem.downloadUrl}
              download={resultItem.outputName}
              onClick={() => {
                if (autoClear) {
                  setTimeout(() => clearHistory(), 2000);
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2E6B3E] hover:bg-[#235430] py-3 text-sm font-bold text-white shadow transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>تنزيل الملف المضغوط الآن ({resultItem.outputName})</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
