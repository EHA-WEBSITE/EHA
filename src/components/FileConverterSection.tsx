import {useEffect, useMemo, useRef, useState} from 'react';
import JSZip from 'jszip';
import {jsPDF} from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import {
  ArrowLeftRight,
  CheckCircle2,
  Download,
  FileAudio,
  FileImage,
  FileSpreadsheet,
  FileText,
  Film,
  Globe,
  ImagePlus,
  Languages,
  Presentation,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {
  getTransparentCrestDataUrl,
  isExportBrandingAllowedToHide,
  isExportBrandingHidden,
  subscribeExportBranding,
} from '../utils/crestBrand';
import {uploadAudioToServerSession} from '../utils/audioChunker';
import {extractTextFromLargeFile} from '../utils/fileExtractor';
import {
  detectTextDirection,
  exportMedicalPdf,
  exportMedicalPptx,
  exportTypedDocumentDocx,
  exportTypedDocumentPdf,
  exportTypedDocumentPng,
  exportVisualReplicaSlidesPdf,
  exportVisualReplicaSlidesPptx,
  MedicalSummaryData,
  TypedBlock,
  TypedDocumentData,
  VisualReplicaDeck,
  VisualReplicaSlide,
} from '../utils/documentExporters';
import {EhaBrandBadge} from './EhaBrandBadge';

type FileCategory = 'audio' | 'video' | 'image' | 'pdf' | 'docx' | 'pptx' | 'text';

interface TargetFormatOption {
  id: string;
  label: string;
  group: 'صوت' | 'فيديو' | 'صورة' | 'مستندات';
  desc: string;
}

const ALL_TARGETS: TargetFormatOption[] = [
  // Audio
  {id: 'mp3', label: 'MP3', group: 'صوت', desc: 'صوت قياسي متوافق مع كل الأجهزة'},
  {id: 'wav', label: 'WAV', group: 'صوت', desc: 'صوت عالي الجودة غير مضغوط'},
  {id: 'm4a', label: 'M4A', group: 'صوت', desc: 'صوت AAC متوافق مع آيفون وآيباد'},
  {id: 'aac', label: 'AAC', group: 'صوت', desc: 'ضغط صوتي حديث'},
  {id: 'ogg', label: 'OGG', group: 'صوت', desc: 'صوت ويب مفتوح'},
  {id: 'flac', label: 'FLAC', group: 'صوت', desc: 'جودة أصلية بدون فقدان'},
  // Video
  {id: 'mp4', label: 'MP4', group: 'فيديو', desc: 'فيديو H.264 متوافق عالمياً'},
  {id: 'webm', label: 'WEBM', group: 'فيديو', desc: 'فيديو خفيف للويب'},
  {id: 'mov', label: 'MOV', group: 'فيديو', desc: 'صيغة Apple QuickTime'},
  {id: 'mkv', label: 'MKV', group: 'فيديو', desc: 'حاوية فيديو عالية الجودة'},
  {id: 'gif', label: 'GIF', group: 'فيديو', desc: 'صورة متحركة بدون صوت'},
  // Image
  {id: 'png', label: 'PNG', group: 'صورة', desc: 'صورة واضحة بخلفية كاملة'},
  {id: 'jpg', label: 'JPG', group: 'صورة', desc: 'صورة خفيفة الحجم'},
  {id: 'webp', label: 'WEBP', group: 'صورة', desc: 'صورة ويب حديثة عالية الضغط'},
  // Documents
  {id: 'pdf', label: 'PDF', group: 'مستندات', desc: 'مستند PDF محكم التنسيق'},
  {id: 'docx', label: 'Word (DOCX)', group: 'مستندات', desc: 'مستند مايكروسوفت وورد قابل للتعديل'},
  {id: 'pptx', label: 'PowerPoint (PPTX)', group: 'مستندات', desc: 'عرض شرائح بوربوينت'},
  {id: 'txt', label: 'TXT', group: 'مستندات', desc: 'ملف نصي خالص UTF-8'},
  {id: 'html', label: 'HTML', group: 'مستندات', desc: 'صفحة ويب منسقة قابلة للطباعة'},
  {id: 'csv', label: 'CSV', group: 'مستندات', desc: 'جدول بيانات متوافق مع Excel'},
  {id: 'json', label: 'JSON', group: 'مستندات', desc: 'بيانات مهيكلة للمطورين'},
];

const CATEGORY_TARGETS: Record<FileCategory, string[]> = {
  audio: ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'],
  video: ['pptx', 'pdf', 'mp4', 'webm', 'mov', 'mkv', 'gif', 'mp3', 'wav', 'm4a', 'png', 'jpg'],
  image: ['png', 'jpg', 'webp', 'pdf', 'gif', 'mp4'],
  pdf: ['docx', 'pptx', 'txt', 'html', 'png', 'jpg', 'pdf'],
  docx: ['pdf', 'pptx', 'txt', 'html', 'png'],
  pptx: ['pdf', 'docx', 'txt', 'html', 'png'],
  text: ['pdf', 'docx', 'pptx', 'txt', 'html', 'csv', 'json', 'png'],
};

const CATEGORY_LABELS: Record<FileCategory, string> = {
  audio: 'ملف صوتي',
  video: 'ملف فيديو',
  image: 'صورة',
  pdf: 'مستند PDF',
  docx: 'مستند Word',
  pptx: 'عرض PowerPoint',
  text: 'ملف نصي / بيانات',
};

function detectSourceFormat(file: File): {ext: string; category: FileCategory} | null {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'opus', 'amr', 'wma'].includes(ext)) {
    return {ext: ext === 'opus' ? 'ogg' : ext, category: 'audio'};
  }
  if (['mp4', 'webm', 'mov', 'mkv', 'gif', 'avi', 'm4v', '3gp'].includes(ext)) {
    return {ext, category: 'video'};
  }
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    return {ext: ext === 'jpeg' ? 'jpg' : ext, category: 'image'};
  }
  if (ext === 'pdf') return {ext: 'pdf', category: 'pdf'};
  if (ext === 'docx') return {ext: 'docx', category: 'docx'};
  if (ext === 'pptx') return {ext: 'pptx', category: 'pptx'};
  if (['txt', 'md', 'html', 'htm', 'csv', 'json'].includes(ext)) {
    return {ext: ext === 'htm' ? 'html' : ext, category: 'text'};
  }
  if (file.type.startsWith('audio/')) return {ext: 'mp3', category: 'audio'};
  if (file.type.startsWith('video/')) return {ext: 'mp4', category: 'video'};
  if (file.type.startsWith('image/')) return {ext: 'png', category: 'image'};
  return null;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      resolve(res.replace(/^data:[^;]+;base64,/, ''));
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف من الجهاز.'));
    reader.readAsDataURL(file);
  });
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function extractDocxParagraphs(file: File): Promise<string[]> {
  const zip = await JSZip.loadAsync(file);
  const xmlFile = zip.files['word/document.xml'];
  if (!xmlFile) throw new Error('ملف Word غير صالح أو تالف.');
  const xmlStr = await xmlFile.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
  const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
  const lines = paragraphs
    .map((p) =>
      Array.from(p.getElementsByTagName('w:t'))
        .map((t) => t.textContent || '')
        .join('')
        .trim()
    )
    .filter(Boolean);
  return lines;
}

