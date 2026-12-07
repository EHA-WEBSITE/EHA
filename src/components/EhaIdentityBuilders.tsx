import React, {useEffect, useRef, useState} from 'react';
import {
  Camera,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  SwitchCamera,
  Upload,
} from 'lucide-react';
import {jsPDF} from 'jspdf';
import {getTransparentCrestDataUrl} from '../utils/crestBrand';

type BuilderKind = 'passport' | 'idcard';
type PassportCoverTheme = 'navy' | 'emerald' | 'burgundy';

const PASSPORT_THEMES: Record<
  PassportCoverTheme,
  {label: string; grad0: string; grad1: string; grad2: string; accent: string}
> = {
  navy: {
    label: 'أزرق ملكي قياسي',
    grad0: '#081D40',
    grad1: '#0E2E63',
    grad2: '#05132B',
    accent: '#E8C56B',
  },
  emerald: {
    label: 'أخضر دبلوماسي',
    grad0: '#0B3524',
    grad1: '#14533A',
    grad2: '#072217',
    accent: '#F0D078',
  },
  burgundy: {
    label: 'عنابي ملكي',
    grad0: '#4A0E1E',
    grad1: '#6D182F',
    grad2: '#2F0812',
    accent: '#F3D27A',
  },
};

function toEnDigits(input: string | number): string {
  return String(input ?? '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

interface PassportData {
  fullNameAr: string;
  fullNameEn: string;
  passportNo: string;
  nationalId: string;
  nationalityAr: string;
  nationalityEn: string;
  gender: 'M' | 'F';
  dob: string;
  birthPlace: string;
  bloodGroup: string;
  specialty: string;
  issueDate: string;
  expiryDate: string;
  authority: string;
  coverTheme: PassportCoverTheme;
  photoDataUrl: string | null;
}

interface UnifiedIdData {
  fullNameAr: string;
  fullNameEn: string;
  motherName: string;
  nationalNumber: string;
  familyNumber: string;
  cardSerial: string;
  governorate: string;
  birthPlace: string;
  dob: string;
  gender: 'ذكر / M' | 'أنثى / F';
  bloodGroup: string;
  issueDate: string;
  expiryDate: string;
  issuerOffice: string;
  photoDataUrl: string | null;
}

function randomDigits(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += String(Math.floor(Math.random() * 10));
  }
  return out;
}

function getTodayIso(): string {
  return toEnDigits(new Date().toISOString().slice(0, 10));
}

function getExpiryIso(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  return toEnDigits(d.toISOString().slice(0, 10));
}

function buildMrzLines(data: PassportData): [string, string] {
  const cleanName = (data.fullNameEn || 'EHA HOLDER')
    .toUpperCase()
    .replace(/[^A-Z ]+/g, ' ')
    .trim()
    .replace(/\s+/g, '<');
  const line1Raw = `P<EHA${cleanName}`;
  const line1 = line1Raw.padEnd(44, '<').slice(0, 44);
  const pNo = toEnDigits(data.passportNo || 'A00000001')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .padEnd(9, '<')
    .slice(0, 9);
  const dobCompact = toEnDigits(data.dob || '1995-01-01')
    .replace(/-/g, '')
    .slice(2, 8)
    .padEnd(6, '0');
  const expCompact = toEnDigits(data.expiryDate || '2034-01-01')
    .replace(/-/g, '')
    .slice(2, 8)
    .padEnd(6, '0');
  const nid = toEnDigits(data.nationalId || '000000000000')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .padEnd(14, '<')
    .slice(0, 14);
  const line2Raw = `${pNo}4EHA${dobCompact}${data.gender}${expCompact}8${nid}`;
  const line2 = line2Raw.padEnd(44, '<').slice(0, 44);
  return [line1, line2];
}

function loadImgElement(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCrestCentered(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  maxBoxSize: number
) {
  if (!img) return;
  const aspect = img.width / Math.max(1, img.height);
  let drawW = maxBoxSize;
  let drawH = drawW / aspect;
  if (drawH > maxBoxSize) {
    drawH = maxBoxSize;
    drawW = drawH * aspect;
  }
  ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
}

function drawQrPattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  seedStr: string
) {
  const grid = 21;
  const cell = size / grid;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x - 6, y - 6, size + 12, size + 12);
  ctx.strokeStyle = '#0D5C63';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 6, y - 6, size + 12, size + 12);

  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const drawFinder = (fx: number, fy: number) => {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x + fx * cell, y + fy * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + (fx + 1) * cell, y + (fy + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x + (fx + 2) * cell, y + (fy + 2) * cell, 3 * cell, 3 * cell);
  };

  drawFinder(0, 0);
  drawFinder(grid - 7, 0);
  drawFinder(0, grid - 7);

  ctx.fillStyle = '#0F172A';
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= grid - 8;
      const inBottomLeft = r >= grid - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      if ((hash >>> 0) % 3 !== 0) {
        ctx.fillRect(x + c * cell, y + r * cell, cell * 0.92, cell * 0.92);
      }
    }
  }
}

function drawPhotoContainOrCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const aspectImg = img.width / Math.max(1, img.height);
  const aspectBox = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (aspectImg > aspectBox) {
    sw = img.height * aspectBox;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / aspectBox;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawMicrotextFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  phrase: string,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = '700 10px "Courier New", monospace';
  ctx.textBaseline = 'middle';
  const unit = phrase.trim() + ' • ';
  const unitW = ctx.measureText(unit).width || 120;
  const countH = Math.ceil(w / unitW);
  const fullH = unit.repeat(countH);

  ctx.beginPath();
  ctx.rect(x, y - 8, w, 16);
  ctx.clip();
  ctx.textAlign = 'left';
  ctx.fillText(fullH, x, y);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = color;
  ctx.font = '700 10px "Courier New", monospace';
  ctx.textBaseline = 'middle';
  ctx.beginPath();
  ctx.rect(x, y + h - 8, w, 16);
  ctx.clip();
  ctx.textAlign = 'left';
  ctx.fillText(fullH, x, y + h);
  ctx.restore();
}

interface PhotoCapturePanelProps {
  photoDataUrl: string | null;
  onChangePhoto: (url: string | null) => void;
  label?: string;
}

