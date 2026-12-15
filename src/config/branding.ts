import {
  CornerDotStyle,
  CornerSquareStyle,
  DotsStyle,
  ErrorCorrectionLevel,
} from '../types/qr';

export interface BrandingConfig {
  brandName: string;
  /**
   * Path to the center logo stored in `public/logo.png`.
   * Replace `public/logo.png` or update this path to change the logo globally.
   */
  logoPath: string;
  foregroundColor: string;
  cornerColor: string;
  backgroundColor: string;
  dotsType: DotsStyle;
  cornersSquareType: CornerSquareStyle;
  cornersDotType: CornerDotStyle;
  errorCorrectionLevel: ErrorCorrectionLevel;
  logoSize: number;
  qrSize: number;
  exportScale: number;
}

const BASE =
  typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL
    : '/';

export const BRANDING_CONFIG: BrandingConfig = {
  brandName: 'Greater Than Us · IIT Kanpur',
  logoPath: `${BASE}logo.png`,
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
