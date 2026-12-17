import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { JSDOM } from 'jsdom';
import { PNG } from 'pngjs';
import QRCodeStyling from 'qr-code-styling';
import { BRANDING_CONFIG } from '../src/config/branding.ts';

interface PreparedLogo {
  dataUrl: string;
  width: number;
  height: number;
}

let cachedLogo: PreparedLogo | null | undefined;
let cachedFontPath: string | null | undefined;

function resolveExistingPath(candidates: string[]): string | null {
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function getFontFilePath(): string | null {
  if (cachedFontPath !== undefined) return cachedFontPath;
  cachedFontPath = resolveExistingPath([
    path.resolve(process.cwd(), 'server', 'fonts', 'LiberationSans-Bold.ttf'),
    path.resolve(process.cwd(), 'fonts', 'LiberationSans-Bold.ttf'),
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  ]);
  return cachedFontPath;
}

function prepareLogoFromDisk(): PreparedLogo | null {
  if (cachedLogo !== undefined) return cachedLogo;

  const logoFile = resolveExistingPath([
    path.resolve(process.cwd(), 'public', 'logo.png'),
    path.resolve(process.cwd(), 'dist', 'logo.png'),
  ]);

  if (!logoFile) {
    cachedLogo = null;
    return null;
  }

  try {
    const rawBuffer = fs.readFileSync(logoFile);
    const src = PNG.sync.read(rawBuffer);
    const { width: w, height: h, data: px } = src;

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = px[i];
        const g = px[i + 1];
        const b = px[i + 2];
        const a = px[i + 3];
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

    const out = new PNG({
      width: drawW + pad * 2,
      height: drawH + pad * 2,
    });

    // Fill crisp white background (#FFFFFF)
    for (let i = 0; i < out.data.length; i += 4) {
      out.data[i] = 255;
      out.data[i + 1] = 255;
      out.data[i + 2] = 255;
      out.data[i + 3] = 255;
    }

    for (let dy = 0; dy < drawH; dy++) {
      const sy0 = minY + Math.floor((dy * cropH) / drawH);
      const sy1 = Math.min(maxY, minY + Math.floor(((dy + 1) * cropH) / drawH));
      for (let dx = 0; dx < drawW; dx++) {
        const sx0 = minX + Math.floor((dx * cropW) / drawW);
        const sx1 = Math.min(maxX, minX + Math.floor(((dx + 1) * cropW) / drawW));

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let aSum = 0;
        let count = 0;

        for (let sy = sy0; sy <= sy1; sy++) {
          for (let sx = sx0; sx <= sx1; sx++) {
            const idx = (sy * w + sx) * 4;
            const alpha = px[idx + 3] / 255;
            // Composite over white
            rSum += px[idx] * alpha + 255 * (1 - alpha);
            gSum += px[idx + 1] * alpha + 255 * (1 - alpha);
            bSum += px[idx + 2] * alpha + 255 * (1 - alpha);
            aSum += 255;
            count++;
          }
        }

        const outIdx = ((dy + pad) * out.width + (dx + pad)) * 4;
        out.data[outIdx] = Math.round(rSum / count);
        out.data[outIdx + 1] = Math.round(gSum / count);
        out.data[outIdx + 2] = Math.round(bSum / count);
        out.data[outIdx + 3] = Math.round(aSum / count);
      }
    }

    const outBuffer = PNG.sync.write(out);
    cachedLogo = {
      dataUrl: `data:image/png;base64,${outBuffer.toString('base64')}`,
      width: out.width,
      height: out.height,
    };
    return cachedLogo;
  } catch {
    cachedLogo = null;
    return null;
  }
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLabelLines(text: string, maxCharsPerLine: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export function parseSizeParam(rawSize: unknown, fallback = 600): number {
  if (typeof rawSize !== 'string' || !rawSize.trim()) {
    return fallback;
  }
  const match = rawSize.trim().match(/^(\d{2,4})(?:x\d{2,4})?$/i);
  if (!match) return fallback;
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(2048, Math.max(100, parsed));
}

export async function generateBrandedQrPngBuffer(
  data: string,
  options?: {
    size?: number;
    name?: string | null;
  }
): Promise<Buffer> {
  const targetWidth = Math.min(2048, Math.max(100, options?.size ?? 600));
  // Render vector QR at >= 600 internal units for clean curve precision, then rasterize to targetWidth
  const svgSize = Math.max(600, targetWidth);
  const logo = prepareLogoFromDisk();
  const quietZone = Math.max(12, Math.round(svgSize * 0.04));

  const safeLogoSize =
    data.length <= 12
      ? Math.min(BRANDING_CONFIG.logoSize, 0.26)
      : Math.min(BRANDING_CONFIG.logoSize, 0.32);

  const QrCtor =
    (QRCodeStyling as unknown as { QRCodeStyling?: typeof QRCodeStyling }).QRCodeStyling ||
    QRCodeStyling;

  const qr = new QrCtor({
    width: svgSize,
    height: svgSize,
    type: 'svg',
    data,
    image: logo?.dataUrl,
    margin: quietZone,
    jsdom: JSDOM,
    nodeCanvas: {
      loadImage: async () => ({
        width: logo?.width ?? 100,
        height: logo?.height ?? 100,
      }),
    } as unknown as Record<string, unknown>,
    qrOptions: {
      typeNumber: 0,
      mode: 'Byte',
      errorCorrectionLevel: BRANDING_CONFIG.errorCorrectionLevel,
    },
    imageOptions: {
      saveAsBlob: false,
      hideBackgroundDots: true,
      imageSize: safeLogoSize,
      margin: Math.max(3, Math.round(svgSize * 0.01)),
    },
    dotsOptions: {
      color: BRANDING_CONFIG.foregroundColor,
      type: BRANDING_CONFIG.dotsType,
    },
    backgroundOptions: {
      color: BRANDING_CONFIG.backgroundColor,
    },
    cornersSquareOptions: {
      color: BRANDING_CONFIG.cornerColor,
      type: BRANDING_CONFIG.cornersSquareType,
    },
    cornersDotOptions: {
      color: BRANDING_CONFIG.foregroundColor,
      type: BRANDING_CONFIG.cornersDotType,
    },
  });

  const rawSvg = await qr.getRawData('svg');
  if (!rawSvg) {
    throw new Error('Failed to generate QR SVG');
  }

  let svgString = Buffer.isBuffer(rawSvg)
    ? rawSvg.toString('utf8')
    : Buffer.from(await rawSvg.arrayBuffer()).toString('utf8');

  // Resvg requires url(#id) without single quotes around the fragment
  svgString = svgString.replace(/url\('#([^']+)'\)/g, 'url(#$1)');

  const displayName = (options?.name ?? BRANDING_CONFIG.defaultName).trim();

  if (displayName) {
    const innerSvg = svgString.replace(/^\s*<\?xml[^>]*\?>\s*/i, '');
    const fontSize = Math.max(20, Math.round(svgSize * 0.046));
    const sidePad = Math.round(svgSize * 0.06);
    const maxCharsPerLine = Math.max(
      12,
      Math.floor((svgSize - sidePad * 2) / (fontSize * 0.56))
    );
    const lines = wrapLabelLines(displayName, maxCharsPerLine);
    const lineHeight = Math.round(fontSize * 1.32);
    const topGap = Math.round(svgSize * 0.008);
    const bottomPad = Math.round(svgSize * 0.04);
    const totalHeight = svgSize + topGap + lines.length * lineHeight + bottomPad;

    const textElements = lines
      .map((line, index) => {
        const y = svgSize + topGap + index * lineHeight + Math.round(fontSize * 0.85);
        return `<text x="${svgSize / 2}" y="${y}" text-anchor="middle" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="${fontSize}" font-weight="700" fill="${BRANDING_CONFIG.foregroundColor}">${escapeXml(line)}</text>`;
      })
      .join('');

    svgString = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${totalHeight}" viewBox="0 0 ${svgSize} ${totalHeight}"><rect width="${svgSize}" height="${totalHeight}" fill="${BRANDING_CONFIG.backgroundColor}"/>${innerSvg}${textElements}</svg>`;
  }

  const fontFile = getFontFilePath();
  const resvg = new Resvg(svgString, {
    fitTo: {
      mode: 'width',
      value: targetWidth,
    },
    font: {
      fontFiles: fontFile ? [fontFile] : [],
      loadSystemFonts: !fontFile,
      defaultFontFamily: 'Liberation Sans',
    },
  });

  return Buffer.from(resvg.render().asPng());
}
