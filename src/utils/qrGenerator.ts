import jsQR from 'jsqr';
import QRCodeStyling, { Options } from 'qr-code-styling';
import { BrandingConfig } from '../config/branding';

const trimmedLogoCache = new Map<string, string>();

/**
 * Loads a logo image, automatically trims excess transparent/white margins
 * around the artwork so the center emblem renders crisply and prominently,
 * and embeds it as a self-contained PNG Data URL for reliable Canvas & SVG export.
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

    // Detect tight bounding box of non-white, non-transparent artwork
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
        const isTransparent = a < 20;
        const isNearWhite = r > 246 && g > 246 && b > 246;
        if (!isTransparent && !isNearWhite) {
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
    const pad = Math.max(6, Math.round(Math.max(cropW, cropH) * 0.06));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = cropW + pad * 2;
    outCanvas.height = cropH + pad * 2;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return src;

    outCtx.fillStyle = backgroundColor || '#FFFFFF';
    outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    outCtx.drawImage(rawCanvas, minX, minY, cropW, cropH, pad, pad, cropW, cropH);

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
  renderType: 'canvas' | 'svg' = 'canvas',
  showLogo = true
): Promise<Options> {
  const rawLogoSrc = config.customLogoDataUrl || config.logoPath;
  const image = showLogo
    ? await prepareLogoDataUrl(rawLogoSrc, config.backgroundColor)
    : undefined;

  const quietZone = Math.max(12, Math.round(renderSize * 0.04));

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
      imageSize: config.logoSize,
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
    format === 'png' ? 'canvas' : 'svg',
    true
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

/**
 * Verifies scannability of a rendered QR canvas using jsQR decoding.
 */
export function verifyQrCanvasScannable(
  canvas: HTMLCanvasElement,
  expectedValue: string
): { scannable: boolean; decodedText: string | null } {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { scannable: false, decodedText: null };

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const result = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });

  if (!result) {
    return { scannable: false, decodedText: null };
  }

  return {
    scannable: result.data === expectedValue,
    decodedText: result.data,
  };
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
