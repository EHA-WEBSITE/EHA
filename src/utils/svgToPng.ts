/**
 * Converts an SVG markup string returned by the free-tier generator into a crisp
 * high-resolution PNG Data URL in the browser (zero server/paid cost).
 */
export async function renderSvgMarkupToPngDataUrl(
  svgMarkup: string,
  aspectRatio = '16:9'
): Promise<string> {
  const dims: Record<string, {w: number; h: number}> = {
    '1:1': {w: 2400, h: 2400},
    '16:9': {w: 2560, h: 1440},
    '4:3': {w: 2400, h: 1800},
    '3:4': {w: 1800, h: 2400},
    '9:16': {w: 1440, h: 2560},
  };
  const {w, h} = dims[aspectRatio] || dims['1:1'];

  // Strip any script tags for safety before rasterizing to canvas
  const safeSvg = svgMarkup
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .trim();

  const blob = new Blob([safeSvg], {type: 'image/svg+xml;charset=utf-8'});
  const url = URL.createObjectURL(blob);

  try {
    const img = new Image();
    img.src = url;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to render generated artwork'));
    });

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
