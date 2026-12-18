import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { PNG } from 'pngjs';
import qrcode from 'qrcode-generator';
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
        let count = 0;

        for (let sy = sy0; sy <= sy1; sy++) {
          for (let sx = sx0; sx <= sx1; sx++) {
            const idx = (sy * w + sx) * 4;
            const alpha = px[idx + 3] / 255;
            rSum += px[idx] * alpha + 255 * (1 - alpha);
            gSum += px[idx + 1] * alpha + 255 * (1 - alpha);
            bSum += px[idx + 2] * alpha + 255 * (1 - alpha);
            count++;
          }
        }

        const outIdx = ((dy + pad) * out.width + (dx + pad)) * 4;
        out.data[outIdx] = Math.round(rSum / count);
        out.data[outIdx + 1] = Math.round(gSum / count);
        out.data[outIdx + 2] = Math.round(bSum / count);
        out.data[outIdx + 3] = 255;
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

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const cr = Math.min(r, w / 2, h / 2);
  return [
    `M${x + cr},${y}`,
    `H${x + w - cr}`,
    `A${cr},${cr} 0 0 1 ${x + w},${y + cr}`,
    `V${y + h - cr}`,
    `A${cr},${cr} 0 0 1 ${x + w - cr},${y + h}`,
    `H${x + cr}`,
    `A${cr},${cr} 0 0 1 ${x},${y + h - cr}`,
    `V${y + cr}`,
    `A${cr},${cr} 0 0 1 ${x + cr},${y}`,
    'Z',
  ].join(' ');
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
  const svgSize = Math.max(600, targetWidth);
  const logo = prepareLogoFromDisk();

  const qr = qrcode(0, BRANDING_CONFIG.errorCorrectionLevel);
  qr.addData(data, 'Byte');
  qr.make();
  const count = qr.getModuleCount();

  const quietZone = Math.max(16, Math.round(svgSize * 0.045));
  const dotSize = Math.floor((svgSize - quietZone * 2) / count);
  const gridPx = dotSize * count;
  const offset = Math.floor((svgSize - gridPx) / 2);

  // Compute symmetric center cutout for the logo
  let hideStartRow = count;
  let hideEndRow = -1;
  let hideStartCol = count;
  let hideEndCol = -1;
  let logoDrawSvg = '';

  if (logo) {
    const aspect = logo.width / logo.height;
    const availableDots = Math.max(40, count * count - 192);
    const maxAreaDots = availableDots * 0.14;
    let hideY = Math.max(3, Math.floor(Math.sqrt(maxAreaDots / aspect)));
    let hideX = Math.max(3, Math.floor(hideY * aspect));

    // Align parity with count so cutout stays centered
    if (hideX % 2 !== count % 2) hideX = Math.max(3, hideX - 1);
    if (hideY % 2 !== count % 2) hideY = Math.max(3, hideY - 1);

    const maxSpan = Math.max(3, count - 14);
    if (hideX > maxSpan) {
      hideX = maxSpan % 2 === count % 2 ? maxSpan : Math.max(3, maxSpan - 1);
      hideY = Math.max(3, Math.floor(hideX / aspect));
      if (hideY % 2 !== count % 2) hideY = Math.max(3, hideY - 1);
    }
    if (hideY > maxSpan) {
      hideY = maxSpan % 2 === count % 2 ? maxSpan : Math.max(3, maxSpan - 1);
    }

    hideStartCol = Math.floor((count - hideX) / 2);
    hideEndCol = hideStartCol + hideX - 1;
    hideStartRow = Math.floor((count - hideY) / 2);
    hideEndRow = hideStartRow + hideY - 1;

    const boxX = offset + hideStartCol * dotSize;
    const boxY = offset + hideStartRow * dotSize;
    const boxW = hideX * dotSize;
    const boxH = hideY * dotSize;
    const pad = Math.max(2, Math.round(dotSize * 0.2));
    const availW = Math.max(1, boxW - pad * 2);
    const availH = Math.max(1, boxH - pad * 2);

    let imgW = availW;
    let imgH = imgW / aspect;
    if (imgH > availH) {
      imgH = availH;
      imgW = imgH * aspect;
    }

    const imgX = boxX + (boxW - imgW) / 2;
    const imgY = boxY + (boxH - imgH) / 2;
    logoDrawSvg = `<image x="${imgX.toFixed(2)}" y="${imgY.toFixed(2)}" width="${imgW.toFixed(2)}" height="${imgH.toFixed(2)}" href="${logo.dataUrl}" preserveAspectRatio="xMidYMid meet"/>`;
  }

  const isFinderZone = (r: number, c: number) =>
    (r < 7 && c < 7) ||
    (r < 7 && c >= count - 7) ||
    (r >= count - 7 && c < 7);

  const isLogoZone = (r: number, c: number) =>
    r >= hideStartRow && r <= hideEndRow && c >= hideStartCol && c <= hideEndCol;

  const dotRects: string[] = [];
  const rx = (dotSize * 0.36).toFixed(2);
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (isFinderZone(r, c) || isLogoZone(r, c)) continue;
      if (qr.isDark(r, c)) {
        const x = offset + c * dotSize;
        const y = offset + r * dotSize;
        dotRects.push(`<rect x="${x}" y="${y}" width="${dotSize}" height="${dotSize}" rx="${rx}"/>`);
      }
    }
  }

  const finderOrigins: Array<[number, number]> = [
    [0, 0],
    [count - 7, 0],
    [0, count - 7],
  ];

  const finderPaths = finderOrigins
    .map(([fc, fr]) => {
      const fx = offset + fc * dotSize;
      const fy = offset + fr * dotSize;
      const outer = roundedRectPath(fx, fy, 7 * dotSize, 7 * dotSize, dotSize * 2.0);
      const inner = roundedRectPath(
        fx + dotSize,
        fy + dotSize,
        5 * dotSize,
        5 * dotSize,
        dotSize * 1.25
      );
      const cx = fx + 3.5 * dotSize;
      const cy = fy + 3.5 * dotSize;
      const dotR = 1.5 * dotSize;
      return `<path d="${outer} ${inner}" fill="${BRANDING_CONFIG.cornerColor}" fill-rule="evenodd"/><circle cx="${cx}" cy="${cy}" r="${dotR}" fill="${BRANDING_CONFIG.foregroundColor}"/>`;
    })
    .join('');

  const displayName = (options?.name ?? BRANDING_CONFIG.defaultName).trim();
  let totalHeight = svgSize;
  let textElements = '';

  if (displayName) {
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
    totalHeight = svgSize + topGap + lines.length * lineHeight + bottomPad;

    textElements = lines
      .map((line, index) => {
        const y = svgSize + topGap + index * lineHeight + Math.round(fontSize * 0.85);
        return `<text x="${svgSize / 2}" y="${y}" text-anchor="middle" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="${fontSize}" font-weight="700" fill="${BRANDING_CONFIG.foregroundColor}">${escapeXml(line)}</text>`;
      })
      .join('');
  }

  const svgString = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${totalHeight}" viewBox="0 0 ${svgSize} ${totalHeight}"><rect width="${svgSize}" height="${totalHeight}" fill="${BRANDING_CONFIG.backgroundColor}"/><g fill="${BRANDING_CONFIG.foregroundColor}">${dotRects.join('')}</g>${finderPaths}${logoDrawSvg}${textElements}</svg>`;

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
