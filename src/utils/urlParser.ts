import { ParsedQrRoute } from '../types/qr';

function safeDecodeURIComponent(input: string): string {
  try {
    return decodeURIComponent(input);
  } catch {
    return input;
  }
}

function restoreProtocolSlash(input: string): string {
  return input.replace(/^(https?:)\/([^/])/i, '$1//$2');
}

function stripBasePath(pathname: string, baseUrl: string): string {
  const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  if (cleanBase && cleanBase !== '/' && pathname.startsWith(cleanBase)) {
    const rest = pathname.slice(cleanBase.length);
    return rest || '/';
  }
  return pathname || '/';
}

/**
 * Extracts the exact QR payload from a public URL.
 * Supports:
 * - /qr/UTR123456789
 * - /qr/IITKDF20261234
 * - /qr/https://example.com
 * - /qr/https%3A%2F%2Fexample.com
 * - /qr?data=UTR123456789
 */
export function parseQrRoute(
  pathname: string,
  search: string,
  hash: string,
  baseUrl = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL
    : '/'
): ParsedQrRoute {
  const relativePath = stripBasePath(pathname || '/', baseUrl);

  if (relativePath === '/qr' || relativePath === '/qr/') {
    const params = new URLSearchParams(search);
    if (params.has('data')) {
      const val = params.get('data') ?? '';
      if (!val) {
        return {
          isViewerRoute: true,
          value: '',
          source: 'empty',
          error: 'No QR value provided.',
        };
      }
      return {
        isViewerRoute: true,
        value: val,
        source: 'query',
        error: null,
      };
    }

    return {
      isViewerRoute: true,
      value: '',
      source: 'empty',
      error: 'No QR value provided in URL.',
    };
  }

  if (relativePath.startsWith('/qr/')) {
    const rawTail = relativePath.slice(4);
    if (!rawTail) {
      return {
        isViewerRoute: true,
        value: '',
        source: 'empty',
        error: 'No QR value provided in URL.',
      };
    }

    const decodedTail = restoreProtocolSlash(safeDecodeURIComponent(rawTail));

    // Preserve query/hash of target URLs when appended after /qr/https://...
    // Exclude internal optional `?download=1` flag from encoded QR content
    const params = new URLSearchParams(search);
    params.delete('download');
    const remainingSearch = params.toString() ? `?${params.toString()}` : '';

    const fullValue = `${decodedTail}${remainingSearch}${hash || ''}`;
    return {
      isViewerRoute: true,
      value: fullValue,
      source: 'path',
      error: null,
    };
  }

  return {
    isViewerRoute: false,
    value: '',
    source: 'home',
    error: null,
  };
}

/**
 * Builds the shareable public QR URL for a supplied ID, text, or website URL.
 */
export function buildPublicQrUrl(
  value: string,
  mode: 'auto' | 'path' | 'query' = 'auto',
  origin?: string,
  baseUrl = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL
    : '/'
): string {
  const baseOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : 'https://yourdomain.com');
  const prefix = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const routeRoot = `${baseOrigin}${prefix === '/' ? '' : prefix}`;

  if (!value) return `${routeRoot}/qr/`;

  if (mode === 'query') {
    return `${routeRoot}/qr?data=${encodeURIComponent(value)}`;
  }

  const isSimpleToken = /^[A-Za-z0-9._~-]+$/.test(value);
  if (isSimpleToken) {
    return `${routeRoot}/qr/${value}`;
  }

  if (mode === 'path') {
    return `${routeRoot}/qr/${encodeURIComponent(value)}`;
  }

  // For URLs or complex strings with slashes/query params/spaces, percent-encode cleanly in path
  // or use ?data= for strings with query/hash
  if (value.includes('?') || value.includes('#')) {
    return `${routeRoot}/qr?data=${encodeURIComponent(value)}`;
  }

  return `${routeRoot}/qr/${encodeURIComponent(value)}`;
}