async function extractReadableText(file: File, ext: string): Promise<string> {
  if (ext === 'docx') {
    const lines = await extractDocxParagraphs(file);
    return lines.join('\n\n');
  }
  if (ext === 'pdf' || ext === 'pptx' || ext === 'txt' || ext === 'md') {
    const res = await extractTextFromLargeFile(file);
    return res.text;
  }
  const raw = await file.text();
  if (ext === 'html') {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    return (doc.body?.textContent || raw).replace(/\n{3,}/g, '\n\n').trim();
  }
  return raw.trim();
}

function buildTypedDoc(title: string, rawText: string): TypedDocumentData {
  const dir = detectTextDirection(rawText);
  const lines = rawText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const blocks: TypedBlock[] = lines.map((line, i) => {
    if (i === 0 && line.length < 90) return {type: 'heading', text: line};
    if (/^(\[صفحة|\[شريحة|#{1,3}\s)/.test(line)) {
      return {type: 'heading', text: line.replace(/^#{1,3}\s*/, '')};
    }
    if (/^[•\-*]\s+/.test(line)) {
      return {type: 'bullet', text: line.replace(/^[•\-*]\s+/, '')};
    }
    return {type: 'paragraph', text: line};
  });
  return {
    title,
    subtitle: 'تم التحويل عبر محوّل الصيغ الشامل · EHA',
    direction: dir,
    blocks: blocks.length > 0 ? blocks : [{type: 'paragraph', text: rawText}],
    plainText: rawText,
  };
}

export interface FileConverterSectionProps {
  initialMode?: 'all' | 'video-to-slides';
  standaloneVideoSlides?: boolean;
}

export function FileConverterSection({
  initialMode = 'all',
  standaloneVideoSlides = false,
}: FileConverterSectionProps = {}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const customPhotoInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [sourceVideoUrl, setSourceVideoUrl] = useState<string | null>(null);
  const [videoSlideMode, setVideoSlideMode] = useState<'slides' | 'ai_summary'>('slides');
  const [speechLanguage, setSpeechLanguage] = useState<'ar' | 'en' | 'mixed'>('mixed');
  const [canHideEhaBranding, setCanHideEhaBranding] = useState<boolean>(() =>
    isExportBrandingAllowedToHide()
  );
  const [includeEhaBranding, setIncludeEhaBranding] = useState<boolean>(
    () => !isExportBrandingHidden()
  );
  const [customPhotoDataUrl, setCustomPhotoDataUrl] = useState<string>('');

  useEffect(() => {
    const syncBranding = () => {
      const allowed = isExportBrandingAllowedToHide();
      setCanHideEhaBranding(allowed);
      if (!allowed) {
        setIncludeEhaBranding(true);
      } else {
        setIncludeEhaBranding(!isExportBrandingHidden());
      }
    };
    syncBranding();
    return subscribeExportBranding(syncBranding);
  }, []);
  const [sourceInfo, setSourceInfo] = useState<{ext: string; category: FileCategory} | null>(
    () => (initialMode === 'video-to-slides' ? {ext: 'mp4', category: 'video'} : null)
  );
  const [targetFormat, setTargetFormat] = useState<string>(() =>
    initialMode === 'video-to-slides' ? 'pptx' : ''
  );
  const [isConverting, setIsConverting] = useState(false);
  const [progressMsg, setProgressMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const availableTargets = useMemo(() => {
    if (!sourceInfo) return [];
    const allowedIds =
      sourceVideoUrl || standaloneVideoSlides
        ? ['pptx', 'pdf']
        : CATEGORY_TARGETS[sourceInfo.category] || [];
    return ALL_TARGETS.filter(
      (opt) =>
        allowedIds.includes(opt.id) &&
        (sourceVideoUrl || standaloneVideoSlides
          ? true
          : !(opt.id === sourceInfo.ext && sourceInfo.ext !== 'pdf'))
    );
  }, [sourceInfo, sourceVideoUrl, standaloneVideoSlides]);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setProgressMsg(null);
    setSourceVideoUrl(null);

    const detected = detectSourceFormat(file);
    if (!detected) {
      setErrorMsg(
        'صيغة الملف غير مدعومة حالياً. الصيغ المدعومة: MP3, WAV, M4A, AAC, OGG, FLAC, MP4, WEBM, MOV, MKV, GIF, PNG, JPG, WEBP, PDF, DOCX, PPTX, TXT, HTML, CSV, JSON.'
      );
      setSelectedFile(null);
      if (!standaloneVideoSlides) setSourceInfo(null);
      return;
    }

    if (standaloneVideoSlides && detected.category !== 'video') {
      setErrorMsg('في هذه الأداة يرجى رفع ملف فيديو (MP4, MOV, MKV, WEBM...) أو وضع رابط الفيديو.');
      return;
    }

    setSelectedFile(file);
    setSourceInfo(detected);
    if (standaloneVideoSlides) {
      setTargetFormat((prev) => (prev === 'pdf' ? 'pdf' : 'pptx'));
    } else {
      const allowed = CATEGORY_TARGETS[detected.category].filter(
        (id) => !(id === detected.ext && detected.ext !== 'pdf')
      );
      setTargetFormat(allowed[0] || 'pdf');
    }
  };

  const handleSelectVideoUrl = () => {
    const trimmed = videoUrlInput.trim();
    if (!trimmed) {
      setErrorMsg('يرجى لصق رابط فيديو يوتيوب أو رابط فيديو مباشر أولاً.');
      return;
    }
    try {
      const u = new URL(trimmed);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') {
        throw new Error('bad_protocol');
      }
    } catch {
      setErrorMsg('يرجى إدخال رابط يبدأ بـ https:// أو http:// بشكل صحيح.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setProgressMsg(null);
    setSelectedFile(null);
    setSourceVideoUrl(trimmed);
    setSourceInfo({ext: 'mp4', category: 'video'});
    setTargetFormat('pptx');
  };

  const handleConvert = async () => {
    if ((!selectedFile && !sourceVideoUrl) || !sourceInfo || !targetFormat) return;
    setIsConverting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setProgressMsg('جاري تجهيز الفيديو واستخراج البيانات...');

    const baseName =
      selectedFile?.name.replace(/\.[^.]+$/, '') || 'lecture-slides';

    try {
      const {ext, category} = sourceInfo;

      // 0. Video Lecture -> PPTX / PDF Slides (from uploaded video OR YouTube/video URL)
      if (category === 'video' && (targetFormat === 'pptx' || targetFormat === 'pdf')) {
        let sessionId = '';
        let fileName = selectedFile?.name || 'lecture-video.mp4';

        if (selectedFile) {
          const uploaded = await uploadAudioToServerSession(selectedFile, (label) =>
            setProgressMsg(label)
          );
          sessionId = uploaded.sessionId;
          fileName = uploaded.fileName;
          setProgressMsg(
            videoSlideMode === 'ai_summary'
              ? 'اكتمل الرفع؛ جاري تلخيص المحاضرة وتنسيق الشرائح...'
              : 'اكتمل الرفع؛ جاري التقاط شرائح البوربوينت من الفيديو...'
          );
        } else {
          setProgressMsg(
            videoSlideMode === 'ai_summary'
              ? 'جاري تحليل رابط الفيديو وإعداد شرائح العرض...'
              : 'جاري جلب الفيديو واستخراج شرائح العرض منه...'
          );
        }

        const effectiveIncludeEhaBranding = canHideEhaBranding ? includeEhaBranding : true;
        const ehaLogoDataUrl = effectiveIncludeEhaBranding
          ? await getTransparentCrestDataUrl().catch(() => '')
          : '';

        const res = await apiFetch('/api/video-to-slides', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            sessionId: sessionId || undefined,
            fileName: sessionId ? fileName : undefined,
            videoUrl: sourceVideoUrl || undefined,
            targetFormat,
            extractionMode: videoSlideMode,
            speechLanguage,
            includeEhaBranding: effectiveIncludeEhaBranding,
            ehaLogoDataUrl: ehaLogoDataUrl || undefined,
            customPhotoDataUrl: customPhotoDataUrl || undefined,
          }),
        });

        const ctype = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok) {
          const errJson = await safeReadJson<{error?: string}>(res, {});
          throw new Error(errJson.error || 'تعذر تحويل الفيديو إلى ملف شرائح.');
        }

        if (ctype.includes('application/json')) {
          const data = await safeReadJson<{
            kind?: string;
            slideCount?: number;
            deckTitle?: string;
            aspectRatio?: string;
            slides?: VisualReplicaSlide[];
            summary?: MedicalSummaryData;
            error?: string;
          }>(res, {});

          if (data.kind === 'visual_replica_slides' && Array.isArray(data.slides) && data.slides.length > 0) {
            const deck: VisualReplicaDeck = {
              deckTitle: data.deckTitle || baseName,
              aspectRatio: data.aspectRatio === '4:3' ? '4:3' : '16:9',
              slides: data.slides,
              branding:
                effectiveIncludeEhaBranding || customPhotoDataUrl
                  ? {
                      includeEhaLogo: effectiveIncludeEhaBranding,
                      ehaLogoDataUrl: ehaLogoDataUrl || undefined,
                      customPhotoDataUrl: customPhotoDataUrl || undefined,
                    }
                  : undefined,
            };
            setProgressMsg(`جاري إنشاء وتنزيل شرائح ${targetFormat.toUpperCase()} بنفس الألوان والنصوص...`);
            if (targetFormat === 'pptx') {
              await exportVisualReplicaSlidesPptx(deck);
            } else {
              await exportVisualReplicaSlidesPdf(deck);
            }
            setSuccessMsg(
              `تم استخراج ${data.slides.length} شريحة من رابط يوتيوب بنفس الألوان والنصوص الحرفية المعروضة داخل الفيديو وتحميل ملف ${targetFormat.toUpperCase()} بنجاح.`
            );
            return;
          }

          if (!data.summary) {
            throw new Error(data.error || 'تعذر تجهيز بيانات الشرائح من الفيديو.');
          }
          setProgressMsg(`جاري إنشاء وتنزيل ملف ${targetFormat.toUpperCase()}...`);
          if (targetFormat === 'pptx') {
            await exportMedicalPptx(data.summary, data.summary.direction);
          } else {
            await exportMedicalPdf(data.summary, data.summary.direction);
          }
          setSuccessMsg(
            `تم تحويل الفيديو إلى عرض ${targetFormat.toUpperCase()} (${data.slideCount || data.summary.slides?.length || 0} شريحة) وتنزيله بنجاح.`
          );
          return;
        }

        setProgressMsg(`جاري تنزيل ملف ${targetFormat.toUpperCase()}...`);
        const blob = await res.blob();
        const slideCount = Number(res.headers.get('x-slide-count') || '0');
        triggerBlobDownload(blob, `${baseName}-slides.${targetFormat}`);
        setSuccessMsg(
          slideCount > 0
            ? `تم استخراج ${slideCount} شريحة من الفيديو وتحويلها إلى ${targetFormat.toUpperCase()} وتنزيل الملف بنجاح.`
            : `تم تحويل الفيديو إلى ${targetFormat.toUpperCase()} وتنزيل الملف بنجاح.`
        );
        return;
      }

      if (!selectedFile) {
        throw new Error('يرجى رفع الملف لتحويله إلى هذه الصيغة.');
      }

      // 1. Server conversion for Audio, Video, Image->Image/GIF/MP4, PDF->Image/PDF
      const isServerAudioVideo = category === 'audio' || category === 'video';
      const isServerImageMedia =
        category === 'image' && ['png', 'jpg', 'webp', 'gif', 'mp4'].includes(targetFormat);
      const isServerPdfImageOrCompress =
        category === 'pdf' && ['png', 'jpg', 'pdf'].includes(targetFormat);

      if (isServerAudioVideo || isServerImageMedia || isServerPdfImageOrCompress) {
        let res: Response;
        if (selectedFile.size <= 12 * 1024 * 1024) {
          setProgressMsg('جاري تحويل الصيغة على الخادم بدقة عالية...');
          const b64 = await fileToBase64(selectedFile);
          res = await apiFetch('/api/convert-file', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              fileBase64: b64,
              fileName: selectedFile.name,
              sourceFormat: ext,
              targetFormat,
            }),
          });
        } else {
          const {sessionId, fileName} = await uploadAudioToServerSession(
            selectedFile,
            (label) => setProgressMsg(label)
          );
          setProgressMsg('اكتمل الرفع، جاري تحويل الملف بالحجم الكامل على الخادم...');
          res = await apiFetch('/api/convert-file-session', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              sessionId,
              fileName,
              sourceFormat: ext,
              targetFormat,
            }),
          });
        }
        if (!res.ok) {
          const errJson = await safeReadJson<{error?: string}>(res).catch(() => ({error: undefined}));
          throw new Error(errJson.error || 'تعذر تحويل الملف.');
        }
        setProgressMsg('جاري تنزيل الملف المحوّل...');
        const blob = await res.blob();
        const headerExt = (res.headers.get('x-output-ext') || '').trim().toLowerCase();
        const isZip = headerExt === 'zip' || res.headers.get('content-type')?.includes('zip');
        const downloadExt = isZip
          ? 'zip'
          : headerExt
          ? headerExt
          : targetFormat === 'pdf' && ext === 'pdf'
          ? 'optimized.pdf'
          : targetFormat;
        triggerBlobDownload(blob, `${baseName}.${downloadExt}`);
        setSuccessMsg(`تم التحويل إلى ${targetFormat.toUpperCase()} وتنزيل الملف بنجاح.`);
        return;
      }

      // 2. Image -> PDF (Client jsPDF)
      if (category === 'image' && targetFormat === 'pdf') {
        setProgressMsg('جاري تحويل الصورة إلى مستند PDF...');
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ''));
          r.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
          r.readAsDataURL(selectedFile);
        });
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('تعذر تحميل الصورة.'));
          el.src = dataUrl;
        });
        const orientation = img.width >= img.height ? 'l' : 'p';
        const pdf = new jsPDF({
          orientation,
          unit: 'px',
          format: [Math.max(200, img.width), Math.max(200, img.height)],
        });
        pdf.addImage(
          dataUrl,
          ext === 'png' ? 'PNG' : 'JPEG',
          0,
          0,
          img.width,
          img.height
        );
        pdf.save(`${baseName}.pdf`);
        setSuccessMsg('تم تحويل الصورة إلى ملف PDF وتنزيلها بنجاح.');
        return;
      }

      // 3. Document Conversions (PDF, DOCX, PPTX, TXT, HTML, CSV, JSON)
      setProgressMsg('جاري استخراج المحتوى وتنسيق المستند بالصيغة الجديدة...');
      const textContent = await extractReadableText(selectedFile, ext);
      if (!textContent) {
        throw new Error('لم يُعثر على محتوى نصي مقروء داخل الملف.');
      }

      if (targetFormat === 'txt') {
        const blob = new Blob([textContent], {type: 'text/plain;charset=utf-8'});
        triggerBlobDownload(blob, `${baseName}.txt`);
        setSuccessMsg('تم التحويل وتنزيل ملف TXT بنجاح.');
        return;
      }

      if (targetFormat === 'html') {
        const dir = detectTextDirection(textContent);
        const escaped = textContent
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        const paragraphsHtml = escaped
          .split(/\n{2,}/)
          .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
          .join('\n');
        const htmlDoc = `<!doctype html><html lang="${dir === 'rtl' ? 'ar' : 'en'}" dir="${dir}"><head><meta charset="utf-8"/><title>${baseName}</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:820px;margin:40px auto;padding:0 20px;line-height:1.8;color:#1E293B;background:#FFFDF6;}h1{color:#7D5A0E;border-bottom:2px solid #E5D9AD;padding-bottom:10px;}</style></head><body><h1>${baseName}</h1>${paragraphsHtml}</body></html>`;
        const blob = new Blob([htmlDoc], {type: 'text/html;charset=utf-8'});
        triggerBlobDownload(blob, `${baseName}.html`);
        setSuccessMsg('تم التحويل وتنزيل صفحة HTML بنجاح.');
        return;
      }

      if (targetFormat === 'csv') {
        const rows = textContent
          .split(/\n+/)
          .filter(Boolean)
          .map((line, i) => `${i + 1},"${line.replace(/"/g, '""')}"`);
        const csvStr = `\uFEFF#,"Content"\n${rows.join('\n')}`;
        const blob = new Blob([csvStr], {type: 'text/csv;charset=utf-8'});
        triggerBlobDownload(blob, `${baseName}.csv`);
        setSuccessMsg('تم التحويل وتنزيل ملف CSV بنجاح.');
        return;
      }

      if (targetFormat === 'json') {
        let jsonOut: string;
        if (ext === 'csv') {
          const lines = textContent.split(/\r?\n/).filter(Boolean);
          const headers = (lines[0] || '').split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
          const items = lines.slice(1).map((row) => {
            const cols = row.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
            const obj: Record<string, string> = {};
            headers.forEach((h, idx) => {
              obj[h || `col_${idx + 1}`] = cols[idx] || '';
            });
            return obj;
          });
          jsonOut = JSON.stringify(items, null, 2);
        } else {
          const lines = textContent.split(/\n+/).filter(Boolean);
          jsonOut = JSON.stringify({title: baseName, paragraphs: lines}, null, 2);
        }
        const blob = new Blob([jsonOut], {type: 'application/json;charset=utf-8'});
        triggerBlobDownload(blob, `${baseName}.json`);
        setSuccessMsg('تم التحويل وتنزيل ملف JSON بنجاح.');
        return;
      }

      if (targetFormat === 'pptx') {
        const dir = detectTextDirection(textContent);
        const pptx = new PptxGenJS();
        pptx.layout = 'LAYOUT_WIDE';
        pptx.rtlMode = dir === 'rtl';

        const chunks = textContent
          .split(/\n{2,}/)
          .map((c) => c.trim())
          .filter(Boolean);
        const grouped: string[][] = [];
        for (let i = 0; i < chunks.length; i += 4) {
          grouped.push(chunks.slice(i, i + 4));
        }
        if (grouped.length === 0) grouped.push([textContent]);

        grouped.slice(0, 40).forEach((group, sIdx) => {
          const slide = pptx.addSlide();
          slide.background = {color: 'FCF8E8'};
          slide.addText(`${baseName} — (${sIdx + 1}/${Math.min(40, grouped.length)})`, {
            x: 0.6,
            y: 0.4,
            w: 12.1,
            h: 0.6,
            fontSize: 22,
            bold: true,
            color: '7D5A0E',
            align: dir === 'rtl' ? 'right' : 'left',
            rtlMode: dir === 'rtl',
          });
          slide.addText(group.join('\n\n'), {
            x: 0.6,
            y: 1.2,
            w: 12.1,
            h: 5.7,
            fontSize: 15,
            color: '241C0B',
            valign: 'top',
            align: dir === 'rtl' ? 'right' : 'left',
            rtlMode: dir === 'rtl',
          });
        });
        await pptx.writeFile({fileName: `${baseName}.pptx`});
        setSuccessMsg('تم تحويل المستند إلى عرض PowerPoint (PPTX) وتنزيله.');
        return;
      }

      const typedDoc = buildTypedDoc(baseName, textContent);
      if (targetFormat === 'docx') {
        await exportTypedDocumentDocx(typedDoc);
        setSuccessMsg('تم تحويل المستند إلى ملف Word (DOCX) وتنزيله.');
        return;
      }
      if (targetFormat === 'pdf') {
        await exportTypedDocumentPdf(typedDoc);
        setSuccessMsg('تم تحويل المستند إلى ملف PDF وتنزيله.');
        return;
      }
      if (targetFormat === 'png') {
        await exportTypedDocumentPng(typedDoc);
        setSuccessMsg('تم تحويل المستند إلى صورة PNG وتنزيله.');
        return;
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحويل الملف.');
    } finally {
      setIsConverting(false);
      setProgressMsg(null);
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            {standaloneVideoSlides
              ? 'EHA · استخراج شرائح المحاضرات من الفيديو ١٠٠٪ مطابقة للأصل · PowerPoint / PDF'
              : 'EHA · المحوّل الشامل لصيغ الملفات · صوت وفيديو وصور ومستندات'}
          </p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            {standaloneVideoSlides ? 'تحويل الفيديو إلى سلايدات (PPT / PDF)' : 'تحويل صيغ الملفات'}
          </h1>
          <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5C4B24] dark:text-[#D4C59A]">
            {standaloneVideoSlides
              ? 'ارفع فيديو المحاضرة أو الصق رابط يوتيوب لاستخراج الشرائح بالضبط كما هي بدون تغيير مع خيار إضافة شعار EHA والصورة، أو تحويل الشرح الصوتي إلى شرائح مكتوبة بالعربية أو الإنجليزية أو مكس.'
              : 'حوّل ملفات الصوت (MP3, WAV, M4A, AAC, OGG, FLAC)، والفيديو (MP4, WEBM, MOV, MKV, GIF → PPTX/PDF)، والصور (PNG, JPG, WEBP)، والمستندات (PDF, Word, PowerPoint, TXT, HTML, CSV, JSON) بضغطة واحدة.'}
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Upload Zone */}
        <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            ١. اختر الملف المراد تحويله
          </h2>

          <input
            ref={fileInputRef}
            type="file"
            accept={
              standaloneVideoSlides
                ? '.mp4,.webm,.mov,.mkv,.avi,.m4v,.3gp,video/*'
                : '.mp3,.wav,.m4a,.aac,.ogg,.flac,.opus,.amr,.wma,.mp4,.webm,.mov,.mkv,.avi,.m4v,.3gp,.gif,.png,.jpg,.jpeg,.webp,.pdf,.docx,.pptx,.txt,.md,.html,.csv,.json,audio/*,video/*,image/*'
            }
            onChange={(e) => handleFilePick(e.target.files?.[0])}
            className="hidden"
          />

          <button
            type="button"
            disabled={isConverting}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFilePick(e.dataTransfer.files?.[0]);
            }}
            className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#C7AC68] dark:border-[#6B5A32] bg-[#FCF8E8] dark:bg-[#161209] px-5 py-10 text-center transition-colors hover:border-[#9E7316] disabled:opacity-50 cursor-pointer"
          >
            <UploadCloud className="h-10 w-10 text-[#9E7316]" />
            <span className="mt-3 text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              اضغط لاختيار ملف أو اسحبه وأفلته هنا
            </span>
            <span className="mt-1.5 text-xs text-[#6B5A32] dark:text-[#C5B488] leading-relaxed">
              صوت · فيديو · صور · PDF · Word · PowerPoint · TXT · CSV · JSON
            </span>
          </button>

          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3.5 space-y-2.5">
            <label
              htmlFor="converter-video-url"
              className="flex items-center gap-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>أو الصق رابط فيديو محاضرة (YouTube أو رابط مباشر) لتحويله إلى PPTX أو PDF:</span>
            </label>
            <div className="flex gap-2">
              <input
                id="converter-video-url"
                type="url"
                dir="ltr"
                disabled={isConverting}
                value={videoUrlInput}
                onChange={(e) => setVideoUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSelectVideoUrl();
                }}
                placeholder="https://www.youtube.com/watch?v=..."
                className="flex-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-white dark:bg-[#0F172A] px-3 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
              />
              <button
                type="button"
                disabled={isConverting || !videoUrlInput.trim()}
                onClick={handleSelectVideoUrl}
                className="rounded-lg bg-[#9E7316] hover:bg-[#825D10] disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white cursor-pointer shrink-0"
              >
                اعتماد الرابط
              </button>
            </div>
          </div>

          {sourceVideoUrl && sourceInfo && (
            <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-xs sm:text-sm text-[#065F46] dark:text-[#6EE7B7] truncate" dir="ltr">
                  {sourceVideoUrl}
                </span>
                <span className="rounded-md bg-[#2E6B3E] px-2 py-0.5 font-mono text-[11px] font-bold text-white uppercase shrink-0">
                  VIDEO URL
                </span>
              </div>
              <div className="text-xs text-[#2E6B3E] dark:text-[#A7F3D0]">
                جاهز لاستخراج شرائح المحاضرة وتحويلها إلى PowerPoint (PPTX) أو PDF
              </div>
            </div>
          )}

          {selectedFile && sourceInfo && (
            <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm text-[#065F46] dark:text-[#6EE7B7] truncate">
                  {selectedFile.name}
                </span>
                <span className="rounded-md bg-[#2E6B3E] px-2 py-0.5 font-mono text-[11px] font-bold text-white uppercase shrink-0">
                  {sourceInfo.ext}
                </span>
              </div>
              <div className="text-xs text-[#2E6B3E] dark:text-[#A7F3D0] tabular-nums">
                النوع: {CATEGORY_LABELS[sourceInfo.category]} · الحجم:{' '}
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 text-xs text-[#5C4B24] dark:text-[#D4C59A]">
            <div className="rounded-lg border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-2.5 flex items-center gap-2">
              <FileAudio className="h-4 w-4 text-[#9E7316] shrink-0" />
              <span>صوت: MP3, WAV, M4A, AAC, OGG, FLAC</span>
            </div>
            <div className="rounded-lg border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-2.5 flex items-center gap-2">
              <Film className="h-4 w-4 text-[#9E7316] shrink-0" />
              <span>فيديو: MP4, MOV, MKV → PPTX / PDF / MP3</span>
            </div>
            <div className="rounded-lg border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-2.5 flex items-center gap-2">
              <FileImage className="h-4 w-4 text-[#9E7316] shrink-0" />
              <span>صور: PNG, JPG, WEBP إلى PDF</span>
            </div>
            <div className="rounded-lg border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-2.5 flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[#9E7316] shrink-0" />
              <span>مستندات: PDF, Word, PPTX, TXT</span>
            </div>
          </div>
        </div>

        {/* Target Formats & Convert Action */}
        <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
            <h2 className="font-display text-lg font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              ٢. اختر الصيغة الجديدة المطلوبة
            </h2>
            {sourceInfo && (
              <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#9E7316] uppercase">
                <span>{sourceInfo.ext}</span>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>{targetFormat}</span>
              </span>
            )}
          </div>

          {!sourceInfo ? (
            <div className="py-12 text-center space-y-2">
              <FileText className="mx-auto h-10 w-10 text-[#9E7316]/60" />
              <p className="text-sm font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                ارفع أي ملف في اليمين وستظهر هنا تلقائياً جميع الصيغ المتاحة للتحويل إليه.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {availableTargets.map((opt) => {
                  const active = targetFormat === opt.id;
                  const displayLabel =
                    sourceInfo.ext === 'pdf' && opt.id === 'pdf'
                      ? 'ضغط وتخفيف حجم PDF'
                      : opt.label;
                  const displayDesc =
                    sourceInfo.category === 'video' && opt.id === 'pptx'
                      ? 'استخراج شرائح المحاضرة كملف PowerPoint'
                      : sourceInfo.category === 'video' && opt.id === 'pdf'
                      ? 'استخراج شرائح المحاضرة كملف PDF مرتب'
                      : opt.desc;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTargetFormat(opt.id)}
                      className={`rounded-xl border p-3 text-right transition-colors cursor-pointer ${
                        active
                          ? 'border-[#9E7316] bg-[#9E7316] text-white'
                          : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#241C0B] dark:text-[#FAF3DC] hover:border-[#9E7316]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-sm font-bold">{displayLabel}</span>
                        <span
                          className={`text-[10px] font-semibold ${
                            active ? 'text-white/90' : 'text-[#6B5A32] dark:text-[#C5B488]'
                          }`}
                        >
                          {opt.group}
                        </span>
                      </div>
                      <div
                        className={`mt-1 text-[11px] leading-snug ${
                          active ? 'text-white/90' : 'text-[#6B5A32] dark:text-[#C5B488]'
                        }`}
                      >
                        {displayDesc}
                      </div>
                    </button>
                  );
                })}
              </div>

              {sourceInfo.category === 'video' && (targetFormat === 'pptx' || targetFormat === 'pdf') && (
                <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3.5 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                    <Presentation className="h-4 w-4" />
                    <span>طريقة استخراج البوربوينت / PDF من الفيديو:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setVideoSlideMode('slides')}
                      className={`rounded-lg border p-2.5 text-right transition-colors cursor-pointer ${
                        videoSlideMode === 'slides'
                          ? 'border-[#9E7316] bg-[#9E7316]/15 text-[#241C0B] dark:text-[#FAF3DC]'
                          : 'border-[#E5D9AD] dark:border-[#3A301A] bg-white dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
                      }`}
                    >
                      <div className="text-xs font-bold">السلايدات الأصلية مطابقة ١٠٠٪ (موصى به)</div>
                      <div className="mt-0.5 text-[11px] opacity-85">
                        تستخرج الشرائح نفس ما هي بالضبط بنفس الألوان والكتابة بدون أي تغيير أو زيادة أو نقصان
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoSlideMode('ai_summary')}
                      className={`rounded-lg border p-2.5 text-right transition-colors cursor-pointer ${
                        videoSlideMode === 'ai_summary'
                          ? 'border-[#9E7316] bg-[#9E7316]/15 text-[#241C0B] dark:text-[#FAF3DC]'
                          : 'border-[#E5D9AD] dark:border-[#3A301A] bg-white dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
                      }`}
                    >
                      <div className="text-xs font-bold">تحويل الشرح الصوتي إلى شرائح مكتوبة</div>
                      <div className="mt-0.5 text-[11px] opacity-85">
                        اختياري: إذا كان الفيديو بدون سلايدات وتريد تحويل الكلام لشرائح نصية
                      </div>
                    </button>
                  </div>

                  {videoSlideMode === 'ai_summary' && (
                    <div className="border-t border-[#E5D9AD]/60 dark:border-[#3A301A] pt-2.5 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                        <Languages className="h-3.5 w-3.5" />
                        <span>لغة الشرائح المكتوبة:</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          {id: 'ar' as const, label: 'عربي فقط'},
                          {id: 'en' as const, label: 'English فقط'},
                          {id: 'mixed' as const, label: 'مكس عربي + إنكليزي'},
                        ].map((langOpt) => (
                          <button
                            key={langOpt.id}
                            type="button"
                            onClick={() => setSpeechLanguage(langOpt.id)}
                            className={`rounded-md border px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
                              speechLanguage === langOpt.id
                                ? 'border-[#9E7316] bg-[#9E7316] text-white'
                                : 'border-[#E5D9AD] dark:border-[#3A301A] bg-white dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1]'
                            }`}
                          >
                            {langOpt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="border-t border-[#E5D9AD]/60 dark:border-[#3A301A] pt-2.5 space-y-2">
                    {canHideEhaBranding && (
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-[11px] font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                          تضمين شعار EHA على الشرائح المُنزَّلة (يمكنك إزالته لأن الصلاحية مفعّلة لك)
                        </span>
                        <input
                          type="checkbox"
                          checked={includeEhaBranding}
                          onChange={(e) => setIncludeEhaBranding(e.target.checked)}
                          className="h-4 w-4 accent-[#9E7316]"
                        />
                      </label>
                    )}
                    {(!canHideEhaBranding || includeEhaBranding) && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={customPhotoInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const reader = new FileReader();
                            reader.onload = () => setCustomPhotoDataUrl(String(reader.result || ''));
                            reader.readAsDataURL(f);
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => customPhotoInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#9E7316]/50 bg-white dark:bg-[#0F172A] px-2.5 py-1 text-[11px] font-bold text-[#7D5A0E] dark:text-[#FBBF24] cursor-pointer"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>{customPhotoDataUrl ? 'تغيير الصورة الإضافية' : 'إضافة صورة اختيارية للغلاف'}</span>
                        </button>
                        {customPhotoDataUrl && (
                          <button
                            type="button"
                            onClick={() => setCustomPhotoDataUrl('')}
                            className="text-[11px] font-semibold text-[#991B1B] underline cursor-pointer"
                          >
                            حذف الصورة
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#450A0A]/40 px-4 py-3 text-xs sm:text-sm font-semibold text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-3 text-xs sm:text-sm font-semibold text-[#065F46] dark:text-[#6EE7B7] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={(!selectedFile && !sourceVideoUrl) || !targetFormat || isConverting}
            onClick={handleConvert}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825D10] py-3.5 text-sm sm:text-base font-bold text-white disabled:opacity-50 cursor-pointer"
          >
            {isConverting ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>{progressMsg || 'جاري التحويل...'}</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>تحويل وتنزيل الملف الآن</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
