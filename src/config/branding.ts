import type {
  CornerDotStyle,
  CornerSquareStyle,
  DotsStyle,
  ErrorCorrectionLevel,
} from '../types/qr';

export interface BrandingConfig {
  brandName: string;
  /**
   * Default form or display name shown below the QR code when `?name=` is not provided in the URL.
   * Example: 'Alumni Survey Form'
   */
  defaultName: string;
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
  // Set your default Form Name here (e.g. 'Alumni Registration Form'). Leave '' for none unless ?name= is in the URL.
  defaultName: '',
  logoPath: `${BASE}logo.png`,
  foregroundColor: '#421E18',
  cornerColor: '#AB4531',
  backgroundColor: '#FFFFFF',
  dotsType: 'rounded',
  cornersSquareType: 'extra-rounded',
  cornersDotType: 'dot',
  errorCorrectionLevel: 'H',
  logoSize: 0.3,
  qrSize: 512,
  exportScale: 2,
};
