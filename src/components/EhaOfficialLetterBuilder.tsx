import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eraser,
  FileText,
  Files,
  Layers,
  Palette,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Stamp,
  Trash2,
  Type as TypeIcon,
  Upload,
} from 'lucide-react';
import {jsPDF} from 'jspdf';
import {EHA_INSTITUTIONS} from '../data/ehaInstitutions';
import {getTransparentCrestDataUrl} from '../utils/crestBrand';

function toEnDigits(input: string | number): string {
  return String(input ?? '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export interface ParsedRoyalDate {
  day: string;
  month: string;
  year: string;
  suffix: string;
}

export function parseRoyalDate(dateStr: string, defaultSuffix: 'هـ' | 'م'): ParsedRoyalDate {
  const clean = toEnDigits(dateStr || '').trim();
  const suffix = clean.includes('هـ') ? 'هـ' : clean.includes('م') ? 'م' : defaultSuffix;
  const noSuffix = clean.replace(/[هـم]/g, '').trim();
  const parts = noSuffix.split(/[\/\-\.]/).map((s) => s.trim()).filter(Boolean);
  const day = parts[0] || (defaultSuffix === 'هـ' ? '23' : '03');
  const month = parts[1] || (defaultSuffix === 'هـ' ? '06' : '12');
  const year = parts[2] || (defaultSuffix === 'هـ' ? '1448' : '2026');
  return {
    day: String(day).padStart(2, '0'),
    month: String(month).padStart(2, '0'),
    year: String(year),
    suffix,
  };
}

function getTodayGregorianEn(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return toEnDigits(`${d} / ${m} / ${y} م`);
}

function getTodayHijriEn(): string {
  try {
    const fmt = new Intl.DateTimeFormat('en-TN-u-ca-islamic-umalqura', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = fmt.formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value || '1448';
    const m = parts.find((p) => p.type === 'month')?.value || '06';
    const d = parts.find((p) => p.type === 'day')?.value || '23';
    return toEnDigits(`${d} / ${m} / ${y} هـ`);
  } catch {
    return '23 / 06 / 1448 هـ';
  }
}

function drawRoyalDateOnCanvas(
  ctx: CanvasRenderingContext2D,
  day: string,
  month: string,
  year: string,
  suffix: string,
  leftX: number,
  y: number,
  color: string,
  fontFamily: string
) {
  ctx.save();
  ctx.direction = 'ltr';
  ctx.textBaseline = 'top';

  const dayStr = toEnDigits(day);
  const monthStr = toEnDigits(month);
  const yearStr = toEnDigits(year);
  const sep = ' / ';
  const suffixGap = 8;

  ctx.font = `700 24px "Courier New", ${fontFamily}`;
  const wDay = ctx.measureText(dayStr).width;
  const wSep = ctx.measureText(sep).width;
  const wMonth = ctx.measureText(monthStr).width;
  const wYear = ctx.measureText(yearStr).width;

  ctx.font = `700 24px ${fontFamily}`;
  const wSuffix = ctx.measureText(suffix).width;

  const totalW = wSuffix + suffixGap + wYear + wSep + wMonth + wSep + wDay;

  // Align left edge of [suffix] [year] / [month] / [day] to leftX so visually:
  // Right = Day, Middle = Month, Left = Year, followed to the left by suffix (هـ or م)
  let curX = leftX + totalW;
  ctx.fillStyle = color;
  ctx.textAlign = 'right';

  ctx.font = `700 24px "Courier New", ${fontFamily}`;
  ctx.fillText(dayStr, curX, y);
  curX -= wDay;

  ctx.fillText(sep, curX, y);
  curX -= wSep;

  ctx.fillText(monthStr, curX, y);
  curX -= wMonth;

  ctx.fillText(sep, curX, y);
  curX -= wSep;

  ctx.fillText(yearStr, curX, y);
  curX -= wYear + suffixGap;

  ctx.font = `700 24px ${fontFamily}`;
  ctx.fillText(suffix, curX, y - 2);
  ctx.restore();
}

function loadImage(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoyalCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flipX: number,
  flipY: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(0, 0);
  ctx.lineTo(56, 0);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(12, 42);
  ctx.lineTo(12, 12);
  ctx.lineTo(42, 12);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(12, 12, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStampOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  topText: string,
  centerText: string,
  bottomText: string,
  colorHex: string,
  crestImg: HTMLImageElement | null
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.08);
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = colorHex;
  ctx.fillStyle = colorHex;

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, radius - 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (crestImg) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.drawImage(crestImg, -46, -46, 92, 92);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px "Amiri", "Cairo", serif';
  ctx.fillText(topText, 0, -radius + 32);

  ctx.font = '700 26px "Cairo", Arial, sans-serif';
  ctx.fillText(centerText, 0, -4);

  ctx.font = '700 18px "Courier New", monospace';
  ctx.fillText(toEnDigits(bottomText), 0, radius - 30);

  ctx.font = '700 20px serif';
  ctx.fillText('✦', -radius + 26, 0);
  ctx.fillText('✦', radius - 26, 0);
  ctx.restore();
}

function wrapArabicParagraphLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = toEnDigits(text).trim();
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

type AuthorityOptionId = '' | string;

interface LetterFontOption {
  id: string;
  label: string;
  cssFamily: string;
  canvasFamily: string;
}

const LETTER_FONT_OPTIONS: LetterFontOption[] = [
  {
    id: 'amiri',
    label: 'أميري الملكي (Amiri)',
    cssFamily: '"Amiri", "Cairo", Georgia, serif',
    canvasFamily: '"Amiri", "Cairo", serif',
  },
  {
    id: 'scheherazade',
    label: 'شهرزاد التراثي (Scheherazade)',
    cssFamily: '"Scheherazade New", "Amiri", Georgia, serif',
    canvasFamily: '"Scheherazade New", "Amiri", serif',
  },
  {
    id: 'cairo',
    label: 'القاهرة الرسمي (Cairo)',
    cssFamily: '"Cairo", "Amiri", system-ui, sans-serif',
    canvasFamily: '"Cairo", "Amiri", sans-serif',
  },
  {
    id: 'tajawal',
    label: 'تجوال الأنيق (Tajawal)',
    cssFamily: '"Tajawal", "Cairo", system-ui, sans-serif',
    canvasFamily: '"Tajawal", "Cairo", sans-serif',
  },
  {
    id: 'ibm',
    label: 'آي بي إم المؤسسي (IBM Arabic)',
    cssFamily: '"IBM Plex Sans Arabic", "Cairo", system-ui, sans-serif',
    canvasFamily: '"IBM Plex Sans Arabic", "Cairo", sans-serif',
  },
  {
    id: 'ruqaa',
    label: 'عارف رقعة (Aref Ruqaa)',
    cssFamily: '"Aref Ruqaa", "Amiri", Georgia, serif',
    canvasFamily: '"Aref Ruqaa", "Amiri", serif',
  },
];

const TEXT_COLOR_SWATCHES = [
  {color: '#1C160B', label: 'أسود كلاسيكي'},
  {color: '#1B3B6F', label: 'أزرق ملكي'},
  {color: '#6B4B0D', label: 'بني ذهبي'},
  {color: '#064E3B', label: 'أخضر سيادي'},
  {color: '#581C1C', label: 'عنابي'},
];

const PAGE_COLOR_SWATCHES = [
  {color: '#FFFDF7', label: 'عاجي ملكي'},
  {color: '#FFFFFF', label: 'أبيض ناصع'},
  {color: '#FBF5E4', label: 'رقّي ذهبي'},
  {color: '#F3F8F4', label: 'فستقي فاتح'},
  {color: '#F3F7FC', label: 'جليدي هادئ'},
];

const BORDER_COLOR_SWATCHES = [
  {color: '#9E7316', label: 'ذهبي ملكي'},
  {color: '#1B3B6F', label: 'كحلي رسمي'},
  {color: '#0B4D3E', label: 'زمردي'},
  {color: '#6D182F', label: 'عنابي ملكي'},
  {color: '#334155', label: 'فولاذي'},
];

export function EhaOfficialLetterBuilder() {
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigUploadRef = useRef<HTMLInputElement | null>(null);
  const stampUploadRef = useRef<HTMLInputElement | null>(null);
  const isDrawingSigRef = useRef(false);

  const [crestUrl, setCrestUrl] = useState<string>(
    '/assets/aistudio/IMG_20261130_224100_908_eeb78407.png'
  );
  const [authorityId, setAuthorityId] = useState<AuthorityOptionId>('royal-court');
  const [customSubDepartment, setCustomSubDepartment] = useState<string>('');
  const [docNumber, setDocNumber] = useState<string>('104 / 2026');
  const [hijriDate, setHijriDate] = useState<string>(() => getTodayHijriEn());
  const [gregorianDate, setGregorianDate] = useState<string>(() => getTodayGregorianEn());

  // Optional Document Type (empty by default so it's strictly optional)
  const [docType, setDocType] = useState<string>('');
  const [recipientLine, setRecipientLine] = useState<string>(
    'إلى / الجهات والدوائر ذات العلاقة المحترمة'
  );
  const [subjectLine, setSubjectLine] = useState<string>(
    'تنظيم آلية العمل والتوثيق الإداري'
  );
  const [greetingLine, setGreetingLine] = useState<string>('تحية طيبة وبعد،،،');
  const [pages, setPages] = useState<string[]>([
    'استناداً إلى الصلاحيات الإدارية والتنظيمية المخولة لنا، وبناءً على مقتضيات المصلحة العامة وحسن سير العمل المؤسسي، تقرر ما يأتي:\n\n' +
      '1. اعتماد الضوابط القياسية في إصدار المراسلات والأوامر الإدارية الرسمية وفق الترتيب المعتمد في نظام EHA-D.\n\n' +
      '2. تلتزم جميع الدوائر والأقسام المعنية بتنفيذ ما ورد في هذا الأمر اعتباراً من تاريخ صدوره وإبلاغ الجهات ذات العلاقة أصولياً.\n\n' +
      'مع خالص التقدير والاحترام،،،',
  ]);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [previewMode, setPreviewMode] = useState<'all' | 'active'>('all');
  const [signerTitle, setSignerTitle] = useState<string>('الأمين العام / المدير المخول');
  const [signerName, setSignerName] = useState<string>('د. هشام عيسى');

  // Typography & Royal Theme Colors
  const [selectedFontId, setSelectedFontId] = useState<string>('amiri');
  const [fontColor, setFontColor] = useState<string>('#1C160B');
  const [pageColor, setPageColor] = useState<string>('#FFFDF7');
  const [borderColor, setBorderColor] = useState<string>('#9E7316');

  // Optional Signature
  const [includeSignature, setIncludeSignature] = useState<boolean>(true);
  const [signatureMode, setSignatureMode] = useState<'draw' | 'upload' | 'typed'>('draw');
  const [drawnSignatureDataUrl, setDrawnSignatureDataUrl] = useState<string | null>(null);
  const [uploadedSignatureDataUrl, setUploadedSignatureDataUrl] = useState<string | null>(null);
  const [typedSignatureText, setTypedSignatureText] = useState<string>('د. هشام عيسى');

  // Optional Stamp (built-in EHA circular OR custom uploaded image)
  const [includeStamp, setIncludeStamp] = useState<boolean>(true);
  const [stampMode, setStampMode] = useState<'auto' | 'upload'>('auto');
  const [uploadedStampDataUrl, setUploadedStampDataUrl] = useState<string | null>(null);
  const [stampColor, setStampColor] = useState<'#1B3B6F' | '#8A6212' | '#7F1D1D'>('#1B3B6F');
  const [stampCenterLabel, setStampCenterLabel] = useState<string>('ختم رسمي معتمد');

  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    getTransparentCrestDataUrl()
      .then((url) => {
        if (url) setCrestUrl(url);
      })
      .catch(() => {});
  }, []);

  const activeFont = useMemo(
    () => LETTER_FONT_OPTIONS.find((f) => f.id === selectedFontId) || LETTER_FONT_OPTIONS[0],
    [selectedFontId]
  );

  const selectedAuthority = useMemo(
    () => EHA_INSTITUTIONS.find((i) => i.id === authorityId) || null,
    [authorityId]
  );

  useEffect(() => {
    const c = sigCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = fontColor;
  }, [signatureMode, includeSignature, fontColor]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    isDrawingSigRef.current = true;
    const {x, y} = getPointerPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingSigRef.current) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const {x, y} = getPointerPos(e);
    ctx.strokeStyle = fontColor || '#0F172A';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleSigPointerUp = () => {
    if (!isDrawingSigRef.current) return;
    isDrawingSigRef.current = false;
    const canvas = sigCanvasRef.current;
    if (canvas) {
      setDrawnSignatureDataUrl(canvas.toDataURL('image/png'));
    }
  };

  const clearDrawnSignature = () => {
    const canvas = sigCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setDrawnSignatureDataUrl(null);
  };

  const handleUploadSignature = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedSignatureDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadStamp = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedStampDataUrl(reader.result);
        setStampMode('upload');
      }
    };
    reader.readAsDataURL(file);
  };

  const parsedHijri = useMemo(() => parseRoyalDate(hijriDate, 'هـ'), [hijriDate]);
  const parsedGregorian = useMemo(() => parseRoyalDate(gregorianDate, 'م'), [gregorianDate]);

  const updateDatePart = (
    calendar: 'hijri' | 'gregorian',
    part: 'day' | 'month' | 'year',
    value: string
  ) => {
    const cleanVal = toEnDigits(value).replace(/[^0-9]/g, '');
    const current = calendar === 'hijri' ? parsedHijri : parsedGregorian;
    const next = {
      ...current,
      [part]: cleanVal,
    };
    const formatted = `${next.day} / ${next.month} / ${next.year} ${next.suffix}`;
    if (calendar === 'hijri') setHijriDate(formatted);
    else setGregorianDate(formatted);
  };

  const handleAddPage = () => {
    setPages((prev) => {
      const next = [...prev, ''];
      setActivePageIndex(next.length - 1);
      return next;
    });
  };

  const handleDuplicateCurrentPage = () => {
    setPages((prev) => {
      const currentBody = prev[activePageIndex] || '';
      const next = [
        ...prev.slice(0, activePageIndex + 1),
        currentBody,
        ...prev.slice(activePageIndex + 1),
      ];
      setActivePageIndex(activePageIndex + 1);
      return next;
    });
  };

  const handleRemovePage = (idxToRemove: number) => {
    setPages((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((_, idx) => idx !== idxToRemove);
      setActivePageIndex((curr) => Math.max(0, Math.min(curr, next.length - 1)));
      return next;
    });
  };

  const updatePageText = (idxToEdit: number, value: string) => {
    const clean = toEnDigits(value);
    setPages((prev) => prev.map((p, idx) => (idx === idxToEdit ? clean : p)));
  };

  const renderLetterPagesCanvases = async (): Promise<HTMLCanvasElement[]> => {
    const W = 1654;
    const H = 2339;
    const marginX = 136;
    const contentW = W - marginX * 2;
    if (document.fonts?.ready) await document.fonts.ready;

    const crestImg = await loadImage(crestUrl);
    const activeSigImg =
      includeSignature && signatureMode === 'draw'
        ? await loadImage(drawnSignatureDataUrl)
        : includeSignature && signatureMode === 'upload'
          ? await loadImage(uploadedSignatureDataUrl)
          : null;
    const uploadedStampImg =
      includeStamp && stampMode === 'upload' ? await loadImage(uploadedStampDataUrl) : null;

    const measureCanvas = document.createElement('canvas');
    measureCanvas.width = W;
    measureCanvas.height = H;
    const mCtx = measureCanvas.getContext('2d')!;
    mCtx.font = `500 32px ${activeFont.canvasFamily}`;

    const pagesContent: Array<Array<{text: string; spacer: boolean}>> = [];
    const hasDocType = docType.trim().length > 0;
    const page1HeaderOffset =
      (hasDocType ? 64 : 0) + 62 + (greetingLine.trim() ? 66 : 0);
    const page1StartY = 455 + page1HeaderOffset;
    const nextPageStartY = 455;
    const lineHeight = 52;
    const spacerHeight = 22;
    const footerSafeY = H - 220;

    const effectivePages = pages.length > 0 ? pages : [''];
    for (let uPageIdx = 0; uPageIdx < effectivePages.length; uPageIdx++) {
      const pageRaw = toEnDigits(effectivePages[uPageIdx] || '');
      const paragraphs = pageRaw.split('\n');
      const userLines: Array<{text: string; spacer: boolean}> = [];
      for (const para of paragraphs) {
        const trimmed = para.trim();
        if (!trimmed) {
          userLines.push({text: '', spacer: true});
        } else {
          const wrapped = wrapArabicParagraphLines(mCtx, trimmed, contentW - 24);
          wrapped.forEach((line) => userLines.push({text: line, spacer: false}));
        }
      }

      if (userLines.length === 0) {
        pagesContent.push([]);
        continue;
      }

      let idx = 0;
      let isFirstChunkOfEntireDoc = uPageIdx === 0 && pagesContent.length === 0;
      while (idx < userLines.length) {
        let y = isFirstChunkOfEntireDoc ? page1StartY : nextPageStartY;
        const chunk: Array<{text: string; spacer: boolean}> = [];
        while (idx < userLines.length) {
          const item = userLines[idx];
          const step = item.spacer ? spacerHeight : lineHeight;
          if (y + step > footerSafeY - 35 && chunk.length > 0) {
            break;
          }
          chunk.push(item);
          y += step;
          idx++;
        }
        pagesContent.push(chunk);
        isFirstChunkOfEntireDoc = false;
      }
    }

    if (pagesContent.length === 0) {
      pagesContent.push([]);
    }

    const lastPageLines = pagesContent[pagesContent.length - 1];
    let estLastY = pagesContent.length === 1 ? page1StartY : nextPageStartY;
    for (const item of lastPageLines) {
      estLastY += item.spacer ? spacerHeight : lineHeight;
    }
    if (estLastY + 260 > H - 175) {
      pagesContent.push([]);
    }

    const renderedPages: HTMLCanvasElement[] = [];

    for (let p = 0; p < pagesContent.length; p++) {
      const pageNum = p + 1;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d')!;

      // User-selected Page Backdrop Color
      ctx.fillStyle = pageColor || '#FFFDF7';
      ctx.fillRect(0, 0, W, H);

      // User-selected Royal Border Frame
      ctx.strokeStyle = borderColor || '#9E7316';
      ctx.lineWidth = 4.5;
      ctx.strokeRect(48, 48, W - 96, H - 96);
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(62, 62, W - 124, H - 124);
      ctx.restore();

      drawRoyalCorner(ctx, 74, 74, 1, 1, borderColor);
      drawRoyalCorner(ctx, W - 74, 74, -1, 1, borderColor);
      drawRoyalCorner(ctx, 74, H - 74, 1, -1, borderColor);
      drawRoyalCorner(ctx, W - 74, H - 74, -1, -1, borderColor);

      // Subtle Royal Watermark Crest in center
      if (crestImg) {
        ctx.save();
        ctx.globalAlpha = 0.05;
        ctx.drawImage(crestImg, W / 2 - 330, H / 2 - 330, 660, 660);
        ctx.restore();
      }

      // === HEADER ===
      // 1. TOP CENTER: بسم الله الرحمن الرحيم + Subject (م / ...) right underneath WITHOUT underline
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = borderColor;
      ctx.font = `700 34px "Amiri", "Scheherazade New", serif`;
      ctx.fillText('بسم الله الرحمن الرحيم', W / 2, 96);

      if (pageNum === 1 && subjectLine.trim()) {
        ctx.fillStyle = fontColor;
        ctx.font = `700 32px ${activeFont.canvasFamily}`;
        const subjectHeaderText = `م / ${toEnDigits(subjectLine.trim())}`;
        const subjectLines = wrapArabicParagraphLines(ctx, subjectHeaderText, W - 640);
        let subjY = 148;
        for (const sLine of subjectLines.slice(0, 2)) {
          ctx.fillText(sLine, W / 2, subjY);
          subjY += 42;
        }
      }

      // 2. RIGHT COLUMN (Centered): EHA -> Crest -> العدد
      const rightX = W - marginX;
      const rightCenterX = rightX - 175;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = borderColor;
      ctx.font = `700 38px Georgia, ${activeFont.canvasFamily}`;
      ctx.fillText('EHA', rightCenterX, 195);

      if (crestImg) {
        const aspect = crestImg.width / Math.max(1, crestImg.height);
        const drawH = 110;
        const drawW = drawH * aspect;
        ctx.drawImage(crestImg, rightCenterX - drawW / 2, 242, drawW, drawH);
      }

      ctx.fillStyle = fontColor;
      ctx.font = `700 24px ${activeFont.canvasFamily}`;
      ctx.fillText(`العدد : ${toEnDigits(docNumber || '—')}`, rightCenterX, 362);

      // 3. LEFT COLUMN: Optional Authority + Hijri (هـ) & Gregorian (م) dates (WITHOUT the word "التاريخ")
      const leftX = marginX;
      let leftY = 205;
      ctx.textAlign = 'left';
      if (selectedAuthority) {
        ctx.fillStyle = borderColor;
        ctx.font = `700 28px ${activeFont.canvasFamily}`;
        ctx.fillText(selectedAuthority.name, leftX, leftY);
        leftY += 40;
      }
      if (customSubDepartment.trim()) {
        ctx.fillStyle = fontColor;
        ctx.font = `600 22px ${activeFont.canvasFamily}`;
        ctx.fillText(toEnDigits(customSubDepartment.trim()), leftX, leftY);
        leftY += 32;
      }

      const dateTopY = Math.max(leftY + 10, 276);
      drawRoyalDateOnCanvas(
        ctx,
        parsedHijri.day,
        parsedHijri.month,
        parsedHijri.year,
        'هـ',
        leftX,
        dateTopY,
        fontColor,
        activeFont.canvasFamily
      );
      drawRoyalDateOnCanvas(
        ctx,
        parsedGregorian.day,
        parsedGregorian.month,
        parsedGregorian.year,
        'م',
        leftX,
        dateTopY + 42,
        fontColor,
        activeFont.canvasFamily
      );

      // Shorter classic horizontal divider line under header
      const dividerY = 415;
      const divMargin = W * 0.14;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(divMargin, dividerY);
      ctx.lineTo(W - divMargin, dividerY);
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(divMargin + 40, dividerY + 8);
      ctx.lineTo(W - divMargin - 40, dividerY + 8);
      ctx.stroke();
      ctx.restore();

      let curY = 455;

      if (pageNum === 1) {
        if (docType.trim()) {
          ctx.textAlign = 'center';
          ctx.fillStyle = fontColor;
          ctx.font = `700 34px ${activeFont.canvasFamily}`;
          ctx.fillText(toEnDigits(docType.trim()), W / 2, curY);
          curY += 64;
        }

        ctx.textAlign = 'right';
        ctx.fillStyle = fontColor;
        ctx.font = `700 31px ${activeFont.canvasFamily}`;
        ctx.fillText(toEnDigits(recipientLine), rightX, curY);
        curY += 62;

        if (greetingLine.trim()) {
          ctx.fillStyle = fontColor;
          ctx.font = `700 30px ${activeFont.canvasFamily}`;
          ctx.fillText(toEnDigits(greetingLine), rightX, curY);
          curY += 66;
        }
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = fontColor;
      ctx.font = `500 32px ${activeFont.canvasFamily}`;
      for (const item of pagesContent[p]) {
        if (item.spacer) {
          curY += spacerHeight;
        } else {
          ctx.fillText(item.text, rightX, curY);
          curY += lineHeight;
        }
      }

      // Signer + Optional Signature + Optional Built-in or Uploaded Stamp
      if (p === pagesContent.length - 1) {
        const signBlockY = Math.min(Math.max(curY + 55, H - 510), H - 365);
        const signColCenterX = marginX + 240;

        ctx.textAlign = 'center';
        ctx.fillStyle = fontColor;
        ctx.font = `700 29px ${activeFont.canvasFamily}`;
        ctx.fillText(toEnDigits(signerTitle), signColCenterX, signBlockY);

        if (includeSignature) {
          if (activeSigImg) {
            ctx.drawImage(activeSigImg, signColCenterX - 135, signBlockY + 38, 270, 96);
          } else if (signatureMode === 'typed' && typedSignatureText.trim()) {
            ctx.fillStyle = fontColor;
            ctx.font = `italic 700 40px ${activeFont.canvasFamily}`;
            ctx.fillText(toEnDigits(typedSignatureText), signColCenterX, signBlockY + 62);
          }
        }

        ctx.fillStyle = fontColor;
        ctx.font = `700 30px ${activeFont.canvasFamily}`;
        ctx.fillText(toEnDigits(signerName), signColCenterX, signBlockY + 144);

        if (includeStamp) {
          if (stampMode === 'upload' && uploadedStampImg) {
            const maxDim = 210;
            const sAsp = uploadedStampImg.width / Math.max(1, uploadedStampImg.height);
            let sw = maxDim;
            let sh = sw / sAsp;
            if (sh > maxDim) {
              sh = maxDim;
              sw = sh * sAsp;
            }
            ctx.save();
            ctx.globalAlpha = 0.88;
            ctx.drawImage(
              uploadedStampImg,
              signColCenterX + 260 - sw / 2,
              signBlockY + 94 - sh / 2,
              sw,
              sh
            );
            ctx.restore();
          } else {
            const stampTop = selectedAuthority ? selectedAuthority.name : 'هيئة EHA الإدارية العليا';
            drawStampOnCanvas(
              ctx,
              signColCenterX + 260,
              signBlockY + 94,
              106,
              stampTop,
              stampCenterLabel || 'ختم رسمي معتمد',
              `EHA-D · ${parsedGregorian.day}/${parsedGregorian.month}/${parsedGregorian.year}`,
              stampColor,
              crestImg
            );
          }
        }
      }

      // === FOOTER: Right = EHA-D | Center = English page number | Left = EMPTY ===
      const footerY = H - 122;
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(marginX, footerY - 22);
      ctx.lineTo(W - marginX, footerY - 22);
      ctx.stroke();
      ctx.restore();

      ctx.textAlign = 'right';
      ctx.fillStyle = borderColor;
      ctx.font = '700 28px "Courier New", Georgia, serif';
      ctx.fillText('EHA-D', rightX, footerY);

      ctx.textAlign = 'center';
      ctx.fillStyle = fontColor;
      ctx.font = '700 26px "Courier New", monospace';
      ctx.fillText(toEnDigits(pageNum), W / 2, footerY);

      renderedPages.push(canvas);
    }

    return renderedPages;
  };

  const handleExportPdf = async () => {
    setExporting(true);
    setStatusMsg(null);
    try {
      const canvases = await renderLetterPagesCanvases();
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      canvases.forEach((canvas, idx) => {
        if (idx > 0) doc.addPage('a4', 'portrait');
        doc.addImage(canvas.toDataURL('image/png', 1.0), 'PNG', 0, 0, 210, 297, undefined, 'FAST');
      });

      const cleanNum = toEnDigits(docNumber || 'EHA-D').replace(/[^a-zA-Z0-9_-]+/g, '-');
      doc.save(`EHA-D-Official-${cleanNum}.pdf`);
      setStatusMsg(`تم إصدار وتنزيل الكتاب الرسمي (${canvases.length} صفحة) بصيغة PDF ملكية فائقة الدقة.`);
    } finally {
      setExporting(false);
    }
  };

  const handleExportPng = async () => {
    setExporting(true);
    setStatusMsg(null);
    try {
      const canvases = await renderLetterPagesCanvases();
      canvases.forEach((canvas, idx) => {
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png', 1.0);
        const suffix = canvases.length > 1 ? `-p${idx + 1}` : '';
        link.download = `EHA-D-Letter${suffix}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      });
      setStatusMsg(`تم تنزيل الكتاب الرسمي بصيغة PNG فائقة الدقة (${canvases.length} صورة).`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 rounded-2xl border-2 border-[#9E7316] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-4">
        <div className="flex items-center gap-2.5">
          <FileText className="h-6 w-6 text-[#9E7316]" />
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              إنشاء قالب رسمي ملكي (متعدد الصفحات)
            </h2>
            <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
              يتضمن البسملة والموضوع بالوسط بدون خط، ترويسة EHA والشعار والعدد باليمين، التاريخ باليمين يوم والوسط شهر واليسار سنة (هـ / م)، مع دعم إضافة الصفحات المتعددة.
            </p>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#065F46] dark:text-[#6EE7B7]">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Form Controls */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-3">
            <h3 className="text-xs font-bold text-[#8A6212] dark:text-[#FBBF24]">
              بيانات الترويسة والجهة المصدرة
            </h3>

            <div>
              <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                الجهة المصدرة (اختياري — الديوان، المجلسان، أو الـ 16 وزارة)
              </label>
              <select
                value={authorityId}
                onChange={(e) => setAuthorityId(e.target.value)}
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC]"
              >
                <option value="">بدون تحديد وزارة أو ديوان (ترويسة حرة)</option>
                <option value="royal-court">الديوان الملكي</option>
                <option value="cabinet">مجلس الوزراء</option>
                <option value="shura-council">مجلس الشورى</option>
                <optgroup label="الوزارات المعتمدة (01 - 16)">
                  {EHA_INSTITUTIONS.filter((i) => i.category === 'ministry').map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.code} — {m.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  فرع / دائرة إضافية (اختياري)
                </label>
                <input
                  type="text"
                  value={customSubDepartment}
                  onChange={(e) => setCustomSubDepartment(e.target.value)}
                  placeholder="مثال: مكتب الوزير / الدائرة الإدارية"
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  نوع الوثيقة (اختياري — ليس إجبارياً)
                </label>
                <div className="space-y-1.5">
                  <select
                    value={
                      docType === '' ||
                      docType === 'أمر إداري' ||
                      docType === 'كتاب رسمي' ||
                      docType === 'توجيه سامي' ||
                      docType === 'مذكرة داخلية'
                        ? docType
                        : '__custom__'
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        setDocType('بيان رسمي');
                      } else {
                        setDocType(val);
                      }
                    }}
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs font-bold"
                  >
                    <option value="">بدون عنوان وثيقة (اختياري — لا يظهر)</option>
                    <option value="أمر إداري">أمر إداري</option>
                    <option value="كتاب رسمي">كتاب رسمي</option>
                    <option value="توجيه سامي">توجيه سامي</option>
                    <option value="مذكرة داخلية">مذكرة داخلية</option>
                    <option value="__custom__">مسمى مخصص آخر...</option>
                  </select>
                  {docType !== '' &&
                    docType !== 'أمر إداري' &&
                    docType !== 'كتاب رسمي' &&
                    docType !== 'توجيه سامي' &&
                    docType !== 'مذكرة داخلية' && (
                      <input
                        type="text"
                        value={docType}
                        onChange={(e) => setDocType(toEnDigits(e.target.value))}
                        placeholder="اكتب مسمى الوثيقة أو اتركه فارغاً لإخفائه..."
                        className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-1.5 text-xs font-bold"
                      />
                    )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  العدد (تحت الشعار باليمين)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={docNumber}
                  onChange={(e) => setDocNumber(toEnDigits(e.target.value))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs font-mono text-left"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A]">
                  الهجري (يمين: اليوم / وسط: الشهر / يسار: السنة هـ)
                </label>
                <div dir="rtl" className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    aria-label="اليوم الهجري"
                    placeholder="اليوم"
                    maxLength={2}
                    value={parsedHijri.day}
                    onChange={(e) => updateDatePart('hijri', 'day', e.target.value)}
                    className="col-span-3 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-1.5 text-center font-mono text-xs font-bold"
                  />
                  <span className="col-span-1 text-center font-mono text-xs font-bold text-[#8A6212]">/</span>
                  <input
                    type="text"
                    aria-label="الشهر الهجري"
                    placeholder="الشهر"
                    maxLength={2}
                    value={parsedHijri.month}
                    onChange={(e) => updateDatePart('hijri', 'month', e.target.value)}
                    className="col-span-3 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-1.5 text-center font-mono text-xs font-bold"
                  />
                  <span className="col-span-1 text-center font-mono text-xs font-bold text-[#8A6212]">/</span>
                  <input
                    type="text"
                    aria-label="السنة الهجرية"
                    placeholder="السنة"
                    maxLength={4}
                    value={parsedHijri.year}
                    onChange={(e) => updateDatePart('hijri', 'year', e.target.value)}
                    className="col-span-3 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-1.5 text-center font-mono text-xs font-bold"
                  />
                  <span className="col-span-1 text-center text-xs font-extrabold text-[#9E7316]">هـ</span>
                </div>
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A]">
                  الميلادي (يمين: اليوم / وسط: الشهر / يسار: السنة م)
                </label>
                <div dir="rtl" className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    aria-label="اليوم الميلادي"
                    placeholder="اليوم"
                    maxLength={2}
                    value={parsedGregorian.day}
                    onChange={(e) => updateDatePart('gregorian', 'day', e.target.value)}
                    className="col-span-3 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-1.5 text-center font-mono text-xs font-bold"
                  />
                  <span className="col-span-1 text-center font-mono text-xs font-bold text-[#8A6212]">/</span>
                  <input
                    type="text"
                    aria-label="الشهر الميلادي"
                    placeholder="الشهر"
                    maxLength={2}
                    value={parsedGregorian.month}
                    onChange={(e) => updateDatePart('gregorian', 'month', e.target.value)}
                    className="col-span-3 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-1.5 text-center font-mono text-xs font-bold"
                  />
                  <span className="col-span-1 text-center font-mono text-xs font-bold text-[#8A6212]">/</span>
                  <input
                    type="text"
                    aria-label="السنة الميلادية"
                    placeholder="السنة"
                    maxLength={4}
                    value={parsedGregorian.year}
                    onChange={(e) => updateDatePart('gregorian', 'year', e.target.value)}
                    className="col-span-3 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-1.5 text-center font-mono text-xs font-bold"
                  />
                  <span className="col-span-1 text-center text-xs font-extrabold text-[#9E7316]">م</span>
                </div>
              </div>
            </div>
          </div>

          {/* Font & Colors Customization */}
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-3">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#8A6212] dark:text-[#FBBF24]">
              <Palette className="h-4 w-4" />
              <span>تخصيص الخط والألوان (الخط، لون الخط، الصفحة، الحدود)</span>
            </h3>

            <div>
              <label className="flex items-center gap-1 text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                <TypeIcon className="h-3.5 w-3.5" />
                <span>نوع الخط للكتاب الرسمي</span>
              </label>
              <select
                value={selectedFontId}
                onChange={(e) => setSelectedFontId(e.target.value)}
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs font-semibold"
              >
                {LETTER_FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Text Color */}
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  لون الخط
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={fontColor}
                    onChange={(e) => setFontColor(e.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border border-[#E5D9AD] bg-transparent p-0"
                  />
                  <div className="flex flex-wrap gap-1">
                    {TEXT_COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.color}
                        type="button"
                        title={sw.label}
                        onClick={() => setFontColor(sw.color)}
                        className={`h-5 w-5 rounded-full border cursor-pointer ${
                          fontColor.toLowerCase() === sw.color.toLowerCase()
                            ? 'ring-2 ring-[#9E7316] border-white'
                            : 'border-slate-300'
                        }`}
                        style={{backgroundColor: sw.color}}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Page Color */}
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  لون الصفحة
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={pageColor}
                    onChange={(e) => setPageColor(e.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border border-[#E5D9AD] bg-transparent p-0"
                  />
                  <div className="flex flex-wrap gap-1">
                    {PAGE_COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.color}
                        type="button"
                        title={sw.label}
                        onClick={() => setPageColor(sw.color)}
                        className={`h-5 w-5 rounded-full border cursor-pointer ${
                          pageColor.toLowerCase() === sw.color.toLowerCase()
                            ? 'ring-2 ring-[#9E7316] border-[#9E7316]'
                            : 'border-slate-300'
                        }`}
                        style={{backgroundColor: sw.color}}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Border Color */}
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  لون الحدود
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={borderColor}
                    onChange={(e) => setBorderColor(e.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border border-[#E5D9AD] bg-transparent p-0"
                  />
                  <div className="flex flex-wrap gap-1">
                    {BORDER_COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.color}
                        type="button"
                        title={sw.label}
                        onClick={() => setBorderColor(sw.color)}
                        className={`h-5 w-5 rounded-full border cursor-pointer ${
                          borderColor.toLowerCase() === sw.color.toLowerCase()
                            ? 'ring-2 ring-[#9E7316] border-white'
                            : 'border-slate-300'
                        }`}
                        style={{backgroundColor: sw.color}}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Letter Text & Multi-Page Manager */}
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#8A6212] dark:text-[#FBBF24] flex items-center gap-1.5">
                <Files className="h-4 w-4" />
                <span>مضمون الكتاب والصفحات ({pages.length} صفحة)</span>
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddPage}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إضافة صفحة</span>
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateCurrentPage}
                  title="تكرار الصفحة الحالية"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2 py-1 text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A] cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                  <span>نسخ</span>
                </button>
                {pages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemovePage(activePageIndex)}
                    title="حذف الصفحة الحالية"
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>حذف</span>
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                الموضوع (م / يظهر تحت البسملة مباشرة بدون خط)
              </label>
              <input
                type="text"
                value={subjectLine}
                onChange={(e) => setSubjectLine(toEnDigits(e.target.value))}
                placeholder="مثال: تنظيم آلية العمل والتوثيق الإداري"
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                الجهة الموجه إليها (إلى /)
              </label>
              <input
                type="text"
                value={recipientLine}
                onChange={(e) => setRecipientLine(toEnDigits(e.target.value))}
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                عبارة الاستهلال
              </label>
              <input
                type="text"
                value={greetingLine}
                onChange={(e) => setGreetingLine(toEnDigits(e.target.value))}
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs"
              />
            </div>

            {/* Page Switcher Tabs */}
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {pages.map((_, pIdx) => (
                  <button
                    key={pIdx}
                    type="button"
                    onClick={() => setActivePageIndex(pIdx)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                      activePageIndex === pIdx
                        ? 'bg-[#9E7316] text-white shadow-xs'
                        : 'border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] text-[#5C4B24] dark:text-[#D4C59A]'
                    }`}
                  >
                    صفحة {pIdx + 1}
                  </button>
                ))}
              </div>
              <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A]">
                محتوى الصفحة رقم ({activePageIndex + 1}) من ({pages.length})
              </label>
              <textarea
                rows={6}
                value={pages[activePageIndex] || ''}
                onChange={(e) => updatePageText(activePageIndex, e.target.value)}
                placeholder={`اكتب محتوى الصفحة ${activePageIndex + 1} هنا...`}
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  صفة الموقّع
                </label>
                <input
                  type="text"
                  value={signerTitle}
                  onChange={(e) => setSignerTitle(toEnDigits(e.target.value))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  اسم الموقّع
                </label>
                <input
                  type="text"
                  value={signerName}
                  onChange={(e) => setSignerName(toEnDigits(e.target.value))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2 text-xs font-bold"
                />
              </div>
            </div>
          </div>

          {/* Optional Signature & Stamp (incl. Upload Stamp Image) */}
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSignature}
                  onChange={(e) => setIncludeSignature(e.target.checked)}
                  className="h-4 w-4 accent-[#9E7316]"
                />
                <PenTool className="h-4 w-4 text-[#9E7316]" />
                <span>إضافة توقيع رسمي</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeStamp}
                  onChange={(e) => setIncludeStamp(e.target.checked)}
                  className="h-4 w-4 accent-[#1B3B6F]"
                />
                <Stamp className="h-4 w-4 text-[#1B3B6F] dark:text-[#93C5FD]" />
                <span>إضافة ختم رسمي</span>
              </label>
            </div>

            {includeSignature && (
              <div className="space-y-2 border-t border-[#E5D9AD]/70 dark:border-[#3A301A] pt-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSignatureMode('draw')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      signatureMode === 'draw'
                        ? 'bg-[#9E7316] text-white'
                        : 'border border-[#E5D9AD] bg-[#FFFDF6] text-[#5C4B24]'
                    }`}
                  >
                    رسم التوقيع باليد
                  </button>
                  <button
                    type="button"
                    onClick={() => setSignatureMode('upload')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      signatureMode === 'upload'
                        ? 'bg-[#9E7316] text-white'
                        : 'border border-[#E5D9AD] bg-[#FFFDF6] text-[#5C4B24]'
                    }`}
                  >
                    رفع صورة توقيع
                  </button>
                  <button
                    type="button"
                    onClick={() => setSignatureMode('typed')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      signatureMode === 'typed'
                        ? 'bg-[#9E7316] text-white'
                        : 'border border-[#E5D9AD] bg-[#FFFDF6] text-[#5C4B24]'
                    }`}
                  >
                    توقيع نصي كلاسيكي
                  </button>
                </div>

                {signatureMode === 'draw' && (
                  <div className="space-y-1.5">
                    <canvas
                      ref={sigCanvasRef}
                      width={420}
                      height={140}
                      onPointerDown={handleSigPointerDown}
                      onPointerMove={handleSigPointerMove}
                      onPointerUp={handleSigPointerUp}
                      onPointerLeave={handleSigPointerUp}
                      className="w-full h-24 rounded-lg border border-dashed border-[#9E7316] bg-white touch-none cursor-crosshair"
                    />
                    <button
                      type="button"
                      onClick={clearDrawnSignature}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 cursor-pointer"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      <span>مسح التوقيع</span>
                    </button>
                  </div>
                )}

                {signatureMode === 'upload' && (
                  <div className="flex items-center gap-2">
                    <input
                      ref={sigUploadRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadSignature(e.target.files?.[0])}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => sigUploadRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] bg-[#FFFDF6] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>اختر صورة التوقيع</span>
                    </button>
                    {uploadedSignatureDataUrl && (
                      <button
                        type="button"
                        onClick={() => setUploadedSignatureDataUrl(null)}
                        className="inline-flex items-center gap-1 text-[11px] text-rose-700 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" /> إزالة
                      </button>
                    )}
                  </div>
                )}

                {signatureMode === 'typed' && (
                  <input
                    type="text"
                    value={typedSignatureText}
                    onChange={(e) => setTypedSignatureText(e.target.value)}
                    placeholder="اكتب نص التوقيع..."
                    className="w-full rounded-lg border border-[#E5D9AD] bg-[#FFFDF6] px-3 py-1.5 text-xs font-serif italic"
                  />
                )}
              </div>
            )}

            {includeStamp && (
              <div className="space-y-3 border-t border-[#E5D9AD]/70 dark:border-[#3A301A] pt-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStampMode('auto')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      stampMode === 'auto'
                        ? 'bg-[#1B3B6F] text-white'
                        : 'border border-[#E5D9AD] bg-[#FFFDF6] text-[#5C4B24]'
                    }`}
                  >
                    ختم دائري تلقائي
                  </button>
                  <button
                    type="button"
                    onClick={() => setStampMode('upload')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      stampMode === 'upload'
                        ? 'bg-[#1B3B6F] text-white'
                        : 'border border-[#E5D9AD] bg-[#FFFDF6] text-[#5C4B24]'
                    }`}
                  >
                    إضافة / رفع صورة ختم
                  </button>
                </div>

                {stampMode === 'upload' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={stampUploadRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadStamp(e.target.files?.[0])}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => stampUploadRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] bg-[#FFFDF6] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>رفع صورة الختم (PNG/JPG)</span>
                    </button>
                    {uploadedStampDataUrl && (
                      <>
                        <img
                          src={uploadedStampDataUrl}
                          alt="صورة الختم"
                          className="h-10 w-10 rounded border border-[#E5D9AD] object-contain bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setUploadedStampDataUrl(null)}
                          className="inline-flex items-center gap-1 text-[11px] text-rose-700 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" /> إزالة
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                        عبارة وسط الختم
                      </label>
                      <input
                        type="text"
                        value={stampCenterLabel}
                        onChange={(e) => setStampCenterLabel(toEnDigits(e.target.value))}
                        className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                        لون حبر الختم
                      </label>
                      <div className="flex gap-1.5">
                        {[
                          {color: '#1B3B6F' as const, name: 'أزرق ملكي'},
                          {color: '#8A6212' as const, name: 'ذهبي'},
                          {color: '#7F1D1D' as const, name: 'قرمزي'},
                        ].map((opt) => (
                          <button
                            key={opt.color}
                            type="button"
                            onClick={() => setStampColor(opt.color)}
                            className={`flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
                              stampColor === opt.color
                                ? 'border-[#241C0B] ring-2 ring-[#9E7316]'
                                : 'border-[#E5D9AD]'
                            }`}
                            style={{color: opt.color, backgroundColor: '#FFFDF6'}}
                          >
                            {opt.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Classic Royal A4 Multi-Page Preview + Export Controls */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2.5 print:hidden">
            <div className="flex flex-wrap items-center gap-1.5">
              <Layers className="h-4 w-4 text-[#9E7316]" />
              <span className="text-xs font-bold text-[#5C4B24] dark:text-[#FAF3DC]">
                معاينة الصفحات ({pages.length}):
              </span>
              <button
                type="button"
                onClick={() => setPreviewMode('all')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  previewMode === 'all'
                    ? 'bg-[#9E7316] text-white'
                    : 'border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] text-[#5C4B24] dark:text-[#D4C59A]'
                }`}
              >
                عرض جميع الصفحات
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('active')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  previewMode === 'active'
                    ? 'bg-[#9E7316] text-white'
                    : 'border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] text-[#5C4B24] dark:text-[#D4C59A]'
                }`}
              >
                الصفحة الحالية ({activePageIndex + 1})
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={activePageIndex === 0}
                onClick={() => setActivePageIndex((i) => Math.max(0, i - 1))}
                aria-label="الصفحة السابقة"
                className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] p-1 text-[#5C4B24] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={activePageIndex >= pages.length - 1}
                onClick={() => setActivePageIndex((i) => Math.min(pages.length - 1, i + 1))}
                aria-label="الصفحة التالية"
                className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] p-1 text-[#5C4B24] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleAddPage}
                className="inline-flex items-center gap-1 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة صفحة جديدة</span>
              </button>
            </div>
          </div>

          <div className="space-y-5">
            {(previewMode === 'all'
              ? pages.map((text, idx) => ({text, idx}))
              : [{text: pages[activePageIndex] || '', idx: activePageIndex}]
            ).map(({text: pageBody, idx: pIdx}) => {
              const isFirstPage = pIdx === 0;
              const isLastPage = pIdx === pages.length - 1;
              return (
                <div
                  key={pIdx}
                  onClick={() => setActivePageIndex(pIdx)}
                  className={`rounded-xl border-2 p-4 sm:p-8 shadow-lg relative overflow-hidden cursor-pointer transition-shadow ${
                    activePageIndex === pIdx && pages.length > 1
                      ? 'ring-2 ring-[#9E7316]/60'
                      : ''
                  }`}
                  style={{
                    backgroundColor: pageColor,
                    borderColor: borderColor,
                    color: fontColor,
                    fontFamily: activeFont.cssFamily,
                  }}
                >
                  {pages.length > 1 && (
                    <div className="mb-2 flex items-center justify-between text-[10px] font-bold opacity-70 print:hidden">
                      <span>صفحة {pIdx + 1} من {pages.length}</span>
                      {activePageIndex === pIdx && (
                        <span className="rounded bg-[#9E7316]/15 px-2 py-0.5 text-[#8A6212]">
                          قيد التحرير حالياً
                        </span>
                      )}
                    </div>
                  )}

                  {/* Inner subtle royal frame */}
                  <div
                    className="border p-4 sm:p-7 relative"
                    style={{
                      backgroundColor: pageColor,
                      borderColor: borderColor,
                    }}
                  >
                    {/* Header: Right = EHA -> Crest -> العدد | Center = بسم الله الرحمن الرحيم + م / الموضوع (no underline) | Left = Authority + Dates (Day Right / Month Middle / Year Left + هـ / م) */}
                    <div className="grid grid-cols-3 items-start gap-2">
                      {/* Right Column (RTL first): Centered EHA -> Crest -> العدد */}
                      <div className="flex flex-col items-center text-center justify-self-start min-w-[110px]">
                        <span
                          className="text-sm sm:text-base font-bold tracking-widest"
                          style={{color: borderColor}}
                        >
                          EHA
                        </span>
                        <img
                          src={crestUrl}
                          alt="شعار EHA"
                          className="my-1 h-12 sm:h-14 w-auto object-contain"
                        />
                        <span className="text-[11px] sm:text-xs font-bold font-mono" style={{color: fontColor}}>
                          العدد : {toEnDigits(docNumber || '—')}
                        </span>
                      </div>

                      {/* Top Center: Basmala + Subject directly underneath WITHOUT underline */}
                      <div className="text-center pt-1 space-y-1.5">
                        <div
                          className="text-sm sm:text-base font-bold tracking-wide"
                          style={{color: borderColor, fontFamily: '"Amiri", "Scheherazade New", serif'}}
                        >
                          بسم الله الرحمن الرحيم
                        </div>
                        {isFirstPage && subjectLine.trim() && (
                          <div
                            className="text-xs sm:text-sm font-bold leading-snug"
                            style={{color: fontColor}}
                          >
                            م / {toEnDigits(subjectLine.trim())}
                          </div>
                        )}
                      </div>

                      {/* Left Column (RTL third): Optional Authority + Hijri & Gregorian Dates (NO "التاريخ" word) */}
                      <div className="text-left space-y-1.5">
                        {selectedAuthority && (
                          <div
                            className="text-sm sm:text-base font-bold leading-snug"
                            style={{color: borderColor}}
                          >
                            {selectedAuthority.name}
                          </div>
                        )}
                        {customSubDepartment.trim() && (
                          <div className="text-[11px] font-semibold" style={{color: fontColor}}>
                            {toEnDigits(customSubDepartment.trim())}
                          </div>
                        )}
                        <div className="pt-1 flex flex-col items-end space-y-1">
                          <div
                            dir="rtl"
                            className="inline-flex items-center gap-0.5 font-mono text-[11px] sm:text-xs font-bold"
                            style={{color: fontColor}}
                          >
                            <span>{parsedHijri.day}</span>
                            <span>/</span>
                            <span>{parsedHijri.month}</span>
                            <span>/</span>
                            <span>{parsedHijri.year}</span>
                            <span className="mr-1 font-sans font-bold">هـ</span>
                          </div>
                          <div
                            dir="rtl"
                            className="inline-flex items-center gap-0.5 font-mono text-[11px] sm:text-xs font-bold"
                            style={{color: fontColor}}
                          >
                            <span>{parsedGregorian.day}</span>
                            <span>/</span>
                            <span>{parsedGregorian.month}</span>
                            <span>/</span>
                            <span>{parsedGregorian.year}</span>
                            <span className="mr-1 font-sans font-bold">م</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Shorter Classic Royal Divider Line */}
                    <div className="my-5 flex flex-col items-center gap-1">
                      <div className="h-[2px] w-[76%]" style={{backgroundColor: borderColor}} />
                      <div className="h-[1px] w-[62%] opacity-55" style={{backgroundColor: borderColor}} />
                    </div>

                    {/* Optional Document Type Title (NO underline, hidden when empty) */}
                    {isFirstPage && docType.trim() && (
                      <div className="text-center mb-4">
                        <span
                          className="inline-block px-4 text-base sm:text-lg font-bold"
                          style={{color: fontColor}}
                        >
                          {toEnDigits(docType.trim())}
                        </span>
                      </div>
                    )}

                    {/* Recipient + Greeting + Body */}
                    <div className="space-y-2.5 text-right text-xs sm:text-sm leading-loose min-h-[240px]">
                      {isFirstPage && (
                        <>
                          <div className="font-bold" style={{color: fontColor}}>
                            {toEnDigits(recipientLine)}
                          </div>
                          {greetingLine.trim() && (
                            <div className="font-semibold pt-1" style={{color: fontColor}}>
                              {toEnDigits(greetingLine)}
                            </div>
                          )}
                        </>
                      )}
                      <div
                        className="whitespace-pre-line text-[13px] sm:text-[15px] leading-[1.95] pt-1"
                        style={{color: fontColor}}
                      >
                        {toEnDigits(pageBody)}
                      </div>
                    </div>

                    {/* Signoff + Signature + Stamp on final page */}
                    {isLastPage && (
                      <div className="mt-10 flex items-center justify-end gap-6">
                        {includeStamp && (
                          stampMode === 'upload' && uploadedStampDataUrl ? (
                            <img
                              src={uploadedStampDataUrl}
                              alt="الختم الرسمي"
                              className="h-24 w-24 shrink-0 object-contain"
                            />
                          ) : (
                            <div
                              className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed p-2 text-center select-none -rotate-6"
                              style={{borderColor: stampColor, color: stampColor}}
                            >
                              <span className="text-[8px] font-bold leading-tight">
                                {selectedAuthority ? selectedAuthority.name : 'EHA الإدارية العليا'}
                              </span>
                              <span className="my-0.5 text-[10px] font-extrabold">{stampCenterLabel}</span>
                              <span className="font-mono text-[8px] font-bold">
                                {parsedGregorian.day}/{parsedGregorian.month}/{parsedGregorian.year}
                              </span>
                            </div>
                          )
                        )}

                        <div className="text-center min-w-[160px] space-y-1">
                          <div className="text-xs font-bold" style={{color: fontColor}}>
                            {toEnDigits(signerTitle)}
                          </div>
                          {includeSignature && (
                            <div className="flex h-12 items-center justify-center">
                              {signatureMode === 'draw' && drawnSignatureDataUrl ? (
                                <img
                                  src={drawnSignatureDataUrl}
                                  alt="التوقيع"
                                  className="max-h-12 w-auto object-contain"
                                />
                              ) : signatureMode === 'upload' && uploadedSignatureDataUrl ? (
                                <img
                                  src={uploadedSignatureDataUrl}
                                  alt="التوقيع"
                                  className="max-h-12 w-auto object-contain"
                                />
                              ) : signatureMode === 'typed' ? (
                                <span className="text-lg italic font-bold" style={{color: fontColor}}>
                                  {toEnDigits(typedSignatureText)}
                                </span>
                              ) : (
                                <span className="text-[10px] opacity-60 italic">(مساحة التوقيع)</span>
                              )}
                            </div>
                          )}
                          <div className="text-xs font-bold" style={{color: fontColor}}>
                            {toEnDigits(signerName)}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Footer: Bottom-Right ONLY EHA-D, Center English Page Number, Bottom-Left EMPTY */}
                    <div
                      className="mt-10 border-t pt-3 flex items-center justify-between text-xs"
                      style={{borderColor: borderColor}}
                    >
                      <span className="font-mono font-bold" style={{color: borderColor}}>
                        EHA-D
                      </span>
                      <span className="font-mono font-bold" style={{color: fontColor}}>
                        {toEnDigits(pIdx + 1)}
                      </span>
                      <span className="w-10" aria-hidden="true" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Export Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825D10] px-5 py-2.5 text-xs sm:text-sm font-bold text-white cursor-pointer disabled:opacity-50"
            >
              {exporting ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>تصدير الكتاب الرسمي PDF (متعدد الصفحات)</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportPng}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#9E7316] bg-[#FCF8E8] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#8A6212] cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>تنزيل PNG فائق الدقة</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5D9AD] bg-[#FFFDF6] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#5C4B24] cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة مباشرة</span>
            </button>
            <div className="flex items-center gap-1 text-[11px] text-[#065F46] dark:text-[#6EE7B7]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>أرقام التواريخ والصفحات بالإنكليزية فقط (0-9)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
