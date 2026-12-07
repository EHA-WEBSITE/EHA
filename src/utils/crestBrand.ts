const CREST_SRC = '/assets/aistudio/IMG_20261130_224100_908_eeb78407.png';

let transparentCrestPromise: Promise<string | null> | null = null;
const lockupCache = new Map<'light' | 'dark', Promise<string | null>>();

function loadCrestSourceImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(null), 6500);
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = CREST_SRC;
  });
}

/**
 * Loads the uploaded transparent EHA royal crest PNG cleanly and trims empty outer padding.
 * Preserves dark interior artwork (such as phoenix feathers) whenever alpha transparency
 * is already present; only falls back to luminance-keying if an opaque-black raster is supplied.
 */
export function getTransparentCrestDataUrl(): Promise<string | null> {
  if (transparentCrestPromise) return transparentCrestPromise;

  transparentCrestPromise = (async () => {
    try {
      const img = await loadCrestSourceImage();
      if (!img) return null;

      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;

      // Detect whether image already has transparent background in corners
      const cornerCoords = [
        [2, 2],
        [Math.max(0, w - 3), 2],
        [2, Math.max(0, h - 3)],
        [Math.max(0, w - 3), Math.max(0, h - 3)],
      ];
      const alreadyTransparent = cornerCoords.some(([cx, cy]) => {
        const cIdx = (cy * w + cx) * 4;
        return data[cIdx + 3] < 200;
      });

      let minX = w;
      let minY = h;
      let maxX = 0;
      let maxY = 0;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          if (!alreadyTransparent) {
            const lum = Math.max(data[idx], data[idx + 1], data[idx + 2]);
            if (lum <= 24) {
              data[idx + 3] = 0;
            } else if (lum < 56) {
              const alpha = Math.round(((lum - 24) / 32) * 255);
              data[idx + 3] = Math.min(255, Math.max(0, alpha));
            }
          }

          if (data[idx + 3] > 18) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (!alreadyTransparent) {
        ctx.putImageData(imgData, 0, 0);
      }

      if (maxX <= minX || maxY <= minY) {
        return canvas.toDataURL('image/png');
      }

      const pad = 6;
      const cropX = Math.max(0, minX - pad);
      const cropY = Math.max(0, minY - pad);
      const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
      const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

      const trimmed = document.createElement('canvas');
      trimmed.width = cropW;
      trimmed.height = cropH;
      const tCtx = trimmed.getContext('2d');
      if (!tCtx) return canvas.toDataURL('image/png');
      tCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

      return trimmed.toDataURL('image/png');
    } catch {
      return null;
    }
  })();

  return transparentCrestPromise;
}

/**
 * Generates a small transparent PNG stamp with "EHA" centered cleanly above the
 * transparent crest for exported documents.
 */
export function getCrestCornerStampDataUrl(
  surfaceTone: 'light' | 'dark' = 'light'
): Promise<string | null> {
  const cached = lockupCache.get(surfaceTone);
  if (cached) return cached;

  const p = (async () => {
    const crestUrl = await getTransparentCrestDataUrl();
    if (!crestUrl) return null;

    const crestImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => resolve(null);
      i.src = crestUrl;
    });
    if (!crestImg) return null;

    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready.catch(() => undefined),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    }

    const stampW = 180;
    const stampH = 196;
    const canvas = document.createElement('canvas');
    canvas.width = stampW;
    canvas.height = stampH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, stampW, stampH);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '700 34px "Cormorant Garamond", "Amiri", Georgia, serif';
    ctx.fillStyle = surfaceTone === 'dark' ? '#FDE68A' : '#8A6212';
    ctx.fillText('EHA', stampW / 2, 4);

    const topOffset = 44;
    const availH = stampH - topOffset - 4;
    const availW = stampW - 16;
    const aspect = crestImg.width / Math.max(1, crestImg.height);
    let drawW = availW;
    let drawH = drawW / aspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * aspect;
    }
    const drawX = (stampW - drawW) / 2;
    ctx.globalAlpha = 0.96;
    ctx.drawImage(crestImg, drawX, topOffset, drawW, drawH);

    return canvas.toDataURL('image/png');
  })();

  lockupCache.set(surfaceTone, p);
  return p;
}

type BrandingListener = () => void;

const brandingListeners = new Set<BrandingListener>();
let exportBrandingCanHide = false;
let exportBrandingUserId: string | null = null;
let exportBrandingHidePref = false;

function readSavedHidePref(userId: string | null): boolean {
  if (typeof window === 'undefined' || !userId) return false;
  try {
    return window.localStorage.getItem(`eha_hide_export_logo:${userId}`) === '1';
  } catch {
    return false;
  }
}

function notifyBrandingListeners(): void {
  brandingListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener error
    }
  });
}

export function setExportBrandingConfig(config: {
  canHide: boolean;
  userId?: string | null;
}): void {
  const nextUserId = config.userId ? String(config.userId) : null;
  const nextCanHide = Boolean(config.canHide);
  const nextPref = nextCanHide ? readSavedHidePref(nextUserId) : false;

  const changed =
    exportBrandingCanHide !== nextCanHide ||
    exportBrandingUserId !== nextUserId ||
    exportBrandingHidePref !== nextPref;

  exportBrandingCanHide = nextCanHide;
  exportBrandingUserId = nextUserId;
  exportBrandingHidePref = nextPref;

  if (changed) notifyBrandingListeners();
}

export function isExportBrandingAllowedToHide(): boolean {
  return exportBrandingCanHide;
}

export function isExportBrandingHidden(): boolean {
  return exportBrandingCanHide && exportBrandingHidePref;
}

export function setHideExportBrandingPreference(hide: boolean): void {
  if (!exportBrandingCanHide) {
    if (exportBrandingHidePref) {
      exportBrandingHidePref = false;
      notifyBrandingListeners();
    }
    return;
  }
  const next = Boolean(hide);
  exportBrandingHidePref = next;
  if (typeof window !== 'undefined' && exportBrandingUserId) {
    try {
      window.localStorage.setItem(
        `eha_hide_export_logo:${exportBrandingUserId}`,
        next ? '1' : '0'
      );
    } catch {
      // ignore storage errors
    }
  }
  notifyBrandingListeners();
}

export function subscribeExportBranding(listener: BrandingListener): () => void {
  brandingListeners.add(listener);
  return () => {
    brandingListeners.delete(listener);
  };
}

