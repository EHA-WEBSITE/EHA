import {useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Crosshair,
  Download,
  FileText,
  Grid,
  ImagePlus,
  Layers,
  Move,
  Palette,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Sliders,
  Smile,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {jsPDF} from 'jspdf';
import {AuthUser} from './AuthGate';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ZeroStorageBar} from './ZeroStorageBar';
import {getTransparentCrestDataUrl} from '../utils/crestBrand';
import {buildExportFilename} from '../utils/documentExporters';

interface FilterSettings {
  brightness: number; // 50-160 (%)
  contrast: number; // 50-160 (%)
  saturate: number; // 0-200 (%)
  grayscale: number; // 0-100 (%)
  sepia: number; // 0-100 (%)
  blur: number; // 0-8 (px)
}

interface PlacedSticker {
  id: string;
  content: string;
  x: number; // percentage 2-98
  y: number; // percentage 2-98
  size: number; // base px relative to 1000px width
  rotation: number; // -45 to 45 deg
  opacity: number; // 0.2 to 1
}

interface SavedCustomFont {
  name: string;
  dataUrl: string;
}

type StudioMode = 'designer' | 'template';
type EditorTabId = 'text' | 'canvas' | 'stickers' | 'effects';
type AspectRatioId = 'original' | '1:1' | '9:16' | '16:9' | '4:5';
type NudgeTargetType = 'text' | 'overlay' | 'sticker';
type DragTarget =
  | {type: 'text'}
  | {type: 'overlay'}
  | {type: 'sticker'; id: string}
  | null;

function getDefaultHijriDate(): string {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return '١٤٤٧ هـ';
  }
}

function getDefaultGregorianDate(): string {
  try {
    return new Intl.DateTimeFormat('ar-IQ', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const CUSTOM_FONTS_STORAGE_KEY = 'eha-custom-fonts-v1';

const DEFAULT_FILTERS: FilterSettings = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  grayscale: 0,
  sepia: 0,
  blur: 0,
};

const FILTER_PRESETS: Array<{
  id: string;
  label: string;
  values: FilterSettings;
}> = [
  {id: 'normal', label: 'أصلية', values: {...DEFAULT_FILTERS}},
  {
    id: 'warm',
    label: 'موزي دافئ',
    values: {brightness: 106, contrast: 105, saturate: 115, grayscale: 0, sepia: 25, blur: 0},
  },
  {
    id: 'crisp',
    label: 'أكاديمي حاد',
    values: {brightness: 104, contrast: 122, saturate: 105, grayscale: 0, sepia: 0, blur: 0},
  },
  {
    id: 'vivid',
    label: 'ألوان حيوية',
    values: {brightness: 105, contrast: 112, saturate: 155, grayscale: 0, sepia: 0, blur: 0},
  },
  {
    id: 'bw',
    label: 'أبيض وأسود',
    values: {brightness: 102, contrast: 118, saturate: 0, grayscale: 100, sepia: 0, blur: 0},
  },
  {
    id: 'sepia',
    label: 'كلاسيك سيبيا',
    values: {brightness: 98, contrast: 108, saturate: 85, grayscale: 0, sepia: 75, blur: 0},
  },
];

const ASPECT_RATIO_OPTIONS: Array<{id: AspectRatioId; label: string; ratio?: number}> = [
  {id: 'original', label: 'أصلي'},
  {id: '1:1', label: '1:1 مربع', ratio: 1},
  {id: '4:5', label: '4:5 منشور', ratio: 4 / 5},
  {id: '9:16', label: '9:16 ستوري', ratio: 9 / 16},
  {id: '16:9', label: '16:9 عرضي', ratio: 16 / 9},
];

const FONT_OPTIONS: Array<{value: string; label: string}> = [
  {value: 'Cairo', label: 'Cairo — عربي / إنكليزي / تركي متوازن'},
  {value: 'Tajawal', label: 'Tajawal — عربي حديث ومتوافق تركياً'},
  {value: 'Amiri', label: 'Amiri — عربي كلاسيكي فخم'},
  {value: 'Almarai', label: 'Almarai — عربي واضح وعريض'},
  {value: 'Readex Pro', label: 'Readex Pro — عربي ولاتيني عصري'},
  {value: 'Changa', label: 'Changa — هندسي بارز للعناوين'},
  {value: 'Reem Kufi', label: 'Reem Kufi — كوفي أنيق'},
  {value: 'Lalezar', label: 'Lalezar — خط عناوين ثقيل'},
  {value: 'Aref Ruqaa', label: 'Aref Ruqaa — خط الرقعة التراثي'},
  {value: 'IBM Plex Sans Arabic', label: 'IBM Plex Arabic — علمي وأكاديمي'},
  {value: 'Montserrat', label: 'Montserrat — English / Türkçe Modern'},
  {value: 'Playfair Display', label: 'Playfair Display — Editorial Serif'},
  {value: 'Poppins', label: 'Poppins — Clean Geometric'},
  {value: 'Cinzel', label: 'Cinzel — Classic Monumental'},
  {value: 'Oswald', label: 'Oswald — Bold Condensed'},
  {value: 'Cormorant Garamond', label: 'Cormorant Garamond — لاتيني وتركي كلاسيكي'},
  {value: 'IBM Plex Mono', label: 'IBM Plex Mono — هندسي رقمي'},
  {value: 'Georgia', label: 'Georgia — أنيق للنصوص الإنجليزية والتركية'},
  {value: 'Tahoma', label: 'Tahoma — دعم شامل لكل اللغات'},
];

const STICKER_PALETTE: Array<{label: string; items: string[]}> = [
  {
    label: 'طبي وعلمي',
    items: ['🩺', '⚕️', '🧬', '🔬', '💊', '🫀', '🧠', '🦴', '🩸', '🧪', '🩻', '🏥'],
  },
  {
    label: 'دراسي وإبداعي',
    items: ['📚', '🎓', '✏️', '📌', '💡', '🏆', '🥇', '✅', '⭐', '✨', '🔥', '💎'],
  },
  {
    label: 'رموز وعبارات',
    items: ['🌙', '🕌', '❤️', '🌟', '⚡', '🎯', '📣', '🔖', '🤍', '👑', '🌿', '🕊️'],
  },
];

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function applyPixelFiltersFallback(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  f: FilterSettings
) {
  if (
    f.brightness === 100 &&
    f.contrast === 100 &&
    f.saturate === 100 &&
    f.grayscale === 0 &&
    f.sepia === 0
  ) {
    return;
  }
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  const bFactor = f.brightness / 100;
  const cFactor = (f.contrast / 100 - 1) * 255;
  const cScale = f.contrast / 100;
  const sat = f.saturate / 100;
  const grayMix = f.grayscale / 100;
  const sepiaMix = f.sepia / 100;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * bFactor;
    let g = d[i + 1] * bFactor;
    let b = d[i + 2] * bFactor;

    if (cFactor !== 0) {
      r = (r - 128) * cScale + 128;
      g = (g - 128) * cScale + 128;
      b = (b - 128) * cScale + 128;
    }

    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (sat !== 1) {
      r = luma + (r - luma) * sat;
      g = luma + (g - luma) * sat;
      b = luma + (b - luma) * sat;
    }

    if (grayMix > 0) {
      r = r * (1 - grayMix) + luma * grayMix;
      g = g * (1 - grayMix) + luma * grayMix;
      b = b * (1 - grayMix) + luma * grayMix;
    }

    if (sepiaMix > 0) {
      const sr = 0.393 * r + 0.769 * g + 0.189 * b;
      const sg = 0.349 * r + 0.686 * g + 0.168 * b;
      const sb = 0.272 * r + 0.534 * g + 0.131 * b;
      r = r * (1 - sepiaMix) + sr * sepiaMix;
      g = g * (1 - sepiaMix) + sg * sepiaMix;
      b = b * (1 - sepiaMix) + sb * sepiaMix;
    }

    d[i] = Math.max(0, Math.min(255, r));
    d[i + 1] = Math.max(0, Math.min(255, g));
    d[i + 2] = Math.max(0, Math.min(255, b));
  }
  ctx.putImageData(imgData, 0, 0);
}

function createSampleCanvasDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const grad = ctx.createLinearGradient(0, 0, 1200, 800);
  grad.addColorStop(0, '#FCF8E8');
  grad.addColorStop(0.5, '#F3E8C8');
  grad.addColorStop(1, '#E5D9AD');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 800);
  return canvas.toDataURL('image/png');
}

function computeTargetDimensions(
  naturalW: number,
  naturalH: number,
  aspectRatio: AspectRatioId
): {width: number; height: number} {
  const safeW = Math.max(1, naturalW);
  const safeH = Math.max(1, naturalH);
  if (aspectRatio === 'original') {
    const maxEdge = Math.max(safeW, safeH);
    const minExportEdge = 2400;
    const maxExportEdge = 4096;
    if (maxEdge < minExportEdge) {
      const scale = minExportEdge / maxEdge;
      return {width: Math.round(safeW * scale), height: Math.round(safeH * scale)};
    }
    if (maxEdge > maxExportEdge) {
      const scale = maxExportEdge / maxEdge;
      return {width: Math.round(safeW * scale), height: Math.round(safeH * scale)};
    }
    return {width: safeW, height: safeH};
  }
  const preset = ASPECT_RATIO_OPTIONS.find((a) => a.id === aspectRatio);
  const ratio = preset?.ratio || 1;
  const baseSide = Math.min(4096, Math.max(safeW, safeH, 2400));
  if (ratio >= 1) {
    return {width: Math.round(baseSide), height: Math.round(baseSide / ratio)};
  }
  return {width: Math.round(baseSide * ratio), height: Math.round(baseSide)};
}

