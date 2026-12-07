import {
  AlignmentType,
  BorderStyle,
  Document,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {jsPDF} from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import {getCrestCornerStampDataUrl, isExportBrandingHidden} from './crestBrand';

export type ContentDirection = 'rtl' | 'ltr';

export interface MedicalSection {
  heading: string;
  points: string[];
  highlight: string;
}

export interface MedicalComparisonTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface EducationalSlide {
  title: string;
  bullets: string[];
  takeaway: string;
  narration: string;
  imageDataUrl?: string;
}

export interface MedicalSummaryData {
  title: string;
  subtitle: string;
  overview: string;
  sections: MedicalSection[];
  comparisonTable: MedicalComparisonTable;
  clinicalPearls: string[];
  slides: EducationalSlide[];
  disclaimer: string;
  illustrationDataUrl?: string;
  direction?: ContentDirection;
}

export interface McqQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ShortQuestion {
  question: string;
  answer: string;
}

export interface HandoutSummaryResult extends MedicalSummaryData {
  mcqs: McqQuestion[];
  shortQuestions: ShortQuestion[];
}

export type HighlightCategory = 'normal' | 'high_yield' | 'definition' | 'exam_hint';

export interface LectureSegment {
  timestamp: string;
  text: string;
  highlights: string[];
  category: HighlightCategory;
  note?: string;
}

export interface LectureAnalysisResult extends HandoutSummaryResult {
  annotatedSegments: LectureSegment[];
}

const SECTION_PALETTES = [
  {accent: '#1E40AF', soft: '#EFF6FF', border: '#BFDBFE', hex: '1E40AF', softHex: 'EFF6FF'},
  {accent: '#047857', soft: '#ECFDF5', border: '#A7F3D0', hex: '047857', softHex: 'ECFDF5'},
  {accent: '#B45309', soft: '#FFFBEB', border: '#FDE68A', hex: 'B45309', softHex: 'FFFBEB'},
  {accent: '#6D28D9', soft: '#F5F3FF', border: '#DDD6FE', hex: '6D28D9', softHex: 'F5F3FF'},
  {accent: '#BE123C', soft: '#FFF1F2', border: '#FECDD3', hex: 'BE123C', softHex: 'FFF1F2'},
  {accent: '#0F766E', soft: '#F0FDFA', border: '#99F6E4', hex: '0F766E', softHex: 'F0FDFA'},
];

const PIXEL_SCALE = 3;

function getSafeCanvasScale(
  width: number,
  height: number,
  desired = PIXEL_SCALE
): number {
  const maxPixels = 15_500_000;
  const targetPixels = width * desired * (height * desired);
  if (targetPixels <= maxPixels) return desired;
  return Math.max(1.5, Math.floor(Math.sqrt(maxPixels / (width * height)) * 100) / 100);
}

export function buildExportFilename(
  topic: string | null | undefined,
  suffix: string,
  ext: string
): string {
  const cleanExt = ext.replace(/^\.+/, '').trim() || 'png';
  const raw = (topic || '').trim();
  const safeBase = raw
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
  const base = safeBase || 'EHA';
  const cleanSuffix = suffix.trim().replace(/^-+|-+$/g, '');
  if (!cleanSuffix) {
    return `${base}.${cleanExt}`;
  }
  return `${base}-${cleanSuffix}.${cleanExt}`;
}

export function detectTextDirection(
  sample: string,
  explicit?: ContentDirection
): ContentDirection {
  if (explicit) return explicit;
  const arabicChars = (sample.match(/[\u0600-\u06FF]/g) || []).length;
  const latinChars = (sample.match(/[A-Za-z]/g) || []).length;
  if (latinChars > arabicChars * 1.4 && arabicChars < 12) {
    return 'ltr';
  }
  return arabicChars >= latinChars ? 'rtl' : 'ltr';
}

function getSummaryDirection(
  summary: Pick<MedicalSummaryData, 'title' | 'overview' | 'direction'>,
  override?: ContentDirection
): ContentDirection {
  return detectTextDirection(
    `${summary.title} ${summary.overview}`,
    override || summary.direction
  );
}

function fontDisplay(dir: ContentDirection, sizePx: number, weight = '700'): string {
  return dir === 'ltr'
    ? `${weight} ${sizePx}px "Space Grotesk", "Cairo", sans-serif`
    : `${weight} ${sizePx}px "Cairo", "Space Grotesk", sans-serif`;
}

function fontBody(dir: ContentDirection, sizePx: number, weight = '400'): string {
  return dir === 'ltr'
    ? `${weight} ${sizePx}px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif`
    : `${weight} ${sizePx}px "IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif`;
}

function fontSerif(dir: ContentDirection, sizePx: number, weight = '700'): string {
  return dir === 'ltr'
    ? `${weight} ${sizePx}px Georgia, "Amiri", serif`
    : `${weight} ${sizePx}px "Amiri", Georgia, serif`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || !words[0]) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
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
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function loadImgElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  try {
    const base64 = dataUrl.split(',')[1];
    if (!base64) return null;
    const bin = atob(base64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  } catch {
    return null;
  }
}

async function drawCornerBrandOnCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  surfaceTone: 'light' | 'dark' = 'light'
): Promise<void> {
  if (isExportBrandingHidden()) return;
  const stampUrl = await getCrestCornerStampDataUrl(surfaceTone);
  if (!stampUrl) return;
  const img = await loadImgElement(stampUrl);
  if (!img) return;
  const w = 68;
  const h = 74;
  const x = canvasWidth - w - 20;
  const y = 12;
  ctx.save();
  ctx.globalAlpha = 0.94;
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
}

async function createDocxBrandHeader(): Promise<Header> {
  if (isExportBrandingHidden()) {
    return new Header({children: []});
  }
  const stampUrl = await getCrestCornerStampDataUrl('light');
  const bytes = stampUrl ? dataUrlToUint8Array(stampUrl) : null;
  return new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: {after: 40},
        children: bytes
          ? [
              new ImageRun({
                data: bytes,
                type: 'png',
                transformation: {width: 40, height: 44},
              }),
            ]
          : [
              new TextRun({
                text: 'EHA',
                bold: true,
                size: 18,
                color: '8A6212',
                font: 'Cormorant Garamond',
              }),
            ],
      }),
    ],
  });
}

function stampCornerOnSlide(
  slide: PptxGenJS.Slide,
  stampDataUrl: string | null
): void {
  if (isExportBrandingHidden() || !stampDataUrl) return;
  slide.addImage({
    data: stampDataUrl,
    x: 9.16,
    y: 0.12,
    w: 0.64,
    h: 0.7,
  });
}

/**
 * Draws clean crisp geometric/infographic emblem graphics on section cards
 * so every card has curated visual polish even without raster images.
 */
function drawCardInfographicEmblem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accent: string,
  variant: number
) {
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.14;
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (variant % 4 === 0) {
    // Pulse / ECG waveform icon
    ctx.moveTo(x - 13, y + 2);
    ctx.lineTo(x - 6, y + 2);
    ctx.lineTo(x - 2, y - 9);
    ctx.lineTo(x + 3, y + 9);
    ctx.lineTo(x + 7, y - 3);
    ctx.lineTo(x + 13, y - 3);
  } else if (variant % 4 === 1) {
    // Stacked analytics bars
    ctx.fillRect(x - 10, y + 2, 5, 8);
    ctx.fillRect(x - 2, y - 5, 5, 15);
    ctx.fillRect(x + 6, y - 10, 5, 20);
  } else if (variant % 4 === 2) {
    // Connected nodes graph
    ctx.arc(x - 8, y - 5, 3, 0, Math.PI * 2);
    ctx.arc(x + 8, y - 5, 3, 0, Math.PI * 2);
    ctx.arc(x, y + 8, 3, 0, Math.PI * 2);
    ctx.moveTo(x - 6, y - 3);
    ctx.lineTo(x, y + 6);
    ctx.lineTo(x + 6, y - 3);
  } else {
    // Medical cross / badge
    ctx.fillRect(x - 3, y - 10, 6, 20);
    ctx.fillRect(x - 10, y - 3, 20, 6);
  }
  ctx.stroke();
  ctx.restore();
}

