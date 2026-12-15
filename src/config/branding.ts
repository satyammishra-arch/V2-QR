import {
  CornerDotStyle,
  CornerSquareStyle,
  DotsStyle,
  ErrorCorrectionLevel,
} from '../types/qr';

export interface BrandingConfig {
  brandName: string;
  /**
   * Path to the default center logo inside `public/`.
   * Replace `public/logo.png` or change this path to update the logo everywhere.
   */
  logoPath: string;
  /** Optional custom uploaded logo (Data URL) stored in admin preferences */
  customLogoDataUrl: string | null;
  /** QR module foreground color (hex) */
  foregroundColor: string;
  /** Corner finder square color (hex) */
  cornerColor: string;
  /** QR background color (hex) */
  backgroundColor: string;
  /** QR dot geometry */
  dotsType: DotsStyle;
  /** Corner finder outer eye geometry */
  cornersSquareType: CornerSquareStyle;
  /** Corner finder inner pupil geometry */
  cornersDotType: CornerDotStyle;
  /** QR error correction level (H recommended when using a center logo) */
  errorCorrectionLevel: ErrorCorrectionLevel;
  /** Relative size of center logo (0.20 - 0.45) */
  logoSize: number;
  /** Base export width/height in pixels */
  qrSize: number;
  /** PNG export multiplier (1, 2, or 4) */
  exportScale: number;
}

const BASE = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
  ? import.meta.env.BASE_URL
  : '/';

/**
 * Central SmartQR Branding Configuration.
 * Replace `public/logo.png` or adjust colors/styles here to rebrand the entire app.
 */
export const BRANDING_CONFIG: BrandingConfig = {
  brandName: 'Greater Than Us · IIT Kanpur',
  logoPath: `${BASE}logo.png`,
  customLogoDataUrl: null,
  foregroundColor: '#421E18',
  cornerColor: '#AB4531',
  backgroundColor: '#FFFFFF',
  dotsType: 'rounded',
  cornersSquareType: 'extra-rounded',
  cornersDotType: 'dot',
  errorCorrectionLevel: 'H',
  logoSize: 0.4,
  qrSize: 512,
  exportScale: 2,
};

const STORAGE_KEY = 'smartqr_branding_overrides_v2';

export function getActiveBranding(): BrandingConfig {
  if (typeof window === 'undefined') return BRANDING_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return BRANDING_CONFIG;
    const parsed = JSON.parse(raw) as Partial<BrandingConfig>;
    return {
      ...BRANDING_CONFIG,
      ...parsed,
      // Keep default logoPath synced with config unless customLogoDataUrl is explicitly set
      logoPath: BRANDING_CONFIG.logoPath,
    };
  } catch {
    return BRANDING_CONFIG;
  }
}

export function saveBrandingOverrides(config: BrandingConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota limits
  }
}

export function resetBrandingOverrides(): BrandingConfig {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return BRANDING_CONFIG;
}

export function getContrastRatio(hex1: string, hex2: string): number {
  const parseHex = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16),
      ];
    }
    if (clean.length === 6) {
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16),
      ];
    }
    return [0, 0, 0];
  };

  const luminance = ([r, g, b]: [number, number, number]): number => {
    const [rs, gs, bs] = [r, g, b].map((c) => {
      const srgb = c / 255;
      return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  };

  const l1 = luminance(parseHex(hex1));
  const l2 = luminance(parseHex(hex2));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