interface ImageWatermarkerSectionProps {
  currentUser?: AuthUser;
}

export function ImageWatermarkerSection({currentUser}: ImageWatermarkerSectionProps) {
  const isAdmin = currentUser?.role === 'admin';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const overlayFileInputRef = useRef<HTMLInputElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [studioMode, setStudioMode] = useState<StudioMode>('designer');
  const [activeTab, setActiveTab] = useState<EditorTabId>('text');
  const [exportTitle, setExportTitle] = useState('');
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [isSampleCanvas, setIsSampleCanvas] = useState(true);
  const [imageFileName, setImageFileName] = useState<string>('eha-image.png');
  const [imgWidth, setImgWidth] = useState(1200);
  const [imgHeight, setImgHeight] = useState(800);

  // Grid guides & D-Pad nudge controls
  const [showGridLines, setShowGridLines] = useState(true);
  const [nudgeStep, setNudgeStep] = useState<1 | 5>(1);
  const [nudgeTarget, setNudgeTarget] = useState<NudgeTargetType>('text');

  // Official Decree / Letter Template state ("إنشاء قالب")
  const [issueNumber, setIssueNumber] = useState('١٠٢ / ع / ٢٠٢٦');
  const [bismillahText, setBismillahText] = useState('بسم الله الرحمن الرحيم');
  const [templateSubject, setTemplateSubject] = useState('');
  const [hijriDate, setHijriDate] = useState(getDefaultHijriDate);
  const [gregorianDate, setGregorianDate] = useState(getDefaultGregorianDate);
  const [templateBody, setTemplateBody] = useState('');
  const [templateSignatureTitle, setTemplateSignatureTitle] = useState('إدارة المنصة / الجهة المصدرة');
  const [templateSignatureName, setTemplateSignatureName] = useState('');
  const [templateFontFamily, setTemplateFontFamily] = useState('Amiri');
  const [templateFontSize, setTemplateFontSize] = useState(48);
  const [templateTextColor, setTemplateTextColor] = useState('#111827');
  const [templatePaperTone, setTemplatePaperTone] = useState<'#FFFFFF' | '#FFFDF5' | '#F8FAFC'>('#FFFFFF');
  const [templateWatermarkBg, setTemplateWatermarkBg] = useState(true);

  // Canvas & aspect ratio
  const [aspectRatio, setAspectRatio] = useState<AspectRatioId>('original');
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');
  const [canvasBgColor, setCanvasBgColor] = useState('#F3E8C8');

  // Text settings (starts empty!)
  const [textString, setTextString] = useState('');
  const [fontFamily, setFontFamily] = useState('Cairo');
  const [customFonts, setCustomFonts] = useState<SavedCustomFont[]>([]);
  const [fontSize, setFontSize] = useState(44);
  const [textColor, setTextColor] = useState('#241C0B');
  const [textOpacity, setTextOpacity] = useState(1.0);
  const [textRotation, setTextRotation] = useState(0);
  const [posX, setPosX] = useState(50);
  const [posY, setPosY] = useState(50);

  const [bgEnabled, setBgEnabled] = useState(false);
  const [bgColor, setBgColor] = useState('#161209');
  const [bgOpacity, setBgOpacity] = useState(0.75);
  const [shadowEnabled, setShadowEnabled] = useState(true);
  const [strokeEnabled, setStrokeEnabled] = useState(false);
  const [strokeColor, setStrokeColor] = useState('#FFFFFF');

  // Secondary photo overlay
  const [overlaySrc, setOverlaySrc] = useState<string | null>(null);
  const [overlayX, setOverlayX] = useState(25);
  const [overlayY, setOverlayY] = useState(25);
  const [overlaySize, setOverlaySize] = useState(28); // % of stage width
  const [overlayOpacity, setOverlayOpacity] = useState(1);
  const [overlayRounded, setOverlayRounded] = useState(true);

  // Stickers
  const [stickers, setStickers] = useState<PlacedSticker[]>([]);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);

  // Effects & crest
  const [filters, setFilters] = useState<FilterSettings>({...DEFAULT_FILTERS});
  const [activePreset, setActivePreset] = useState<string>('normal');
  const [vignetteEnabled, setVignetteEnabled] = useState(false);
  const [crestWatermark, setCrestWatermark] = useState(false);
  const [crestUrl, setCrestUrl] = useState<string | null>(null);

  // Dragging & preview scale tracking
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);
  const [stageWidthPx, setStageWidthPx] = useState(600);
  const [autoClear, setAutoClear] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const cssFilterString = useMemo(
    () =>
      `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturate}%) grayscale(${filters.grayscale}%) sepia(${filters.sepia}%) blur(${filters.blur}px)`,
    [filters]
  );

  const targetDims = useMemo(
    () => computeTargetDimensions(imgWidth, imgHeight, aspectRatio),
    [imgWidth, imgHeight, aspectRatio]
  );

  const selectedSticker = useMemo(
    () => stickers.find((s) => s.id === selectedStickerId) || null,
    [stickers, selectedStickerId]
  );

  // Hydrate saved custom fonts from localStorage + load crest & sample canvas
  useEffect(() => {
    getTransparentCrestDataUrl()
      .then((u) => setCrestUrl(u))
      .catch(() => {});

    try {
      const raw = localStorage.getItem(CUSTOM_FONTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedCustomFont[];
        if (Array.isArray(parsed)) {
          setCustomFonts(parsed);
          parsed.forEach(async (cf) => {
            try {
              const ff = new FontFace(cf.name, `url(${cf.dataUrl})`);
              await ff.load();
              document.fonts.add(ff);
            } catch {
              // ignore individual broken cached font
            }
          });
        }
      }
    } catch {
      // ignore localStorage read issues
    }

    const sample = createSampleCanvasDataUrl();
    if (sample) {
      setImageSrc(sample);
      setIsSampleCanvas(true);
    }
  }, []);

  // Track rendered stage width so live font size scales accurately to export
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setStageWidthPx(rect.width);
    };
    updateSize();
    const obs = new ResizeObserver(updateSize);
    obs.observe(el);
    return () => obs.disconnect();
  }, [imageSrc, aspectRatio, imgWidth, imgHeight]);

  const handleImageUpload = (file: File | undefined) => {
    if (!file) return;
    setImageFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const url = String(e.target?.result || '');
      const img = new Image();
      img.onload = () => {
        setImgWidth(img.naturalWidth);
        setImgHeight(img.naturalHeight);
        setImageSrc(url);
        setIsSampleCanvas(false);
        setStatusMessage(`تم تحميل الصورة «${file.name}» بنجاح — يمكنك الكتابة وسحب العناصر مباشرة.`);
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  const handleOverlayUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const url = String(e.target?.result || '');
      setOverlaySrc(url);
      setStatusMessage(`تمت إضافة الصورة الإضافية «${file.name}» — اسحبها مباشرة لتغيير مكانها.`);
    };
    reader.readAsDataURL(file);
  };

  const handleCustomFontUpload = (file: File | undefined) => {
    if (!file) return;
    const cleanBase =
      file.name.replace(/\.[^/.]+$/, '').replace(/["\\]/g, '').trim() || 'CustomFont';
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = String(e.target?.result || '');
      if (!dataUrl) return;
      try {
        const fontFace = new FontFace(cleanBase, `url(${dataUrl})`);
        await fontFace.load();
        document.fonts.add(fontFace);
        setCustomFonts((prev) => {
          const next = [
            {name: cleanBase, dataUrl},
            ...prev.filter((f) => f.name !== cleanBase),
          ].slice(0, 8);
          try {
            localStorage.setItem(CUSTOM_FONTS_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // If file is very large for localStorage, keep in memory for session
          }
          return next;
        });
        setFontFamily(cleanBase);
        setStatusMessage(`تم تثبيت الخط «${cleanBase}» وحفظه في جهازك للاستخدام الدائم.`);
      } catch {
        setStatusMessage('تعذر قراءة ملف الخط. يرجى التأكد من صيغة TTF أو WOFF أو WOFF2 أو OTF.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteCustomFont = (name: string) => {
    setCustomFonts((prev) => {
      const next = prev.filter((f) => f.name !== name);
      try {
        localStorage.setItem(CUSTOM_FONTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (fontFamily === name) setFontFamily('Cairo');
  };

  const applyPreset = (presetId: string) => {
    const found = FILTER_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePreset(presetId);
    setFilters({...found.values});
  };

  const updateFilter = <K extends keyof FilterSettings>(key: K, val: number) => {
    setActivePreset('custom');
    setFilters((prev) => ({...prev, [key]: val}));
  };

  const addSticker = (content: string) => {
    const id = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const next: PlacedSticker = {
      id,
      content,
      x: 50,
      y: 35,
      size: 64,
      rotation: 0,
      opacity: 1,
    };
    setStickers((prev) => [...prev, next]);
    setSelectedStickerId(id);
  };

  const updateSticker = (id: string, patch: Partial<PlacedSticker>) => {
    setStickers((prev) => prev.map((s) => (s.id === id ? {...s, ...patch} : s)));
  };

  const removeSticker = (id: string) => {
    setStickers((prev) => prev.filter((s) => s.id !== id));
    if (selectedStickerId === id) setSelectedStickerId(null);
  };

  // --- Directional D-Pad Nudge Helper ---
  const nudgeActiveElement = (dx: number, dy: number, resetCenter = false) => {
    const clamp = (v: number) => Math.max(2, Math.min(98, Math.round((v + Number.EPSILON) * 10) / 10));
    const effTarget: NudgeTargetType =
      nudgeTarget === 'sticker' && !selectedStickerId
        ? 'text'
        : nudgeTarget === 'overlay' && !overlaySrc
        ? 'text'
        : nudgeTarget;

    if (effTarget === 'text') {
      if (resetCenter) {
        setPosX(50);
        setPosY(50);
      } else {
        setPosX((x) => clamp(x + dx));
        setPosY((y) => clamp(y + dy));
      }
    } else if (effTarget === 'overlay') {
      if (resetCenter) {
        setOverlayX(50);
        setOverlayY(50);
      } else {
        setOverlayX((x) => clamp(x + dx));
        setOverlayY((y) => clamp(y + dy));
      }
    } else if (effTarget === 'sticker' && selectedStickerId) {
      setStickers((prev) =>
        prev.map((s) =>
          s.id === selectedStickerId
            ? {
                ...s,
                x: resetCenter ? 50 : clamp(s.x + dx),
                y: resetCenter ? 50 : clamp(s.y + dy),
              }
            : s
        )
      );
    }
  };

  // --- Direct Pointer Drag-and-Drop on Stage ---
  const moveTargetToPointer = useCallback(
    (target: DragTarget, clientX: number, clientY: number) => {
      if (!target || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const pctX = Math.max(2, Math.min(98, ((clientX - rect.left) / rect.width) * 100));
      const pctY = Math.max(2, Math.min(98, ((clientY - rect.top) / rect.height) * 100));
      const roundedX = Math.round(pctX * 10) / 10;
      const roundedY = Math.round(pctY * 10) / 10;

      if (target.type === 'text') {
        setPosX(roundedX);
        setPosY(roundedY);
      } else if (target.type === 'overlay') {
        setOverlayX(roundedX);
        setOverlayY(roundedY);
      } else if (target.type === 'sticker') {
        setStickers((prev) =>
          prev.map((s) => (s.id === target.id ? {...s, x: roundedX, y: roundedY} : s))
        );
      }
    },
    []
  );

  const startDrag = (
    target: DragTarget,
    e: ReactPointerEvent<HTMLElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (target?.type === 'sticker') {
      setSelectedStickerId(target.id);
      setNudgeTarget('sticker');
    } else if (target?.type === 'overlay') {
      setNudgeTarget('overlay');
    } else if (target?.type === 'text') {
      setNudgeTarget('text');
    }
    setDragTarget(target);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragTarget) return;
    moveTargetToPointer(dragTarget, e.clientX, e.clientY);
  };

  const handleStagePointerUp = () => {
    if (dragTarget) setDragTarget(null);
  };

  // --- Ultra-HD Official Decree / Letter Template Renderer (A4 2480 x 3508 px — 300 DPI) ---
  const renderOfficialTemplateImage = async (): Promise<string> => {
    await document.fonts.ready.catch(() => {});
    const W = 2480;
    const H = 3508;
    const marginX = 165;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context error');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Crisp A4 Paper Base
    ctx.fillStyle = templatePaperTone || '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Subtle double gold/slate formal border
    ctx.strokeStyle = '#9E7316';
    ctx.lineWidth = 5;
    ctx.strokeRect(56, 56, W - 112, H - 112);
    ctx.strokeStyle = '#D9C386';
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 72, W - 144, H - 144);

    // Optional faint background watermark emblem
    let crestImg: HTMLImageElement | null = null;
    if (crestUrl) {
      crestImg = await new Promise<HTMLImageElement | null>((resolve) => {
        const ci = new Image();
        ci.onload = () => resolve(ci);
        ci.onerror = () => resolve(null);
        ci.src = crestUrl;
      });
    }

    if (templateWatermarkBg && crestImg) {
      ctx.save();
      ctx.globalAlpha = 0.055;
      const wmSize = 1150;
      ctx.drawImage(crestImg, (W - wmSize) / 2, (H - wmSize) / 2 + 120, wmSize, wmSize);
      ctx.restore();
    }

    // --- TOP-RIGHT COLUMN: "EHA" above Logo Crest, and underneath "العدد:" ---
    const topBarY = 128;
    const rightCenterX = W - marginX - 155;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#8A6212';
    ctx.font = '800 54px "Space Grotesk", "Cairo", sans-serif';
    ctx.fillText('EHA', rightCenterX, topBarY);

    if (crestImg) {
      const logoW = 195;
      const logoH = 195;
      ctx.drawImage(crestImg, rightCenterX - logoW / 2, topBarY + 62, logoW, logoH);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#1E293B';
    ctx.font = `700 36px "${templateFontFamily}", "Cairo", sans-serif`;
    ctx.fillText(`العدد : ${issueNumber.trim() || '...........'}`, W - marginX, topBarY + 286);
    ctx.restore();

    // --- TOP-CENTER COLUMN: "بسم الله الرحمن الرحيم" and underneath "م/ الموضوع" ---
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#14110A';
    ctx.font = `700 50px "Amiri", "${templateFontFamily}", serif`;
    ctx.fillText(bismillahText.trim() || 'بسم الله الرحمن الرحيم', W / 2, topBarY + 18);

    const subjectDisplay = templateSubject.trim()
      ? `م/ ${templateSubject.trim()}`
      : 'م/ ..............................';
    ctx.fillStyle = '#7D5A0E';
    ctx.font = `700 44px "${templateFontFamily}", "Cairo", sans-serif`;
    const subjLines: string[] = [];
    const subjWords = subjectDisplay.split(/\s+/);
    let curSubj = '';
    for (const w of subjWords) {
      const test = curSubj ? `${curSubj} ${w}` : w;
      if (ctx.measureText(test).width <= 900) curSubj = test;
      else {
        if (curSubj) subjLines.push(curSubj);
        curSubj = w;
      }
    }
    if (curSubj) subjLines.push(curSubj);
    subjLines.slice(0, 2).forEach((ln, idx) => {
      const yPos = topBarY + 178 + idx * 62;
      ctx.fillText(ln, W / 2, yPos);
      const lnW = ctx.measureText(ln).width;
      ctx.strokeStyle = '#B48828';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(W / 2 - lnW / 2, yPos + 54);
      ctx.lineTo(W / 2 + lnW / 2, yPos + 54);
      ctx.stroke();
    });
    ctx.restore();

    // --- TOP-LEFT COLUMN: التاريخ الهجري & التاريخ الميلادي ---
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#1E293B';
    ctx.font = `700 34px "${templateFontFamily}", "Cairo", sans-serif`;
    ctx.fillText(`التاريخ الهجري : ${hijriDate.trim() || '—'}`, marginX, topBarY + 34);
    ctx.fillText(`التاريخ الميلادي : ${gregorianDate.trim() || '—'}`, marginX, topBarY + 96);
    ctx.restore();

    // Horizontal Formal Divider
    const dividerY = 505;
    ctx.strokeStyle = '#9E7316';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(marginX, dividerY);
    ctx.lineTo(W - marginX, dividerY);
    ctx.stroke();

    // --- BODY TEXT (Multi-paragraph RTL Word Wrap) ---
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = templateTextColor || '#111827';
    const bodyPx = Math.max(32, Math.min(72, templateFontSize));
    ctx.font = `600 ${bodyPx}px "${templateFontFamily}", "Amiri", "Cairo", sans-serif`;
    const bodyLineH = bodyPx * 1.72;
    const maxBodyW = W - marginX * 2;
    const paragraphs = (templateBody || 'نص الأمر أو الكتاب الرسمي يظهر هنا...')
      .replace(/\r\n/g, '\n')
      .split('\n');

    let cursorY = dividerY + 88;
    const maxBodyY = H - 460;

    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        cursorY += bodyLineH * 0.55;
        continue;
      }
      const words = trimmed.split(/\s+/);
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width <= maxBodyW) {
          line = test;
        } else {
          if (cursorY < maxBodyY) {
            ctx.fillText(line, W - marginX, cursorY);
            cursorY += bodyLineH;
          }
          line = word;
        }
      }
      if (line && cursorY < maxBodyY) {
        ctx.fillText(line, W - marginX, cursorY);
        cursorY += bodyLineH;
      }
      cursorY += bodyPx * 0.35;
    }
    ctx.restore();

    // --- SIGNATURE FOOTER (Bottom-Left) ---
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const sigCenterX = marginX + 280;
    const sigBaseY = H - 360;
    if (templateSignatureTitle.trim()) {
      ctx.fillStyle = '#334155';
      ctx.font = `700 38px "${templateFontFamily}", "Cairo", sans-serif`;
      ctx.fillText(templateSignatureTitle.trim(), sigCenterX, sigBaseY);
    }
    if (templateSignatureName.trim()) {
      ctx.fillStyle = '#0F172A';
      ctx.font = `700 40px "${templateFontFamily}", "Cairo", sans-serif`;
      ctx.fillText(templateSignatureName.trim(), sigCenterX, sigBaseY + 68);
    }
    ctx.restore();

    // Discreet Official Footer Line
    ctx.save();
    ctx.strokeStyle = '#DFC989';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(marginX, H - 150);
    ctx.lineTo(W - marginX, H - 150);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8A6212';
    ctx.font = '600 24px "Cairo", sans-serif';
    ctx.fillText('منصة EHA — القالب الرسمي المعتمد', W / 2, H - 130);
    ctx.restore();

    return canvas.toDataURL('image/png');
  };

  // --- High-Resolution PNG Export ---
  const renderWatermarkedImage = async (): Promise<string> => {
    if (studioMode === 'template') {
      return renderOfficialTemplateImage();
    }
    if (!imageSrc) throw new Error('لا توجد صورة');
    await document.fonts.ready.catch(() => {});

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('تعذر تحميل الصورة'));
      i.src = imageSrc;
    });

    const {width: outW, height: outH} = computeTargetDimensions(
      img.naturalWidth,
      img.naturalHeight,
      aspectRatio
    );

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context error');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Fill backdrop for contain / framing
    ctx.fillStyle = canvasBgColor || '#F3E8C8';
    ctx.fillRect(0, 0, outW, outH);

    // Draw base image matching aspectRatio + fitMode
    const supportsNativeFilter = typeof ctx.filter === 'string';
    ctx.save();
    if (supportsNativeFilter) {
      ctx.filter = cssFilterString;
    }

    if (aspectRatio === 'original') {
      ctx.drawImage(img, 0, 0, outW, outH);
    } else {
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const outRatio = outW / outH;
      let drawW = outW;
      let drawH = outH;
      let dx = 0;
      let dy = 0;

      if (fitMode === 'cover') {
        if (imgRatio > outRatio) {
          drawH = outH;
          drawW = outH * imgRatio;
          dx = (outW - drawW) / 2;
        } else {
          drawW = outW;
          drawH = outW / imgRatio;
          dy = (outH - drawH) / 2;
        }
      } else {
        if (imgRatio > outRatio) {
          drawW = outW;
          drawH = outW / imgRatio;
          dy = (outH - drawH) / 2;
        } else {
          drawH = outH;
          drawW = outH * imgRatio;
          dx = (outW - drawW) / 2;
        }
      }
      ctx.drawImage(img, dx, dy, drawW, drawH);
    }
    ctx.restore();

    if (!supportsNativeFilter) {
      try {
        applyPixelFiltersFallback(ctx, outW, outH, filters);
      } catch {
        // ignore cross-origin pixel read restrictions
      }
    }

    // Vignette
    if (vignetteEnabled) {
      const cx = outW / 2;
      const cy = outH / 2;
      const radius = Math.hypot(cx, cy);
      const vignette = ctx.createRadialGradient(cx, cy, radius * 0.45, cx, cy, radius);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, 'rgba(22,18,9,0.58)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, outW, outH);
    }

    // Secondary Photo Overlay
    if (overlaySrc) {
      try {
        const ovImg = await new Promise<HTMLImageElement>((resOv, rejOv) => {
          const oi = new Image();
          oi.onload = () => resOv(oi);
          oi.onerror = rejOv;
          oi.src = overlaySrc;
        });
        const targetOvW = (overlaySize / 100) * outW;
        const targetOvH = targetOvW * (ovImg.naturalHeight / Math.max(1, ovImg.naturalWidth));
        const ox = (overlayX / 100) * outW - targetOvW / 2;
        const oy = (overlayY / 100) * outH - targetOvH / 2;
        ctx.save();
        ctx.globalAlpha = overlayOpacity;
        if (overlayRounded) {
          drawRoundedRectPath(ctx, ox, oy, targetOvW, targetOvH, Math.min(28, targetOvW * 0.1));
          ctx.clip();
        }
        ctx.drawImage(ovImg, ox, oy, targetOvW, targetOvH);
        ctx.restore();
      } catch {
        // skip if overlay fails
      }
    }

    // Stickers
    for (const s of stickers) {
      ctx.save();
      const sx = (s.x / 100) * outW;
      const sy = (s.y / 100) * outH;
      const scaledStickerPx = Math.max(20, Math.round((s.size * outW) / 1000));
      ctx.translate(sx, sy);
      ctx.rotate((s.rotation * Math.PI) / 180);
      ctx.globalAlpha = s.opacity;
      ctx.font = `${scaledStickerPx}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.content, 0, 0);
      ctx.restore();
    }

    // Optional EHA crest watermark
    if (crestWatermark && crestUrl) {
      try {
        const crestImg = await new Promise<HTMLImageElement>((resImg, rejImg) => {
          const ci = new Image();
          ci.onload = () => resImg(ci);
          ci.onerror = rejImg;
          ci.src = crestUrl;
        });
        const badgeSize = Math.max(48, Math.round(Math.min(outW, outH) * 0.085));
        const margin = Math.max(16, Math.round(badgeSize * 0.28));
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.drawImage(crestImg, outW - badgeSize - margin, margin, badgeSize, badgeSize);
        ctx.restore();
      } catch {
        // skip crest
      }
    }

    // Multi-line rotated custom text overlay
    const lines = textString
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l, _idx, arr) => l.length > 0 || arr.length === 1);

    if (textString.trim() && lines.length > 0) {
      ctx.save();
      const scaledFontSize = Math.max(14, Math.round((fontSize * outW) / 1000));
      ctx.font = `bold ${scaledFontSize}px "${fontFamily}", Cairo, Tahoma, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';

      const lineHeight = scaledFontSize * 1.38;
      const maxLineWidth = Math.max(...lines.map((line) => ctx.measureText(line).width), 40);
      const totalHeight = lines.length * lineHeight;

      const cx = (posX / 100) * outW;
      const cy = (posY / 100) * outH;

      ctx.translate(cx, cy);
      ctx.rotate((textRotation * Math.PI) / 180);

      if (bgEnabled) {
        ctx.save();
        ctx.globalAlpha = bgOpacity;
        ctx.fillStyle = bgColor;
        const padX = Math.max(20, scaledFontSize * 0.65);
        const padY = Math.max(12, scaledFontSize * 0.35);
        drawRoundedRectPath(
          ctx,
          -maxLineWidth / 2 - padX,
          -totalHeight / 2 - padY,
          maxLineWidth + padX * 2,
          totalHeight + padY * 2,
          14
        );
        ctx.fill();
        ctx.restore();
      }

      if (shadowEnabled) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
        ctx.shadowBlur = Math.max(6, scaledFontSize * 0.22);
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 3;
      }

      ctx.globalAlpha = textOpacity;
      ctx.fillStyle = textColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(2, scaledFontSize * 0.08);

      const startY = -totalHeight / 2 + lineHeight / 2;
      lines.forEach((line, idx) => {
        const yOffset = startY + idx * lineHeight;
        if (strokeEnabled) {
          ctx.strokeText(line, 0, yOffset);
        }
        ctx.fillText(line, 0, yOffset);
      });

      ctx.restore();
    }

    return canvas.toDataURL('image/png');
  };

  const resolveStudioDownloadTopic = (): string => {
    if (studioMode === 'template') {
      return templateSubject.trim() || issueNumber.trim() || 'كتاب-رسمي';
    }
    if (exportTitle.trim()) return exportTitle.trim();
    if (textString.trim()) {
      return textString.trim().split('\n')[0].slice(0, 50);
    }
    return imageFileName.replace(/\.[^/.]+$/, '') || 'تصميم-EHA';
  };

  const handleDownloadWatermarked = async (format: 'png' | 'pdf' = 'png') => {
    setIsExporting(true);
    setStatusMessage(
      studioMode === 'template'
        ? 'جاري توليد القالب الرسمي بدقة A4 فائقة (2480×3508)...'
        : 'جاري تطبيق الفلاتر والخطوط وتجهيز التصميم بدقة فائقة...'
    );
    try {
      const dataUrl = await renderWatermarkedImage();
      const topicName = resolveStudioDownloadTopic();

      if (format === 'pdf') {
        if (studioMode === 'template') {
          const pdf = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});
          pdf.addImage(dataUrl, 'PNG', 0, 0, 210, 297);
          pdf.save(buildExportFilename(topicName, '', 'pdf'));
        } else {
          const orientation = targetDims.width > targetDims.height ? 'landscape' : 'portrait';
          const pageW = orientation === 'landscape' ? 297 : 210;
          const pageH = orientation === 'landscape' ? 210 : 297;
          const pdf = new jsPDF({orientation, unit: 'mm', format: 'a4'});
          const ratio = Math.min((pageW - 12) / targetDims.width, (pageH - 12) / targetDims.height);
          const drawW = targetDims.width * ratio;
          const drawH = targetDims.height * ratio;
          pdf.addImage(
            dataUrl,
            'PNG',
            (pageW - drawW) / 2,
            (pageH - drawH) / 2,
            drawW,
            drawH
          );
          pdf.save(buildExportFilename(topicName, '', 'pdf'));
        }
      } else {
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = buildExportFilename(topicName, '', 'png');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }

      setStatusMessage(
        format === 'pdf'
          ? 'تم تنزيل ملف PDF بدقة فائقة الوضوح بنجاح.'
          : 'تم تنزيل الصورة بدقة فائقة الوضوح بنجاح.'
      );
      if (autoClear && studioMode === 'designer') {
        setTimeout(() => {
          setImageSrc(createSampleCanvasDataUrl());
          setIsSampleCanvas(true);
          setTextString('');
          setOverlaySrc(null);
          setStickers([]);
          setStatusMessage('تم التنزيل وإعادة تهيئة مساحة العمل.');
        }, 1800);
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'تعذر تصدير الملف.');
    } finally {
      setIsExporting(false);
    }
  };

  const liveScale = stageWidthPx / 1000;

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            استوديو التصميم، القوالب الرسمية، والكتابة على الصور
          </p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            الكتابة على الصور وإنشاء القوالب الرسمية فائقة الدقة
          </h1>
          <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5C4B24] dark:text-[#D4C59A]">
            صمّم صورك بنصوص وخطوط مخصصة وفلاتر وأسهم تحريك دقيقة وخطوط محاذاة، أو اختر «إنشاء قالب رسمي» لإصدار الأوامر والكتب الرسمية بشعار EHA والتاريخ الهجري والميلادي بدقة طباعة A4 فائقة.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      {/* Studio Mode Switcher: Designer vs Official Decree Template (Admin Only) */}
      {isAdmin && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setStudioMode('designer')}
            className={`inline-flex items-center gap-2 rounded-2xl border px-5 py-3 text-sm font-bold transition cursor-pointer ${
              studioMode === 'designer'
                ? 'border-[#9E7316] bg-[#9E7316] text-white shadow-md'
                : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#FCF8E8]'
            }`}
          >
            <Type className="h-4 w-4" />
            <span>الكتابة على الصور والتصميم الحر</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('template')}
            className={`inline-flex items-center gap-2 rounded-2xl border px-5 py-3 text-sm font-bold transition cursor-pointer ${
              studioMode === 'template'
                ? 'border-[#9E7316] bg-[#9E7316] text-white shadow-md'
                : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#FCF8E8]'
            }`}
          >
            <ScrollText className="h-4 w-4" />
            <span>إنشاء قالب رسمي (كتاب / أمر إداري)</span>
          </button>
        </div>
      )}

      {studioMode === 'designer' && (
        <ZeroStorageBar
          autoClearOnDownload={autoClear}
          onToggleAutoClear={setAutoClear}
          onClearNow={() => {
            setImageSrc(createSampleCanvasDataUrl());
            setIsSampleCanvas(true);
            setTextString('');
            setOverlaySrc(null);
            setStickers([]);
            setStatusMessage('تم تفريغ الصورة والنص والملصقات.');
          }}
          hasData={!isSampleCanvas || Boolean(textString.trim()) || Boolean(overlaySrc) || stickers.length > 0}
          clearLabel="إعادة تهيئة التصميم"
        />
      )}

      {statusMessage && (
        <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-3 text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">
          {statusMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Organized Controls (5 cols) */}
        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5 lg:col-span-5">
          {studioMode === 'template' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
                <h2 className="font-display font-bold text-base text-[#241C0B] dark:text-[#FAF3DC]">
                  بيانات القالب الرسمي (A4 — 2480×3508)
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setHijriDate(getDefaultHijriDate());
                    setGregorianDate(getDefaultGregorianDate());
                  }}
                  className="text-xs font-semibold text-[#9E7316] hover:underline cursor-pointer"
                >
                  تحديث التاريخ
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    العدد (تحت EHA والشعار يميناً)
                  </label>
                  <input
                    type="text"
                    value={issueNumber}
                    onChange={(e) => setIssueNumber(e.target.value)}
                    placeholder="مثال: ١٠٢ / ع / ٢٠٢٦"
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm text-[#241C0B] dark:text-[#FAF3DC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    العبارة الوسطى (أعلى الوسط)
                  </label>
                  <input
                    type="text"
                    value={bismillahText}
                    onChange={(e) => setBismillahText(e.target.value)}
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm text-[#241C0B] dark:text-[#FAF3DC]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  م/ الموضوع (يظهر تحت بسم الله الرحمن الرحيم ويُسمّى به الملف)
                </label>
                <input
                  type="text"
                  value={templateSubject}
                  onChange={(e) => setTemplateSubject(e.target.value)}
                  placeholder="مثال: أمر إداري بتكليف لجان امتحانية"
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2.5 text-sm font-semibold text-[#241C0B] dark:text-[#FAF3DC]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    التاريخ الهجري (أعلى اليسار)
                  </label>
                  <input
                    type="text"
                    value={hijriDate}
                    onChange={(e) => setHijriDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm text-[#241C0B] dark:text-[#FAF3DC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    التاريخ الميلادي (أعلى اليسار)
                  </label>
                  <input
                    type="text"
                    value={gregorianDate}
                    onChange={(e) => setGregorianDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm text-[#241C0B] dark:text-[#FAF3DC]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  نص الأمر أو الكتاب الرسمي
                </label>
                <textarea
                  rows={6}
                  value={templateBody}
                  onChange={(e) => setTemplateBody(e.target.value)}
                  placeholder="اكتب هنا نص الأمر الإداري أو الكتاب الرسمي كاملاً (يدعم تعدد الأسطر والفقرات)..."
                  className="w-full resize-y rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3 text-sm leading-7 text-[#241C0B] dark:text-[#FAF3DC]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    صفة الموقّع (أسفل اليسار)
                  </label>
                  <input
                    type="text"
                    value={templateSignatureTitle}
                    onChange={(e) => setTemplateSignatureTitle(e.target.value)}
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm text-[#241C0B] dark:text-[#FAF3DC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    الاسم / التوقيع (اختياري)
                  </label>
                  <input
                    type="text"
                    value={templateSignatureName}
                    onChange={(e) => setTemplateSignatureName(e.target.value)}
                    placeholder="الاسم الكامل"
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-sm text-[#241C0B] dark:text-[#FAF3DC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-3">
                <div>
                  <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    نوع الخط الرسمي
                  </label>
                  <select
                    value={templateFontFamily}
                    onChange={(e) => setTemplateFontFamily(e.target.value)}
                    className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
                  >
                    {customFonts.map((cf) => (
                      <option key={cf.name} value={cf.name}>
                        ★ {cf.name}
                      </option>
                    ))}
                    {FONT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    حجم خط المتن ({templateFontSize}px)
                  </label>
                  <input
                    type="range"
                    min={32}
                    max={68}
                    value={templateFontSize}
                    onChange={(e) => setTemplateFontSize(Number(e.target.value))}
                    className="w-full accent-[#9E7316] mt-2"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={templateTextColor}
                    onChange={(e) => setTemplateTextColor(e.target.value)}
                    className="h-8 w-10 rounded border border-[#E5D9AD] cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                    لون النص
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {(
                    [
                      {id: '#FFFFFF', label: 'أبيض ناصع'},
                      {id: '#FFFDF5', label: 'كريمي'},
                      {id: '#F8FAFC', label: 'رمادي ناعم'},
                    ] as const
                  ).map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setTemplatePaperTone(tone.id)}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                        templatePaperTone === tone.id
                          ? 'border-[#9E7316] bg-[#9E7316] text-white'
                          : 'border-[#E5D9AD] bg-white text-[#5C4B24]'
                      }`}
                    >
                      {tone.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer pt-1">
                <span>علامة مائية خفيفة للشعار وسط الورقة</span>
                <input
                  type="checkbox"
                  checked={templateWatermarkBg}
                  onChange={(e) => setTemplateWatermarkBg(e.target.checked)}
                  className="h-4 w-4 accent-[#9E7316]"
                />
              </label>
            </div>
          ) : (
            <>
              {/* Primary Image Upload */}
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e.target.files?.[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#C7AC68] dark:border-[#6B5A32] bg-[#FCF8E8] dark:bg-[#161209] py-3 text-xs sm:text-sm font-semibold text-[#8A6212] dark:text-[#FBBF24] hover:bg-[#F7F0D4] cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  <span>{isSampleCanvas ? 'رفع صورة من جهازك' : 'تغيير الصورة الأساسية'}</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  اسم الملف عند التحميل (اختياري — مثال: بوستر المحاضرة)
                </label>
                <input
                  type="text"
                  value={exportTitle}
                  onChange={(e) => setExportTitle(e.target.value)}
                  placeholder="يُستخدم لتسمية ملف PNG و PDF عند التنزيل"
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
                />
              </div>

              {/* 4 Clean Tool Tabs */}
              <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#FCF8E8] dark:bg-[#161209] p-1 border border-[#E5D9AD] dark:border-[#3A301A]">
                {(
                  [
                    {id: 'text', label: 'النص والخط', icon: Type},
                    {id: 'canvas', label: 'الأبعاد وصورة', icon: Layers},
                    {id: 'stickers', label: 'الملصقات', icon: Smile},
                    {id: 'effects', label: 'الفلاتر', icon: Sliders},
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg py-2 px-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#9E7316] text-white shadow-xs'
                          : 'text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#F7F0D4] dark:hover:bg-[#2A2111]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

          {/* TAB 1: Text & Fonts */}
          {studioMode === 'designer' && activeTab === 'text' && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="watermark-text"
                  className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1.5"
                >
                  أضف نصاً على الصورة (عربي / English / Türkçe — متعدد الأسطر)
                </label>
                <textarea
                  id="watermark-text"
                  rows={3}
                  value={textString}
                  onChange={(e) => setTextString(e.target.value)}
                  placeholder="أضف نصاً على الصورة... واسحبه مباشرة بالماوس أو اللمس لتحديد مكانه"
                  className="w-full resize-y rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3 text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
                />
              </div>

              {/* Font selector + Custom upload */}
              <div className="space-y-2.5 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="font-select"
                    className="text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC]"
                  >
                    نوع الخط (يدعم العربية والإنكليزية والتركية)
                  </label>
                  <input
                    ref={fontInputRef}
                    type="file"
                    accept=".ttf,.woff,.woff2,.otf"
                    onChange={(e) => handleCustomFontUpload(e.target.files?.[0])}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fontInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1 text-xs font-semibold text-[#9E7316] hover:bg-[#F7F0D4] cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>إضافة خط (TTF/WOFF)</span>
                  </button>
                </div>

                <select
                  id="font-select"
                  value={fontFamily}
                  onChange={(e) => setFontFamily(e.target.value)}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-2.5 text-sm text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
                >
                  {customFonts.map((cf) => (
                    <option key={cf.name} value={cf.name}>
                      ★ خط محفوظ: {cf.name}
                    </option>
                  ))}
                  {FONT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                {customFonts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {customFonts.map((cf) => (
                      <span
                        key={cf.name}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2 py-0.5 text-[11px]"
                      >
                        <button
                          type="button"
                          onClick={() => setFontFamily(cf.name)}
                          className="font-semibold text-[#7D5A0E] dark:text-[#FBBF24] cursor-pointer"
                        >
                          {cf.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomFont(cf.name)}
                          aria-label="حذف الخط المحفوظ"
                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Size, Opacity, Rotation, Colors */}
              <div className="grid grid-cols-2 gap-3 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    حجم الخط ({fontSize}px)
                  </label>
                  <input
                    type="range"
                    min={14}
                    max={140}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="w-full accent-[#9E7316]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    شفافية النص ({Math.round(textOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.05}
                    value={textOpacity}
                    onChange={(e) => setTextOpacity(Number(e.target.value))}
                    className="w-full accent-[#9E7316]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    تدوير النص ({textRotation}°)
                  </label>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    value={textRotation}
                    onChange={(e) => setTextRotation(Number(e.target.value))}
                    className="w-full accent-[#9E7316]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                    لون النص
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => setTextColor(e.target.value)}
                      className="h-8 w-11 rounded border border-[#E5D9AD] bg-transparent cursor-pointer"
                    />
                    <span dir="ltr" className="font-mono text-xs">
                      {textColor}
                    </span>
                  </div>
                </div>
              </div>

              {/* Fine X/Y + Background + Stroke + Shadow */}
              <div className="space-y-3 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                      أفقي ({Math.round(posX)}%)
                    </label>
                    <input
                      type="range"
                      min={2}
                      max={98}
                      value={posX}
                      onChange={(e) => setPosX(Number(e.target.value))}
                      className="w-full accent-[#9E7316]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                      عمودي ({Math.round(posY)}%)
                    </label>
                    <input
                      type="range"
                      min={2}
                      max={98}
                      value={posY}
                      onChange={(e) => setPosY(Number(e.target.value))}
                      className="w-full accent-[#9E7316]"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer">
                  <span>خلفية خلف النص</span>
                  <input
                    type="checkbox"
                    checked={bgEnabled}
                    onChange={(e) => setBgEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#9E7316]"
                  />
                </label>
                {bgEnabled && (
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="h-8 w-10 rounded border border-[#E5D9AD] bg-transparent cursor-pointer"
                    />
                    <div className="flex-1">
                      <label className="block text-[11px] text-[#6B5A32] dark:text-[#C5B488]">
                        شفافية الخلفية ({Math.round(bgOpacity * 100)}%)
                      </label>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={bgOpacity}
                        onChange={(e) => setBgOpacity(Number(e.target.value))}
                        className="w-full accent-[#9E7316]"
                      />
                    </div>
                  </div>
                )}

                <label className="flex items-center justify-between text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer">
                  <span>حد خارجي للنص (Stroke)</span>
                  <input
                    type="checkbox"
                    checked={strokeEnabled}
                    onChange={(e) => setStrokeEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#9E7316]"
                  />
                </label>
                {strokeEnabled && (
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={strokeColor}
                      onChange={(e) => setStrokeColor(e.target.value)}
                      className="h-7 w-9 rounded border border-[#E5D9AD] bg-transparent cursor-pointer"
                    />
                    <span className="text-[11px] text-[#6B5A32]">لون الإطار الخارجي</span>
                  </div>
                )}

                <label className="flex items-center justify-between text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer">
                  <span>تظليل النص (Shadow)</span>
                  <input
                    type="checkbox"
                    checked={shadowEnabled}
                    onChange={(e) => setShadowEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#9E7316]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* TAB 2: Aspect Ratio + Secondary Photo Overlay + Crest */}
          {studioMode === 'designer' && activeTab === 'canvas' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  أبعاد وإطار الصورة
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {ASPECT_RATIO_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAspectRatio(opt.id)}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-semibold cursor-pointer ${
                        aspectRatio === opt.id
                          ? 'border-[#9E7316] bg-[#9E7316] text-white'
                          : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {aspectRatio !== 'original' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setFitMode('cover')}
                      className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer ${
                        fitMode === 'cover'
                          ? 'border-[#9E7316] bg-[#F7F0D4] dark:bg-[#3A301A] text-[#7D5A0E] dark:text-[#FBBF24]'
                          : 'border-[#E5D9AD] dark:border-[#4B3E22]'
                      }`}
                    >
                      ملء الإطار (قص تلقائي)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFitMode('contain')}
                      className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer ${
                        fitMode === 'contain'
                          ? 'border-[#9E7316] bg-[#F7F0D4] dark:bg-[#3A301A] text-[#7D5A0E] dark:text-[#FBBF24]'
                          : 'border-[#E5D9AD] dark:border-[#4B3E22]'
                      }`}
                    >
                      احتواء كامل مع خلفية
                    </button>
                    {fitMode === 'contain' && (
                      <div className="col-span-2 flex items-center gap-2 pt-1">
                        <input
                          type="color"
                          value={canvasBgColor}
                          onChange={(e) => setCanvasBgColor(e.target.value)}
                          className="h-8 w-10 rounded border border-[#E5D9AD] cursor-pointer"
                        />
                        <span className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
                          لون خلفية الإطار
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Secondary Photo Overlay */}
              <div className="space-y-3 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                    إضافة صورة ثانية فوق التصميم
                  </span>
                  {overlaySrc && (
                    <button
                      type="button"
                      onClick={() => setOverlaySrc(null)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>إزالة الصورة</span>
                    </button>
                  )}
                </div>
                <input
                  ref={overlayFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleOverlayUpload(e.target.files?.[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => overlayFileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#C7AC68] dark:border-[#6B5A32] bg-[#FCF8E8] dark:bg-[#161209] py-2.5 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] hover:bg-[#F7F0D4] cursor-pointer"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>{overlaySrc ? 'تغيير الصورة الإضافية' : 'إضافة صورة أو لوجو فوق الصورة'}</span>
                </button>

                {overlaySrc && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                          الحجم ({overlaySize}%)
                        </label>
                        <input
                          type="range"
                          min={8}
                          max={80}
                          value={overlaySize}
                          onChange={(e) => setOverlaySize(Number(e.target.value))}
                          className="w-full accent-[#9E7316]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                          الشفافية ({Math.round(overlayOpacity * 100)}%)
                        </label>
                        <input
                          type="range"
                          min={0.15}
                          max={1}
                          step={0.05}
                          value={overlayOpacity}
                          onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                          className="w-full accent-[#9E7316]"
                        />
                      </div>
                    </div>
                    <label className="flex items-center justify-between text-xs font-semibold cursor-pointer">
                      <span>حواف دائرية للصورة المضافة</span>
                      <input
                        type="checkbox"
                        checked={overlayRounded}
                        onChange={(e) => setOverlayRounded(e.target.checked)}
                        className="h-4 w-4 accent-[#9E7316]"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="border-t border-[#E5D9AD] dark:border-[#3A301A] pt-3">
                <label className="flex items-center justify-between text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer">
                  <span>ختم شعار EHA في زاوية الصورة</span>
                  <input
                    type="checkbox"
                    checked={crestWatermark}
                    onChange={(e) => setCrestWatermark(e.target.checked)}
                    className="h-4 w-4 accent-[#9E7316]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* TAB 3: Stickers */}
          {studioMode === 'designer' && activeTab === 'stickers' && (
            <div className="space-y-4">
              {STICKER_PALETTE.map((group) => (
                <div key={group.label} className="space-y-1.5">
                  <div className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                    {group.label}
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {group.items.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => addSticker(em)}
                        className="flex h-10 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-xl hover:bg-[#F7F0D4] dark:hover:bg-[#2A2111] cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {selectedSticker && (
                <div className="space-y-3 rounded-xl border border-[#9E7316]/50 bg-[#FCF8E8] dark:bg-[#161209] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">
                      تعديل الملصق المحدد {selectedSticker.content}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSticker(selectedSticker.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold">
                        الحجم ({selectedSticker.size}px)
                      </label>
                      <input
                        type="range"
                        min={24}
                        max={180}
                        value={selectedSticker.size}
                        onChange={(e) =>
                          updateSticker(selectedSticker.id, {size: Number(e.target.value)})
                        }
                        className="w-full accent-[#9E7316]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold">
                        التدوير ({selectedSticker.rotation}°)
                      </label>
                      <input
                        type="range"
                        min={-45}
                        max={45}
                        value={selectedSticker.rotation}
                        onChange={(e) =>
                          updateSticker(selectedSticker.id, {rotation: Number(e.target.value)})
                        }
                        className="w-full accent-[#9E7316]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {stickers.length > 0 && (
                <div className="flex items-center justify-between text-xs text-[#6B5A32]">
                  <span>عدد الملصقات على الصورة: {stickers.length}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setStickers([]);
                      setSelectedStickerId(null);
                    }}
                    className="text-rose-700 hover:underline cursor-pointer"
                  >
                    مسح كل الملصقات
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Image Filters & Effects */}
          {studioMode === 'designer' && activeTab === 'effects' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>فلاتر ومؤثرات الصورة</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    applyPreset('normal');
                    setVignetteEnabled(false);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B5A32] hover:text-[#9E7316] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>إعادة ضبط</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {FILTER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      activePreset === preset.id
                        ? 'border-[#9E7316] bg-[#9E7316] text-white'
                        : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#F7F0D4]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                    الإضاءة ({filters.brightness}%)
                  </label>
                  <input
                    type="range"
                    min={50}
                    max={160}
                    value={filters.brightness}
                    onChange={(e) => updateFilter('brightness', Number(e.target.value))}
                    className="w-full accent-[#9E7316]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                    التباين ({filters.contrast}%)
                  </label>
                  <input
                    type="range"
                    min={50}
                    max={160}
                    value={filters.contrast}
                    onChange={(e) => updateFilter('contrast', Number(e.target.value))}
                    className="w-full accent-[#9E7316]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                    تشبع الألوان ({filters.saturate}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={filters.saturate}
                    onChange={(e) => updateFilter('saturate', Number(e.target.value))}
                    className="w-full accent-[#9E7316]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                    أبيض وأسود ({filters.grayscale}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={filters.grayscale}
                    onChange={(e) => updateFilter('grayscale', Number(e.target.value))}
                    className="w-full accent-[#9E7316]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                    تأثير دافئ / سيبيا ({filters.sepia}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={filters.sepia}
                    onChange={(e) => updateFilter('sepia', Number(e.target.value))}
                    className="w-full accent-[#9E7316]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                    التمويه / الضبابية ({filters.blur}px)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={0.5}
                    value={filters.blur}
                    onChange={(e) => updateFilter('blur', Number(e.target.value))}
                    className="w-full accent-[#9E7316]"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between pt-2 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC] cursor-pointer border-t border-[#E5D9AD] dark:border-[#3A301A]">
                <span>إطار سينمائي متدرج (Vignette)</span>
                <input
                  type="checkbox"
                  checked={vignetteEnabled}
                  onChange={(e) => setVignetteEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#9E7316]"
                />
              </label>
            </div>
          )}

          {/* Directional D-Pad Position Controller for Designer Mode */}
          {studioMode === 'designer' && (
            <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  أسهم التحريك الدقيق للموضع
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setNudgeStep(1)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                      nudgeStep === 1
                        ? 'bg-[#9E7316] text-white'
                        : 'bg-white dark:bg-[#241C0B] text-[#5C4B24] dark:text-[#D4C59A]'
                    }`}
                  >
                    1% دقيقة
                  </button>
                  <button
                    type="button"
                    onClick={() => setNudgeStep(5)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                      nudgeStep === 5
                        ? 'bg-[#9E7316] text-white'
                        : 'bg-white dark:bg-[#241C0B] text-[#5C4B24] dark:text-[#D4C59A]'
                    }`}
                  >
                    5% سريعة
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setNudgeTarget('text')}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    nudgeTarget === 'text'
                      ? 'border-[#9E7316] bg-[#9E7316] text-white'
                      : 'border-[#E5D9AD] bg-white text-[#5C4B24]'
                  }`}
                >
                  النص
                </button>
                {overlaySrc && (
                  <button
                    type="button"
                    onClick={() => setNudgeTarget('overlay')}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      nudgeTarget === 'overlay'
                        ? 'border-[#9E7316] bg-[#9E7316] text-white'
                        : 'border-[#E5D9AD] bg-white text-[#5C4B24]'
                    }`}
                  >
                    الصورة الإضافية
                  </button>
                )}
                {selectedStickerId && (
                  <button
                    type="button"
                    onClick={() => setNudgeTarget('sticker')}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      nudgeTarget === 'sticker'
                        ? 'border-[#9E7316] bg-[#9E7316] text-white'
                        : 'border-[#E5D9AD] bg-white text-[#5C4B24]'
                    }`}
                  >
                    الملصق المحدد
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5 max-w-[168px] mx-auto" dir="ltr">
                <div />
                <button
                  type="button"
                  onClick={() => nudgeActiveElement(0, -nudgeStep)}
                  title="تحريك للأعلى"
                  className="flex h-10 items-center justify-center rounded-lg border border-[#DFC989] bg-white hover:bg-[#F7EECA] text-[#241C0B] shadow-2xs cursor-pointer"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <div />
                <button
                  type="button"
                  onClick={() => nudgeActiveElement(-nudgeStep, 0)}
                  title="تحريك لليسار"
                  className="flex h-10 items-center justify-center rounded-lg border border-[#DFC989] bg-white hover:bg-[#F7EECA] text-[#241C0B] shadow-2xs cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => nudgeActiveElement(0, 0, true)}
                  title="توسيط في المنتصف"
                  className="flex h-10 items-center justify-center rounded-lg border border-[#9E7316] bg-[#FCF6DE] hover:bg-[#F5E8BA] text-[#8A6212] text-[10px] font-bold cursor-pointer"
                >
                  <Crosshair className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => nudgeActiveElement(nudgeStep, 0)}
                  title="تحريك لليمين"
                  className="flex h-10 items-center justify-center rounded-lg border border-[#DFC989] bg-white hover:bg-[#F7EECA] text-[#241C0B] shadow-2xs cursor-pointer"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
                <div />
                <button
                  type="button"
                  onClick={() => nudgeActiveElement(0, nudgeStep)}
                  title="تحريك للأسفل"
                  className="flex h-10 items-center justify-center rounded-lg border border-[#DFC989] bg-white hover:bg-[#F7EECA] text-[#241C0B] shadow-2xs cursor-pointer"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <div />
              </div>
            </div>
          )}
            </>
          )}
        </div>

        {/* Right: Interactive Live Preview & High-Res Download (7 cols) */}
        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
            <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              <Palette className="h-4 w-4 text-[#9E7316]" />
              <span>
                {studioMode === 'template'
                  ? 'معاينة القالب الرسمي المباشرة (A4 طباعة فائقة)'
                  : 'معاينة تفاعلية مباشرة'}
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#6B5A32] dark:text-[#C5B488]">
              {studioMode === 'designer' && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowGridLines((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      showGridLines
                        ? 'border-[#9E7316] bg-[#FCF6DE] text-[#8A6212]'
                        : 'border-[#E5D9AD] bg-white text-[#5C4B24]'
                    }`}
                  >
                    <Grid className="h-3.5 w-3.5" />
                    <span>{showGridLines ? 'إخفاء خطوط الترتيب' : 'إظهار خطوط الترتيب'}</span>
                  </button>
                  <span className="inline-flex items-center gap-1 font-medium text-[#8A6212] dark:text-[#FBBF24]">
                    <Move className="h-3.5 w-3.5" />
                    <span>اسحب أو حرّك بالأسهم</span>
                  </span>
                </>
              )}
              <span dir="ltr" className="font-mono font-semibold text-[#7D5A0E] dark:text-[#FBBF24]">
                {studioMode === 'template' ? '2480 × 3508 (HD)' : `${targetDims.width} × ${targetDims.height}`}
              </span>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3 flex items-center justify-center min-h-[440px]">
            {studioMode === 'template' ? (
              <div
                style={{
                  aspectRatio: '2480 / 3508',
                  backgroundColor: templatePaperTone,
                  fontFamily: `"${templateFontFamily}", "Amiri", "Cairo", serif`,
                }}
                dir="rtl"
                className="relative w-full max-w-[490px] rounded-lg shadow-lg border-2 border-[#9E7316] p-4 sm:p-5 flex flex-col justify-between overflow-hidden select-none text-[#111827]"
              >
                <div className="pointer-events-none absolute inset-1.5 border border-[#D9C386] rounded-sm" />
                {templateWatermarkBg && crestUrl && (
                  <img
                    src={crestUrl}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 object-contain opacity-[0.06]"
                  />
                )}

                <div className="relative z-10">
                  {/* Top Header Row: Right (EHA + Crest + العدد) | Center (البسملة + م/ الموضوع) | Left (التاريخ الهجري والميلادي) */}
                  <div className="grid grid-cols-3 items-start gap-2 border-b-2 border-[#9E7316] pb-3">
                    {/* Right */}
                    <div className="flex flex-col items-center text-center">
                      <span className="font-display font-extrabold text-sm sm:text-base tracking-wider text-[#8A6212]">
                        EHA
                      </span>
                      {crestUrl && (
                        <img
                          src={crestUrl}
                          alt="شعار EHA"
                          className="w-10 h-10 sm:w-12 sm:h-12 object-contain my-0.5"
                        />
                      )}
                      <div className="w-full text-right text-[10px] sm:text-[11px] font-bold text-slate-800 mt-1">
                        العدد : {issueNumber || '........'}
                      </div>
                    </div>

                    {/* Center */}
                    <div className="flex flex-col items-center text-center pt-1">
                      <div className="font-serif font-bold text-xs sm:text-sm text-[#14110A]">
                        {bismillahText || 'بسم الله الرحمن الرحيم'}
                      </div>
                      <div className="mt-4 text-[11px] sm:text-xs font-bold text-[#7D5A0E] border-b border-[#B48828] pb-0.5 leading-snug">
                        م/ {templateSubject.trim() || '....................'}
                      </div>
                    </div>

                    {/* Left */}
                    <div className="flex flex-col items-end text-left text-[9.5px] sm:text-[10.5px] font-bold text-slate-800 pt-1 space-y-1">
                      <div>التاريخ الهجري : {hijriDate || '—'}</div>
                      <div>التاريخ الميلادي : {gregorianDate || '—'}</div>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div
                    style={{
                      color: templateTextColor,
                      fontSize: `${Math.max(10, Math.round(templateFontSize * 0.25))}px`,
                    }}
                    className="mt-5 px-2 leading-relaxed whitespace-pre-wrap font-semibold min-h-[220px]"
                  >
                    {templateBody || 'اكتب نص الأمر أو الكتاب الرسمي ليظهر هنا بالمعاينة المباشرة...'}
                  </div>
                </div>

                {/* Signature Footer */}
                <div className="relative z-10 mt-6 pt-3 flex items-end justify-between border-t border-[#EFE2B8] px-2">
                  <div className="text-[9px] font-semibold text-[#8A6212]">
                    منصة EHA — القالب الرسمي
                  </div>
                  <div className="text-center text-[10px] sm:text-[11px] font-bold text-slate-800">
                    <div>{templateSignatureTitle}</div>
                    {templateSignatureName && (
                      <div className="mt-1 text-slate-950">{templateSignatureName}</div>
                    )}
                  </div>
                </div>
              </div>
            ) : imageSrc ? (
              <div
                ref={stageRef}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerUp}
                onPointerCancel={handleStagePointerUp}
                style={{
                  aspectRatio: `${targetDims.width} / ${targetDims.height}`,
                  backgroundColor: canvasBgColor,
                  width: '100%',
                  maxWidth: aspectRatio === '9:16' ? '340px' : '100%',
                  maxHeight: '560px',
                }}
                className="relative overflow-hidden rounded-lg shadow-md touch-none select-none"
              >
                <img
                  src={imageSrc}
                  alt="معاينة الصورة المعدلة"
                  draggable={false}
                  style={{filter: cssFilterString}}
                  className={`h-full w-full block ${
                    aspectRatio !== 'original' && fitMode === 'contain'
                      ? 'object-contain'
                      : 'object-cover'
                  }`}
                />

                {/* Alignment Grid Lines Overlay (Preview ONLY, never baked into exports) */}
                {showGridLines && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
                    <div className="absolute left-1/3 top-0 bottom-0 w-px border-l border-dashed border-[#9E7316]/50" />
                    <div className="absolute left-2/3 top-0 bottom-0 w-px border-l border-dashed border-[#9E7316]/50" />
                    <div className="absolute top-1/3 left-0 right-0 h-px border-t border-dashed border-[#9E7316]/50" />
                    <div className="absolute top-2/3 left-0 right-0 h-px border-t border-dashed border-[#9E7316]/50" />
                    <div className="absolute left-1/2 top-0 bottom-0 w-px bg-rose-500/45" />
                    <div className="absolute top-1/2 left-0 right-0 h-px bg-rose-500/45" />
                  </div>
                )}

                {isSampleCanvas && !textString.trim() && !overlaySrc && stickers.length === 0 && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                    <p className="font-display text-lg font-bold text-[#7D5A0E]">
                      ارفع صورتك أو اكتب مباشرة على مساحة التصميم
                    </p>
                    <p className="mt-1 text-xs text-[#6B5A32]">
                      يمكنك تحريك النص والصورة الإضافية والملصقات بسحبها مباشرة أو بالأسهم
                    </p>
                  </div>
                )}

                {vignetteEnabled && (
                  <div
                    aria-hidden="true"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(0,0,0,0) 45%, rgba(22,18,9,0.58) 100%)',
                    }}
                    className="pointer-events-none absolute inset-0"
                  />
                )}

                {/* Draggable Secondary Photo Overlay */}
                {overlaySrc && (
                  <img
                    src={overlaySrc}
                    alt="صورة إضافية"
                    draggable={false}
                    onPointerDown={(e) => startDrag({type: 'overlay'}, e)}
                    style={{
                      position: 'absolute',
                      left: `${overlayX}%`,
                      top: `${overlayY}%`,
                      width: `${overlaySize}%`,
                      opacity: overlayOpacity,
                      transform: 'translate(-50%, -50%)',
                      borderRadius: overlayRounded ? '12px' : '0px',
                      cursor: dragTarget?.type === 'overlay' ? 'grabbing' : 'grab',
                    }}
                    className={`touch-none select-none shadow-md ${
                      dragTarget?.type === 'overlay' ? 'ring-2 ring-[#9E7316]' : 'hover:ring-2 hover:ring-[#9E7316]/60'
                    }`}
                  />
                )}

                {/* Draggable Stickers */}
                {stickers.map((s) => {
                  const isSelected = selectedStickerId === s.id;
                  return (
                    <div
                      key={s.id}
                      onPointerDown={(e) => startDrag({type: 'sticker', id: s.id}, e)}
                      style={{
                        position: 'absolute',
                        left: `${s.x}%`,
                        top: `${s.y}%`,
                        fontSize: `${Math.max(18, Math.round(s.size * liveScale))}px`,
                        lineHeight: 1,
                        opacity: s.opacity,
                        transform: `translate(-50%, -50%) rotate(${s.rotation}deg)`,
                        cursor: 'grab',
                      }}
                      className={`touch-none select-none rounded-lg px-1 transition-shadow ${
                        isSelected ? 'ring-2 ring-[#9E7316] bg-white/10' : 'hover:ring-1 hover:ring-[#9E7316]/50'
                      }`}
                    >
                      {s.content}
                    </div>
                  );
                })}

                {crestWatermark && crestUrl && (
                  <img
                    src={crestUrl}
                    alt="شعار EHA"
                    draggable={false}
                    className="pointer-events-none absolute right-3 top-3 h-10 w-10 sm:h-12 sm:w-12 object-contain opacity-90"
                  />
                )}

                {/* Draggable Text Overlay */}
                {textString.trim() && (
                  <div
                    onPointerDown={(e) => startDrag({type: 'text'}, e)}
                    style={{
                      position: 'absolute',
                      left: `${posX}%`,
                      top: `${posY}%`,
                      transform: `translate(-50%, -50%) rotate(${textRotation}deg)`,
                      fontFamily: `"${fontFamily}", Cairo, Tahoma, sans-serif`,
                      fontSize: `${Math.max(12, Math.round(fontSize * liveScale))}px`,
                      fontWeight: 700,
                      lineHeight: 1.38,
                      color: textColor,
                      opacity: textOpacity,
                      backgroundColor: bgEnabled ? bgColor : 'transparent',
                      padding: bgEnabled ? '6px 14px' : '2px 4px',
                      borderRadius: '10px',
                      textShadow: shadowEnabled ? '2px 2px 6px rgba(0,0,0,0.72)' : 'none',
                      WebkitTextStroke: strokeEnabled ? `1px ${strokeColor}` : '0px transparent',
                      whiteSpace: 'pre-wrap',
                      textAlign: 'center',
                      maxWidth: '92%',
                      cursor: dragTarget?.type === 'text' ? 'grabbing' : 'grab',
                    }}
                    className="touch-none select-none hover:outline-dashed hover:outline-1 hover:outline-[#9E7316]"
                  >
                    {textString}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-[#6B5A32]">يرجى رفع صورة للبدء.</div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
              الخط الحالي:{' '}
              <strong className="text-[#241C0B] dark:text-[#FAF3DC]">
                {studioMode === 'template' ? templateFontFamily : fontFamily}
              </strong>
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isExporting || (studioMode === 'designer' && !imageSrc)}
                onClick={() => void handleDownloadWatermarked('pdf')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#9E7316] bg-[#FCF6DE] hover:bg-[#F5E8BA] px-4 py-3 text-sm font-semibold text-[#7D5A0E] disabled:opacity-50 cursor-pointer"
              >
                <FileText className="h-4 w-4" />
                <span>تحميل PDF فائق الدقة</span>
              </button>
              <button
                type="button"
                disabled={isExporting || (studioMode === 'designer' && !imageSrc)}
                onClick={() => void handleDownloadWatermarked('png')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer shadow-md"
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>جاري التصدير فائق الدقة...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>تحميل PNG فائق الدقة</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