export async function renderMedicalInfographicDataUrl(
  summary: MedicalSummaryData,
  dirOverride?: ContentDirection
): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const dir = getSummaryDirection(summary, dirOverride);
  const isLtr = dir === 'ltr';

  const width = 1440;
  const padX = 64;
  const contentW = width - padX * 2;

  const illustrationImg = summary.illustrationDataUrl
    ? await loadImgElement(summary.illustrationDataUrl)
    : null;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d')!;
  mCtx.direction = dir;

  const titleMaxW = illustrationImg ? contentW - 350 : contentW - 115;
  mCtx.font = fontDisplay(dir, 44, '800');
  const titleLines = wrapTextLines(mCtx, summary.title, titleMaxW);
  const headerH = Math.max(illustrationImg ? 250 : 192, 145 + titleLines.length * 56);

  mCtx.font = fontBody(dir, 22, '400');
  const overviewLines = wrapTextLines(mCtx, summary.overview, contentW - 72);
  const overviewH = 82 + overviewLines.length * 36;

  const colGap = 28;
  const colW = (contentW - colGap) / 2;
  const cardPad = 28;
  const cardTextW = colW - cardPad * 2 - 22;

  const sectionHeights: number[] = summary.sections.map((sec) => {
    mCtx.font = fontDisplay(dir, 24, '700');
    const hLines = wrapTextLines(mCtx, sec.heading, colW - cardPad * 2 - 58);
    let h = 44 + hLines.length * 34 + 16;

    mCtx.font = fontBody(dir, 19, '400');
    sec.points.forEach((pt) => {
      const ptLines = wrapTextLines(mCtx, pt, cardTextW);
      h += ptLines.length * 30 + 10;
    });

    if (sec.highlight) {
      mCtx.font = fontBody(dir, 18, '600');
      const hlLines = wrapTextLines(mCtx, sec.highlight, colW - cardPad * 2 - 24);
      h += 24 + hlLines.length * 28 + 20;
    }
    return h + 26;
  });

  const rowHeights: number[] = [];
  for (let i = 0; i < sectionHeights.length; i += 2) {
    const leftH = sectionHeights[i];
    const rightH = sectionHeights[i + 1] ?? 0;
    rowHeights.push(Math.max(leftH, rightH));
  }
  const sectionsTotalH =
    rowHeights.reduce((acc, v) => acc + v, 0) + Math.max(0, rowHeights.length - 1) * 24;

  const hasTable =
    summary.comparisonTable?.headers?.length > 0 &&
    summary.comparisonTable?.rows?.length > 0;
  const tableRowH = 54;
  const tableH = hasTable
    ? 72 + (summary.comparisonTable.rows.length + 1) * tableRowH + 24
    : 0;

  mCtx.font = fontSerif(dir, 22, '400');
  let pearlsContentH = 78;
  summary.clinicalPearls.forEach((pearl) => {
    const pLines = wrapTextLines(mCtx, pearl, contentW - 96);
    pearlsContentH += pLines.length * 34 + 12;
  });
  const pearlsH = summary.clinicalPearls.length > 0 ? pearlsContentH + 24 : 0;

  const footerH = 90;
  const totalHeight =
    headerH +
    32 +
    overviewH +
    28 +
    sectionsTotalH +
    (hasTable ? 28 + tableH : 0) +
    (pearlsH > 0 ? 28 + pearlsH : 0) +
    28 +
    footerH;

  const scale = getSafeCanvasScale(width, totalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(totalHeight * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.direction = dir;
  ctx.textAlign = isLtr ? 'left' : 'right';

  const anchorRightOrLeft = (leftX: number, rightX: number) =>
    isLtr ? leftX : rightX;

  // Canvas Background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, totalHeight);

  // Header Gradient Banner
  const hdrGrad = ctx.createLinearGradient(0, 0, width, headerH);
  hdrGrad.addColorStop(0, '#0F172A');
  hdrGrad.addColorStop(0.6, '#172554');
  hdrGrad.addColorStop(1, '#1E3A8A');
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(0, 0, width, headerH);

  // Gold bottom hairline on banner
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, headerH - 5, width, 5);

  if (illustrationImg) {
    const imgSize = 186;
    const imgX = isLtr ? width - padX - imgSize : padX;
    const imgY = Math.round((headerH - imgSize) / 2);
    ctx.save();
    drawRoundedRect(ctx, imgX, imgY, imgSize, imgSize, 16);
    ctx.clip();
    ctx.drawImage(illustrationImg, imgX, imgY, imgSize, imgSize);
    ctx.restore();
    drawRoundedRect(ctx, imgX, imgY, imgSize, imgSize, 16);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  const textAnchorX = anchorRightOrLeft(padX, width - padX - 96);

  ctx.fillStyle = '#FDE68A';
  ctx.font = fontBody(dir, 17, '700');
  ctx.fillText(
    isLtr ? 'EHA STUDIO · VISUAL SUMMARY INFOGRAPHIC' : 'منصة EHA · ملخص تعليمي مصوّر',
    textAnchorX,
    50
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = fontDisplay(dir, 44, '800');
  let y = 104;
  titleLines.forEach((line) => {
    ctx.fillText(line, textAnchorX, y);
    y += 56;
  });

  ctx.fillStyle = '#E5D9AD';
  ctx.font = fontBody(dir, 20, '500');
  ctx.fillText(summary.subtitle, textAnchorX, headerH - 30);

  await drawCornerBrandOnCanvas(ctx, width, 'dark');

  // Overview Box
  let cursorY = headerH + 32;
  drawRoundedRect(ctx, padX, cursorY, contentW, overviewH, 16);
  ctx.fillStyle = '#EFF6FF';
  ctx.fill();
  ctx.strokeStyle = '#93C5FD';
  ctx.lineWidth = 2;
  ctx.stroke();

  const ovTextX = anchorRightOrLeft(padX + 30, width - padX - 30);
  ctx.fillStyle = '#1E40AF';
  ctx.font = fontDisplay(dir, 21, '700');
  ctx.fillText(isLtr ? 'Executive & Clinical Overview' : 'النظرة العلمية والعامة', ovTextX, cursorY + 38);

  ctx.fillStyle = '#1E293B';
  ctx.font = fontBody(dir, 22, '400');
  let ovY = cursorY + 76;
  overviewLines.forEach((line) => {
    ctx.fillText(line, ovTextX, ovY);
    ovY += 36;
  });

  cursorY += overviewH + 28;

  // Sections 2-Column Multi-Color Cards
  let rowIdx = 0;
  for (let i = 0; i < summary.sections.length; i += 2) {
    const rowH = rowHeights[rowIdx++];
    const pair = [summary.sections[i], summary.sections[i + 1]];

    pair.forEach((sec, colPos) => {
      if (!sec) return;
      const palette = SECTION_PALETTES[(i + colPos) % SECTION_PALETTES.length];
      const cardX = isLtr
        ? colPos === 0
          ? padX
          : padX + colW + colGap
        : colPos === 0
        ? width - padX - colW
        : padX;

      drawRoundedRect(ctx, cardX, cursorY, colW, rowH, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Colored top accent bar inside card
      ctx.save();
      drawRoundedRect(ctx, cardX, cursorY, colW, rowH, 16);
      ctx.clip();
      ctx.fillStyle = palette.accent;
      ctx.fillRect(cardX, cursorY, colW, 7);
      ctx.restore();

      // Drawn infographic emblem in outer corner
      const emblemX = isLtr ? cardX + colW - 42 : cardX + 42;
      drawCardInfographicEmblem(ctx, emblemX, cursorY + 42, palette.accent, i + colPos);

      const cardAnchorX = isLtr ? cardX + cardPad : cardX + colW - cardPad;

      ctx.fillStyle = palette.accent;
      ctx.font = fontDisplay(dir, 23, '700');
      const hLines = wrapTextLines(ctx, sec.heading, colW - cardPad * 2 - 58);
      let cy = cursorY + 48;
      hLines.forEach((hl) => {
        ctx.fillText(hl, cardAnchorX, cy);
        cy += 34;
      });

      cy += 12;
      ctx.fillStyle = '#0F172A';
      ctx.font = fontBody(dir, 19, '400');

      sec.points.forEach((pt) => {
        const ptLines = wrapTextLines(ctx, pt, cardTextW);
        ptLines.forEach((line, lIdx) => {
          const prefix = lIdx === 0 ? '•  ' : '   ';
          ctx.fillText(prefix + line, cardAnchorX, cy);
          cy += 30;
        });
        cy += 10;
      });

      if (sec.highlight) {
        const hlLines = wrapTextLines(ctx, sec.highlight, colW - cardPad * 2 - 24);
        const hlBoxH = hlLines.length * 28 + 20;
        const hlY = cursorY + rowH - hlBoxH - 20;
        drawRoundedRect(ctx, cardX + cardPad, hlY, colW - cardPad * 2, hlBoxH, 10);
        ctx.fillStyle = palette.soft;
        ctx.fill();

        ctx.fillStyle = palette.accent;
        ctx.font = fontBody(dir, 18, '600');
        let hy = hlY + 28;
        const hlX = isLtr ? cardX + cardPad + 14 : cardX + colW - cardPad - 14;
        hlLines.forEach((line) => {
          ctx.fillText(line, hlX, hy);
          hy += 28;
        });
      }
    });

    cursorY += rowH + 24;
  }

  // Comparison Table
  if (hasTable) {
    drawRoundedRect(ctx, padX, cursorY, contentW, tableH, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = fontDisplay(dir, 24, '700');
    ctx.fillText(
      summary.comparisonTable.title,
      anchorRightOrLeft(padX + 28, width - padX - 28),
      cursorY + 42
    );

    const colCount = summary.comparisonTable.headers.length;
    const cellW = (contentW - 56) / colCount;
    let ty = cursorY + 68;

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(padX + 28, ty, contentW - 56, tableRowH);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = fontBody(dir, 18, '700');
    summary.comparisonTable.headers.forEach((hdr, hIdx) => {
      const cellAnchor = isLtr
        ? padX + 28 + hIdx * cellW + 14
        : width - padX - 28 - hIdx * cellW - 14;
      ctx.fillText(hdr.slice(0, 32), cellAnchor, ty + 34);
    });
    ty += tableRowH;

    summary.comparisonTable.rows.forEach((row, rIdx) => {
      ctx.fillStyle = rIdx % 2 === 0 ? '#F8FAFC' : '#FFFFFF';
      ctx.fillRect(padX + 28, ty, contentW - 56, tableRowH);
      ctx.strokeStyle = '#E2E8F0';
      ctx.strokeRect(padX + 28, ty, contentW - 56, tableRowH);

      ctx.fillStyle = '#1E293B';
      ctx.font = fontBody(dir, 17, '400');
      row.forEach((cell, cIdx) => {
        const cellAnchor = isLtr
          ? padX + 28 + cIdx * cellW + 14
          : width - padX - 28 - cIdx * cellW - 14;
        ctx.fillText(String(cell).slice(0, 38), cellAnchor, ty + 34);
      });
      ty += tableRowH;
    });

    cursorY += tableH + 28;
  }

  // Clinical / Key Pearls with Serif Editorial Typography
  if (pearlsH > 0) {
    drawRoundedRect(ctx, padX, cursorY, contentW, pearlsH, 16);
    ctx.fillStyle = '#ECFDF5';
    ctx.fill();
    ctx.strokeStyle = '#6EE7B7';
    ctx.lineWidth = 2;
    ctx.stroke();

    const pX = anchorRightOrLeft(padX + 30, width - padX - 30);
    ctx.fillStyle = '#065F46';
    ctx.font = fontDisplay(dir, 23, '700');
    ctx.fillText(
      isLtr ? 'High-Yield Takeaways & Pearls' : 'نقاط ذهبية للمراجعة السريعة',
      pX,
      cursorY + 42
    );

    ctx.fillStyle = '#064E3B';
    ctx.font = fontSerif(dir, 22, '400');
    let py = cursorY + 84;
    summary.clinicalPearls.forEach((pearl) => {
      const pLines = wrapTextLines(ctx, pearl, contentW - 96);
      pLines.forEach((line, idx) => {
        ctx.fillText((idx === 0 ? '★  ' : '   ') + line, pX, py);
        py += 34;
      });
      py += 12;
    });

    cursorY += pearlsH + 28;
  }

  ctx.fillStyle = '#64748B';
  ctx.font = fontBody(dir, 16, '400');
  ctx.fillText(summary.disclaimer, textAnchorX, cursorY + 30);

  return canvas.toDataURL('image/png');
}

async function sliceCanvasDataUrlToPdf(
  dataUrl: string,
  filename: string,
  paperBg = '#F8FAFC'
): Promise<void> {
  const img = new Image();
  img.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Image load failed'));
  });

  const hideBrand = isExportBrandingHidden();
  const stampDataUrl = hideBrand ? null : await getCrestCornerStampDataUrl('light');

  // Inspect pixel rows so page breaks land strictly on clean background gutters between cards/blocks
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = img.width;
  srcCanvas.height = img.height;
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.drawImage(img, 0, 0);

  const imgData = srcCtx.getImageData(0, 0, img.width, img.height).data;
  const scaleFactor = img.width >= 2000 ? 2 : 1;
  const isRowBlankGutter = (y: number): boolean => {
    if (y <= 0 || y >= img.height - 1) return true;
    const rowOff = y * img.width * 4;
    // Reference pixel near the outer margin which is always canvas backdrop
    const refX = Math.round(18 * scaleFactor) * 4;
    const r0 = imgData[rowOff + refX];
    const g0 = imgData[rowOff + refX + 1];
    const b0 = imgData[rowOff + refX + 2];
    let matches = 0;
    let total = 0;
    for (let x = 24 * scaleFactor; x < img.width - 24 * scaleFactor; x += 6 * scaleFactor) {
      const idx = rowOff + x * 4;
      const diff =
        Math.abs(imgData[idx] - r0) +
        Math.abs(imgData[idx + 1] - g0) +
        Math.abs(imgData[idx + 2] - b0);
      total++;
      if (diff <= 14) matches++;
    }
    return total > 0 && matches / total >= 0.992;
  };

  const findCleanBreakY = (startY: number, idealEndY: number): number => {
    if (idealEndY >= img.height) return img.height;
    const minSearchY = Math.max(
      startY + Math.floor((idealEndY - startY) * 0.48),
      idealEndY - 520 * scaleFactor
    );
    const minStreak = 8 * scaleFactor;
    // Look for a contiguous blank gutter working upward from idealEndY
    let streak = 0;
    for (let y = idealEndY; y >= minSearchY; y--) {
      if (isRowBlankGutter(y)) {
        streak++;
        if (streak >= minStreak) {
          return y + 4 * scaleFactor; // Split right in the middle of the gutter
        }
      } else {
        streak = 0;
      }
    }
    // Fallback: any single blank row
    for (let y = idealEndY; y >= minSearchY; y--) {
      if (isRowBlankGutter(y)) return y;
    }
    return idealEndY;
  };

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const marginSideMm = 8;
  const marginTopMm = 17;
  const marginBottomMm = 11;
  const printableW = pageWidthMm - marginSideMm * 2;
  const printableH = pageHeightMm - marginTopMm - marginBottomMm;

  const pxPerMm = img.width / printableW;
  const maxSliceHeightPx = Math.floor(printableH * pxPerMm);

  let offsetY = 0;
  let pageNum = 0;

  while (offsetY < img.height) {
    const idealEndY = Math.min(img.height, offsetY + maxSliceHeightPx);
    const nextY = findCleanBreakY(offsetY, idealEndY);
    const currentSliceH = Math.max(24, nextY - offsetY);

    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = img.width;
    sliceCanvas.height = currentSliceH;
    const sCtx = sliceCanvas.getContext('2d')!;
    sCtx.fillStyle = paperBg;
    sCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
    sCtx.drawImage(
      srcCanvas,
      0,
      offsetY,
      img.width,
      currentSliceH,
      0,
      0,
      img.width,
      currentSliceH
    );

    if (pageNum > 0) pdf.addPage();

    // Subtle full page background so there are zero harsh cutoff lines
    pdf.setFillColor(paperBg);
    pdf.rect(0, 0, pageWidthMm, pageHeightMm, 'F');

    if (stampDataUrl) {
      pdf.addImage(
        stampDataUrl,
        'PNG',
        pageWidthMm - 8 - 11.5,
        2.8,
        11.5,
        12.5
      );
    }

    const sliceHeightMm = currentSliceH / pxPerMm;
    pdf.addImage(
      sliceCanvas.toDataURL('image/png'),
      'PNG',
      marginSideMm,
      marginTopMm,
      printableW,
      sliceHeightMm
    );

    // Clean discreet page number
    pdf.setFontSize(8.5);
    pdf.setTextColor('#64748B');
    pdf.text(hideBrand ? `${pageNum + 1}` : `EHA · ${pageNum + 1}`, pageWidthMm / 2, pageHeightMm - 4.5, {
      align: 'center',
    });

    offsetY = nextY;
    pageNum++;
  }

  pdf.save(filename);
}

export async function exportMedicalPdf(
  summary: MedicalSummaryData,
  dirOverride?: ContentDirection
): Promise<void> {
  const dataUrl = await renderMedicalInfographicDataUrl(summary, dirOverride);
  await sliceCanvasDataUrlToPdf(
    dataUrl,
    buildExportFilename(summary.title, '', 'pdf'),
    '#F8FAFC'
  );
}

export async function exportMedicalDocx(
  summary: MedicalSummaryData,
  dirOverride?: ContentDirection
): Promise<void> {
  const dir = getSummaryDirection(summary, dirOverride);
  const isLtr = dir === 'ltr';
  const align = isLtr ? AlignmentType.LEFT : AlignmentType.RIGHT;
  const bidi = !isLtr;
  const bodyFont = isLtr ? 'Plus Jakarta Sans' : 'IBM Plex Sans Arabic';
  const headFont = isLtr ? 'Space Grotesk' : 'Cairo';

  const children: (Paragraph | Table)[] = [];

  if (summary.illustrationDataUrl) {
    const imgBytes = dataUrlToUint8Array(summary.illustrationDataUrl);
    if (imgBytes) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: {after: 180},
          children: [
            new ImageRun({
              data: imgBytes,
              type: 'png',
              transformation: {width: 460, height: 260},
            }),
          ],
        })
      );
    }
  }

  children.push(
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      heading: HeadingLevel.TITLE,
      spacing: {after: 120},
      children: [
        new TextRun({
          text: summary.title,
          bold: true,
          size: 40,
          color: '0F172A',
          font: headFont,
        }),
      ],
    }),
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      spacing: {after: 220},
      children: [
        new TextRun({
          text: summary.subtitle,
          size: 24,
          color: '475569',
          font: bodyFont,
        }),
      ],
    }),
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      shading: {type: ShadingType.CLEAR, fill: 'EFF6FF'},
      spacing: {before: 120, after: 240},
      children: [
        new TextRun({
          text: isLtr
            ? `Overview: ${summary.overview}`
            : `نظرة عامة: ${summary.overview}`,
          size: 24,
          color: '1E293B',
          font: bodyFont,
        }),
      ],
    })
  );

  summary.sections.forEach((sec, idx) => {
    const pal = SECTION_PALETTES[idx % SECTION_PALETTES.length];
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        heading: HeadingLevel.HEADING_2,
        spacing: {before: 220, after: 100},
        children: [
          new TextRun({
            text: sec.heading,
            bold: true,
            size: 28,
            color: pal.hex,
            font: headFont,
          }),
        ],
      })
    );

    sec.points.forEach((pt) => {
      children.push(
        new Paragraph({
          bidirectional: bidi,
          alignment: align,
          spacing: {after: 80},
          children: [
            new TextRun({
              text: `• ${pt}`,
              size: 22,
              color: '0F172A',
              font: bodyFont,
            }),
          ],
        })
      );
    });

    if (sec.highlight) {
      children.push(
        new Paragraph({
          bidirectional: bidi,
          alignment: align,
          shading: {type: ShadingType.CLEAR, fill: pal.softHex},
          spacing: {before: 60, after: 160},
          children: [
            new TextRun({
              text: isLtr ? `Key Note: ${sec.highlight}` : `خلاصة مركّزة: ${sec.highlight}`,
              bold: true,
              size: 21,
              color: pal.hex,
              font: bodyFont,
            }),
          ],
        })
      );
    }
  });

  if (
    summary.comparisonTable?.headers?.length > 0 &&
    summary.comparisonTable?.rows?.length > 0
  ) {
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        heading: HeadingLevel.HEADING_2,
        spacing: {before: 240, after: 120},
        children: [
          new TextRun({
            text: summary.comparisonTable.title,
            bold: true,
            size: 28,
            color: '0F172A',
            font: headFont,
          }),
        ],
      })
    );

    const headerRow = new TableRow({
      children: summary.comparisonTable.headers.map(
        (h) =>
          new TableCell({
            shading: {type: ShadingType.CLEAR, fill: '0F172A'},
            children: [
              new Paragraph({
                bidirectional: bidi,
                alignment: align,
                children: [
                  new TextRun({
                    text: h,
                    bold: true,
                    color: 'FFFFFF',
                    size: 20,
                    font: bodyFont,
                  }),
                ],
              }),
            ],
          })
      ),
    });

    const dataRows = summary.comparisonTable.rows.map(
      (row) =>
        new TableRow({
          children: row.map(
            (cell) =>
              new TableCell({
                children: [
                  new Paragraph({
                    bidirectional: bidi,
                    alignment: align,
                    children: [
                      new TextRun({
                        text: String(cell),
                        size: 20,
                        color: '1E293B',
                        font: bodyFont,
                      }),
                    ],
                  }),
                ],
              })
          ),
        })
    );

    children.push(
      new Table({
        width: {size: 100, type: WidthType.PERCENTAGE},
        visuallyRightToLeft: bidi,
        borders: {
          top: {style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1'},
          bottom: {style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1'},
          left: {style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1'},
          right: {style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1'},
          insideHorizontal: {style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0'},
          insideVertical: {style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0'},
        },
        rows: [headerRow, ...dataRows],
      })
    );
  }

  if (summary.clinicalPearls.length > 0) {
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        heading: HeadingLevel.HEADING_2,
        spacing: {before: 260, after: 100},
        children: [
          new TextRun({
            text: isLtr ? 'High-Yield Pearls' : 'نقاط ذهبية للمراجعة السريعة',
            bold: true,
            size: 26,
            color: '065F46',
            font: headFont,
          }),
        ],
      })
    );

    summary.clinicalPearls.forEach((pearl) => {
      children.push(
        new Paragraph({
          bidirectional: bidi,
          alignment: align,
          spacing: {after: 80},
          children: [
            new TextRun({
              text: `★ ${pearl}`,
              size: 22,
              color: '064E3B',
              font: isLtr ? 'Georgia' : 'Amiri',
            }),
          ],
        })
      );
    });
  }

  children.push(
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      spacing: {before: 280},
      children: [
        new TextRun({
          text: summary.disclaimer,
          italics: true,
          size: 18,
          color: '64748B',
          font: bodyFont,
        }),
      ],
    })
  );

  const brandHeader = await createDocxBrandHeader();
  const doc = new Document({
    sections: [
      {
        headers: {default: brandHeader},
        properties: {},
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExportFilename(summary.title, '', 'docx');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export async function exportMedicalPptx(
  summary: MedicalSummaryData,
  dirOverride?: ContentDirection
): Promise<void> {
  const dir = getSummaryDirection(summary, dirOverride);
  const isLtr = dir === 'ltr';
  const align: 'left' | 'right' = isLtr ? 'left' : 'right';
  const headFont = isLtr ? 'Space Grotesk' : 'Cairo';
  const bodyFont = isLtr ? 'Plus Jakarta Sans' : 'IBM Plex Sans Arabic';

  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_16x9';
  pres.rtlMode = !isLtr;
  pres.title = summary.title;

  const darkStamp = await getCrestCornerStampDataUrl('dark');
  const lightStamp = await getCrestCornerStampDataUrl('light');

  const cover = pres.addSlide();
  cover.background = {color: '0F172A'};
  stampCornerOnSlide(cover, darkStamp);

  if (summary.illustrationDataUrl) {
    cover.addImage({
      data: summary.illustrationDataUrl,
      x: isLtr ? 6.1 : 0.6,
      y: 1.05,
      w: 2.8,
      h: 2.8,
    });
  }

  const coverTextW = summary.illustrationDataUrl ? 5.2 : 8.0;
  const coverTextX = isLtr
    ? 0.8
    : summary.illustrationDataUrl
    ? 3.7
    : 0.8;

  cover.addText(isLtr ? 'EHA STUDIO PRESENTATION' : 'عرض تعليمي مصمم عبر منصة EHA', {
    x: coverTextX,
    y: 0.8,
    w: coverTextW,
    h: 0.4,
    fontSize: 13,
    bold: true,
    color: 'FBBF24',
    fontFace: bodyFont,
    align,
    rtlMode: !isLtr,
  });
  cover.addText(summary.title, {
    x: coverTextX,
    y: 1.35,
    w: coverTextW,
    h: 1.4,
    fontSize: 30,
    bold: true,
    color: 'FFFFFF',
    fontFace: headFont,
    align,
    rtlMode: !isLtr,
  });
  cover.addText(summary.subtitle, {
    x: coverTextX,
    y: 2.8,
    w: coverTextW,
    h: 0.65,
    fontSize: 15,
    color: 'CBD5E1',
    fontFace: bodyFont,
    align,
    rtlMode: !isLtr,
  });
  cover.addText(summary.overview, {
    x: 0.8,
    y: 3.9,
    w: 8.2,
    h: 1.3,
    fontSize: 13,
    color: 'E2E8F0',
    fontFace: bodyFont,
    align,
    rtlMode: !isLtr,
  });

  summary.slides.forEach((s, idx) => {
    const pal = SECTION_PALETTES[idx % SECTION_PALETTES.length];
    const slide = pres.addSlide();
    slide.background = {color: 'FCF8E8'};
    stampCornerOnSlide(slide, lightStamp);

    slide.addShape(pres.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 10,
      h: 0.14,
      fill: {color: pal.hex},
    });

    slide.addText(
      isLtr
        ? `${summary.title} · Slide ${idx + 1}`
        : `${summary.title} · شريحة ${idx + 1}`,
      {
        x: 0.7,
        y: 0.35,
        w: 8.1,
        h: 0.35,
        fontSize: 11,
        color: '64748B',
        fontFace: bodyFont,
        align,
        rtlMode: !isLtr,
      }
    );

    slide.addText(s.title, {
      x: 0.7,
      y: 0.8,
      w: 8.6,
      h: 0.75,
      fontSize: 24,
      bold: true,
      color: pal.hex,
      fontFace: headFont,
      align,
      rtlMode: !isLtr,
    });

    const bulletsText = s.bullets.map((b) => `• ${b}`).join('\n\n');
    slide.addText(bulletsText, {
      x: 0.7,
      y: 1.7,
      w: 8.6,
      h: 2.6,
      fontSize: 16,
      color: '0F172A',
      fontFace: bodyFont,
      align,
      valign: 'top',
      rtlMode: !isLtr,
    });

    slide.addShape(pres.ShapeType.roundRect, {
      x: 0.7,
      y: 4.55,
      w: 8.6,
      h: 0.72,
      fill: {color: pal.softHex},
      line: {color: pal.hex, width: 1},
    });
    slide.addText(isLtr ? `Takeaway: ${s.takeaway}` : `الخلاصة: ${s.takeaway}`, {
      x: 0.85,
      y: 4.66,
      w: 8.3,
      h: 0.5,
      fontSize: 14,
      bold: true,
      color: pal.hex,
      fontFace: bodyFont,
      align,
      rtlMode: !isLtr,
    });

    if (s.narration) {
      slide.addNotes(s.narration);
    }
  });

  if (
    summary.comparisonTable?.headers?.length > 0 &&
    summary.comparisonTable?.rows?.length > 0
  ) {
    const tableSlide = pres.addSlide();
    tableSlide.background = {color: 'FCF8E8'};
    stampCornerOnSlide(tableSlide, lightStamp);
    tableSlide.addText(summary.comparisonTable.title, {
      x: 0.7,
      y: 0.55,
      w: 8.1,
      h: 0.65,
      fontSize: 22,
      bold: true,
      color: '241C0B',
      fontFace: headFont,
      align,
      rtlMode: !isLtr,
    });

    const tableRows = [
      summary.comparisonTable.headers.map((h) => ({
        text: h,
        options: {bold: true, fill: {color: '241C0B'}, color: 'FFFFFF', align},
      })),
      ...summary.comparisonTable.rows.map((row) =>
        row.map((cell) => ({
          text: String(cell),
          options: {fill: {color: 'FFFFFF'}, color: '241C0B', align},
        }))
      ),
    ];

    tableSlide.addTable(tableRows, {
      x: 0.7,
      y: 1.4,
      w: 8.6,
      fontSize: 13,
      border: {type: 'solid', color: 'E5D9AD', pt: 1},
    });
  }

  if (summary.clinicalPearls.length > 0) {
    const closing = pres.addSlide();
    closing.background = {color: '0F172A'};
    stampCornerOnSlide(closing, darkStamp);
    closing.addText(isLtr ? 'High-Yield Summary Pearls' : 'نقاط ذهبية للمراجعة السريعة', {
      x: 0.7,
      y: 0.7,
      w: 8.1,
      h: 0.7,
      fontSize: 26,
      bold: true,
      color: 'FBBF24',
      fontFace: headFont,
      align,
      rtlMode: !isLtr,
    });
    closing.addText(summary.clinicalPearls.map((p) => `★ ${p}`).join('\n\n'), {
      x: 0.7,
      y: 1.6,
      w: 8.6,
      h: 2.8,
      fontSize: 16,
      color: 'F8FAFC',
      fontFace: isLtr ? 'Georgia' : 'Amiri',
      align,
      valign: 'top',
      rtlMode: !isLtr,
    });
    closing.addText(summary.disclaimer, {
      x: 0.7,
      y: 4.8,
      w: 8.6,
      h: 0.5,
      fontSize: 11,
      color: '94A3B8',
      align,
      rtlMode: !isLtr,
    });
  }

  await pres.writeFile({fileName: buildExportFilename(summary.title, '', 'pptx')});
}

export async function renderEducationalSlidePng(
  slide: EducationalSlide,
  index: number,
  total: number,
  courseTitle: string,
  dirOverride?: ContentDirection
): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const dir = detectTextDirection(
    `${slide.title} ${slide.bullets.join(' ')}`,
    dirOverride
  );
  const isLtr = dir === 'ltr';

  const pal = SECTION_PALETTES[index % SECTION_PALETTES.length];
  const slideImg = slide.imageDataUrl ? await loadImgElement(slide.imageDataUrl) : null;

  const width = 1280;
  const height = 720;
  const padX = 68;
  const slideScale = 1.5; // Native 1920x1080 Full HD output

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * slideScale);
  canvas.height = Math.round(height * slideScale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(slideScale, slideScale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.direction = dir;
  ctx.textAlign = isLtr ? 'left' : 'right';

  // Studio-grade Deep Layered Backdrop with Ambient Radial Glow
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#070D19');
  bgGrad.addColorStop(0.55, '#0F172A');
  bgGrad.addColorStop(1, '#111827');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(
    isLtr ? width * 0.85 : width * 0.15,
    height * 0.28,
    20,
    isLtr ? width * 0.85 : width * 0.15,
    height * 0.28,
    460
  );
  glow.addColorStop(0, `${pal.accent}33`);
  glow.addColorStop(1, 'rgba(15,23,42,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative grid lines for academic clarity
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < width; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 0; gy < height; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Progress Bar at Top
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, width, 8);
  const progressW = ((index + 1) / Math.max(1, total)) * width;
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(isLtr ? 0 : width - progressW, 0, progressW, 8);

  // Top-Right Crest Stamp
  await drawCornerBrandOnCanvas(ctx, width, 'dark');

  const headerAnchorX = isLtr ? padX : width - padX - 96;
  ctx.fillStyle = '#FBBF24';
  ctx.font = fontBody(dir, 19, '700');
  ctx.fillText(courseTitle, headerAnchorX, 52);

  // Slide Index Pill Badge
  ctx.save();
  const badgeX = isLtr ? width - padX - 108 : padX;
  drawRoundedRect(ctx, badgeX, 26, 98, 34, 17);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 17px "IBM Plex Mono", monospace';
  ctx.fillText(`${index + 1} / ${total}`, badgeX + 49, 49);
  ctx.restore();
  ctx.textAlign = isLtr ? 'left' : 'right';

  // Side visual panel (Image or Curated Clinical Emblem Card)
  const sideW = slideImg ? 330 : 210;
  const contentMaxW = width - padX * 2 - sideW - 36;
  if (slideImg) {
    const imgX = isLtr ? width - padX - sideW : padX;
    const imgY = 175;
    ctx.save();
    drawRoundedRect(ctx, imgX, imgY, sideW, sideW, 20);
    ctx.clip();
    ctx.drawImage(slideImg, imgX, imgY, sideW, sideW);
    ctx.restore();
    drawRoundedRect(ctx, imgX, imgY, sideW, sideW, 20);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    const cardX = isLtr ? width - padX - sideW : padX;
    const cardY = 190;
    drawRoundedRect(ctx, cardX, cardY, sideW, 310, 22);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawCardInfographicEmblem(ctx, cardX + sideW / 2, cardY + 115, '#FBBF24', index);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.font = fontBody(dir, 16, '600');
    ctx.fillText(isLtr ? 'HIGH-YIELD MODULE' : 'محور تعليمي مركّز', cardX + sideW / 2, cardY + 210);
    ctx.fillStyle = '#FDE68A';
    ctx.font = '800 32px "IBM Plex Mono", monospace';
    ctx.fillText(`0${index + 1}`, cardX + sideW / 2, cardY + 260);
    ctx.restore();
    ctx.textAlign = isLtr ? 'left' : 'right';
  }

  // Slide Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = fontDisplay(dir, 38, '800');
  const titleLines = wrapTextLines(ctx, slide.title, contentMaxW);
  let y = 114;
  titleLines.slice(0, 2).forEach((line) => {
    ctx.fillText(line, headerAnchorX, y);
    y += 50;
  });

  // Accent underline bar
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(isLtr ? headerAnchorX : headerAnchorX - 110, y - 20, 110, 4);

  // Structured Bullet Cards
  y += 18;
  const bulletBoxStart = isLtr ? padX : padX + sideW + 32;
  const bulletBoxW = contentMaxW;
  slide.bullets.slice(0, 4).forEach((bullet, bIdx) => {
    ctx.font = fontBody(dir, 23, '400');
    const bLines = wrapTextLines(ctx, bullet, bulletBoxW - 66).slice(0, 2);
    const cardH = Math.max(58, 22 + bLines.length * 33);

    drawRoundedRect(ctx, bulletBoxStart, y - 26, bulletBoxW, cardH, 12);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Step circle badge
    const numX = isLtr ? bulletBoxStart + 26 : bulletBoxStart + bulletBoxW - 26;
    ctx.beginPath();
    ctx.arc(numX, y - 26 + cardH / 2, 13, 0, Math.PI * 2);
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 14px "IBM Plex Mono", monospace';
    ctx.fillText(String(bIdx + 1), numX, y - 21 + cardH / 2);
    ctx.restore();

    ctx.textAlign = isLtr ? 'left' : 'right';
    ctx.fillStyle = '#F1F5F9';
    ctx.font = fontBody(dir, 23, '400');
    let lineY = y + 6;
    const textStartX = isLtr ? bulletBoxStart + 52 : bulletBoxStart + bulletBoxW - 52;
    bLines.forEach((line) => {
      ctx.fillText(line, textStartX, lineY);
      lineY += 33;
    });

    y += cardH + 14;
  });

  // Takeaway Banner
  const boxH = 82;
  const boxY = height - boxH - 32;
  drawRoundedRect(ctx, padX, boxY, width - padX * 2, boxH, 14);
  ctx.fillStyle = '#172554';
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FBBF24';
  ctx.font = fontDisplay(dir, 19, '700');
  const tkLabel = isLtr ? 'Key Takeaway:' : 'الخلاصة الذهبية:';
  ctx.fillText(tkLabel, isLtr ? padX + 24 : width - padX - 24, boxY + 32);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = fontSerif(dir, 21, '400');
  const tkLines = wrapTextLines(ctx, slide.takeaway, width - padX * 2 - 180);
  ctx.fillText(
    tkLines[0] || slide.takeaway,
    isLtr ? padX + 185 : width - padX - 165,
    boxY + 58
  );

  return canvas.toDataURL('image/png');
}

/**
 * Renders Quiz / MCQs + Short Questions with Questions FIRST and Numbered Answer Key at the END
 * for PNG Image and PDF Export (supporting both Arabic RTL and English LTR).
 */
export async function renderQuizSheetDataUrl(
  result: HandoutSummaryResult,
  dirOverride?: ContentDirection
): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const sample = `${result.title} ${result.mcqs[0]?.question || ''} ${
    result.shortQuestions[0]?.question || ''
  }`;
  const dir = detectTextDirection(sample, dirOverride || result.direction);
  const isLtr = dir === 'ltr';
  const letters = isLtr ? ['A', 'B', 'C', 'D'] : ['أ', 'ب', 'ج', 'د'];

  const width = 1400;
  const padX = 68;
  const contentW = width - padX * 2;
  const mCanvas = document.createElement('canvas');
  const mCtx = mCanvas.getContext('2d')!;
  mCtx.direction = dir;

  // Measure height
  let totalH = 190; // Banner

  // MCQs section
  if (result.mcqs.length > 0) {
    totalH += 64;
    result.mcqs.forEach((q) => {
      mCtx.font = fontDisplay(dir, 22, '700');
      const qLines = wrapTextLines(mCtx, `Q: ${q.question}`, contentW - 44);
      totalH += 24 + qLines.length * 34 + 12;
      mCtx.font = fontBody(dir, 19, '400');
      q.options.forEach((opt) => {
        const oLines = wrapTextLines(mCtx, opt, contentW - 80);
        totalH += oLines.length * 29 + 6;
      });
      totalH += 24;
    });
  }

  // Short questions section
  if (result.shortQuestions.length > 0) {
    totalH += 70;
    result.shortQuestions.forEach((sq) => {
      mCtx.font = fontDisplay(dir, 21, '700');
      const sqLines = wrapTextLines(mCtx, sq.question, contentW - 44);
      totalH += 24 + sqLines.length * 32 + 24;
    });
  }

  // Answer Key Page Section at the bottom
  totalH += 110; // Header bar for Answer Key
  result.mcqs.forEach((q) => {
    const ansLetter = letters[q.correctIndex] || String(q.correctIndex + 1);
    const ansText = `${ansLetter}) ${q.options[q.correctIndex] || ''} — ${q.explanation || ''}`;
    mCtx.font = fontBody(dir, 19, '500');
    const lines = wrapTextLines(mCtx, ansText, contentW - 100);
    totalH += lines.length * 29 + 16;
  });

  if (result.shortQuestions.length > 0) {
    totalH += 46;
    result.shortQuestions.forEach((sq) => {
      mCtx.font = fontBody(dir, 19, '400');
      const lines = wrapTextLines(mCtx, sq.answer, contentW - 100);
      totalH += lines.length * 29 + 18;
    });
  }

  totalH += 80;

  const scale = getSafeCanvasScale(width, totalH);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(totalH * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.direction = dir;
  ctx.textAlign = isLtr ? 'left' : 'right';

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, totalH);

  // Header
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, 160);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 155, width, 5);

  const anchorX = isLtr ? padX : width - padX - 96;
  ctx.fillStyle = '#FDE68A';
  ctx.font = fontBody(dir, 17, '700');
  ctx.fillText(
    isLtr ? 'EHA EXAM BANK · QUESTIONS & NUMBERED ANSWER KEY' : 'بنك أسئلة منصة EHA · الأسئلة + نموذج الإجابات المرقّمة',
    anchorX,
    48
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.font = fontDisplay(dir, 36, '800');
  ctx.fillText(result.title.slice(0, 62), anchorX, 108);

  await drawCornerBrandOnCanvas(ctx, width, 'dark');

  let y = 195;

  // 1) Questions without answers revealed
  if (result.mcqs.length > 0) {
    ctx.fillStyle = '#1E40AF';
    ctx.font = fontDisplay(dir, 26, '700');
    ctx.fillText(
      isLtr ? 'Part I: Multiple Choice Questions' : 'أولاً: أسئلة الاختيار من متعدد',
      anchorX,
      y + 24
    );
    y += 58;

    result.mcqs.forEach((q, idx) => {
      ctx.font = fontDisplay(dir, 22, '700');
      const qLines = wrapTextLines(ctx, `${idx + 1}. ${q.question}`, contentW - 44);
      ctx.font = fontBody(dir, 19, '400');
      let optLinesTotal = 0;
      const wrappedOpts = q.options.map((opt, oIdx) => {
        const l = wrapTextLines(ctx, `${letters[oIdx] || oIdx + 1}) ${opt}`, contentW - 80);
        optLinesTotal += l.length * 29 + 6;
        return l;
      });
      const cardH = 26 + qLines.length * 34 + 12 + optLinesTotal + 16;

      drawRoundedRect(ctx, padX, y, contentW, cardH, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      let cy = y + 36;
      const cardAnchor = isLtr ? padX + 24 : width - padX - 24;
      ctx.fillStyle = '#0F172A';
      ctx.font = fontDisplay(dir, 22, '700');
      qLines.forEach((ql) => {
        ctx.fillText(ql, cardAnchor, cy);
        cy += 34;
      });

      cy += 8;
      ctx.fillStyle = '#334155';
      ctx.font = fontBody(dir, 19, '400');
      const optAnchor = isLtr ? padX + 46 : width - padX - 46;
      wrappedOpts.forEach((oLines) => {
        oLines.forEach((ol) => {
          ctx.fillText(ol, optAnchor, cy);
          cy += 29;
        });
        cy += 6;
      });

      y += cardH + 16;
    });
  }

  if (result.shortQuestions.length > 0) {
    y += 18;
    ctx.fillStyle = '#6D28D9';
    ctx.font = fontDisplay(dir, 25, '700');
    ctx.fillText(
      isLtr ? 'Part II: Short Answer Questions' : 'ثانياً: أسئلة مقالية قصيرة',
      anchorX,
      y + 24
    );
    y += 54;

    result.shortQuestions.forEach((sq, idx) => {
      ctx.font = fontDisplay(dir, 21, '700');
      const lines = wrapTextLines(ctx, `${idx + 1}. ${sq.question}`, contentW - 44);
      const cardH = 28 + lines.length * 32 + 14;
      drawRoundedRect(ctx, padX, y, contentW, cardH, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#DDD6FE';
      ctx.stroke();

      let cy = y + 34;
      ctx.fillStyle = '#0F172A';
      lines.forEach((l) => {
        ctx.fillText(l, isLtr ? padX + 24 : width - padX - 24, cy);
        cy += 32;
      });
      y += cardH + 14;
    });
  }

  // 2) Answer Key at the End!
  y += 28;
  ctx.fillStyle = '#065F46';
  ctx.fillRect(padX, y, contentW, 56);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = fontDisplay(dir, 24, '700');
  ctx.fillText(
    isLtr ? 'ANSWER KEY (Numbered Solutions)' : 'نموذج الإجابات المرقّمة (في نهاية الملف)',
    isLtr ? padX + 24 : width - padX - 24,
    y + 36
  );
  y += 76;

  result.mcqs.forEach((q, idx) => {
    const ansLetter = letters[q.correctIndex] || String(q.correctIndex + 1);
    const ansText = `${idx + 1}. [${ansLetter}] ${q.options[q.correctIndex] || ''}${
      q.explanation ? ` — ${q.explanation}` : ''
    }`;
    ctx.fillStyle = '#064E3B';
    ctx.font = fontBody(dir, 19, '600');
    const lines = wrapTextLines(ctx, ansText, contentW - 48);
    lines.forEach((l) => {
      ctx.fillText(l, isLtr ? padX + 20 : width - padX - 20, y);
      y += 29;
    });
    y += 12;
  });

  if (result.shortQuestions.length > 0) {
    y += 12;
    ctx.fillStyle = '#1E40AF';
    ctx.font = fontDisplay(dir, 21, '700');
    ctx.fillText(
      isLtr ? 'Short Answer Solutions:' : 'إجابات الأسئلة المقالية:',
      isLtr ? padX + 20 : width - padX - 20,
      y
    );
    y += 34;
    result.shortQuestions.forEach((sq, idx) => {
      ctx.fillStyle = '#1E293B';
      ctx.font = fontBody(dir, 19, '400');
      const lines = wrapTextLines(ctx, `${idx + 1}. ${sq.answer}`, contentW - 48);
      lines.forEach((l) => {
        ctx.fillText(l, isLtr ? padX + 20 : width - padX - 20, y);
        y += 29;
      });
      y += 12;
    });
  }

  return canvas.toDataURL('image/png');
}

export async function exportQuizPdf(
  result: HandoutSummaryResult,
  dirOverride?: ContentDirection
): Promise<void> {
  const dataUrl = await renderQuizSheetDataUrl(result, dirOverride);
  await sliceCanvasDataUrlToPdf(
    dataUrl,
    buildExportFilename(result.title, 'أسئلة', 'pdf')
  );
}

export async function exportQuizImagePng(
  result: HandoutSummaryResult,
  dirOverride?: ContentDirection
): Promise<void> {
  const dataUrl = await renderQuizSheetDataUrl(result, dirOverride);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = buildExportFilename(result.title, 'أسئلة', 'png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function exportQuizPptx(
  result: HandoutSummaryResult,
  dirOverride?: ContentDirection
): Promise<void> {
  const sample = `${result.title} ${result.mcqs[0]?.question || ''}`;
  const dir = detectTextDirection(sample, dirOverride || result.direction);
  const isLtr = dir === 'ltr';
  const align: 'left' | 'right' = isLtr ? 'left' : 'right';
  const letters = isLtr ? ['A', 'B', 'C', 'D'] : ['أ', 'ب', 'ج', 'د'];

  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_16x9';
  pres.rtlMode = !isLtr;
  pres.title = result.title;

  const lightStamp = await getCrestCornerStampDataUrl('light');
  const darkStamp = await getCrestCornerStampDataUrl('dark');

  result.mcqs.forEach((q, idx) => {
    const slide = pres.addSlide();
    slide.background = {color: 'FCF8E8'};
    stampCornerOnSlide(slide, lightStamp);
    slide.addText(isLtr ? `Question ${idx + 1}` : `سؤال ${idx + 1}`, {
      x: 0.7,
      y: 0.4,
      w: 8.0,
      h: 0.4,
      fontSize: 13,
      bold: true,
      color: '9E7316',
      align,
      rtlMode: !isLtr,
    });
    slide.addText(q.question, {
      x: 0.7,
      y: 0.9,
      w: 8.1,
      h: 1.2,
      fontSize: 22,
      bold: true,
      color: '241C0B',
      align,
      rtlMode: !isLtr,
    });
    const optsText = q.options
      .map((opt, oIdx) => `${letters[oIdx] || oIdx + 1}) ${opt}`)
      .join('\n\n');
    slide.addText(optsText, {
      x: 0.7,
      y: 2.3,
      w: 8.5,
      h: 2.8,
      fontSize: 17,
      color: '241C0B',
      align,
      valign: 'top',
      rtlMode: !isLtr,
    });
  });

  // Final Slide: Answer Key
  const keySlide = pres.addSlide();
  keySlide.background = {color: '0F172A'};
  stampCornerOnSlide(keySlide, darkStamp);
  keySlide.addText(
    isLtr ? 'Answer Key (Numbered Solutions)' : 'نموذج الإجابات المرقّمة',
    {
      x: 0.7,
      y: 0.5,
      w: 8.0,
      h: 0.6,
      fontSize: 24,
      bold: true,
      color: 'FBBF24',
      align,
      rtlMode: !isLtr,
    }
  );
  const keyLines = result.mcqs
    .map(
      (q, idx) =>
        `${idx + 1}. [${letters[q.correctIndex] || q.correctIndex + 1}] ${
          q.options[q.correctIndex] || ''
        }`
    )
    .join('\n');
  keySlide.addText(keyLines, {
    x: 0.7,
    y: 1.3,
    w: 8.6,
    h: 3.9,
    fontSize: 14,
    color: 'F8FAFC',
    align,
    valign: 'top',
    rtlMode: !isLtr,
  });

  await pres.writeFile({fileName: buildExportFilename(result.title, 'أسئلة', 'pptx')});
}

export async function exportQuizDocx(
  result: HandoutSummaryResult,
  dirOverride?: ContentDirection
): Promise<void> {
  const sample = `${result.title} ${result.mcqs[0]?.question || ''}`;
  const dir = detectTextDirection(sample, dirOverride || result.direction);
  const isLtr = dir === 'ltr';
  const align = isLtr ? AlignmentType.LEFT : AlignmentType.RIGHT;
  const bidi = !isLtr;
  const bodyFont = isLtr ? 'Plus Jakarta Sans' : 'IBM Plex Sans Arabic';
  const headFont = isLtr ? 'Space Grotesk' : 'Cairo';
  const letters = isLtr ? ['A', 'B', 'C', 'D'] : ['أ', 'ب', 'ج', 'د'];

  const children: Paragraph[] = [
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      heading: HeadingLevel.TITLE,
      spacing: {after: 160},
      children: [
        new TextRun({
          text: isLtr ? `Quiz Bank: ${result.title}` : `بنك أسئلة: ${result.title}`,
          bold: true,
          size: 36,
          color: '0F172A',
          font: headFont,
        }),
      ],
    }),
  ];

  if (result.mcqs.length > 0) {
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        heading: HeadingLevel.HEADING_2,
        spacing: {before: 180, after: 120},
        children: [
          new TextRun({
            text: isLtr
              ? 'Part I: Multiple Choice Questions'
              : 'أولاً: أسئلة الاختيار من متعدد',
            bold: true,
            size: 28,
            color: '1E40AF',
            font: headFont,
          }),
        ],
      })
    );

    result.mcqs.forEach((q, idx) => {
      children.push(
        new Paragraph({
          bidirectional: bidi,
          alignment: align,
          spacing: {before: 140, after: 80},
          children: [
            new TextRun({
              text: `${idx + 1}. ${q.question}`,
              bold: true,
              size: 23,
              color: '0F172A',
              font: bodyFont,
            }),
          ],
        })
      );

      q.options.forEach((opt, oIdx) => {
        children.push(
          new Paragraph({
            bidirectional: bidi,
            alignment: align,
            spacing: {after: 50},
            children: [
              new TextRun({
                text: `   ${letters[oIdx] || oIdx + 1}) ${opt}`,
                size: 21,
                color: '334155',
                font: bodyFont,
              }),
            ],
          })
        );
      });
    });
  }

  if (result.shortQuestions.length > 0) {
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        heading: HeadingLevel.HEADING_2,
        spacing: {before: 240, after: 120},
        children: [
          new TextRun({
            text: isLtr ? 'Part II: Short Answer Questions' : 'ثانياً: أسئلة مقالية قصيرة',
            bold: true,
            size: 28,
            color: '6D28D9',
            font: headFont,
          }),
        ],
      })
    );

    result.shortQuestions.forEach((sq, idx) => {
      children.push(
        new Paragraph({
          bidirectional: bidi,
          alignment: align,
          spacing: {before: 120, after: 60},
          children: [
            new TextRun({
              text: `${idx + 1}. ${sq.question}`,
              bold: true,
              size: 23,
              color: '0F172A',
              font: bodyFont,
            }),
          ],
        })
      );
    });
  }

  // Numbered Answer Key at the End
  children.push(
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      heading: HeadingLevel.HEADING_2,
      shading: {type: ShadingType.CLEAR, fill: 'ECFDF5'},
      spacing: {before: 320, after: 140},
      children: [
        new TextRun({
          text: isLtr
            ? 'Answer Key (Numbered Solutions)'
            : 'نموذج الإجابات المرقّمة (في نهاية الملف)',
          bold: true,
          size: 28,
          color: '065F46',
          font: headFont,
        }),
      ],
    })
  );

  result.mcqs.forEach((q, idx) => {
    const ansL = letters[q.correctIndex] || String(q.correctIndex + 1);
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        spacing: {after: 80},
        children: [
          new TextRun({
            text: `${idx + 1}. [${ansL}] ${q.options[q.correctIndex] || ''}`,
            bold: true,
            size: 21,
            color: '065F46',
            font: bodyFont,
          }),
          ...(q.explanation
            ? [
                new TextRun({
                  text: ` — ${q.explanation}`,
                  size: 19,
                  color: '475569',
                  font: bodyFont,
                }),
              ]
            : []),
        ],
      })
    );
  });

  result.shortQuestions.forEach((sq, idx) => {
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        spacing: {after: 90},
        children: [
          new TextRun({
            text: `${idx + 1}. ${sq.answer}`,
            size: 21,
            color: '064E3B',
            font: bodyFont,
          }),
        ],
      })
    );
  });

  const brandHeader = await createDocxBrandHeader();
  const doc = new Document({
    sections: [
      {
        headers: {default: brandHeader},
        properties: {},
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExportFilename(result.title, 'أسئلة', 'docx');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function splitTextForDocxHighlights(
  text: string,
  highlights: string[]
): Array<{str: string; isHighlighted: boolean}> {
  const cleanHighlights = highlights
    .map((h) => h.trim())
    .filter((h) => h.length >= 2)
    .sort((a, b) => b.length - a.length);

  if (cleanHighlights.length === 0) {
    return [{str: text, isHighlighted: false}];
  }

  const escaped = cleanHighlights.map((h) =>
    h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  );
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts
    .filter((p) => p.length > 0)
    .map((part) => {
      const matched = cleanHighlights.some(
        (h) => h.toLowerCase() === part.toLowerCase()
      );
      return {str: part, isHighlighted: matched};
    });
}

export async function exportLectureDocx(
  analysis: LectureAnalysisResult,
  dirOverride?: ContentDirection
): Promise<void> {
  const dir = getSummaryDirection(analysis, dirOverride);
  const isLtr = dir === 'ltr';
  const align = isLtr ? AlignmentType.LEFT : AlignmentType.RIGHT;
  const bidi = !isLtr;
  const bodyFont = isLtr ? 'Plus Jakarta Sans' : 'IBM Plex Sans Arabic';
  const headFont = isLtr ? 'Space Grotesk' : 'Cairo';
  const letters = isLtr ? ['A', 'B', 'C', 'D'] : ['أ', 'ب', 'ج', 'د'];

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      heading: HeadingLevel.TITLE,
      spacing: {after: 120},
      children: [
        new TextRun({
          text: analysis.title,
          bold: true,
          size: 38,
          color: '0F172A',
          font: headFont,
        }),
      ],
    }),
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      spacing: {after: 200},
      children: [
        new TextRun({
          text: analysis.subtitle,
          size: 22,
          color: '475569',
          font: bodyFont,
        }),
      ],
    }),
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      heading: HeadingLevel.HEADING_2,
      spacing: {before: 180, after: 100},
      children: [
        new TextRun({
          text: isLtr
            ? 'Highlighted Lecture Transcript'
            : 'النص المفرّغ من المحاضرة (مع التظليل والتأشير)',
          bold: true,
          size: 28,
          color: '1E40AF',
          font: headFont,
        }),
      ],
    }),
  ];

  analysis.annotatedSegments.forEach((seg) => {
    const runs: TextRun[] = [
      new TextRun({
        text: `[${seg.timestamp}]  `,
        bold: true,
        size: 19,
        color: '1E40AF',
        font: 'IBM Plex Mono',
      }),
    ];

    if (seg.category !== 'normal') {
      const badgeLabel = isLtr
        ? seg.category === 'exam_hint'
          ? ' [EXAM HINT] '
          : seg.category === 'definition'
          ? ' [DEFINITION] '
          : ' [HIGH YIELD] '
        : seg.category === 'exam_hint'
        ? ' [مهم للامتحان] '
        : seg.category === 'definition'
        ? ' [تعريف أساسي] '
        : ' [نقطة ذهبية] ';
      runs.push(
        new TextRun({
          text: badgeLabel,
          bold: true,
          size: 20,
          color: 'B45309',
          font: bodyFont,
        })
      );
    }

    const pieces = splitTextForDocxHighlights(seg.text, seg.highlights || []);
    pieces.forEach((p) => {
      runs.push(
        new TextRun({
          text: p.str,
          bold: p.isHighlighted,
          highlight: p.isHighlighted ? 'yellow' : undefined,
          size: 22,
          color: '0F172A',
          font: bodyFont,
        })
      );
    });

    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        shading:
          seg.category === 'exam_hint'
            ? {type: ShadingType.CLEAR, fill: 'FEF3C7'}
            : seg.category === 'high_yield'
            ? {type: ShadingType.CLEAR, fill: 'EFF6FF'}
            : undefined,
        spacing: {after: 120},
        children: runs,
      })
    );
  });

  if (analysis.sections.length > 0) {
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        heading: HeadingLevel.HEADING_2,
        spacing: {before: 260, after: 120},
        children: [
          new TextRun({
            text: isLtr ? 'Key Bullet Summary' : 'ملخص النقاط الرئيسية',
            bold: true,
            size: 28,
            color: '1E40AF',
            font: headFont,
          }),
        ],
      })
    );
    analysis.sections.forEach((sec) => {
      children.push(
        new Paragraph({
          bidirectional: bidi,
          alignment: align,
          spacing: {before: 140, after: 80},
          children: [
            new TextRun({
              text: sec.heading,
              bold: true,
              size: 25,
              color: '0F172A',
              font: headFont,
            }),
          ],
        })
      );
      sec.points.forEach((pt) => {
        children.push(
          new Paragraph({
            bidirectional: bidi,
            alignment: align,
            spacing: {after: 70},
            children: [
              new TextRun({
                text: `• ${pt}`,
                size: 21,
                color: '1E293B',
                font: bodyFont,
              }),
            ],
          })
        );
      });
    });
  }

  if (analysis.mcqs.length > 0 || analysis.shortQuestions.length > 0) {
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        heading: HeadingLevel.HEADING_2,
        spacing: {before: 260, after: 120},
        children: [
          new TextRun({
            text: isLtr ? 'Questions & Numbered Key' : 'الأسئلة المستخرجة والإجابات المرقّمة',
            bold: true,
            size: 28,
            color: '1E40AF',
            font: headFont,
          }),
        ],
      })
    );
    analysis.mcqs.forEach((q, idx) => {
      children.push(
        new Paragraph({
          bidirectional: bidi,
          alignment: align,
          spacing: {before: 120, after: 60},
          children: [
            new TextRun({
              text: `${idx + 1}. ${q.question}`,
              bold: true,
              size: 22,
              color: '0F172A',
              font: bodyFont,
            }),
          ],
        })
      );
      q.options.forEach((opt, oIdx) => {
        children.push(
          new Paragraph({
            bidirectional: bidi,
            alignment: align,
            spacing: {after: 40},
            children: [
              new TextRun({
                text: `   ${letters[oIdx] || oIdx + 1}) ${opt}`,
                size: 20,
                color: '334155',
                font: bodyFont,
              }),
            ],
          })
        );
      });
    });

    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        spacing: {before: 200, after: 80},
        children: [
          new TextRun({
            text: isLtr ? 'Answer Key:' : 'الإجابات المرقّمة:',
            bold: true,
            size: 24,
            color: '065F46',
            font: headFont,
          }),
        ],
      })
    );
    analysis.mcqs.forEach((q, idx) => {
      children.push(
        new Paragraph({
          bidirectional: bidi,
          alignment: align,
          spacing: {after: 60},
          children: [
            new TextRun({
              text: `${idx + 1}. [${letters[q.correctIndex] || q.correctIndex + 1}] ${
                q.options[q.correctIndex] || ''
              }`,
              bold: true,
              size: 20,
              color: '065F46',
              font: bodyFont,
            }),
          ],
        })
      );
    });
  }

  const brandHeader = await createDocxBrandHeader();
  const doc = new Document({
    sections: [
      {
        headers: {default: brandHeader},
        properties: {},
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExportFilename(analysis.title, '', 'docx');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

// --- Direct Audio Transcript Exports (PNG, PDF, Word) ---
export interface TranscriptExportInput {
  title: string;
  transcriptText: string;
  segments?: LectureSegment[];
  direction?: ContentDirection;
}

export async function renderTranscriptImageDataUrl(
  input: TranscriptExportInput,
  dirOverride?: ContentDirection
): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const sample = `${input.title} ${input.transcriptText.slice(0, 400)}`;
  const dir = detectTextDirection(sample, dirOverride || input.direction);
  const isLtr = dir === 'ltr';

  const width = 1400;
  const padX = 72;
  const contentW = width - padX * 2;
  const mCanvas = document.createElement('canvas');
  const mCtx = mCanvas.getContext('2d')!;
  mCtx.direction = dir;

  const paragraphs: Array<{timestamp?: string; text: string}> =
    input.segments && input.segments.length > 0
      ? input.segments.map((s) => ({timestamp: s.timestamp, text: s.text}))
      : input.transcriptText
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => ({text: l}));

  mCtx.font = fontBody(dir, 22, '400');
  let bodyH = 40;
  const wrappedBlocks = paragraphs.map((p) => {
    const lines = wrapTextLines(mCtx, p.text, contentW - 44);
    const blockH = (p.timestamp ? 32 : 0) + lines.length * 36 + 22;
    bodyH += blockH;
    return {timestamp: p.timestamp, lines, blockH};
  });

  const headerH = 158;
  const totalH = headerH + 36 + bodyH + 64;

  const scale = getSafeCanvasScale(width, totalH);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(totalH * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.direction = dir;
  ctx.textAlign = isLtr ? 'left' : 'right';

  // Light classic mozi paper
  ctx.fillStyle = '#FCF8E8';
  ctx.fillRect(0, 0, width, totalH);

  // Header
  ctx.fillStyle = '#FFFDF6';
  ctx.fillRect(0, 0, width, headerH);
  ctx.fillStyle = '#9E7316';
  ctx.fillRect(0, headerH - 4, width, 4);

  const anchorX = isLtr ? padX : width - padX - 96;
  ctx.fillStyle = '#8A6212';
  ctx.font = fontBody(dir, 17, '700');
  ctx.fillText(
    isLtr ? 'EHA AUDIO TRANSCRIPTION' : 'منصة EHA · النص المفرّغ من التسجيل الصوتي',
    anchorX,
    46
  );

  ctx.fillStyle = '#241C0B';
  ctx.font = fontSerif(dir, 36, '700');
  ctx.fillText(input.title.slice(0, 68), anchorX, 104);

  await drawCornerBrandOnCanvas(ctx, width, 'light');

  let y = headerH + 40;
  wrappedBlocks.forEach((b) => {
    drawRoundedRect(ctx, padX, y, contentW, b.blockH - 12, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E5D9AD';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    let cy = y + 32;
    const textX = isLtr ? padX + 24 : width - padX - 24;
    if (b.timestamp) {
      ctx.fillStyle = '#9E7316';
      ctx.font = '600 17px "IBM Plex Mono", monospace';
      ctx.fillText(`[${b.timestamp}]`, textX, cy);
      cy += 32;
    }

    ctx.fillStyle = '#241C0B';
    ctx.font = fontBody(dir, 22, '400');
    b.lines.forEach((line) => {
      ctx.fillText(line, textX, cy);
      cy += 36;
    });

    y += b.blockH;
  });

  return canvas.toDataURL('image/png');
}

export async function exportTranscriptImagePng(
  input: TranscriptExportInput,
  dirOverride?: ContentDirection
): Promise<void> {
  const dataUrl = await renderTranscriptImageDataUrl(input, dirOverride);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = buildExportFilename(input.title, 'تفريغ', 'png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function exportTranscriptPdf(
  input: TranscriptExportInput,
  dirOverride?: ContentDirection
): Promise<void> {
  const dataUrl = await renderTranscriptImageDataUrl(input, dirOverride);
  await sliceCanvasDataUrlToPdf(
    dataUrl,
    buildExportFilename(input.title, 'تفريغ', 'pdf'),
    '#FCF8E8'
  );
}

export async function exportTranscriptDocx(
  input: TranscriptExportInput,
  dirOverride?: ContentDirection
): Promise<void> {
  const sample = `${input.title} ${input.transcriptText.slice(0, 400)}`;
  const dir = detectTextDirection(sample, dirOverride || input.direction);
  const isLtr = dir === 'ltr';
  const align = isLtr ? AlignmentType.LEFT : AlignmentType.RIGHT;
  const bidi = !isLtr;
  const bodyFont = isLtr ? 'Cormorant Garamond' : 'Amiri';

  const paragraphs: Array<{timestamp?: string; text: string}> =
    input.segments && input.segments.length > 0
      ? input.segments.map((s) => ({timestamp: s.timestamp, text: s.text}))
      : input.transcriptText
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => ({text: l}));

  const children: Paragraph[] = [
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      heading: HeadingLevel.TITLE,
      spacing: {after: 180},
      children: [
        new TextRun({
          text: input.title,
          bold: true,
          size: 36,
          color: '241C0B',
          font: bodyFont,
        }),
      ],
    }),
  ];

  paragraphs.forEach((p) => {
    const runs: TextRun[] = [];
    if (p.timestamp) {
      runs.push(
        new TextRun({
          text: `[${p.timestamp}]  `,
          bold: true,
          size: 20,
          color: '9E7316',
          font: 'IBM Plex Mono',
        })
      );
    }
    runs.push(
      new TextRun({
        text: p.text,
        size: 23,
        color: '241C0B',
        font: bodyFont,
      })
    );
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        spacing: {after: 140},
        children: runs,
      })
    );
  });

  const brandHeader = await createDocxBrandHeader();
  const doc = new Document({
    sections: [
      {
        headers: {default: brandHeader},
        properties: {},
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExportFilename(input.title, 'تفريغ', 'docx');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

// --- Handwritten Note Photo -> Clean Printed Typed PNG / PDF / Word ---
export interface TypedBlock {
  type: 'heading' | 'paragraph' | 'bullet';
  text: string;
}

export interface TypedDocumentData {
  title: string;
  subtitle: string;
  direction: ContentDirection;
  blocks: TypedBlock[];
  plainText: string;
}

export async function renderTypedDocumentPng(
  docData: TypedDocumentData
): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const dir = detectTextDirection(
    `${docData.title} ${docData.plainText}`,
    docData.direction
  );
  const isLtr = dir === 'ltr';

  const blocks: TypedBlock[] =
    docData.blocks.length > 0
      ? docData.blocks
      : docData.plainText
          .split(/\n+/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => ({type: 'paragraph' as const, text: line}));

  const width = 1400;
  const padX = 88;
  const contentW = width - padX * 2;
  const mCanvas = document.createElement('canvas');
  const mCtx = mCanvas.getContext('2d')!;
  mCtx.direction = dir;

  let bodyH = 44;
  const measured = blocks.map((b) => {
    if (b.type === 'heading') {
      mCtx.font = fontSerif(dir, 30, '700');
      const lines = wrapTextLines(mCtx, b.text, contentW);
      const h = lines.length * 44 + 22;
      bodyH += h;
      return {block: b, lines, h};
    }
    mCtx.font = fontBody(dir, 23, '400');
    const lines = wrapTextLines(
      mCtx,
      b.type === 'bullet' ? `•  ${b.text}` : b.text,
      contentW - (b.type === 'bullet' ? 24 : 0)
    );
    const h = lines.length * 38 + 18;
    bodyH += h;
    return {block: b, lines, h};
  });

  const headerH = 165;
  const totalH = Math.max(920, headerH + bodyH + 90);

  const scale = getSafeCanvasScale(width, totalH);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(totalH * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.direction = dir;
  ctx.textAlign = isLtr ? 'left' : 'right';

  // Crisp printed paper look
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, totalH);

  // Subtle classic gold top border & paper frame
  ctx.fillStyle = '#FCF8E8';
  ctx.fillRect(0, 0, width, headerH);
  ctx.fillStyle = '#9E7316';
  ctx.fillRect(0, headerH - 3, width, 3);

  const anchorX = isLtr ? padX : width - padX - 96;
  ctx.fillStyle = '#8A6212';
  ctx.font = fontBody(dir, 16, '700');
  ctx.fillText(
    docData.subtitle || (isLtr ? 'Digital Typed Edition' : 'نسخة رقمية مطبوعة — EHA'),
    anchorX,
    52
  );

  ctx.fillStyle = '#1C1917';
  ctx.font = fontSerif(dir, 40, '700');
  ctx.fillText(docData.title.slice(0, 62), anchorX, 112);

  await drawCornerBrandOnCanvas(ctx, width, 'light');

  const bodyAnchorX = isLtr ? padX : width - padX;
  let y = headerH + 54;

  measured.forEach(({block, lines}) => {
    if (block.type === 'heading') {
      y += 10;
      ctx.fillStyle = '#7D5A0E';
      ctx.font = fontSerif(dir, 30, '700');
      lines.forEach((line) => {
        ctx.fillText(line, bodyAnchorX, y);
        y += 44;
      });
      y += 12;
    } else {
      ctx.fillStyle = '#1C1917';
      ctx.font = fontBody(dir, 23, '400');
      const offsetX =
        block.type === 'bullet'
          ? isLtr
            ? bodyAnchorX + 14
            : bodyAnchorX - 14
          : bodyAnchorX;
      lines.forEach((line) => {
        ctx.fillText(line, offsetX, y);
        y += 38;
      });
      y += 16;
    }
  });

  return canvas.toDataURL('image/png');
}

export async function exportTypedDocumentPng(
  docData: TypedDocumentData
): Promise<void> {
  const dataUrl = await renderTypedDocumentPng(docData);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = buildExportFilename(docData.title, '', 'png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function exportTypedDocumentPdf(
  docData: TypedDocumentData
): Promise<void> {
  const dataUrl = await renderTypedDocumentPng(docData);
  await sliceCanvasDataUrlToPdf(
    dataUrl,
    buildExportFilename(docData.title, '', 'pdf'),
    '#FFFFFF'
  );
}

export async function exportTypedDocumentDocx(
  docData: TypedDocumentData
): Promise<void> {
  const dir = detectTextDirection(
    `${docData.title} ${docData.plainText}`,
    docData.direction
  );
  const isLtr = dir === 'ltr';
  const align = isLtr ? AlignmentType.LEFT : AlignmentType.RIGHT;
  const bidi = !isLtr;
  const font = isLtr ? 'Cormorant Garamond' : 'Amiri';

  const blocks: TypedBlock[] =
    docData.blocks.length > 0
      ? docData.blocks
      : docData.plainText
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => ({type: 'paragraph' as const, text: l}));

  const children: Paragraph[] = [
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      heading: HeadingLevel.TITLE,
      spacing: {after: 180},
      children: [
        new TextRun({
          text: docData.title,
          bold: true,
          size: 38,
          color: '1C1917',
          font,
        }),
      ],
    }),
  ];

  blocks.forEach((b) => {
    children.push(
      new Paragraph({
        bidirectional: bidi,
        alignment: align,
        spacing: {
          before: b.type === 'heading' ? 180 : 0,
          after: 120,
        },
        children: [
          new TextRun({
            text: b.type === 'bullet' ? `• ${b.text}` : b.text,
            bold: b.type === 'heading',
            size: b.type === 'heading' ? 28 : 23,
            color: b.type === 'heading' ? '7D5A0E' : '1C1917',
            font,
          }),
        ],
      })
    );
  });

  const brandHeader = await createDocxBrandHeader();
  const doc = new Document({
    sections: [
      {
        headers: {default: brandHeader},
        properties: {},
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExportFilename(docData.title, '', 'docx');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

// --- Flashcards Exporters (PDF, Word DOCX, Anki/Excel CSV, PNG) ---
export interface FlashcardItem {
  id: string;
  category: string;
  front: string;
  back: string;
  hint: string;
  pearl: string;
}

export interface FlashcardDeck {
  deckTitle: string;
  subtitle: string;
  direction?: ContentDirection;
  cards: FlashcardItem[];
}

export async function renderFlashcardsSheetPng(
  deck: FlashcardDeck
): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  const dir = detectTextDirection(
    `${deck.deckTitle} ${deck.cards[0]?.front ?? ''}`,
    deck.direction
  );
  const isLtr = dir === 'ltr';

  const width = 1400;
  const padX = 76;
  const cardW = width - padX * 2;
  const mCanvas = document.createElement('canvas');
  const mCtx = mCanvas.getContext('2d')!;
  mCtx.direction = dir;

  let bodyH = 40;
  const measuredCards = deck.cards.map((card, i) => {
    mCtx.font = fontSerif(dir, 26, '700');
    const frontLines = wrapTextLines(
      mCtx,
      `${i + 1}. ${card.front}`,
      cardW - 56
    );
    mCtx.font = fontBody(dir, 21, '400');
    const backLines = wrapTextLines(mCtx, card.back, cardW - 56);
    mCtx.font = fontBody(dir, 18, '600');
    const pearlLines = card.pearl
      ? wrapTextLines(
          mCtx,
          `${isLtr ? 'Key Pearl:' : 'ملاحظة ذهبية:'} ${card.pearl}`,
          cardW - 56
        )
      : [];
    const h =
      74 +
      frontLines.length * 36 +
      backLines.length * 32 +
      (pearlLines.length > 0 ? pearlLines.length * 28 + 16 : 0);
    bodyH += h + 22;
    return {card, frontLines, backLines, pearlLines, h};
  });

  const headerH = 170;
  const totalH = Math.max(920, headerH + bodyH + 60);
  const scale = getSafeCanvasScale(width, totalH);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(totalH * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.direction = dir;
  ctx.textAlign = isLtr ? 'left' : 'right';

  ctx.fillStyle = '#FCF8E8';
  ctx.fillRect(0, 0, width, totalH);

  ctx.fillStyle = '#FFFDF6';
  ctx.fillRect(0, 0, width, headerH);
  ctx.fillStyle = '#9E7316';
  ctx.fillRect(0, headerH - 3, width, 3);

  const anchorX = isLtr ? padX : width - padX - 96;
  ctx.fillStyle = '#8A6212';
  ctx.font = fontBody(dir, 16, '700');
  ctx.fillText(
    `${deck.subtitle} · ${deck.cards.length} ${isLtr ? 'Cards' : 'بطاقة'}`,
    anchorX,
    54
  );
  ctx.fillStyle = '#241C0B';
  ctx.font = fontSerif(dir, 40, '700');
  ctx.fillText(deck.deckTitle.slice(0, 62), anchorX, 114);

  await drawCornerBrandOnCanvas(ctx, width, 'light');

  let y = headerH + 36;
  measuredCards.forEach(({card, frontLines, backLines, pearlLines, h}) => {
    drawRoundedRect(ctx, padX, y, cardW, h, 14);
    ctx.fillStyle = '#FFFDF6';
    ctx.fill();
    ctx.strokeStyle = '#E5D9AD';
    ctx.lineWidth = 2;
    ctx.stroke();

    const textX = isLtr ? padX + 28 : width - padX - 28;
    let ty = y + 34;

    ctx.fillStyle = '#8A6212';
    ctx.font = fontBody(dir, 15, '700');
    ctx.fillText(card.category || (isLtr ? 'Flashcard' : 'بطاقة مراجعة'), textX, ty);
    ty += 34;

    ctx.fillStyle = '#241C0B';
    ctx.font = fontSerif(dir, 26, '700');
    frontLines.forEach((line) => {
      ctx.fillText(line, textX, ty);
      ty += 36;
    });
    ty += 8;

    ctx.fillStyle = '#1E40AF';
    ctx.font = fontBody(dir, 21, '400');
    backLines.forEach((line) => {
      ctx.fillText(line, textX, ty);
      ty += 32;
    });

    if (pearlLines.length > 0) {
      ty += 8;
      ctx.fillStyle = '#065F46';
      ctx.font = fontBody(dir, 18, '600');
      pearlLines.forEach((line) => {
        ctx.fillText(line, textX, ty);
        ty += 28;
      });
    }

    y += h + 22;
  });

  return canvas.toDataURL('image/png');
}

export async function exportFlashcardsAsImage(deck: FlashcardDeck): Promise<void> {
  const dataUrl = await renderFlashcardsSheetPng(deck);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = buildExportFilename(deck.deckTitle, 'بطاقات', 'png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function exportFlashcardsAsPdf(deck: FlashcardDeck): Promise<void> {
  const dataUrl = await renderFlashcardsSheetPng(deck);
  await sliceCanvasDataUrlToPdf(
    dataUrl,
    buildExportFilename(deck.deckTitle, 'بطاقات', 'pdf'),
    '#FCF8E8'
  );
}

export async function exportFlashcardsAsDocx(deck: FlashcardDeck): Promise<void> {
  const dir = detectTextDirection(
    `${deck.deckTitle} ${deck.cards[0]?.front ?? ''}`,
    deck.direction
  );
  const isLtr = dir === 'ltr';
  const align = isLtr ? AlignmentType.LEFT : AlignmentType.RIGHT;
  const bidi = !isLtr;
  const font = isLtr ? 'Cormorant Garamond' : 'Amiri';

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      heading: HeadingLevel.TITLE,
      spacing: {after: 120},
      children: [
        new TextRun({
          text: deck.deckTitle,
          bold: true,
          size: 38,
          color: '241C0B',
          font,
        }),
      ],
    }),
    new Paragraph({
      bidirectional: bidi,
      alignment: align,
      spacing: {after: 220},
      children: [
        new TextRun({
          text: `${deck.subtitle} (${deck.cards.length})`,
          size: 22,
          color: '8A6212',
          font,
        }),
      ],
    }),
  ];

  const rows = [
    new TableRow({
      children: [
        new TableCell({
          shading: {fill: 'F7F0D4', type: ShadingType.CLEAR},
          width: {size: 40, type: WidthType.PERCENTAGE},
          children: [
            new Paragraph({
              bidirectional: bidi,
              alignment: align,
              children: [
                new TextRun({
                  text: isLtr ? 'Front (Question / Prompt)' : 'الوجه الأمامي (السؤال / المصطلح)',
                  bold: true,
                  size: 22,
                  color: '241C0B',
                  font,
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          shading: {fill: 'F7F0D4', type: ShadingType.CLEAR},
          width: {size: 60, type: WidthType.PERCENTAGE},
          children: [
            new Paragraph({
              bidirectional: bidi,
              alignment: align,
              children: [
                new TextRun({
                  text: isLtr ? 'Back (Answer & Key Pearl)' : 'الوجه الخلفي (الإجابة والملاحظة الذهبية)',
                  bold: true,
                  size: 22,
                  color: '241C0B',
                  font,
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    ...deck.cards.map(
      (c, idx) =>
        new TableRow({
          children: [
            new TableCell({
              children: [
                new Paragraph({
                  bidirectional: bidi,
                  alignment: align,
                  spacing: {before: 80, after: 80},
                  children: [
                    new TextRun({
                      text: `${idx + 1}. [${c.category}] `,
                      bold: true,
                      size: 20,
                      color: '8A6212',
                      font,
                    }),
                    new TextRun({
                      text: c.front,
                      bold: true,
                      size: 22,
                      color: '241C0B',
                      font,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              children: [
                new Paragraph({
                  bidirectional: bidi,
                  alignment: align,
                  spacing: {before: 80, after: 60},
                  children: [
                    new TextRun({
                      text: c.back,
                      size: 22,
                      color: '1E40AF',
                      font,
                    }),
                  ],
                }),
                ...(c.pearl
                  ? [
                      new Paragraph({
                        bidirectional: bidi,
                        alignment: align,
                        spacing: {after: 80},
                        children: [
                          new TextRun({
                            text: `${isLtr ? 'Pearl: ' : 'ملاحظة: '}${c.pearl}`,
                            size: 19,
                            color: '065F46',
                            font,
                          }),
                        ],
                      }),
                    ]
                  : []),
              ],
            }),
          ],
        })
    ),
  ];

  children.push(
    new Table({
      width: {size: 100, type: WidthType.PERCENTAGE},
      borders: {
        top: {style: BorderStyle.SINGLE, size: 6, color: 'D6C690'},
        bottom: {style: BorderStyle.SINGLE, size: 6, color: 'D6C690'},
        left: {style: BorderStyle.SINGLE, size: 6, color: 'D6C690'},
        right: {style: BorderStyle.SINGLE, size: 6, color: 'D6C690'},
        insideHorizontal: {style: BorderStyle.SINGLE, size: 4, color: 'E5D9AD'},
        insideVertical: {style: BorderStyle.SINGLE, size: 4, color: 'E5D9AD'},
      },
      rows,
    })
  );

  const brandHeader = await createDocxBrandHeader();
  const doc = new Document({
    sections: [
      {
        headers: {default: brandHeader},
        properties: {},
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExportFilename(deck.deckTitle, 'بطاقات', 'docx');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function exportFlashcardsAsCsv(deck: FlashcardDeck): void {
  const cleanField = (v: string) =>
    (v || '')
      .replace(/\t/g, ' ')
      .replace(/\r?\n/g, '<br>')
      .trim();

  const headerDirectives = [
    '#separator:tab',
    '#html:true',
    '#columns:Front\tBack\tTags',
  ];

  const lines = deck.cards.map((c) => {
    const frontHtml =
      cleanField(c.front) +
      (c.hint ? `<br><small>${cleanField(c.hint)}</small>` : '');
    const backHtml =
      cleanField(c.back) +
      (c.pearl ? `<br><hr><small>★ ${cleanField(c.pearl)}</small>` : '');
    const tag = (c.category || 'EHA')
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^\p{L}\p{N}_-]+/gu, '');
    return `${frontHtml}\t${backHtml}\t${tag}`;
  });

  const tsvContent = `${headerDirectives.join('\n')}\n${lines.join('\n')}`;
  const blob = new Blob([tsvContent], {type: 'text/plain;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExportFilename(deck.deckTitle, 'Anki-TSV', 'txt');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export async function exportFlashcardsAsApkg(
  deck: FlashcardDeck,
  apiFetchFn: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
): Promise<void> {
  const res = await apiFetchFn('/api/flashcards/export-apkg', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      deckTitle: deck.deckTitle,
      direction: deck.direction || 'rtl',
      cards: deck.cards,
    }),
  });
  if (!res.ok) {
    let errMsg = 'تعذر إنشاء حزمة Anki (.apkg).';
    try {
      const json = (await res.json()) as {error?: string};
      if (json?.error) errMsg = json.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExportFilename(deck.deckTitle, 'Anki', 'apkg');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}


// --- SVG Diagram Element / Markup Export as PNG with EHA Transparent Crest ---
export async function exportSvgElementAsPng(
  svgElement: SVGSVGElement | null,
  filenameBase: string
): Promise<void> {
  if (!svgElement) return;
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  const viewBox = clone.getAttribute('viewBox') || '0 0 880 420';
  const parts = viewBox.split(/\s+/).map(Number);
  const w = parts[2] || 920;
  const h = parts[3] || 480;
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));

  const xml = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([xml], {type: 'image/svg+xml;charset=utf-8'});
  const svgUrl = URL.createObjectURL(svgBlob);
  const img = await loadImgElement(svgUrl);
  URL.revokeObjectURL(svgUrl);
  if (!img) return;

  const canvas = document.createElement('canvas');
  canvas.width = w * 3;
  canvas.height = h * 3;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(3, 3);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#FFFDF6';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  // Add subtle EHA transparent corner stamp unless hidden by authorized user
  if (!isExportBrandingHidden()) {
    const stampUrl = await getCrestCornerStampDataUrl('light');
    if (stampUrl) {
      const stampImg = await loadImgElement(stampUrl);
      if (stampImg) {
        ctx.globalAlpha = 0.92;
        ctx.drawImage(stampImg, w - 58, 8, 44, 48);
      }
    }
  }

  const outUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = outUrl;
  link.download = buildExportFilename(filenameBase, '', 'png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// --- Proofreading & Arabic Diacritization (التدقيق الإملائي والتحريك) Exporters ---
export interface ProofreadChangeItem {
  original: string;
  corrected: string;
  reason: string;
}

export interface ProofreadResultData {
  title: string;
  mode: 'both' | 'partial_tashkeel' | 'spelling_only';
  correctedText: string;
  summary: string;
  changes: ProofreadChangeItem[];
}

export async function renderProofreadDocumentPng(
  data: ProofreadResultData
): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  const width = 1400;
  const padX = 88;
  const contentW = width - padX * 2;
  const paragraphs = data.correctedText
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const mCanvas = document.createElement('canvas');
  const mCtx = mCanvas.getContext('2d')!;
  mCtx.direction = 'rtl';
  mCtx.font = fontSerif('rtl', 28, '400');

  let bodyH = 44;
  const wrappedParas = paragraphs.map((p) => {
    const lines = wrapTextLines(mCtx, p, contentW - 44);
    bodyH += lines.length * 48 + 20;
    return lines;
  });

  const headerH = 165;
  const totalH = Math.max(920, headerH + bodyH + 100);

  const scale = getSafeCanvasScale(width, totalH);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(totalH * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  ctx.fillStyle = '#FCF8E8';
  ctx.fillRect(0, 0, width, totalH);

  ctx.fillStyle = '#FFFDF6';
  ctx.fillRect(0, 0, width, headerH);
  ctx.fillStyle = '#9E7316';
  ctx.fillRect(0, headerH - 4, width, 4);

  const modeLabel =
    data.mode === 'both'
      ? 'التدقيق الإملائي والتحريك الكامل'
      : data.mode === 'partial_tashkeel'
      ? 'التدقيق الإملائي وتحريك أواخر الكلمات'
      : 'التدقيق الإملائي والنحوي';

  ctx.fillStyle = '#8A6212';
  ctx.font = fontBody('rtl', 16, '700');
  ctx.fillText(`منصة EHA · ${modeLabel}`, width - padX - 96, 52);

  ctx.fillStyle = '#241C0B';
  ctx.font = fontSerif('rtl', 38, '700');
  ctx.fillText((data.title || 'نص مدقّق ومشكّل').slice(0, 62), width - padX - 96, 112);

  await drawCornerBrandOnCanvas(ctx, width, 'light');

  drawRoundedRect(ctx, padX - 18, headerH + 28, contentW + 36, bodyH, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E5D9AD';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#1C1917';
  ctx.font = fontSerif('rtl', 28, '400');
  let y = headerH + 74;
  wrappedParas.forEach((lines) => {
    lines.forEach((line) => {
      ctx.fillText(line, width - padX - 22, y);
      y += 48;
    });
    y += 20;
  });

  return canvas.toDataURL('image/png');
}

export async function exportProofreadPng(data: ProofreadResultData): Promise<void> {
  const dataUrl = await renderProofreadDocumentPng(data);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = buildExportFilename(data.title || 'نص-مدقق', '', 'png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function exportProofreadPdf(data: ProofreadResultData): Promise<void> {
  const dataUrl = await renderProofreadDocumentPng(data);
  await sliceCanvasDataUrlToPdf(
    dataUrl,
    buildExportFilename(data.title || 'نص-مدقق', '', 'pdf'),
    '#FCF8E8'
  );
}

export async function exportProofreadDocx(data: ProofreadResultData): Promise<void> {
  const paragraphs = data.correctedText
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const children: Paragraph[] = [
    new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.RIGHT,
      heading: HeadingLevel.TITLE,
      spacing: {after: 180},
      children: [
        new TextRun({
          text: data.title || 'نص مدقّق ومشكّل',
          bold: true,
          size: 38,
          color: '241C0B',
          font: 'Amiri',
        }),
      ],
    }),
    ...paragraphs.map(
      (p) =>
        new Paragraph({
          bidirectional: true,
          alignment: AlignmentType.RIGHT,
          spacing: {after: 140},
          children: [
            new TextRun({
              text: p,
              size: 26,
              color: '1C1917',
              font: 'Amiri',
            }),
          ],
        })
    ),
  ];

  const brandHeader = await createDocxBrandHeader();
  const doc = new Document({
    sections: [
      {
        headers: {default: brandHeader},
        properties: {},
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExportFilename(data.title || 'نص-مدقق', '', 'docx');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export interface VisualReplicaBlock {
  text: string;
  column: 'full' | 'left' | 'right' | string;
  isBullet: boolean;
  isBold: boolean;
  textColorHex: string;
}

export interface VisualReplicaSlide {
  slideNumber: number;
  timestamp: string;
  direction: ContentDirection | string;
  backgroundColorHex: string;
  headerBarHex: string;
  accentColorHex: string;
  titleColorHex: string;
  bodyColorHex: string;
  cardBgHex?: string;
  secondaryAccentHex?: string;
  designerStyle?: 'canva_editorial' | 'canva_modern' | 'canva_executive' | 'canva_organic';
  isThankYouSlide?: boolean;
  takeawayText?: string;
  layout: string;
  title: string;
  subtitle: string;
  blocks: VisualReplicaBlock[];
  tableHeaders: string[];
  tableRows: string[][];
  diagramLabels: string[];
}

export interface VisualReplicaDeck {
  deckTitle: string;
  aspectRatio: '16:9' | '4:3' | string;
  slides: VisualReplicaSlide[];
  morphTransition?: boolean;
  branding?: {
    includeEhaLogo?: boolean;
    ehaLogoDataUrl?: string;
    customPhotoDataUrl?: string;
  };
}

function normalizeHex6(raw: string | undefined, fallback: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^#/, '')
    .replace(/[^0-9a-fA-F]/g, '');
  if (cleaned.length === 6) return cleaned.toUpperCase();
  if (cleaned.length === 3) {
    return cleaned
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase();
  }
  return fallback.replace(/^#/, '').toUpperCase();
}

function hexLuminance(hex6: string): number {
  const r = parseInt(hex6.slice(0, 2), 16) / 255;
  const g = parseInt(hex6.slice(2, 4), 16) / 255;
  const b = parseInt(hex6.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ensureVisibleContrastHex(fgRaw: string | undefined, bgHex6: string, fallbackFgHex6: string): string {
  const fg = normalizeHex6(fgRaw, fallbackFgHex6);
  const diff = Math.abs(hexLuminance(fg) - hexLuminance(bgHex6));
  if (diff >= 0.08) return fg;
  return hexLuminance(bgHex6) > 0.5 ? '111827' : 'FFFFFF';
}

function resolveSlideDirection(slide: VisualReplicaSlide): ContentDirection {
  const sample = `${slide.title || ''} ${slide.subtitle || ''} ${(slide.blocks || [])
    .map((b) => b.text)
    .join(' ')}`;
  if (slide.direction === 'rtl' || slide.direction === 'ltr') {
    const ar = (sample.match(/[\u0600-\u06FF]/g) || []).length;
    const en = (sample.match(/[A-Za-z]/g) || []).length;
    if (ar >= 8 && ar > en) return 'rtl';
    if (en >= 12 && ar < 6) return 'ltr';
    return slide.direction;
  }
  return detectTextDirection(sample);
}

function injectMorphIntoSlideXml(xml: string): string {
  if (xml.includes('p159:morph') || xml.includes('<p:transition')) {
    return xml;
  }
  const morphBlock =
    '<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">' +
    '<mc:Choice Requires="p159" xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main">' +
    '<p:transition spd="med"><p159:morph option="byObject"/></p:transition>' +
    '</mc:Choice>' +
    '<mc:Fallback><p:transition spd="med"><p:fade/></p:transition></mc:Fallback>' +
    '</mc:AlternateContent>';

  if (xml.includes('</p:clrMapOvr>')) {
    return xml.replace('</p:clrMapOvr>', `</p:clrMapOvr>${morphBlock}`);
  }
  if (xml.includes('</p:cSld>')) {
    return xml.replace('</p:cSld>', `</p:cSld>${morphBlock}`);
  }
  return xml.replace('</p:sld>', `${morphBlock}</p:sld>`);
}

export async function exportVisualReplicaSlidesPptx(deck: VisualReplicaDeck): Promise<void> {
  const pres = new PptxGenJS();
  const is4x3 = deck.aspectRatio === '4:3';
  pres.layout = is4x3 ? 'LAYOUT_4x3' : 'LAYOUT_16x9';
  pres.title = deck.deckTitle || 'Lecture Slides';

  const slideW = 10;
  const slideH = is4x3 ? 7.5 : 5.625;
  const hideBrand = isExportBrandingHidden();
  const hasEhaLogo = !hideBrand && Boolean(deck.branding?.includeEhaLogo);

  for (let i = 0; i < deck.slides.length; i++) {
    const s = deck.slides[i];
    const dir = resolveSlideDirection(s);
    const isLtr = dir === 'ltr';
    const align: 'left' | 'right' = isLtr ? 'left' : 'right';
    const headFont = isLtr ? 'Plus Jakarta Sans' : 'Cairo';
    const bodyFont = isLtr ? 'Plus Jakarta Sans' : 'IBM Plex Sans Arabic';

    const bgHex = normalizeHex6(s.backgroundColorHex, 'FFFFFF');
    const rawHeader = normalizeHex6(s.headerBarHex, '');
    const hasHeaderBar = Boolean(s.headerBarHex && rawHeader.length === 6 && rawHeader !== bgHex);
    const accentHex = normalizeHex6(s.accentColorHex, hexLuminance(bgHex) > 0.5 ? '1E40AF' : '60A5FA');
    const secondaryHex = normalizeHex6(s.secondaryAccentHex, accentHex);
    const cardBgHex = normalizeHex6(
      s.cardBgHex,
      hexLuminance(bgHex) > 0.5 ? 'FFFFFF' : '1E293B'
    );

    const slide = pres.addSlide();
    slide.background = {color: bgHex};

    const blocks = (s.blocks || []).filter((b) => (b.text || '').trim().length > 0);
    const isPureThankYou =
      Boolean(s.isThankYouSlide) ||
      (s.title.trim().toLowerCase() === 'thank you' &&
        blocks.length === 0 &&
        !(s.subtitle || '').trim());

    if (isPureThankYou) {
      // Pure Canva-style Thank You slide — ONLY "Thank You" centered cleanly
      slide.background = {color: hasHeaderBar ? rawHeader : bgHex};
      const tyBg = hasHeaderBar ? rawHeader : bgHex;
      const tyTextColor = ensureVisibleContrastHex(
        s.titleColorHex,
        tyBg,
        hexLuminance(tyBg) > 0.5 ? '0F172A' : 'FFFFFF'
      );

      // Subtle minimal geometric framing
      slide.addShape(pres.ShapeType.ellipse, {
        x: -0.9,
        y: -0.9,
        w: 2.6,
        h: 2.6,
        fill: {color: accentHex, transparency: 86},
      });
      slide.addShape(pres.ShapeType.ellipse, {
        x: slideW - 1.7,
        y: slideH - 1.7,
        w: 2.6,
        h: 2.6,
        fill: {color: secondaryHex, transparency: 86},
      });
      slide.addShape(pres.ShapeType.rect, {
        x: slideW * 0.42,
        y: slideH * 0.59,
        w: slideW * 0.16,
        h: 0.055,
        fill: {color: accentHex},
      });

      slide.addText('Thank You', {
        x: 0.8,
        y: slideH * 0.34,
        w: slideW - 1.6,
        h: 1.2,
        fontSize: 48,
        bold: true,
        color: tyTextColor,
        fontFace: 'Plus Jakarta Sans',
        align: 'center',
        valign: 'middle',
      });

      if (hasEhaLogo) {
        if (deck.branding?.ehaLogoDataUrl) {
          slide.addImage({
            data: deck.branding.ehaLogoDataUrl,
            x: slideW - 0.62,
            y: 0.1,
            w: 0.45,
            h: 0.45,
          });
        }
        slide.addText('EHA', {
          x: slideW - 1.25,
          y: 0.14,
          w: 0.58,
          h: 0.28,
          fontSize: 10.5,
          bold: true,
          color: accentHex,
          align: 'right',
        });
      }
      continue;
    }

    const isDesigner = Boolean(s.designerStyle);
    const titleBgHex = hasHeaderBar && !isDesigner ? rawHeader : bgHex;
    const titleColor = ensureVisibleContrastHex(
      isDesigner ? s.titleColorHex : s.titleColorHex,
      isDesigner ? bgHex : titleBgHex,
      hexLuminance(bgHex) > 0.5 ? '111827' : 'FFFFFF'
    );
    const bodyColor = ensureVisibleContrastHex(
      s.bodyColorHex,
      isDesigner ? cardBgHex : bgHex,
      hexLuminance(bgHex) > 0.5 ? '1F2937' : 'F8FAFC'
    );

    if (isDesigner) {
      // Canva-inspired layered geometric artwork
      if (i === 0) {
        // Cover Hero Slide Layout
        const sideBandX = isLtr ? slideW - 2.35 : 0;
        slide.addShape(pres.ShapeType.rect, {
          x: sideBandX,
          y: 0,
          w: 2.35,
          h: slideH,
          fill: {color: hasHeaderBar ? rawHeader : accentHex},
        });
        slide.addShape(pres.ShapeType.ellipse, {
          x: isLtr ? slideW - 3.05 : 1.35,
          y: slideH * 0.18,
          w: 2.2,
          h: 2.2,
          fill: {color: accentHex, transparency: 78},
        });
        slide.addShape(pres.ShapeType.roundRect, {
          x: isLtr ? 0.65 : 2.75,
          y: 0.72,
          w: 1.9,
          h: 0.34,
          rectRadius: 0.17,
          fill: {color: accentHex, transparency: 82},
          line: {color: accentHex, width: 1},
        });
        slide.addText(isLtr ? 'PRESENTATION' : 'عرض تقديمي', {
          x: isLtr ? 0.65 : 2.75,
          y: 0.72,
          w: 1.9,
          h: 0.34,
          fontSize: 10.5,
          bold: true,
          color: accentHex,
          fontFace: headFont,
          align: 'center',
          valign: 'middle',
        });

        const coverW = slideW - 3.35;
        const coverX = isLtr ? 0.65 : 2.7;
        slide.addText(s.title.trim(), {
          x: coverX,
          y: 1.2,
          w: coverW,
          h: 1.25,
          fontSize: (s.title || '').length > 52 ? 24 : 30,
          bold: true,
          color: titleColor,
          fontFace: headFont,
          align,
          valign: 'middle',
          rtlMode: !isLtr,
        });

        slide.addShape(pres.ShapeType.rect, {
          x: isLtr ? coverX : coverX + coverW - 1.4,
          y: 2.52,
          w: 1.4,
          h: 0.06,
          fill: {color: accentHex},
        });

        if (blocks.length > 0) {
          slide.addShape(pres.ShapeType.roundRect, {
            x: coverX,
            y: 2.78,
            w: coverW,
            h: slideH - 3.35,
            rectRadius: 0.14,
            fill: {color: cardBgHex},
            line: {color: accentHex, width: 0.75, transparency: 65},
          });
          const coverRuns = blocks.slice(0, 4).map((b) => ({
            text: `• ${b.text.trim()}`,
            options: {
              color: bodyColor,
              fontSize: 13.5,
              fontFace: bodyFont,
              breakLine: true,
              paraSpaceAfter: 6,
            },
          }));
          slide.addText(coverRuns, {
            x: coverX + 0.24,
            y: 2.94,
            w: coverW - 0.48,
            h: slideH - 3.68,
            valign: 'top',
            align,
            rtlMode: !isLtr,
          });
        }
      } else {
        // Content Designer Slide: top stripe + floating number badge + elevated content card + takeaway pill
        slide.addShape(pres.ShapeType.rect, {
          x: 0,
          y: 0,
          w: slideW,
          h: 0.14,
          fill: {color: hasHeaderBar ? rawHeader : accentHex},
        });
        slide.addShape(pres.ShapeType.ellipse, {
          x: isLtr ? slideW - 1.5 : -0.9,
          y: slideH - 1.5,
          w: 2.4,
          h: 2.4,
          fill: {color: accentHex, transparency: 90},
        });

        const numStr = String(i + 1).padStart(2, '0');
        const badgeX = isLtr ? 0.55 : slideW - 1.08 - (hasEhaLogo ? 0.85 : 0);
        slide.addShape(pres.ShapeType.roundRect, {
          x: badgeX,
          y: 0.36,
          w: 0.52,
          h: 0.44,
          rectRadius: 0.1,
          fill: {color: hasHeaderBar ? rawHeader : accentHex},
        });
        slide.addText(numStr, {
          x: badgeX,
          y: 0.36,
          w: 0.52,
          h: 0.44,
          fontSize: 13,
          bold: true,
          color: 'FFFFFF',
          fontFace: 'Plus Jakarta Sans',
          align: 'center',
          valign: 'middle',
        });

        const titleX = isLtr ? 1.2 : 0.55;
        const titleW = isLtr
          ? slideW - 1.2 - (hasEhaLogo ? 1.45 : 0.55)
          : badgeX - 0.72;
        slide.addText(s.title.trim(), {
          x: titleX,
          y: 0.3,
          w: Math.max(4.5, titleW),
          h: 0.62,
          fontSize: (s.title || '').length > 54 ? 19 : 23,
          bold: true,
          color: titleColor,
          fontFace: headFont,
          align,
          valign: 'middle',
          rtlMode: !isLtr,
        });

        const hasTakeaway = Boolean((s.takeawayText || '').trim());
        const cardY = 1.08;
        const cardH = hasTakeaway ? slideH - 2.02 : slideH - 1.42;

        slide.addShape(pres.ShapeType.roundRect, {
          x: 0.55,
          y: cardY,
          w: slideW - 1.1,
          h: cardH,
          rectRadius: 0.16,
          fill: {color: cardBgHex},
          line: {color: accentHex, width: 0.8, transparency: 65},
        });

        // Side vertical accent strip inside card
        slide.addShape(pres.ShapeType.rect, {
          x: isLtr ? 0.55 : slideW - 0.65,
          y: cardY + 0.18,
          w: 0.1,
          h: cardH - 0.36,
          fill: {color: accentHex},
        });

        const totalChars = blocks.reduce((acc, b) => acc + b.text.length, 0);
        const fontSize =
          totalChars > 720 || blocks.length > 7
            ? 12.5
            : totalChars > 460 || blocks.length > 5
            ? 14
            : 16;

        if (blocks.length > 0) {
          const runs = blocks.map((b) => ({
            text: `${b.isBullet ? '●  ' : ''}${b.text.trim()}`,
            options: {
              color: ensureVisibleContrastHex(b.textColorHex, cardBgHex, bodyColor),
              bold: Boolean(b.isBold),
              fontSize,
              fontFace: bodyFont,
              breakLine: true,
              paraSpaceAfter: 8,
            },
          }));
          slide.addText(runs, {
            x: isLtr ? 0.85 : 0.75,
            y: cardY + 0.22,
            w: slideW - 1.65,
            h: cardH - 0.44,
            valign: 'top',
            align,
            rtlMode: !isLtr,
          });
        }

        if (hasTakeaway) {
          const twY = cardY + cardH + 0.16;
          slide.addShape(pres.ShapeType.roundRect, {
            x: 0.55,
            y: twY,
            w: slideW - 1.1,
            h: 0.56,
            rectRadius: 0.12,
            fill: {color: hasHeaderBar ? rawHeader : accentHex},
          });
          slide.addText(s.takeawayText!.trim(), {
            x: 0.78,
            y: twY,
            w: slideW - 1.56,
            h: 0.56,
            fontSize: 12.5,
            bold: true,
            color: 'FFFFFF',
            fontFace: bodyFont,
            align,
            valign: 'middle',
            rtlMode: !isLtr,
          });
        }
      }

      if (hasEhaLogo) {
        if (deck.branding?.ehaLogoDataUrl) {
          slide.addImage({
            data: deck.branding.ehaLogoDataUrl,
            x: slideW - 0.62,
            y: 0.18,
            w: 0.44,
            h: 0.44,
          });
        }
        slide.addText('EHA', {
          x: slideW - 1.24,
          y: 0.24,
          w: 0.56,
          h: 0.26,
          fontSize: 10,
          bold: true,
          color: accentHex,
          align: 'right',
        });
      }
      if (s.subtitle && i > 0) {
        slide.addNotes(s.subtitle);
      }
      continue;
    }

    // Standard Visual Replica Layout (Video-to-Slides, FileConverter)
    const hasTitle = Boolean((s.title || '').trim());
    const hasSubtitle = Boolean((s.subtitle || '').trim());
    const hasTable = (s.tableHeaders?.length || 0) > 0 && (s.tableRows?.length || 0) > 0;
    const hasDiagramOnly = blocks.length <= 2 && (s.diagramLabels?.length || 0) > 0;
    const isTitleOnlyCenter =
      !hasHeaderBar && !hasTable && blocks.length === 0 && !hasDiagramOnly;
    const headerHeight = hasSubtitle ? 1.18 : 0.92;

    if (hasHeaderBar) {
      slide.addShape(pres.ShapeType.rect, {
        x: 0,
        y: 0,
        w: slideW,
        h: headerHeight,
        fill: {color: rawHeader},
      });
      slide.addShape(pres.ShapeType.rect, {
        x: 0,
        y: headerHeight,
        w: slideW,
        h: 0.04,
        fill: {color: accentHex},
      });
    } else if (hasTitle && !isTitleOnlyCenter) {
      slide.addShape(pres.ShapeType.rect, {
        x: 0.55,
        y: headerHeight + 0.04,
        w: slideW - 1.1,
        h: 0.03,
        fill: {color: accentHex},
      });
    }

    const rightSafeMargin = (!isLtr && hasEhaLogo) ? 1.55 : 0.55;
    const titleW = isTitleOnlyCenter ? slideW - 1.1 : slideW - 0.55 - rightSafeMargin;

    if (hasTitle) {
      const titleLen = (s.title || '').length;
      const titleFontSize = isTitleOnlyCenter
        ? titleLen > 50
          ? 28
          : 34
        : titleLen > 75
        ? 19
        : titleLen > 48
        ? 22
        : 26;
      slide.addText(s.title.trim(), {
        x: 0.55,
        y: isTitleOnlyCenter ? (hasSubtitle ? slideH * 0.34 : slideH * 0.38) : hasHeaderBar ? 0.14 : 0.22,
        w: titleW,
        h: isTitleOnlyCenter ? 1.1 : hasSubtitle ? 0.58 : 0.68,
        fontSize: titleFontSize,
        bold: true,
        color: titleColor,
        fontFace: headFont,
        align: isTitleOnlyCenter || (s.layout === 'title_slide' && !hasHeaderBar) ? 'center' : align,
        valign: 'middle',
        rtlMode: !isLtr,
      });
    }

    if (hasSubtitle) {
      slide.addText(s.subtitle.trim(), {
        x: 0.55,
        y: isTitleOnlyCenter ? slideH * 0.54 : hasHeaderBar ? 0.7 : 0.78,
        w: titleW,
        h: 0.45,
        fontSize: isTitleOnlyCenter ? 16 : 13.5,
        color: hasHeaderBar ? titleColor : bodyColor,
        fontFace: bodyFont,
        align: isTitleOnlyCenter || (s.layout === 'title_slide' && !hasHeaderBar) ? 'center' : align,
        rtlMode: !isLtr,
      });
    }

    if (isTitleOnlyCenter && hasTitle) {
      slide.addShape(pres.ShapeType.rect, {
        x: slideW * 0.35,
        y: hasSubtitle ? slideH * 0.64 : slideH * 0.59,
        w: slideW * 0.3,
        h: 0.04,
        fill: {color: accentHex},
      });
    }

    const bodyStartY = hasTitle || hasHeaderBar ? headerHeight + 0.22 : 0.45;
    const leftBlocks = blocks.filter((b) => b.column === 'left');
    const rightBlocks = blocks.filter((b) => b.column === 'right');
    const fullBlocks = blocks.filter((b) => b.column !== 'left' && b.column !== 'right');
    const hasTwoCols = leftBlocks.length > 0 && rightBlocks.length > 0;

    const totalChars = blocks.reduce((acc, b) => acc + b.text.length, 0);
    const baseFontSize =
      totalChars > 950 || blocks.length > 11
        ? 11.5
        : totalChars > 650 || blocks.length > 8
        ? 13
        : totalChars > 350 || blocks.length > 5
        ? 15
        : 17;

    const makeTextRuns = (list: VisualReplicaBlock[]) =>
      list.map((b) => {
        const lineText = `${b.isBullet ? '• ' : ''}${b.text.trim()}`;
        const col = ensureVisibleContrastHex(b.textColorHex, bgHex, bodyColor);
        return {
          text: lineText,
          options: {
            color: col,
            bold: Boolean(b.isBold),
            fontSize: baseFontSize,
            fontFace: bodyFont,
            breakLine: true,
            paraSpaceAfter: 6,
          },
        };
      });

    let cursorY = bodyStartY;
    const usableH = slideH - cursorY - 0.32;

    if (fullBlocks.length > 0) {
      const fullH = hasTwoCols || hasTable ? Math.min(usableH * 0.45, 1.8) : hasTable ? usableH * 0.45 : usableH;
      slide.addText(makeTextRuns(fullBlocks), {
        x: 0.55,
        y: cursorY,
        w: slideW - 1.1,
        h: fullH,
        valign: s.layout === 'title_slide' && !hasHeaderBar ? 'middle' : 'top',
        align: s.layout === 'title_slide' && !hasHeaderBar ? 'center' : align,
        rtlMode: !isLtr,
      });
      cursorY += fullH + 0.12;
    }

    if (hasTwoCols) {
      const colW = (slideW - 1.4) / 2;
      const colH = Math.max(1.5, slideH - cursorY - (hasTable ? 2.1 : 0.32));
      slide.addText(makeTextRuns(leftBlocks), {
        x: 0.55,
        y: cursorY,
        w: colW,
        h: colH,
        valign: 'top',
        align,
        rtlMode: !isLtr,
      });
      slide.addText(makeTextRuns(rightBlocks), {
        x: 0.55 + colW + 0.3,
        y: cursorY,
        w: colW,
        h: colH,
        valign: 'top',
        align,
        rtlMode: !isLtr,
      });
      cursorY += colH + 0.12;
    }

    if (hasTable) {
      const hdrFill = hasHeaderBar ? rawHeader : accentHex;
      const hdrTxt = hexLuminance(hdrFill) > 0.5 ? '111827' : 'FFFFFF';
      const rows = [
        s.tableHeaders.map((h) => ({
          text: String(h),
          options: {bold: true, fill: {color: hdrFill}, color: hdrTxt, align},
        })),
        ...s.tableRows.slice(0, 12).map((row) =>
          row.map((cell) => ({
            text: String(cell),
            options: {fill: {color: bgHex}, color: bodyColor, align},
          }))
        ),
      ];
      slide.addTable(rows, {
        x: 0.55,
        y: Math.min(cursorY, slideH - 2.3),
        w: slideW - 1.1,
        fontSize: 11.5,
        fontFace: bodyFont,
        border: {pt: 1, color: accentHex},
      });
    } else if (blocks.length <= 2 && (s.diagramLabels?.length || 0) > 0) {
      slide.addText(s.diagramLabels.map((lbl) => `• ${lbl}`).join('\n'), {
        x: 0.55,
        y: Math.max(cursorY, bodyStartY + 0.3),
        w: slideW - 1.1,
        h: Math.max(1.2, slideH - cursorY - 0.35),
        fontSize: 14,
        color: bodyColor,
        fontFace: bodyFont,
        align,
        valign: 'top',
        rtlMode: !isLtr,
      });
    }

    if (hasEhaLogo) {
      if (deck.branding?.ehaLogoDataUrl) {
        slide.addImage({
          data: deck.branding.ehaLogoDataUrl,
          x: slideW - 0.62,
          y: 0.1,
          w: 0.45,
          h: 0.45,
        });
      }
      slide.addText('EHA', {
        x: slideW - 1.25,
        y: 0.14,
        w: 0.58,
        h: 0.28,
        fontSize: 10.5,
        bold: true,
        color: '9E7316',
        align: 'right',
      });
      if (i === 0 && deck.branding?.customPhotoDataUrl) {
        slide.addImage({
          data: deck.branding.customPhotoDataUrl,
          x: 0.2,
          y: slideH - 1.15,
          w: 0.92,
          h: 0.92,
        });
      }
    }

    const noteParts = [`Slide ${i + 1}${s.timestamp ? ` · Video [${s.timestamp}]` : ''}`];
    if (s.diagramLabels?.length) {
      noteParts.push(`Diagram Labels:\n${s.diagramLabels.join('\n')}`);
    }
    slide.addNotes(noteParts.join('\n\n'));
  }

  const outFilename = buildExportFilename(deck.deckTitle || 'lecture', 'slides', 'pptx');

  if (deck.morphTransition) {
    const rawArr = (await pres.write({outputType: 'arraybuffer'})) as ArrayBuffer;
    const {default: JSZip} = await import('jszip');
    const zip = await JSZip.loadAsync(rawArr);
    const slideFiles = Object.keys(zip.files).filter((name) =>
      /^ppt\/slides\/slide\d+\.xml$/i.test(name)
    );
    await Promise.all(
      slideFiles.map(async (fileName) => {
        const xml = await zip.files[fileName].async('string');
        zip.file(fileName, injectMorphIntoSlideXml(xml));
      })
    );
    const finalBlob = await zip.generateAsync({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    });
    const url = URL.createObjectURL(finalBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = outFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return;
  }

  await pres.writeFile({fileName: outFilename});
}

export async function exportVisualReplicaSlidesPdf(deck: VisualReplicaDeck): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const is4x3 = deck.aspectRatio === '4:3';
  const width = is4x3 ? 1440 : 1920;
  const height = 1080;
  const hideBrand = isExportBrandingHidden();
  const hasEhaLogo = !hideBrand && Boolean(deck.branding?.includeEhaLogo);

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [width, height],
    hotfixes: ['px_scaling'],
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const wrapMixedLine = (text: string, maxW: number): string[] => {
    const tokens = text.split(/(\s+)/);
    const lines: string[] = [];
    let current = '';
    for (const tok of tokens) {
      const candidate = current + tok;
      if (ctx.measureText(candidate).width <= maxW || !current.trim()) {
        current = candidate;
      } else {
        lines.push(current.trimEnd());
        current = tok.trimStart();
      }
    }
    if (current.trim()) lines.push(current.trimEnd());
    return lines.length > 0 ? lines : [text];
  };

  const loadCanvasImg = (src: string) =>
    new Promise<HTMLImageElement | null>((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const ehaBrandImg =
    hasEhaLogo && deck.branding?.ehaLogoDataUrl
      ? await loadCanvasImg(deck.branding.ehaLogoDataUrl)
      : null;
  const customPhotoImg =
    hasEhaLogo && deck.branding?.customPhotoDataUrl
      ? await loadCanvasImg(deck.branding.customPhotoDataUrl)
      : null;

  for (let i = 0; i < deck.slides.length; i++) {
    const s = deck.slides[i];
    const dir = resolveSlideDirection(s);
    const isLtr = dir === 'ltr';

    const bgHex = normalizeHex6(s.backgroundColorHex, 'FFFFFF');
    const rawHeader = normalizeHex6(s.headerBarHex, '');
    const hasHeaderBar = Boolean(s.headerBarHex && rawHeader.length === 6 && rawHeader !== bgHex);
    const accentHex = normalizeHex6(s.accentColorHex, hexLuminance(bgHex) > 0.5 ? '1E40AF' : '60A5FA');
    const cardBgHex = normalizeHex6(s.cardBgHex, hexLuminance(bgHex) > 0.5 ? 'FFFFFF' : '1E293B');

    const blocks = (s.blocks || []).filter((b) => (b.text || '').trim().length > 0);
    const isPureThankYou =
      Boolean(s.isThankYouSlide) ||
      (s.title.trim().toLowerCase() === 'thank you' &&
        blocks.length === 0 &&
        !(s.subtitle || '').trim());

    ctx.save();

    if (isPureThankYou) {
      const tyBg = hasHeaderBar ? rawHeader : bgHex;
      const tyTxt = ensureVisibleContrastHex(
        s.titleColorHex,
        tyBg,
        hexLuminance(tyBg) > 0.5 ? '0F172A' : 'FFFFFF'
      );
      ctx.fillStyle = `#${tyBg}`;
      ctx.fillRect(0, 0, width, height);

      ctx.globalAlpha = 0.14;
      ctx.fillStyle = `#${accentHex}`;
      ctx.beginPath();
      ctx.arc(0, 0, 260, 0, Math.PI * 2);
      ctx.arc(width, height, 260, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = `#${tyTxt}`;
      ctx.font = fontDisplay('ltr', 98, '800');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Thank You', width / 2, height * 0.48);

      ctx.fillStyle = `#${accentHex}`;
      ctx.fillRect(width * 0.42, height * 0.58, width * 0.16, 8);

      if (hasEhaLogo) {
        if (ehaBrandImg) ctx.drawImage(ehaBrandImg, width - 92, 18, 66, 66);
        ctx.font = '700 22px "Cairo", sans-serif';
        ctx.fillStyle = `#${accentHex}`;
        ctx.textAlign = 'right';
        ctx.fillText('EHA', width - 102, 58);
      }

      ctx.restore();
      if (i > 0) pdf.addPage([width, height], 'landscape');
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, width, height);
      continue;
    }

    const isDesigner = Boolean(s.designerStyle);
    const titleBgHex = hasHeaderBar && !isDesigner ? rawHeader : bgHex;
    const titleColor = ensureVisibleContrastHex(
      s.titleColorHex,
      isDesigner ? bgHex : titleBgHex,
      hexLuminance(bgHex) > 0.5 ? '111827' : 'FFFFFF'
    );
    const bodyColor = ensureVisibleContrastHex(
      s.bodyColorHex,
      isDesigner ? cardBgHex : bgHex,
      hexLuminance(bgHex) > 0.5 ? '1F2937' : 'F8FAFC'
    );

    ctx.fillStyle = `#${bgHex}`;
    ctx.fillRect(0, 0, width, height);

    if (isDesigner) {
      // Canva-grade layered backdrop
      ctx.fillStyle = `#${hasHeaderBar ? rawHeader : accentHex}`;
      ctx.fillRect(0, 0, width, 18);

      ctx.fillStyle = `#${cardBgHex}`;
      drawRoundedRect(ctx, 88, 195, width - 176, height - (s.takeawayText ? 345 : 265), 24);
      ctx.fill();
      ctx.strokeStyle = `#${accentHex}55`;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = `#${accentHex}`;
      ctx.fillRect(isLtr ? 88 : width - 102, 225, 14, height - (s.takeawayText ? 405 : 325));
    }

    const padX = isDesigner ? 132 : 96;
    const contentW = width - padX * 2;
    const hasTitle = Boolean((s.title || '').trim());
    const hasSubtitle = !isDesigner && Boolean((s.subtitle || '').trim());
    const hasTable = (s.tableHeaders?.length || 0) > 0 && (s.tableRows?.length || 0) > 0;
    const hasDiagramOnly = blocks.length <= 2 && (s.diagramLabels?.length || 0) > 0;
    const isTitleOnlyCenter =
      !isDesigner && !hasHeaderBar && !hasTable && blocks.length === 0 && !hasDiagramOnly;
    const headerH = hasSubtitle ? 210 : 165;

    if (!isDesigner) {
      if (hasHeaderBar) {
        ctx.fillStyle = `#${rawHeader}`;
        ctx.fillRect(0, 0, width, headerH);
        ctx.fillStyle = `#${accentHex}`;
        ctx.fillRect(0, headerH, width, 6);
      } else if (hasTitle && !isTitleOnlyCenter) {
        ctx.fillStyle = `#${accentHex}`;
        ctx.fillRect(padX, headerH, contentW, 4);
      }
    }

    ctx.direction = dir;
    const rightSafePad = (!isLtr && hasEhaLogo) ? 220 : padX;
    const anchorX = isLtr ? padX : width - rightSafePad;
    const isCenterTitle = isTitleOnlyCenter || (s.layout === 'title_slide' && !hasHeaderBar && !isDesigner);
    ctx.textAlign = isCenterTitle ? 'center' : isLtr ? 'left' : 'right';
    const titleX = isCenterTitle ? width / 2 : anchorX;
    const titleSafeW = isCenterTitle ? contentW : contentW - ((!isLtr && hasEhaLogo) ? 140 : 0);

    if (hasTitle) {
      ctx.fillStyle = `#${titleColor}`;
      const titleFontPx = isTitleOnlyCenter
        ? (s.title || '').length > 50
          ? 62
          : 76
        : (s.title || '').length > 68
        ? 38
        : (s.title || '').length > 42
        ? 46
        : 54;
      ctx.font = fontDisplay(dir, titleFontPx, '800');
      const tLines = wrapMixedLine(s.title.trim(), titleSafeW).slice(0, 2);
      let ty = isTitleOnlyCenter ? (hasSubtitle ? height * 0.44 : height * 0.49) : hasHeaderBar && !isDesigner ? 74 : 98;
      for (const tl of tLines) {
        ctx.fillText(tl, titleX, ty);
        ty += titleFontPx * 1.18;
      }
      if (hasSubtitle) {
        ctx.fillStyle = `#${hasHeaderBar ? titleColor : bodyColor}`;
        ctx.font = fontBody(dir, isTitleOnlyCenter ? 34 : 28, '500');
        const sLines = wrapMixedLine(s.subtitle.trim(), titleSafeW).slice(0, 1);
        ctx.fillText(sLines[0] || s.subtitle.trim(), titleX, isTitleOnlyCenter ? height * 0.58 : headerH - 26);
      }
      if (isTitleOnlyCenter) {
        ctx.fillStyle = `#${accentHex}`;
        ctx.fillRect(width * 0.35, hasSubtitle ? height * 0.65 : height * 0.6, width * 0.3, 6);
      }
    }

    let cursorY = isDesigner ? 250 : hasTitle || hasHeaderBar ? headerH + 58 : 88;
    const bottomLimit = isDesigner && s.takeawayText ? height - 170 : height - 64;

    const leftBlocks = blocks.filter((b) => b.column === 'left');
    const rightBlocks = blocks.filter((b) => b.column === 'right');
    const fullBlocks = blocks.filter((b) => b.column !== 'left' && b.column !== 'right');
    const hasTwoCols = leftBlocks.length > 0 && rightBlocks.length > 0;

    const measureBlocksHeight = (list: VisualReplicaBlock[], colW: number, fontPx: number) => {
      const lineH = fontPx * 1.45;
      let total = 0;
      for (const b of list) {
        ctx.font = fontBody(dir, fontPx, b.isBold ? '700' : '500');
        const txt = `${b.isBullet ? '• ' : ''}${b.text.trim()}`;
        const wrapped = wrapMixedLine(txt, colW);
        total += wrapped.length * lineH + fontPx * 0.45;
      }
      return total;
    };

    const drawBlockList = (
      list: VisualReplicaBlock[],
      xStart: number,
      colW: number,
      startY: number,
      maxAllowedH: number
    ): number => {
      let fontPx = 34;
      while (fontPx > 20 && measureBlocksHeight(list, colW, fontPx) > maxAllowedH) {
        fontPx -= 2;
      }
      const lineH = fontPx * 1.42;
      let y = startY;
      for (const b of list) {
        const lineDir = detectTextDirection(b.text, dir);
        const lineIsLtr = lineDir === 'ltr';
        ctx.direction = lineDir;
        ctx.textAlign = isCenterTitle ? 'center' : lineIsLtr ? 'left' : 'right';
        const lineX = isCenterTitle ? xStart + colW / 2 : lineIsLtr ? xStart : xStart + colW;
        ctx.font = fontBody(lineDir, fontPx, b.isBold ? '700' : '500');
        ctx.fillStyle = `#${ensureVisibleContrastHex(b.textColorHex, isDesigner ? cardBgHex : bgHex, bodyColor)}`;
        const txt = `${b.isBullet ? '●  ' : ''}${b.text.trim()}`;
        const wrapped = wrapMixedLine(txt, colW);
        for (const wl of wrapped) {
          if (y > bottomLimit) break;
          ctx.fillText(wl, lineX, y);
          y += lineH;
        }
        y += fontPx * 0.42;
      }
      return y;
    };

    if (fullBlocks.length > 0) {
      const avail = hasTwoCols || hasTable ? (bottomLimit - cursorY) * 0.45 : bottomLimit - cursorY;
      cursorY = drawBlockList(fullBlocks, padX, contentW, cursorY, Math.max(160, avail)) + 16;
    }

    if (hasTwoCols) {
      const gap = 56;
      const colW = (contentW - gap) / 2;
      const avail = Math.max(180, (hasTable ? bottomLimit - 340 : bottomLimit) - cursorY);
      const y1 = drawBlockList(leftBlocks, padX, colW, cursorY, avail);
      const y2 = drawBlockList(rightBlocks, padX + colW + gap, colW, cursorY, avail);
      cursorY = Math.max(y1, y2) + 18;
    }

    if (hasTable) {
      const cols = s.tableHeaders.length;
      const colW = contentW / Math.max(1, cols);
      const rows = s.tableRows.slice(0, 10);
      const rowH = Math.min(62, Math.max(38, Math.floor((bottomLimit - cursorY) / (rows.length + 1))));
      const hdrFill = hasHeaderBar ? rawHeader : accentHex;
      const hdrTxt = hexLuminance(hdrFill) > 0.5 ? '111827' : 'FFFFFF';

      ctx.fillStyle = `#${hdrFill}`;
      ctx.fillRect(padX, cursorY, contentW, rowH);
      ctx.font = fontBody(dir, 22, '700');
      ctx.fillStyle = `#${hdrTxt}`;
      ctx.textAlign = 'center';
      s.tableHeaders.forEach((h, cIdx) => {
        ctx.fillText(String(h).slice(0, 38), padX + cIdx * colW + colW / 2, cursorY + rowH * 0.66);
      });

      let ty = cursorY + rowH;
      rows.forEach((row) => {
        ctx.strokeStyle = `#${accentHex}`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(padX, ty, contentW, rowH);
        ctx.font = fontBody(dir, 20, '400');
        ctx.fillStyle = `#${bodyColor}`;
        row.slice(0, cols).forEach((cell, cIdx) => {
          ctx.fillText(String(cell).slice(0, 44), padX + cIdx * colW + colW / 2, ty + rowH * 0.66);
        });
        ty += rowH;
      });
    } else if (blocks.length <= 2 && (s.diagramLabels?.length || 0) > 0) {
      const lblBlocks: VisualReplicaBlock[] = s.diagramLabels.map((lbl) => ({
        text: lbl,
        column: 'full',
        isBullet: true,
        isBold: false,
        textColorHex: bodyColor,
      }));
      drawBlockList(lblBlocks, padX, contentW, cursorY, Math.max(140, bottomLimit - cursorY));
    }

    if (isDesigner && s.takeawayText) {
      ctx.fillStyle = `#${hasHeaderBar ? rawHeader : accentHex}`;
      drawRoundedRect(ctx, 88, height - 132, width - 176, 86, 18);
      ctx.fill();
      ctx.direction = dir;
      ctx.textAlign = isLtr ? 'left' : 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = fontBody(dir, 24, '700');
      ctx.fillText(s.takeawayText.trim().slice(0, 110), isLtr ? 124 : width - 124, height - 80);
    }

    if (hasEhaLogo) {
      if (ehaBrandImg) {
        ctx.drawImage(ehaBrandImg, width - 92, 26, 66, 66);
      }
      ctx.font = '700 22px "Cairo", sans-serif';
      ctx.fillStyle = '#9E7316';
      ctx.textAlign = 'right';
      ctx.fillText('EHA', width - 102, 66);
      if (i === 0 && customPhotoImg) {
        ctx.drawImage(customPhotoImg, 28, height - 160, 128, 128);
      }
    }

    ctx.restore();

    if (i > 0) pdf.addPage([width, height], 'landscape');
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, width, height);
  }

  pdf.save(buildExportFilename(deck.deckTitle || 'lecture', 'slides', 'pdf'));
}

