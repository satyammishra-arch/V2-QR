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
  const topParams = new URLSearchParams(search);
  const rawTopName = topParams.get('name');
  const topName = rawTopName && rawTopName.trim() ? rawTopName.trim() : null;

  if (relativePath === '/qr' || relativePath === '/qr/') {
    if (topParams.has('data') || topParams.has('text')) {
      const val = (topParams.get('data') ?? topParams.get('text')) ?? '';
      if (!val) {
        return {
          isViewerRoute: true,
          value: '',
          name: topName,
          source: 'empty',
          error: 'No QR value provided.',
        };
      }
      return {
        isViewerRoute: true,
        value: val,
        name: topName,
        source: 'query',
        error: null,
      };
    }

    return {
      isViewerRoute: true,
      value: '',
      name: topName,
      source: 'empty',
      error: 'No QR value provided in URL.',
    };
  }

  // Match /qr/<anything> even when hosted under any subfolder
  const qrSegmentIndex = relativePath.indexOf('/qr/');
  const directQrIndex = qrSegmentIndex !== -1 ? qrSegmentIndex : (pathname || '/').indexOf('/qr/');
  if (directQrIndex !== -1) {
    const sourcePath = qrSegmentIndex !== -1 ? relativePath : (pathname || '/');
    const rawTail = sourcePath.slice(directQrIndex + 4);
    if (!rawTail) {
      return {
        isViewerRoute: true,
        value: '',
        name: topName,
        source: 'empty',
        error: 'No QR value provided in URL.',
      };
    }

    const decodedTail = restoreProtocolSlash(safeDecodeURIComponent(rawTail));

    // Preserve query/hash of target URLs when appended after /qr/https://...
    // Exclude internal optional `?download=1` and `?name=...` flags from encoded QR content
    const params = new URLSearchParams(search);
    params.delete('download');
    params.delete('name');
    const remainingSearch = params.toString() ? `?${params.toString()}` : '';

    const fullValue = `${decodedTail}${remainingSearch}${hash || ''}`;
    return {
      isViewerRoute: true,
      value: fullValue,
      name: topName,
      source: 'path',
      error: null,
    };
  }

  if (hash && hash.startsWith('#/qr/')) {
    const rawHash = hash.slice(1);
    const qIdx = rawHash.indexOf('?');
    const hashPath = qIdx !== -1 ? rawHash.slice(0, qIdx) : rawHash;
    const hashSearch = qIdx !== -1 ? rawHash.slice(qIdx + 1) : '';
    const hashParams = new URLSearchParams(hashSearch);
    const rawHashName = hashParams.get('name');
    const hashName = (rawHashName && rawHashName.trim() ? rawHashName.trim() : null) ?? topName;
    const tail = hashPath.slice(4);
    if (!tail) {
      return {
        isViewerRoute: true,
        value: '',
        name: hashName,
        source: 'empty',
        error: 'No QR value provided in URL.',
      };
    }
    const decodedTail = restoreProtocolSlash(safeDecodeURIComponent(tail));
    hashParams.delete('download');
    hashParams.delete('name');
    const remainingHashSearch = hashParams.toString() ? `?${hashParams.toString()}` : '';
    return {
      isViewerRoute: true,
      value: `${decodedTail}${remainingHashSearch}`,
      name: hashName,
      source: 'path',
      error: null,
    };
  }

  return {
    isViewerRoute: false,
    value: '',
    name: null,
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
    : '/',
  name?: string
): string {
  const baseOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : 'https://yourdomain.com');
  const prefix = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const routeRoot = `${baseOrigin}${prefix === '/' ? '' : prefix}`;

  if (!value) return `${routeRoot}/qr/`;

  const trimmedName = name?.trim();
  const appendName = (url: string) => {
    if (!trimmedName) return url;
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}name=${encodeURIComponent(trimmedName)}`;
  };

  if (mode === 'query') {
    return appendName(`${routeRoot}/qr?data=${encodeURIComponent(value)}`);
  }

  const isSimpleToken = /^[A-Za-z0-9._~-]+$/.test(value);
  if (isSimpleToken) {
    return appendName(`${routeRoot}/qr/${value}`);
  }

  if (mode === 'path') {
    return appendName(`${routeRoot}/qr/${encodeURIComponent(value)}`);
  }

  // For URLs or complex strings with slashes/query params/spaces, percent-encode cleanly in path
  // or use ?data= for strings with query/hash
  if (value.includes('?') || value.includes('#')) {
    return appendName(`${routeRoot}/qr?data=${encodeURIComponent(value)}`);
  }

  return appendName(`${routeRoot}/qr/${encodeURIComponent(value)}`);
}
