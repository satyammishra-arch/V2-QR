export type DotsStyle =
  | 'rounded'
  | 'extra-rounded'
  | 'dots'
  | 'classy-rounded'
  | 'classy'
  | 'square';

export type CornerSquareStyle = 'extra-rounded' | 'dot' | 'square';
export type CornerDotStyle = 'dot' | 'square';
export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';
export type LogoMode = 'co-brand' | 'gtu-mark' | 'custom' | 'none';

export interface BrandConfig {
  brandName: string;
  brandSubtitle: string;
  logoMode: LogoMode;
  customLogoDataUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  dotsType: DotsStyle;
  cornersSquareType: CornerSquareStyle;
  cornersDotType: CornerDotStyle;
  errorCorrectionLevel: ErrorCorrectionLevel;
  logoSize: number; // 0.20 - 0.42
  qrSize: number; // 256 - 1024
  exportScale: number; // 1 | 2 | 4
}

export interface ParsedQrRoute {
  isViewerRoute: boolean;
  value: string;
  source: 'path' | 'query' | 'empty' | 'home';
  error: string | null;
}

export interface BulkQrRow {
  id: string;
  label: string;
  value: string;
  valid: boolean;
  error?: string;
}