function PhotoCapturePanel({photoDataUrl, onChangePhoto, label}: PhotoCapturePanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const startCamera = async (desiredFacing: 'user' | 'environment' = facingMode) => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('المتصفح الحالي لا يدعم تشغيل الكاميرا مباشرة. استخدم زر رفع صورة.');
      return;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraBusy(true);
    setCameraOpen(true);

    const attempts: MediaStreamConstraints[] = [
      {video: {facingMode: {ideal: desiredFacing}, width: {ideal: 1280}, height: {ideal: 960}}, audio: false},
      {video: {facingMode: desiredFacing}, audio: false},
      {video: true, audio: false},
    ];

    let obtained: MediaStream | null = null;
    for (const c of attempts) {
      try {
        obtained = await navigator.mediaDevices.getUserMedia(c);
        if (obtained) break;
      } catch {
        // try fallback constraints
      }
    }

    setCameraBusy(false);
    if (!obtained) {
      setCameraOpen(false);
      setCameraError('تعذر الوصول إلى الكاميرا (تحقق من الأذونات أو عدم استخدامها بتطبيق آخر)، يمكنك رفع صورة من الجهاز.');
      return;
    }

    streamRef.current = obtained;
    const vid = videoRef.current;
    if (vid) {
      vid.srcObject = obtained;
      vid.muted = true;
      vid.setAttribute('playsinline', 'true');
      await vid.play().catch(() => {});
    }
  };

  useEffect(() => {
    if (cameraOpen && streamRef.current && videoRef.current) {
      const vid = videoRef.current;
      if (vid.srcObject !== streamRef.current) {
        vid.srcObject = streamRef.current;
        vid.muted = true;
        vid.setAttribute('playsinline', 'true');
        vid.play().catch(() => {});
      }
    }
  }, [cameraOpen]);

  const handleCaptureFrame = () => {
    const vid = videoRef.current;
    if (!vid || vid.readyState < 2) {
      setCameraError('الكاميرا لا تزال قيد التهيئة، انتظر لحظة ثم التقط الصورة.');
      return;
    }
    const vw = vid.videoWidth || 640;
    const vh = vid.videoHeight || 480;
    const targetAspect = 3 / 4;
    let sw = vw;
    let sh = vh;
    let sx = 0;
    let sy = 0;
    if (vw / vh > targetAspect) {
      sw = Math.round(vh * targetAspect);
      sx = Math.round((vw - sw) / 2);
    } else {
      sh = Math.round(vw / targetAspect);
      sy = Math.round((vh - sh) / 2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(vid, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
    onChangePhoto(dataUrl);
    stopCamera();
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangePhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-xl border border-[#D9A74A]/60 dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24] flex items-center gap-1.5">
          <Camera className="h-4 w-4" />
          <span>{label || 'الصورة الشخصية الرسمية (كاميرا مباشرة أو رفع ملف)'}</span>
        </span>
        <div className="flex flex-wrap gap-1.5">
          {!cameraOpen ? (
            <button
              type="button"
              onClick={() => startCamera(facingMode)}
              disabled={cameraBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{cameraBusy ? 'جاري التشغيل...' : 'فتح الكاميرا'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  const next = facingMode === 'user' ? 'environment' : 'user';
                  setFacingMode(next);
                  startCamera(next);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D9A74A] bg-[#FFFDF6] px-2.5 py-1.5 text-xs font-semibold text-[#7D5A0E] cursor-pointer"
              >
                <SwitchCamera className="h-3.5 w-3.5" />
                <span>تبديل الكاميرا</span>
              </button>
              <button
                type="button"
                onClick={handleCaptureFrame}
                className="inline-flex items-center gap-1 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>التقاط الصورة الآن</span>
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 cursor-pointer"
              >
                إغلاق
              </button>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleFileUpload(e.target.files?.[0])}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-1.5 text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>رفع صورة</span>
          </button>

          {photoDataUrl && (
            <button
              type="button"
              onClick={() => onChangePhoto(null)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>مسح</span>
            </button>
          )}
        </div>
      </div>

      {cameraError && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {cameraError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        {cameraOpen && (
          <div className="relative w-48 aspect-[3/4] overflow-hidden rounded-xl border-2 border-[#9E7316] bg-black shadow-inner">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
            />
            <div className="pointer-events-none absolute inset-4 rounded-full border border-dashed border-[#FDE68A]/70" />
          </div>
        )}

        <div className="flex items-center gap-3">
          <div className="h-28 w-21 overflow-hidden rounded-lg border border-[#C7AC68] bg-[#FFFDF6] dark:bg-[#1E190E] flex items-center justify-center">
            {photoDataUrl ? (
              <img src={photoDataUrl} alt="الصورة الملتقطة" className="h-full w-full object-cover" />
            ) : (
              <span className="text-[11px] text-center px-2 text-[#8A7548]">بدون صورة</span>
            )}
          </div>
          <p className="text-[11px] text-[#6B5A32] dark:text-[#C5B488] max-w-xs leading-relaxed">
            التقط صورة شخصية واضحة بخلفية فاتحة أو ارفع صورة جاهزة؛ ستُدمج تلقائياً بدقة 300 DPI داخل ملف الـ PDF الرسمي القابل للطباعة.
          </p>
        </div>
      </div>
    </div>
  );
}

export function EhaIdentityBuilders({initialMode = 'passport'}: {initialMode?: BuilderKind}) {
  const [builder, setBuilder] = useState<BuilderKind>(initialMode);
  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [previewPassportPage, setPreviewPassportPage] = useState<'cover' | 'bio' | 'visa' | 'back'>('bio');
  const [resolvedCrestUrl, setResolvedCrestUrl] = useState<string>(
    '/assets/aistudio/IMG_20261130_224100_908_eeb78407.png'
  );

  useEffect(() => {
    getTransparentCrestDataUrl()
      .then((u) => {
        if (u) setResolvedCrestUrl(u);
      })
      .catch(() => {});
  }, []);

  const [passport, setPassport] = useState<PassportData>(() => ({
    fullNameAr: 'د. أحمد محمد علي',
    fullNameEn: 'AHMED MOHAMMED ALI',
    passportNo: `A${randomDigits(8)}`,
    nationalId: `1995${randomDigits(8)}`,
    nationalityAr: 'KINGDOM OF EHA',
    nationalityEn: 'KINGDOM OF EHA',
    gender: 'M',
    dob: '1995-04-12',
    birthPlace: 'Royal Capital / العاصمة الملكية',
    bloodGroup: 'O+',
    specialty: 'Physician / طبيب مقيم',
    issueDate: getTodayIso(),
    expiryDate: getExpiryIso(8),
    authority: 'GENERAL DIRECTORATE OF PASSPORTS · KINGDOM OF EHA',
    coverTheme: 'navy',
    photoDataUrl: null,
  }));

  const [idCard, setIdCard] = useState<UnifiedIdData>(() => ({
    fullNameAr: 'أحمد محمد علي الحسن',
    fullNameEn: 'AHMED MOHAMMED ALI',
    motherName: 'سارة كريم عبد الله',
    nationalNumber: `1995${randomDigits(8)}`,
    familyNumber: `FG${randomDigits(8)}`,
    cardSerial: `EHA-${randomDigits(8)}`,
    governorate: 'العاصمة الملكية',
    birthPlace: 'العاصمة',
    dob: '1995-04-12',
    gender: 'ذكر / M',
    bloodGroup: 'O+',
    issueDate: getTodayIso(),
    expiryDate: getExpiryIso(10),
    issuerOffice: 'GENERAL DIRECTORATE OF CIVIL STATUS — KINGDOM OF EHA',
    photoDataUrl: null,
  }));

  const [mrzLine1, mrzLine2] = buildMrzLines(passport);

  // Portrait Proportions: 88mm x 125mm => 1040 x 1476 @ 300 DPI
  const renderPassportCoverCanvas = async (
    targetCanvas?: HTMLCanvasElement
  ): Promise<HTMLCanvasElement> => {
    const W = 1040;
    const H = 1476;
    const canvas = targetCanvas || document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    if (document.fonts?.ready) await document.fonts.ready;

    // Clean leather gradient ONLY (NO background watermark on Front Cover)
    const theme = PASSPORT_THEMES[passport.coverTheme || 'navy'];
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.grad0);
    grad.addColorStop(0.5, theme.grad1);
    grad.addColorStop(1, theme.grad2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Gold foil double frame
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(46, 46, W - 92, H - 92);
    ctx.lineWidth = 2;
    ctx.strokeRect(62, 62, W - 124, H - 124);

    // Top Sovereign Kingdom of EHA gold typography
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = theme.accent;
    ctx.font = '700 62px "Amiri", Georgia, serif';
    ctx.fillText('مـمـلـكـة EHA', W / 2, 145);

    ctx.font = '700 40px Georgia, serif';
    ctx.fillText('KINGDOM OF EHA', W / 2, 240);

    // Centered crisp golden EHA crest (NO background pattern behind it)
    const crestUrl = await getTransparentCrestDataUrl();
    const crestImg = await loadImgElement(crestUrl);
    if (crestImg) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = 16;
      drawCrestCentered(ctx, crestImg, W / 2, 590, 410);
      ctx.restore();
    }

    // Lower Title: PASSPORT (NO HOLDER NAME OR PASSPORT NO ON FRONT COVER)
    ctx.fillStyle = theme.accent;
    ctx.font = '700 64px "Amiri", Georgia, serif';
    ctx.fillText('جــواز ســفــر', W / 2, 910);

    ctx.font = '700 46px Georgia, serif';
    ctx.fillText('PASSPORT', W / 2, 1005);

    // Standard Biometric E-Passport ICAO Chip Emblem at bottom
    const bx = W / 2 - 48;
    const by = 1185;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, bx, by, 96, 60, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx, by + 30);
    ctx.lineTo(bx + 30, by + 30);
    ctx.moveTo(bx + 66, by + 30);
    ctx.lineTo(bx + 96, by + 30);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, by + 30, 15, 0, Math.PI * 2);
    ctx.stroke();

    return canvas;
  };

  const renderPassportBioCanvas = async (
    targetCanvas?: HTMLCanvasElement
  ): Promise<HTMLCanvasElement> => {
    const W = 1040;
    const H = 1476;
    const canvas = targetCanvas || document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    if (document.fonts?.ready) await document.fonts.ready;

    // Polycarbonate rainbow gradient security base
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#F6F9FD');
    bg.addColorStop(0.35, '#EAF3F8');
    bg.addColorStop(0.68, '#F8F2E4');
    bg.addColorStop(1, '#EBF3EC');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Intricate guilloche lines
    ctx.save();
    ctx.strokeStyle = 'rgba(13, 61, 102, 0.085)';
    ctx.lineWidth = 1.4;
    for (let y = 160; y < H - 230; y += 22) {
      ctx.beginPath();
      for (let x = 28; x <= W - 28; x += 22) {
        const wy = y + Math.sin(x * 0.018 + y * 0.025) * 9;
        if (x === 28) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    ctx.restore();

    drawMicrotextFrame(
      ctx,
      30,
      30,
      W - 60,
      H - 60,
      `KINGDOM OF EHA ${toEnDigits(passport.passportNo)} EHA-D`,
      'rgba(10, 34, 73, 0.35)'
    );

    const theme = PASSPORT_THEMES[passport.coverTheme || 'navy'];
    const hdrGrad = ctx.createLinearGradient(34, 40, W - 34, 170);
    hdrGrad.addColorStop(0, theme.grad0);
    hdrGrad.addColorStop(1, theme.grad1);
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(34, 42, W - 68, 134);

    const crestUrl = await getTransparentCrestDataUrl();
    const crestImg = await loadImgElement(crestUrl);
    if (crestImg) {
      // Page Security Watermark: ONLY the EHA Crest
      ctx.save();
      ctx.globalAlpha = 0.13;
      drawCrestCentered(ctx, crestImg, W * 0.64, 720, 480);
      ctx.restore();
      drawCrestCentered(ctx, crestImg, W - 102, 108, 104);
    }

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F3D278';
    ctx.font = '700 28px Georgia, serif';
    ctx.fillText('KINGDOM OF EHA', 56, 60);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 22px "Cairo", Arial, sans-serif';
    ctx.fillText('مـمـلـكـة EHA · EHA-D', 56, 100);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 17px "Courier New", monospace';
    ctx.fillText(`TYPE: P   CODE: EHA   NO: ${toEnDigits(passport.passportNo)}`, 56, 136);

    // Primary Portrait Photo
    const px = 54;
    const py = 212;
    const pw = 315;
    const ph = 420;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, px - 6, py - 6, pw + 12, ph + 12, 10);
    ctx.fill();
    ctx.strokeStyle = '#0A2249';
    ctx.lineWidth = 3;
    ctx.stroke();

    const portraitImg = await loadImgElement(passport.photoDataUrl);
    if (portraitImg) {
      drawPhotoContainOrCover(ctx, portraitImg, px, py, pw, ph);
      // Secondary anti-forgery ghost laser portrait
      ctx.save();
      ctx.globalAlpha = 0.24;
      drawPhotoContainOrCover(ctx, portraitImg, px + 58, py + ph + 32, 150, 200);
      ctx.restore();
    } else {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.font = '700 22px "Cairo", Arial, sans-serif';
      ctx.fillText('صورة حامل الجواز', px + pw / 2, py + ph / 2);
    }

    // Holographic OVI security medallion overlapping portrait corner
    ctx.save();
    const oviGrad = ctx.createRadialGradient(
      px + pw - 20,
      py + ph - 20,
      8,
      px + pw - 20,
      py + ph - 20,
      62
    );
    oviGrad.addColorStop(0, 'rgba(212, 175, 55, 0.72)');
    oviGrad.addColorStop(0.6, 'rgba(14, 116, 144, 0.45)');
    oviGrad.addColorStop(1, 'rgba(212, 175, 55, 0.15)');
    ctx.fillStyle = oviGrad;
    ctx.beginPath();
    ctx.arc(px + pw - 20, py + ph - 20, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (crestImg) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      drawCrestCentered(ctx, crestImg, px + pw - 20, py + ph - 20, 96);
      ctx.restore();
    }

    const fx = 415;
    let fy = 212;
    const drawBioField = (lbl: string, val: string, arabicVal?: string) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0D4F6C';
      ctx.font = '700 16px "Cairo", Arial, sans-serif';
      ctx.fillText(lbl, fx, fy);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 24px "Courier New", monospace';
      ctx.fillText(toEnDigits(val || '—'), fx, fy + 24);
      if (arabicVal) {
        ctx.textAlign = 'right';
        ctx.font = '700 24px "Cairo", Arial, sans-serif';
        ctx.fillText(toEnDigits(arabicVal), W - 52, fy + 24);
        fy += 88;
      } else {
        fy += 74;
      }
      ctx.strokeStyle = 'rgba(13, 79, 108, 0.2)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fx, fy - 14);
      ctx.lineTo(W - 52, fy - 14);
      ctx.stroke();
    };

    drawBioField('PASSPORT NO. / رقم الجواز', passport.passportNo);
    drawBioField('FULL NAME / الاسم الكامل', passport.fullNameEn, passport.fullNameAr);
    drawBioField('NATIONAL ID / الرقم الوطني', passport.nationalId);
    drawBioField('NATIONALITY / الجنسية', passport.nationalityEn, passport.nationalityAr);
    drawBioField(
      'DATE OF BIRTH & SEX / الميلاد والجنس',
      `${passport.dob}   (${passport.gender})`,
      passport.bloodGroup
    );
    drawBioField('PLACE OF BIRTH / محل الولادة', passport.birthPlace);
    drawBioField('ISSUE DATE / الإصدار', passport.issueDate);
    drawBioField('EXPIRY DATE / النفاذ', passport.expiryDate);
    drawBioField('AUTHORITY / سلطة الإصدار', passport.authority);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#475569';
    ctx.font = '700 20px "Courier New", monospace';
    ctx.fillText('2', W / 2, H - 275);

    const mrzY = H - 236;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillRect(34, mrzY, W - 68, 196);
    ctx.strokeStyle = '#0A2249';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(34, mrzY);
    ctx.lineTo(W - 34, mrzY);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'left';
    ctx.font = '700 30px "Courier New", monospace';
    ctx.fillText(mrzLine1, 56, mrzY + 46);
    ctx.fillText(mrzLine2, 56, mrzY + 108);

    return canvas;
  };

  const renderPassportVisaPageCanvas = async (
    pageNumber: number,
    targetCanvas?: HTMLCanvasElement
  ): Promise<HTMLCanvasElement> => {
    const W = 1040;
    const H = 1476;
    const canvas = targetCanvas || document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    // Security pastel anti-forgery backdrop alternating tints across booklet
    const isAlt = pageNumber % 2 === 0;
    const bg = ctx.createLinearGradient(0, 0, W, H);
    if (isAlt) {
      bg.addColorStop(0, '#F5F9F7');
      bg.addColorStop(0.5, '#EDF5F0');
      bg.addColorStop(1, '#F8F3E6');
    } else {
      bg.addColorStop(0, '#F9F7F0');
      bg.addColorStop(0.5, '#F2F6FA');
      bg.addColorStop(1, '#EDF4EE');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Intricate dual-frequency guilloche lines (anti-scanner protection)
    ctx.save();
    ctx.strokeStyle = isAlt ? 'rgba(20, 83, 58, 0.08)' : 'rgba(11, 46, 99, 0.08)';
    ctx.lineWidth = 1.3;
    for (let y = 90; y < H - 90; y += 20) {
      ctx.beginPath();
      for (let x = 44; x <= W - 44; x += 18) {
        const wy =
          y +
          Math.sin(x * 0.015 + y * 0.02 + pageNumber) * 10 +
          Math.cos(x * 0.035 - y * 0.01) * 5;
        if (x === 44) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    ctx.restore();

    drawMicrotextFrame(
      ctx,
      42,
      44,
      W - 84,
      H - 88,
      `KINGDOM OF EHA PASSPORT PAGE ${toEnDigits(pageNumber)} ${toEnDigits(passport.passportNo)}`,
      'rgba(10, 34, 73, 0.36)'
    );

    ctx.strokeStyle = 'rgba(138, 98, 18, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(54, 58, W - 108, H - 116);

    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 34, 73, 0.72)';
    ctx.font = '700 24px "Amiri", Georgia, serif';
    ctx.fillText('التأشيرات والملاحظات الرسمية · VISAS & OBSERVATIONS', W / 2, 82);

    // Page Background Watermark: ONLY the EHA Crest (clean, sharp, anti-forgery)
    const crestUrl = await getTransparentCrestDataUrl();
    const crestImg = await loadImgElement(crestUrl);
    if (crestImg) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      drawCrestCentered(ctx, crestImg, W / 2, H / 2 - 20, 560);
      ctx.restore();
    }

    // Security ring around watermark crest
    ctx.save();
    ctx.strokeStyle = isAlt ? 'rgba(20, 83, 58, 0.18)' : 'rgba(138, 98, 18, 0.2)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(W / 2, H / 2 - 20, 310, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Laser-perforated passport number near bottom
    const perfStr = toEnDigits(passport.passportNo || 'A00000000');
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.font = '700 28px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`::: ${perfStr.split('').join(' ')} :::`, W / 2, H - 170);

    // Page Number in English digits (`3` .. `39`)
    ctx.fillStyle = '#0A2249';
    ctx.font = '700 26px "Courier New", monospace';
    ctx.fillText(toEnDigits(pageNumber), W / 2, H - 108);

    return canvas;
  };

  const renderPassportBackCoverCanvas = async (
    targetCanvas?: HTMLCanvasElement
  ): Promise<HTMLCanvasElement> => {
    const W = 1040;
    const H = 1476;
    const canvas = targetCanvas || document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    const theme = PASSPORT_THEMES[passport.coverTheme || 'navy'];
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.grad0);
    grad.addColorStop(0.5, theme.grad1);
    grad.addColorStop(1, theme.grad2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(46, 46, W - 92, H - 92);
    ctx.lineWidth = 2;
    ctx.strokeRect(62, 62, W - 124, H - 124);

    // Centered EHA Crest subtly embossed on Back Cover
    const crestUrl = await getTransparentCrestDataUrl();
    const crestImg = await loadImgElement(crestUrl);
    if (crestImg) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      drawCrestCentered(ctx, crestImg, W / 2, H / 2 - 40, 360);
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = theme.accent;
    ctx.font = '700 24px "Amiri", "Cairo", serif';
    ctx.fillText('هذا الجواز محمي بعلامات أمنية ضد التزوير · 40 صفحة', W / 2, H - 220);

    ctx.font = '700 22px "Courier New", monospace';
    ctx.fillStyle = 'rgba(243, 210, 122, 0.85)';
    ctx.fillText(`KINGDOM OF EHA · EHA-D · ${toEnDigits(passport.passportNo)} · PAGE 40`, W / 2, H - 165);

    return canvas;
  };

  const renderIdCardSideCanvas = async (side: 'front' | 'back'): Promise<HTMLCanvasElement> => {
    const W = 2140;
    const H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    if (document.fonts?.ready) await document.fonts.ready;

    // Anti-forgery guilloche gradient base
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#F5FBF9');
    bg.addColorStop(0.5, '#E4F2EE');
    bg.addColorStop(1, '#F6EED9');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = 'rgba(13, 92, 99, 0.09)';
    ctx.lineWidth = 2;
    for (let y = 175; y < H - 40; y += 30) {
      ctx.beginPath();
      for (let x = 32; x <= W - 32; x += 30) {
        const wy = y + Math.cos(x * 0.015 + y * 0.02) * 12;
        if (x === 32) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    ctx.restore();

    drawMicrotextFrame(
      ctx,
      26,
      26,
      W - 52,
      H - 52,
      `KINGDOM OF EHA NATIONAL ID ${toEnDigits(idCard.nationalNumber)} EHA-D`,
      'rgba(13, 92, 99, 0.4)'
    );

    const crestUrl = await getTransparentCrestDataUrl();
    const crestImg = await loadImgElement(crestUrl);

    if (side === 'front') {
      const hdr = ctx.createLinearGradient(28, 34, W - 28, 224);
      hdr.addColorStop(0, '#0B4D3E');
      hdr.addColorStop(0.6, '#0F5C4A');
      hdr.addColorStop(1, '#083B30');
      ctx.fillStyle = hdr;
      ctx.fillRect(28, 34, W - 56, 186);

      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(28, 214, W - 56, 8);

      if (crestImg) {
        ctx.save();
        ctx.globalAlpha = 0.12;
        drawCrestCentered(ctx, crestImg, W / 2 + 120, H / 2 + 70, 620);
        ctx.restore();
        drawCrestCentered(ctx, crestImg, W - 135, 125, 146);
      }

      ctx.textBaseline = 'top';
      ctx.fillStyle = '#FDE68A';
      ctx.textAlign = 'left';
      ctx.font = '700 42px Georgia, serif';
      ctx.fillText('KINGDOM OF EHA · NATIONAL CARD', 66, 64);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 40px "Cairo", Arial, sans-serif';
      ctx.fillText('مـمـلـكـة EHA — الـبـطـاقـة الـوطـنـيـة الـمـوحـدة', 66, 126);

      const px = 76;
      const py = 272;
      const pw = 435;
      const ph = 560;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, px - 8, py - 8, pw + 16, ph + 16, 16);
      ctx.fill();
      ctx.strokeStyle = '#0D5C63';
      ctx.lineWidth = 4;
      ctx.stroke();

      const portrait = await loadImgElement(idCard.photoDataUrl);
      if (portrait) {
        drawPhotoContainOrCover(ctx, portrait, px, py, pw, ph);
        ctx.save();
        ctx.globalAlpha = 0.28;
        drawPhotoContainOrCover(ctx, portrait, 610, 935, 195, 250);
        ctx.restore();
      } else {
        ctx.fillStyle = '#E8F3F0';
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = '#0D5C63';
        ctx.textAlign = 'center';
        ctx.font = '700 32px "Cairo", Arial, sans-serif';
        ctx.fillText('صورة صاحب البطاقة', px + pw / 2, py + ph / 2);
      }

      // EMV Chip
      ctx.fillStyle = '#D4AF37';
      drawRoundedRect(ctx, px + 130, py + ph + 55, 175, 125, 16);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px + 130, py + ph + 117);
      ctx.lineTo(px + 305, py + ph + 117);
      ctx.moveTo(px + 217, py + ph + 55);
      ctx.lineTo(px + 217, py + ph + 180);
      ctx.stroke();

      const rx = W - 82;
      const drawRtlField = (y: number, lbl: string, val: string, mono = false) => {
        ctx.textAlign = 'right';
        ctx.font = '700 24px "Cairo", Arial, sans-serif';
        ctx.fillStyle = '#0D5C63';
        ctx.fillText(lbl, rx, y);
        ctx.font = mono ? '700 40px "Courier New", monospace' : '700 40px "Cairo", Arial, sans-serif';
        ctx.fillStyle = '#0F172A';
        ctx.fillText(toEnDigits(val || '—'), rx, y + 36);
      };

      drawRtlField(272, 'الرقم الوطني · NATIONAL NUMBER', idCard.nationalNumber, true);
      drawRtlField(402, 'الاسم واللقب · FULL NAME', idCard.fullNameAr);
      drawRtlField(532, 'FULL NAME (EN)', idCard.fullNameEn, true);
      drawRtlField(662, 'تاريخ ومحل الولادة · BIRTH', `${idCard.dob} · ${idCard.birthPlace}`);
      drawRtlField(792, 'الجنس وفصيلة الدم · SEX & BLOOD', `${idCard.gender} · ${idCard.bloodGroup}`);
      drawRtlField(922, 'المنطقة / الرقم العائلي', `${idCard.governorate} · ${idCard.familyNumber}`);

      ctx.fillStyle = '#0B4D3E';
      ctx.fillRect(28, H - 135, W - 56, 106);
      ctx.fillStyle = '#FDE68A';
      ctx.textAlign = 'left';
      ctx.font = '700 30px "Courier New", monospace';
      ctx.fillText(`SERIAL: ${toEnDigits(idCard.cardSerial)}`, 68, H - 96);
      ctx.textAlign = 'right';
      ctx.font = '700 28px "Cairo", Arial, sans-serif';
      ctx.fillText(
        toEnDigits(`تاريخ الإصدار: ${idCard.issueDate}   ·   النفاذ: ${idCard.expiryDate}`),
        W - 68,
        H - 96
      );
    } else {
      ctx.fillStyle = '#0B4D3E';
      ctx.fillRect(28, 60, W - 56, 138);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = '700 36px "Cairo", Arial, sans-serif';
      ctx.fillText('الوجه الخلفي — التحقق الرقمي المشفر · KINGDOM OF EHA', W / 2, 110);

      if (crestImg) {
        ctx.save();
        ctx.globalAlpha = 0.12;
        drawCrestCentered(ctx, crestImg, W / 2, H / 2 - 40, 560);
        ctx.restore();
      }

      drawQrPattern(ctx, 100, 270, 410, `${idCard.nationalNumber}|${idCard.cardSerial}|${idCard.familyNumber}`);

      const rx = W - 100;
      const drawBackField = (y: number, lbl: string, val: string) => {
        ctx.textAlign = 'right';
        ctx.font = '700 25px "Cairo", Arial, sans-serif';
        ctx.fillStyle = '#0D5C63';
        ctx.fillText(lbl, rx, y);
        ctx.font = '700 38px "Cairo", Arial, sans-serif';
        ctx.fillStyle = '#0F172A';
        ctx.fillText(toEnDigits(val || '—'), rx, y + 36);
      };

      drawBackField(270, 'اسم الأم · MOTHER NAME', idCard.motherName);
      drawBackField(410, 'الرقم العائلي · FAMILY ID', idCard.familyNumber);
      drawBackField(550, 'جهة الإصدار · ISSUING DIRECTORATE', idCard.issuerOffice);
      drawBackField(690, 'فصيلة الدم وتاريخ النفاذ', `${idCard.bloodGroup} · ${idCard.expiryDate}`);

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(68, H - 320, W - 136, 245);
      ctx.strokeStyle = '#0D5C63';
      ctx.lineWidth = 3;
      ctx.strokeRect(68, H - 320, W - 136, 245);
      const idEn = (idCard.fullNameEn || 'EHA CITIZEN')
        .toUpperCase()
        .replace(/[^A-Z ]+/g, ' ')
        .trim()
        .replace(/\s+/g, '<');
      const dobShort = toEnDigits(idCard.dob).replace(/-/g, '').slice(2, 8).padEnd(6, '0');
      const expShort = toEnDigits(idCard.expiryDate).replace(/-/g, '').slice(2, 8).padEnd(6, '0');
      const nidClean = toEnDigits(idCard.nationalNumber).replace(/[^0-9]/g, '').padEnd(12, '0').slice(0, 12);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.font = '700 44px "Courier New", monospace';
      ctx.fillText(`IDEHA${nidClean}<<<<<<<<<<<<<`.slice(0, 36), 115, H - 282);
      ctx.fillText(`${dobShort}2M${expShort}8EHA<<<<<<<<<<<4`.slice(0, 36), 115, H - 216);
      ctx.fillText(`${idEn}`.padEnd(36, '<').slice(0, 36), 115, H - 150);
    }

    return canvas;
  };

  const handleExportPdf = async () => {
    setExporting(true);
    setStatusMsg(null);
    try {
      if (builder === 'passport') {
        const doc = new jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: [88, 125],
          compress: true,
        });
        const workCanvas = document.createElement('canvas');

        // Page 1: Clean Front Cover (NO background watermark, NO holder name)
        await renderPassportCoverCanvas(workCanvas);
        doc.addImage(workCanvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 88, 125, undefined, 'FAST');

        // Page 2: Bio Page
        doc.addPage([88, 125], 'portrait');
        await renderPassportBioCanvas(workCanvas);
        doc.addImage(workCanvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 88, 125, undefined, 'FAST');

        // Pages 3..39: EHA Crest watermark security Visa & Observation pages
        for (let pageNo = 3; pageNo <= 39; pageNo++) {
          doc.addPage([88, 125], 'portrait');
          await renderPassportVisaPageCanvas(pageNo, workCanvas);
          doc.addImage(workCanvas.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, 88, 125, undefined, 'FAST');
        }

        // Page 40: Back Cover
        doc.addPage([88, 125], 'portrait');
        await renderPassportBackCoverCanvas(workCanvas);
        doc.addImage(workCanvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 88, 125, undefined, 'FAST');

        const safeName = (passport.fullNameEn || passport.fullNameAr || 'EHA')
          .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')
          .slice(0, 40);
        doc.save(`EHA-Kingdom-Passport-40P-${safeName}.pdf`);
        setStatusMsg('تم إصدار وتنزيل جواز سفر Kingdom of EHA الكامل (40 صفحة بالمقاس القياسي 88×125 ملم وحماية مضادة للتزوير).');
      } else {
        const frontCanvas = await renderIdCardSideCanvas('front');
        const backCanvas = await renderIdCardSideCanvas('back');
        const doc = new jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: 'a4',
          compress: true,
        });
        doc.setFontSize(14);
        doc.text('Kingdom of EHA — Unified National ID Card Sheet (Front & Back)', 105, 18, {
          align: 'center',
        });
        doc.addImage(frontCanvas.toDataURL('image/png', 1.0), 'PNG', 25, 28, 160, 101, undefined, 'FAST');
        doc.addImage(backCanvas.toDataURL('image/png', 1.0), 'PNG', 25, 142, 160, 101, undefined, 'FAST');
        const safeName = (idCard.fullNameEn || idCard.fullNameAr || 'EHA')
          .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')
          .slice(0, 40);
        doc.save(`EHA-Kingdom-Unified-ID-${safeName}.pdf`);
        setStatusMsg('تم إصدار وتنزيل البطاقة الوطنية الموحدة EHA بصيغة PDF عالية الدقة (300 DPI).');
      }
    } finally {
      setExporting(false);
    }
  };

  const handleExportPng = async () => {
    setExporting(true);
    setStatusMsg(null);
    try {
      const canvas =
        builder === 'passport'
          ? previewPassportPage === 'cover'
            ? await renderPassportCoverCanvas()
            : previewPassportPage === 'visa'
              ? await renderPassportVisaPageCanvas(3)
              : previewPassportPage === 'back'
                ? await renderPassportBackCoverCanvas()
                : await renderPassportBioCanvas()
          : await renderIdCardSideCanvas('front');
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png', 1.0);
      link.download =
        builder === 'passport'
          ? `EHA-Passport-${previewPassportPage}-${passport.passportNo}.png`
          : `EHA-Unified-ID-${idCard.cardSerial}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setStatusMsg('تم تنزيل النسخة الصورية فائقة الدقة (PNG).');
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const currentCoverTheme = PASSPORT_THEMES[passport.coverTheme || 'navy'];

  return (
    <div className="space-y-6 rounded-2xl border-2 border-[#D9A74A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 shadow-sm">
      {/* Builder Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-[#9E7316]" />
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              نظام الإصدار الرسمي للوثائق — Kingdom of EHA
            </h2>
            <p className="text-xs text-[#6B5A32] dark:text-[#C5B488]">
              جواز سفر كامل (40 صفحة بشعار EHA وعلامات أمان ضد التزوير) والبطاقة الوطنية الموحدة EHA.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setBuilder('passport')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer ${
              builder === 'passport'
                ? 'border-[#0A2249] bg-[#0A2249] text-[#F3D278]'
                : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>جواز Kingdom of EHA (40 صفحة)</span>
          </button>
          <button
            type="button"
            onClick={() => setBuilder('idcard')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer ${
              builder === 'idcard'
                ? 'border-[#0B4D3E] bg-[#0B4D3E] text-white'
                : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            <span>إصدار البطاقة الموحدة</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#065F46] dark:text-[#6EE7B7]">
          {statusMsg}
        </div>
      )}

      {builder === 'passport' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Passport Form */}
          <div className="xl:col-span-5 space-y-4">
            <PhotoCapturePanel
              photoDataUrl={passport.photoDataUrl}
              onChangePhoto={(url) => setPassport((p) => ({...p, photoDataUrl: url}))}
              label="صورة الجواز الرسمية (كاميرا أو رفع ملف)"
            />

            {/* Cover Color Selector */}
            <div className="rounded-xl border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3">
              <div className="text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-2">
                لون غلاف الجواز (40 صفحة · 88×125 ملم · غلاف نظيف بدون خلفية أو اسم):
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(PASSPORT_THEMES) as PassportCoverTheme[]).map((key) => {
                  const t = PASSPORT_THEMES[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPassport((p) => ({...p, coverTheme: key}))}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-bold text-white cursor-pointer transition ${
                        passport.coverTheme === key
                          ? 'ring-2 ring-[#9E7316] border-[#FDE68A]'
                          : 'opacity-80 hover:opacity-100 border-transparent'
                      }`}
                      style={{backgroundColor: t.grad1}}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  الاسم الكامل (عربي)
                </label>
                <input
                  type="text"
                  value={passport.fullNameAr}
                  onChange={(e) => setPassport((p) => ({...p, fullNameAr: e.target.value}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  Full Name (English)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={passport.fullNameEn}
                  onChange={(e) =>
                    setPassport((p) => ({...p, fullNameEn: e.target.value.toUpperCase()}))
                  }
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono text-[#241C0B] dark:text-[#FAF3DC]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  رقم الجواز (Passport No.)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={passport.passportNo}
                  onChange={(e) => setPassport((p) => ({...p, passportNo: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  الرقم الوطني / الهوية
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={passport.nationalId}
                  onChange={(e) => setPassport((p) => ({...p, nationalId: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  تاريخ الميلاد
                </label>
                <input
                  type="date"
                  value={passport.dob}
                  onChange={(e) => setPassport((p) => ({...p, dob: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  محل الولادة
                </label>
                <input
                  type="text"
                  value={passport.birthPlace}
                  onChange={(e) => setPassport((p) => ({...p, birthPlace: e.target.value}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  الجنس
                </label>
                <select
                  value={passport.gender}
                  onChange={(e) =>
                    setPassport((p) => ({...p, gender: e.target.value as 'M' | 'F'}))
                  }
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs"
                >
                  <option value="M">ذكر (M)</option>
                  <option value="F">أنثى (F)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  فصيلة الدم
                </label>
                <select
                  value={passport.bloodGroup}
                  onChange={(e) => setPassport((p) => ({...p, bloodGroup: e.target.value}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                >
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  تاريخ الإصدار
                </label>
                <input
                  type="date"
                  value={passport.issueDate}
                  onChange={(e) => setPassport((p) => ({...p, issueDate: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  تاريخ النفاذ
                </label>
                <input
                  type="date"
                  value={passport.expiryDate}
                  onChange={(e) => setPassport((p) => ({...p, expiryDate: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Passport 40-Page Live Preview + Export Actions */}
          <div className="xl:col-span-7 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {[
                {id: 'cover' as const, label: 'الغلاف الأمامي (ص 1)'},
                {id: 'bio' as const, label: 'صفحة البيانات (ص 2)'},
                {id: 'visa' as const, label: 'صفحات التأشيرات والأمان (ص 3–39)'},
                {id: 'back' as const, label: 'الغلاف الخلفي (ص 40)'},
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewPassportPage(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    previewPassportPage === tab.id
                      ? 'bg-[#0A2249] text-[#F3D278]'
                      : 'border border-[#E5D9AD] bg-[#FCF8E8] text-[#5C4B24]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mx-auto w-full max-w-[400px]">
              {previewPassportPage === 'cover' && (
                <div
                  className="aspect-[88/125] rounded-2xl border-2 border-[#D4AF37] p-6 flex flex-col items-center justify-between text-center shadow-xl"
                  style={{
                    background: `linear-gradient(155deg, ${currentCoverTheme.grad0}, ${currentCoverTheme.grad1}, ${currentCoverTheme.grad2})`,
                    color: currentCoverTheme.accent,
                  }}
                >
                  <div className="space-y-1.5 pt-2">
                    <div className="font-serif text-2xl font-bold tracking-wider">KINGDOM OF EHA</div>
                    <div className="font-serif text-xs font-bold tracking-widest">EHA SOVEREIGN STATE</div>
                  </div>
                  <div className="flex flex-col items-center">
                    <img
                      src={resolvedCrestUrl}
                      alt="شعار EHA"
                      className="h-36 w-36 object-contain drop-shadow-lg"
                    />
                  </div>
                  <div className="space-y-3 pb-3">
                    <div>
                      <div className="font-display text-2xl font-bold">جــواز ســفــر</div>
                      <div className="font-serif text-lg font-bold tracking-wider">PASSPORT</div>
                    </div>
                    <div className="mx-auto h-6 w-10 rounded border-2 border-[#D4AF37] flex items-center justify-center">
                      <div className="h-2.5 w-2.5 rounded-full border border-[#D4AF37]" />
                    </div>
                  </div>
                </div>
              )}

              {previewPassportPage === 'bio' && (
                <div className="aspect-[88/125] rounded-2xl border-2 border-[#0A2249] bg-gradient-to-br from-[#F6F9FD] via-[#EAF3F8] to-[#EBF3EC] p-4 flex flex-col justify-between text-[#0F172A] shadow-xl">
                  <div
                    className="rounded-lg px-3 py-2 text-white flex items-center justify-between"
                    style={{backgroundColor: currentCoverTheme.grad1}}
                  >
                    <div dir="ltr" className="text-left">
                      <div className="font-serif text-xs font-bold text-[#F3D278]">KINGDOM OF EHA</div>
                      <div className="text-[10px]">KINGDOM OF EHA · EHA-D</div>
                    </div>
                    <div className="font-mono text-[10px] text-[#F3D278]">
                      P · EHA · {toEnDigits(passport.passportNo)}
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-3 items-start my-2" dir="ltr">
                    <div className="col-span-5 space-y-1.5">
                      <div className="aspect-[3/4] w-full overflow-hidden rounded-lg border-2 border-[#0A2249] bg-white flex items-center justify-center">
                        {passport.photoDataUrl ? (
                          <img
                            src={passport.photoDataUrl}
                            alt="Portrait"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="text-[10px] text-slate-500 text-center px-1">صورة الجواز</span>
                        )}
                      </div>
                      {passport.photoDataUrl && (
                        <div className="mx-auto h-12 w-9 overflow-hidden rounded border border-[#0D4F6C]/40 opacity-40">
                          <img src={passport.photoDataUrl} alt="Ghost" className="h-full w-full object-cover" />
                        </div>
                      )}
                    </div>

                    <div className="col-span-7 space-y-1 text-[10px]">
                      <div className="border-b border-slate-300 pb-0.5">
                        <div className="text-[8px] font-bold text-[#0D4F6C]">FULL NAME / الاسم</div>
                        <div className="font-mono font-bold truncate">{passport.fullNameEn}</div>
                        <div className="font-bold text-right" dir="rtl">{passport.fullNameAr}</div>
                      </div>
                      <div className="border-b border-slate-300 pb-0.5">
                        <div className="text-[8px] font-bold text-[#0D4F6C]">NATIONAL ID</div>
                        <div className="font-mono font-bold">{toEnDigits(passport.nationalId)}</div>
                      </div>
                      <div className="border-b border-slate-300 pb-0.5">
                        <div className="text-[8px] font-bold text-[#0D4F6C]">DOB / SEX / BLOOD</div>
                        <div className="font-mono font-bold">
                          {toEnDigits(passport.dob)} · {passport.gender} · {passport.bloodGroup}
                        </div>
                      </div>
                      <div className="border-b border-slate-300 pb-0.5">
                        <div className="text-[8px] font-bold text-[#0D4F6C]">ISSUE / EXPIRY</div>
                        <div className="font-mono font-bold">
                          {toEnDigits(passport.issueDate)} → {toEnDigits(passport.expiryDate)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[8px] font-bold text-[#0D4F6C]">PLACE OF BIRTH</div>
                        <div className="font-semibold">{passport.birthPlace}</div>
                      </div>
                    </div>
                  </div>

                  <div dir="ltr" className="rounded border border-[#0A2249]/40 bg-white/90 p-2 font-mono text-[8.5px] leading-relaxed tracking-wide overflow-hidden">
                    <div className="truncate">{mrzLine1}</div>
                    <div className="truncate">{mrzLine2}</div>
                  </div>
                </div>
              )}

              {previewPassportPage === 'visa' && (
                <div className="aspect-[88/125] rounded-2xl border-2 border-[#0A2249]/70 bg-gradient-to-br from-[#F9F7F0] via-[#F2F6FA] to-[#EDF4EE] p-5 flex flex-col items-center justify-between text-center text-[#0A2249] shadow-xl">
                  <div className="text-[11px] font-bold border-b border-[#8A6212]/40 pb-1 w-full">
                    التأشيرات والملاحظات الرسمية · VISAS &amp; OBSERVATIONS
                  </div>
                  <div className="relative flex flex-col items-center justify-center">
                    <img
                      src={resolvedCrestUrl}
                      alt="علامة مائية لشعار EHA"
                      className="h-44 w-44 object-contain opacity-25"
                    />
                    <div className="mt-2 text-[10px] font-semibold text-[#5C4B24]">
                      خلفية علامة مائية: شعار Kingdom of EHA + حواف نص دقيق وتخريم ليزري
                    </div>
                  </div>
                  <div className="w-full space-y-1">
                    <div className="font-mono text-xs tracking-widest opacity-50">
                      ::: {toEnDigits(passport.passportNo).split('').join(' ')} :::
                    </div>
                    <div className="font-mono text-sm font-bold">3 – 39</div>
                  </div>
                </div>
              )}

              {previewPassportPage === 'back' && (
                <div
                  className="aspect-[88/125] rounded-2xl border-2 border-[#D4AF37] p-6 flex flex-col items-center justify-between text-center shadow-xl"
                  style={{
                    background: `linear-gradient(155deg, ${currentCoverTheme.grad0}, ${currentCoverTheme.grad1}, ${currentCoverTheme.grad2})`,
                    color: currentCoverTheme.accent,
                  }}
                >
                  <div />
                  <img
                    src={resolvedCrestUrl}
                    alt="شعار EHA"
                    className="h-32 w-32 object-contain opacity-30"
                  />
                  <div className="space-y-2 pb-4">
                    <div className="text-xs font-bold">هذا الجواز محمي بعلامات أمنية ضد التزوير · 40 صفحة</div>
                    <div className="font-mono text-xs opacity-85">
                      KINGDOM OF EHA · EHA-D · {toEnDigits(passport.passportNo)} · PAGE 40
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 print:hidden">
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportPdf}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0A2249] hover:bg-[#103269] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#F3D278] cursor-pointer disabled:opacity-50"
              >
                {exporting ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>تصدير الجواز الكامل (40 صفحة PDF)</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportPng}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#9E7316] bg-[#FCF8E8] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#8A6212] cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>تنزيل الصفحة الحالية PNG</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5D9AD] bg-[#FFFDF6] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#5C4B24] cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة مباشرة</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Unified ID Card Form */}
          <div className="xl:col-span-5 space-y-4">
            <PhotoCapturePanel
              photoDataUrl={idCard.photoDataUrl}
              onChangePhoto={(url) => setIdCard((c) => ({...c, photoDataUrl: url}))}
              label="صورة البطاقة الموحدة (كاميرا مباشرة أو رفع ملف)"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  الاسم الكامل (عربي)
                </label>
                <input
                  type="text"
                  value={idCard.fullNameAr}
                  onChange={(e) => setIdCard((c) => ({...c, fullNameAr: e.target.value}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  Full Name (English)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={idCard.fullNameEn}
                  onChange={(e) =>
                    setIdCard((c) => ({...c, fullNameEn: e.target.value.toUpperCase()}))
                  }
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  الرقم الوطني الموحد (12 رقم)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={idCard.nationalNumber}
                  onChange={(e) => setIdCard((c) => ({...c, nationalNumber: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  الرقم العائلي (Family ID)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={idCard.familyNumber}
                  onChange={(e) => setIdCard((c) => ({...c, familyNumber: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  رقم البطاقة التسلسلي
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={idCard.cardSerial}
                  onChange={(e) => setIdCard((c) => ({...c, cardSerial: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  اسم الأم
                </label>
                <input
                  type="text"
                  value={idCard.motherName}
                  onChange={(e) => setIdCard((c) => ({...c, motherName: e.target.value}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  المنطقة / السكن
                </label>
                <input
                  type="text"
                  value={idCard.governorate}
                  onChange={(e) => setIdCard((c) => ({...c, governorate: e.target.value}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  محل الولادة
                </label>
                <input
                  type="text"
                  value={idCard.birthPlace}
                  onChange={(e) => setIdCard((c) => ({...c, birthPlace: e.target.value}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  تاريخ الميلاد
                </label>
                <input
                  type="date"
                  value={idCard.dob}
                  onChange={(e) => setIdCard((c) => ({...c, dob: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  الجنس / فصيلة الدم
                </label>
                <div className="flex gap-2">
                  <select
                    value={idCard.gender}
                    onChange={(e) =>
                      setIdCard((c) => ({
                        ...c,
                        gender: e.target.value as 'ذكر / M' | 'أنثى / F',
                      }))
                    }
                    className="flex-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2 py-2 text-xs"
                  >
                    <option value="ذكر / M">ذكر / M</option>
                    <option value="أنثى / F">أنثى / F</option>
                  </select>
                  <select
                    value={idCard.bloodGroup}
                    onChange={(e) => setIdCard((c) => ({...c, bloodGroup: e.target.value}))}
                    className="w-20 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2 py-2 text-xs font-mono"
                  >
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  تاريخ الإصدار
                </label>
                <input
                  type="date"
                  value={idCard.issueDate}
                  onChange={(e) => setIdCard((c) => ({...c, issueDate: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                  تاريخ النفاذ
                </label>
                <input
                  type="date"
                  value={idCard.expiryDate}
                  onChange={(e) => setIdCard((c) => ({...c, expiryDate: toEnDigits(e.target.value)}))}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Unified ID Card Live Preview (Front + Back) */}
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl border-2 border-[#0D5C63] bg-gradient-to-br from-[#F5FBF9] via-[#E4F2EE] to-[#F6EED9] overflow-hidden shadow-md text-[#0F172A] relative">
              <div className="flex items-center justify-between bg-[#0B4D3E] px-4 py-2.5 text-white border-b-4 border-[#D4AF37]">
                <div className="text-xs sm:text-sm font-bold">KINGDOM OF EHA — UNIFIED NATIONAL CARD · EHA-D</div>
                <div className="font-mono text-[11px] text-[#FDE68A]">KINGDOM OF EHA · NATIONAL CARD</div>
              </div>

              <div className="p-4 grid grid-cols-12 gap-4 items-center relative">
                <img
                  src={resolvedCrestUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-40 w-40 object-contain opacity-10"
                />
                <div className="col-span-8 space-y-2 text-xs relative z-10">
                  <div>
                    <span className="text-[10px] font-bold text-[#0D5C63]">الرقم الوطني الموحد</span>
                    <div dir="ltr" className="font-mono text-sm sm:text-base font-bold text-right">
                      {toEnDigits(idCard.nationalNumber)}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#0D5C63]">الاسم الكامل</span>
                    <div className="font-display font-bold text-sm">{idCard.fullNameAr}</div>
                    <div className="font-mono text-[11px] text-[#334155]">{idCard.fullNameEn}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <span className="text-[10px] font-bold text-[#0D5C63]">تاريخ ومحل الولادة</span>
                      <div className="font-semibold">
                        {toEnDigits(idCard.dob)} · {idCard.birthPlace}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-[#0D5C63]">الرقم العائلي وفصيلة الدم</span>
                      <div className="font-semibold font-mono">
                        {toEnDigits(idCard.familyNumber)} · {idCard.bloodGroup}
                      </div>
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#0D5C63]">السكن / المنطقة</span>
                    <div className="font-semibold">{idCard.governorate}</div>
                  </div>
                </div>

                <div className="col-span-4 space-y-2 relative z-10">
                  <div className="aspect-[3/4] w-full overflow-hidden rounded-xl border-2 border-[#0D5C63] bg-white flex items-center justify-center">
                    {idCard.photoDataUrl ? (
                      <img
                        src={idCard.photoDataUrl}
                        alt="صورة البطاقة الموحدة"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px] text-center px-2 text-[#475569]">
                        صورة صاحب البطاقة
                      </span>
                    )}
                  </div>
                  <div className="mx-auto h-6 w-10 rounded border border-[#78350F] bg-[#D4AF37]" />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B4D3E] px-4 py-2 text-[11px] text-[#FDE68A]">
                <span className="font-mono">{toEnDigits(idCard.cardSerial)}</span>
                <span className="font-mono">
                  {toEnDigits(`الإصدار: ${idCard.issueDate} · النفاذ: ${idCard.expiryDate}`)}
                </span>
              </div>
            </div>

            {/* Back Side Preview */}
            <div className="rounded-2xl border border-[#0D5C63]/50 bg-[#F5FBF9] p-4 text-xs text-[#0F172A] space-y-2 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#0D5C63]/20 pb-2">
                <span className="font-bold text-[#0B4D3E]">الوجه الخلفي للبطاقة الموحدة (QR + MRZ ثلاثي السطور)</span>
                <span className="font-mono text-[11px] text-[#0D5C63]">KINGDOM OF EHA · ANTI-FORGERY</span>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="text-[10px] font-bold text-[#0D5C63]">اسم الأم</span>
                  <div className="font-semibold">{idCard.motherName}</div>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-[#0D5C63]">جهة الإصدار</span>
                  <div className="font-semibold">{idCard.issuerOffice}</div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 print:hidden">
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportPdf}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B4D3E] hover:bg-[#083B30] px-5 py-2.5 text-xs sm:text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {exporting ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>إصدار وتنزيل البطاقة الموحدة PDF (300 DPI)</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportPng}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B4D3E] bg-[#ECFDF5] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#065F46] cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>تنزيل PNG فائق الدقة</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5D9AD] bg-[#FFFDF6] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#5C4B24] cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة مباشرة</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
