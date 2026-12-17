import QRCodeStyling, { Options } from 'qr-code-styling';
import { BrandingConfig } from '../config/branding';

const trimmedLogoCache = new Map<string, string>();

/**
 * Loads the center logo, trims excess blank margins so it renders prominently,
 * and returns a self-contained PNG Data URL.
 */
export async function prepareLogoDataUrl(
  src: string,
  backgroundColor = '#FFFFFF'
): Promise<string | undefined> {
  if (!src || typeof window === 'undefined') return undefined;

  const cacheKey = `${src}::${backgroundColor}`;
  const cached = trimmedLogoCache.get(cacheKey);
  if (cached) return cached;

  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load logo image'));
      img.src = src;
    });

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return src;

    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = w;
    rawCanvas.height = h;
    const rawCtx = rawCanvas.getContext('2d');
    if (!rawCtx) return src;

    rawCtx.drawImage(img, 0, 0);
    const pixels = rawCtx.getImageData(0, 0, w, h).data;

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        const a = pixels[i + 3];
        if (a >= 20 && !(r > 246 && g > 246 && b > 246)) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      minX = 0;
      minY = 0;
      maxX = w - 1;
      maxY = h - 1;
    }

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const scale = Math.min(1, 360 / Math.max(cropW, cropH));
    const drawW = Math.max(1, Math.round(cropW * scale));
    const drawH = Math.max(1, Math.round(cropH * scale));
    const pad = Math.max(6, Math.round(Math.max(drawW, drawH) * 0.06));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = drawW + pad * 2;
    outCanvas.height = drawH + pad * 2;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return src;

    outCtx.fillStyle = backgroundColor || '#FFFFFF';
    outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    outCtx.drawImage(rawCanvas, minX, minY, cropW, cropH, pad, pad, drawW, drawH);

    const dataUrl = outCanvas.toDataURL('image/png');
    trimmedLogoCache.set(cacheKey, dataUrl);
    return dataUrl;
  } catch {
    return src;
  }
}

export async function buildStyledQrOptions(
  data: string,
  config: BrandingConfig,
  renderSize: number,
  renderType: 'canvas' | 'svg' = 'canvas'
): Promise<Options> {
  const image = await prepareLogoDataUrl(config.logoPath, config.backgroundColor);
  const quietZone = Math.max(12, Math.round(renderSize * 0.04));

  const safeLogoSize =
    data.length <= 12
      ? Math.min(config.logoSize, 0.26)
      : Math.min(config.logoSize, 0.32);

  return {
    width: renderSize,
    height: renderSize,
    type: renderType,
    data,
    image,
    margin: quietZone,
    qrOptions: {
      typeNumber: 0,
      mode: 'Byte',
      errorCorrectionLevel: config.errorCorrectionLevel,
    },
    imageOptions: {
      hideBackgroundDots: true,
      imageSize: safeLogoSize,
      margin: Math.max(3, Math.round(renderSize * 0.01)),
      crossOrigin: 'anonymous',
    },
    dotsOptions: {
      color: config.foregroundColor,
      type: config.dotsType,
    },
    backgroundOptions: {
      color: config.backgroundColor,
    },
    cornersSquareOptions: {
      color: config.cornerColor,
      type: config.cornersSquareType,
    },
    cornersDotOptions: {
      color: config.foregroundColor,
      type: config.cornersDotType,
    },
  };
}

export async function generateQrBlob(
  data: string,
  config: BrandingConfig,
  format: 'png' | 'svg'
): Promise<Blob> {
  const exportSize =
    format === 'png'
      ? Math.min(2048, config.qrSize * config.exportScale)
      : config.qrSize;

  const options = await buildStyledQrOptions(
    data,
    config,
    exportSize,
    format === 'png' ? 'canvas' : 'svg'
  );

  const qr = new QRCodeStyling(options);
  const raw = await qr.getRawData(format);
  if (!raw) {
    throw new Error(`Unable to export ${format.toUpperCase()} QR image.`);
  }

  if (raw instanceof Blob) {
    return raw;
  }

  return new Blob([new Uint8Array(raw)], {
    type: format === 'png' ? 'image/png' : 'image/svg+xml',
  });
}

export function sanitizeFilename(value: string): string {
  const cleaned = value
    .replace(/^https?:\/\//i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || 'smartqr';
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
