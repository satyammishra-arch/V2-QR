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

export interface ParsedQrRoute {
  isViewerRoute: boolean;
  value: string;
  source: 'path' | 'query' | 'empty' | 'home';
  error: string | null;
}
