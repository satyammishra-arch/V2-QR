import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  QrCode,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BRANDING_CONFIG,
  BrandingConfig,
  getContrastRatio,
  resetBrandingOverrides,
  saveBrandingOverrides,
} from '../config/branding';
import { BulkQrRow, CornerSquareStyle, DotsStyle } from '../types/qr';
import {
  generateQrBlob,
  sanitizeFilename,
  triggerBlobDownload,
} from '../utils/qrGenerator';
import { buildPublicQrUrl } from '../utils/urlParser';
import { LogoOverlay } from './LogoOverlay';
import { QRDisplay } from './QRDisplay';

interface QRGeneratorProps {
  config: BrandingConfig;
  onConfigChange: (next: BrandingConfig) => void;
}

const SAMPLE_VALUES = [
  { label: 'UTR123456789', kind: 'text' as const, value: 'UTR123456789' },
  { label: 'IITKDF20261234', kind: 'text' as const, value: 'IITKDF20261234' },
  { label: 'ALUMNI20261234', kind: 'text' as const, value: 'ALUMNI20261234' },
  { label: 'REG202600123', kind: 'text' as const, value: 'REG202600123' },
  { label: 'https://example.com', kind: 'url' as const, value: 'https://example.com' },
];

const SAMPLE_CSV = `label,value
UTR Ref 01,UTR123456789
Alumni Donor ID,IITKDF20261234
Alumni Batch 2026,ALUMNI20261234
Registration ID,REG202600123
Website,https://example.com`;

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (c === '"' && next === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field.trim());
      field = '';
    } else if (c === '\r' && next === '\n') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (c === '\n' || c === '\r') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.length > 0));
}

export function QRGenerator({ config, onConfigChange }: QRGeneratorProps) {
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [inputMode, setInputMode] = useState<'text' | 'url'>('text');
  const [textInput, setTextInput] = useState('IITKDF20261234');
  const [urlInput, setUrlInput] = useState('https://example.com');
  const [encodedValue, setEncodedValue] = useState('IITKDF20261234');
  const [error, setError] = useState<string | null>(null);

  const [scanStatus, setScanStatus] = useState<{
    scannable: boolean;
    decodedText: string | null;
  } | null>(null);
  const [downloading, setDownloading] = useState<'png' | 'svg' | null>(null);
  const [copied, setCopied] = useState<'url' | 'content' | null>(null);

  // Bulk CSV states
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [hasHeader, setHasHeader] = useState(true);
  const [valueCol, setValueCol] = useState(1);
  const [labelCol, setLabelCol] = useState(0);
  const [zipProgress, setZipProgress] = useState<{
    format: 'png' | 'svg';
    done: number;
    total: number;
  } | null>(null);

  const [customOrigin, setCustomOrigin] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem('smartqr_public_origin') || '';
  });

  const isPreviewHost =
    typeof window !== 'undefined' &&
    /^ais-(dev|pre)-/.test(window.location.hostname);

  const normalizedOrigin = useMemo(() => {
    const trimmed = customOrigin.trim().replace(/\/+$/, '');
    if (!trimmed) return undefined;
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }, [customOrigin]);

  const publicUrl = useMemo(
    () => buildPublicQrUrl(encodedValue, 'auto', normalizedOrigin),
    [encodedValue, normalizedOrigin]
  );
  const contrastRatio = getContrastRatio(config.foregroundColor, config.backgroundColor);

  const updateConfig = (next: BrandingConfig) => {
    onConfigChange(next);
    saveBrandingOverrides(next);
  };

  const handleResetConfig = () => {
    const defaults = resetBrandingOverrides();
    onConfigChange(defaults);
  };

  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    if (inputMode === 'text') {
      if (!textInput.trim()) {
        setError('Enter a UTR number, unique ID, or custom text.');
        return;
      }
      setError(null);
      setEncodedValue(textInput);
    } else {
      const trimmed = urlInput.trim();
      if (!trimmed) {
        setError('Enter a website URL starting with https:// or http://.');
        return;
      }
      try {
        const parsed = new URL(trimmed);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          setError('URL must start with http:// or https://.');
          return;
        }
      } catch {
        setError('Please enter a valid URL (e.g. https://example.com).');
        return;
      }
      setError(null);
      setEncodedValue(trimmed);
    }
  };

  const handleDownload = async (format: 'png' | 'svg') => {
    if (!encodedValue) return;
    setDownloading(format);
    try {
      const blob = await generateQrBlob(encodedValue, config, format);
      triggerBlobDownload(blob, `${sanitizeFilename(encodedValue)}.${format}`);
    } finally {
      setDownloading(null);
    }
  };

  const handleCopy = async (kind: 'url' | 'content') => {
    const payload = kind === 'url' ? publicUrl : encodedValue;
    await navigator.clipboard.writeText(payload);
    setCopied(kind);
    setTimeout(() => setCopied(null), 1800);
  };

  // Bulk CSV computations
  const matrix = useMemo(() => parseCsvRows(csvText), [csvText]);
  const headers = useMemo(() => {
    if (matrix.length === 0) return [];
    const maxCols = Math.max(...matrix.map((r) => r.length));
    return Array.from({ length: maxCols }, (_, i) =>
      hasHeader ? matrix[0][i] || `Column ${i + 1}` : `Column ${i + 1}`
    );
  }, [matrix, hasHeader]);

  const effectiveValueCol = Math.min(valueCol, Math.max(0, headers.length - 1));
  const effectiveLabelCol = labelCol >= 0 && labelCol < headers.length ? labelCol : -1;

  const bulkRows: BulkQrRow[] = useMemo(() => {
    const body = hasHeader ? matrix.slice(1) : matrix;
    return body.slice(0, 200).map((cols, idx) => {
      const val = cols[effectiveValueCol] ?? '';
      const lbl =
        effectiveLabelCol >= 0 ? cols[effectiveLabelCol] || `Row ${idx + 1}` : `Row ${idx + 1}`;
      return {
        id: `bulk-${idx}`,
        label: lbl,
        value: val,
        valid: val.length > 0,
      };
    });
  }, [matrix, hasHeader, effectiveValueCol, effectiveLabelCol]);

  const validBulkRows = useMemo(() => bulkRows.filter((r) => r.valid), [bulkRows]);

  const handleCsvUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
        const parsed = parseCsvRows(reader.result);
        const cols = parsed[0]?.length ?? 1;
        setValueCol(cols > 1 ? 1 : 0);
        setLabelCol(cols > 1 ? 0 : -1);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleBulkZip = async (format: 'png' | 'svg') => {
    if (validBulkRows.length === 0) return;
    const zip = new JSZip();
    const seen = new Map<string, number>();
    setZipProgress({ format, done: 0, total: validBulkRows.length });

    try {
      for (let i = 0; i < validBulkRows.length; i++) {
        const row = validBulkRows[i];
        const blob = await generateQrBlob(row.value, config, format);
        let name = sanitizeFilename(row.value);
        const count = seen.get(name) ?? 0;
        seen.set(name, count + 1);
        if (count > 0) name = `${name}_${count + 1}`;
        zip.file(`${name}.${format}`, blob);
        setZipProgress({ format, done: i + 1, total: validBulkRows.length });
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerBlobDownload(zipBlob, `smartqr-bulk-${format}.zip`);
    } finally {
      setZipProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-lg border border-[#E5D4C3] bg-white p-1">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`rounded-md px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'single'
                ? 'bg-[#AB4531] text-white'
                : 'text-[#5C4943] hover:text-[#421E18]'
            }`}
          >
            Single QR Generator
          </button>
          <button
            type="button"
            onClick={() => setMode('bulk')}
            className={`rounded-md px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'bulk'
                ? 'bg-[#AB4531] text-white'
                : 'text-[#5C4943] hover:text-[#421E18]'
            }`}
          >
            Bulk CSV Generator
          </button>
        </div>

        <button
          type="button"
          onClick={handleResetConfig}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D4C3] bg-white px-3 py-2 text-xs font-bold text-[#5C4943] hover:text-[#421E18] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Branding
        </button>
      </div>

      {mode === 'single' ? (
        <div className="grid items-start gap-7 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Left: Inputs & Branding Controls */}
          <div className="space-y-6">
            <form
              onSubmit={handleGenerate}
              className="rounded-xl border border-[#E5D4C3] bg-white p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D4C3] pb-4">
                <div>
                  <h2 className="text-base font-black text-[#421E18]">Encode Value</h2>
                  <p className="text-xs text-[#5C4943]">
                    Generates a branded QR encoding your exact text, UTR, ID, or URL.
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-[#E5D4C3] bg-[#FAF6F2] p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode('text');
                      if (textInput.trim()) {
                        setError(null);
                        setEncodedValue(textInput);
                      }
                    }}
                    className={`rounded-md px-3 py-1 text-xs font-bold cursor-pointer ${
                      inputMode === 'text' ? 'bg-white text-[#421E18] shadow-xs' : 'text-[#5C4943]'
                    }`}
                  >
                    Text / UTR / ID
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode('url');
                      if (urlInput.trim()) {
                        setError(null);
                        setEncodedValue(urlInput.trim());
                      }
                    }}
                    className={`rounded-md px-3 py-1 text-xs font-bold cursor-pointer ${
                      inputMode === 'url' ? 'bg-white text-[#421E18] shadow-xs' : 'text-[#5C4943]'
                    }`}
                  >
                    Website URL
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#421E18]" htmlFor="gen-text">
                  Text, UTR Number, or Unique ID
                </label>
                <input
                  id="gen-text"
                  type="text"
                  value={textInput}
                  onFocus={() => setInputMode('text')}
                  onChange={(e) => {
                    setInputMode('text');
                    setTextInput(e.target.value);
                    if (e.target.value.trim()) {
                      setError(null);
                      setEncodedValue(e.target.value);
                    }
                  }}
                  placeholder="UTR123456789 or IITKDF20261234"
                  className={`w-full rounded-lg border px-3.5 py-2.5 font-mono text-sm text-[#421E18] focus:outline-none ${
                    inputMode === 'text'
                      ? 'border-[#AB4531] bg-white'
                      : 'border-[#E5D4C3] bg-[#FAF6F2]'
                  }`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#421E18]" htmlFor="gen-url">
                  Website URL
                </label>
                <input
                  id="gen-url"
                  type="url"
                  value={urlInput}
                  onFocus={() => setInputMode('url')}
                  onChange={(e) => {
                    setInputMode('url');
                    setUrlInput(e.target.value);
                    try {
                      const u = new URL(e.target.value.trim());
                      if (['http:', 'https:'].includes(u.protocol)) {
                        setError(null);
                        setEncodedValue(e.target.value.trim());
                      }
                    } catch {
                      // Wait for complete URL or Generate submit
                    }
                  }}
                  placeholder="https://example.com"
                  className={`w-full rounded-lg border px-3.5 py-2.5 font-mono text-sm text-[#421E18] focus:outline-none ${
                    inputMode === 'url'
                      ? 'border-[#AB4531] bg-white'
                      : 'border-[#E5D4C3] bg-[#FAF6F2]'
                  }`}
                />
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-[#E8C5B0] bg-[#FFF5EC] px-3 py-2 text-xs font-bold text-[#AB4531]">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {SAMPLE_VALUES.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      setInputMode(item.kind);
                      if (item.kind === 'text') setTextInput(item.value);
                      else setUrlInput(item.value);
                      setError(null);
                      setEncodedValue(item.value);
                    }}
                    className={`rounded-md border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
                      encodedValue === item.value
                        ? 'border-[#AB4531] bg-[#FCE2C5]/50 font-bold text-[#421E18]'
                        : 'border-[#E5D4C3] bg-[#FAF6F2] text-[#5C4943] hover:bg-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#AB4531] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#421E18] cursor-pointer"
              >
                <QrCode className="h-4 w-4" />
                Generate QR
              </button>
            </form>

            {/* Brand Customization Panel */}
            <section className="rounded-xl border border-[#E5D4C3] bg-white p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E5D4C3] pb-3">
                <div>
                  <h2 className="text-base font-black text-[#421E18]">QR Brand Styling</h2>
                  <p className="text-xs text-[#5C4943]">
                    Default styling comes from <code className="font-mono">src/config/branding.ts</code>.
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#5C4943]">
                  Contrast {contrastRatio.toFixed(1)}:1
                </span>
              </div>

              <LogoOverlay
                config={config}
                onUpdateLogo={(customLogoDataUrl) =>
                  updateConfig({ ...config, customLogoDataUrl })
                }
                onUpdateSize={(logoSize) => updateConfig({ ...config, logoSize })}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#421E18]" htmlFor="fg-color">
                    QR Foreground Color
                  </label>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5D4C3] bg-white p-1.5">
                    <input
                      id="fg-color"
                      type="color"
                      value={config.foregroundColor}
                      onChange={(e) =>
                        updateConfig({ ...config, foregroundColor: e.target.value })
                      }
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={config.foregroundColor}
                      onChange={(e) =>
                        updateConfig({ ...config, foregroundColor: e.target.value })
                      }
                      className="w-full font-mono text-xs uppercase text-[#421E18] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#421E18]" htmlFor="corner-color">
                    Corner Pattern Color
                  </label>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5D4C3] bg-white p-1.5">
                    <input
                      id="corner-color"
                      type="color"
                      value={config.cornerColor}
                      onChange={(e) =>
                        updateConfig({ ...config, cornerColor: e.target.value })
                      }
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={config.cornerColor}
                      onChange={(e) =>
                        updateConfig({ ...config, cornerColor: e.target.value })
                      }
                      className="w-full font-mono text-xs uppercase text-[#421E18] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#421E18]" htmlFor="dot-style">
                    Module Geometry
                  </label>
                  <select
                    id="dot-style"
                    value={config.dotsType}
                    onChange={(e) =>
                      updateConfig({ ...config, dotsType: e.target.value as DotsStyle })
                    }
                    className="w-full rounded-lg border border-[#E5D4C3] bg-white px-3 py-2 text-xs font-bold text-[#421E18]"
                  >
                    <option value="rounded">Rounded</option>
                    <option value="extra-rounded">Extra Rounded</option>
                    <option value="dots">Circular Dots</option>
                    <option value="classy-rounded">Classy Rounded</option>
                    <option value="square">Square</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#421E18]" htmlFor="eye-style">
                    Corner Finder Style
                  </label>
                  <select
                    id="eye-style"
                    value={config.cornersSquareType}
                    onChange={(e) =>
                      updateConfig({
                        ...config,
                        cornersSquareType: e.target.value as CornerSquareStyle,
                      })
                    }
                    className="w-full rounded-lg border border-[#E5D4C3] bg-white px-3 py-2 text-xs font-bold text-[#421E18]"
                  >
                    <option value="extra-rounded">Extra Rounded</option>
                    <option value="dot">Circular</option>
                    <option value="square">Square</option>
                  </select>
                </div>
              </div>
            </section>
          </div>

          {/* Right: Live Branded QR Preview + Export + Public URL */}
          <aside className="lg:sticky lg:top-20 rounded-xl border border-[#E5D4C3] bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5D4C3] pb-3">
              <h2 className="text-base font-black text-[#421E18]">Branded QR Preview</h2>
              {scanStatus && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold ${
                    scanStatus.scannable ? 'text-[#3F6A3C]' : 'text-[#AB4531]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {scanStatus.scannable ? 'Scan Verified' : 'Adjust Contrast / Logo'}
                </span>
              )}
            </div>

            <QRDisplay
              value={encodedValue}
              config={config}
              displaySize={300}
              framed={true}
              onScanResult={setScanStatus}
            />

            {/* Encoded Value */}
            <div className="rounded-lg border border-[#E5D4C3] bg-[#FAF6F2] p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#886B63]">
                  Encoded Value
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('content')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#421E18] hover:text-[#AB4531] cursor-pointer"
                >
                  {copied === 'content' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#3F6A3C]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Content
                    </>
                  )}
                </button>
              </div>
              <p className="font-mono text-xs font-semibold text-[#421E18] break-all">
                {encodedValue}
              </p>
            </div>

            {/* Public QR Page URL */}
            <div className="rounded-lg border border-[#E5D4C3] bg-[#FAF6F2] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#886B63]">
                  Public QR URL (Clean White View)
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopy('url')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#421E18] hover:text-[#AB4531] cursor-pointer"
                  >
                    {copied === 'url' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#3F6A3C]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy URL
                      </>
                    )}
                  </button>
                  <a
                    href={buildPublicQrUrl(encodedValue, 'auto')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#AB4531] hover:text-[#421E18]"
                  >
                    Open
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
              <p className="font-mono text-[11px] text-[#5C4943] break-all">{publicUrl}</p>

              <div className="border-t border-[#E5D4C3] pt-2">
                <label className="mb-1 block text-[11px] font-bold text-[#5C4943]" htmlFor="public-origin-input">
                  Target Public Domain (optional, for deployed links)
                </label>
                <input
                  id="public-origin-input"
                  type="text"
                  value={customOrigin}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCustomOrigin(next);
                    window.localStorage.setItem('smartqr_public_origin', next);
                  }}
                  placeholder="https://qr.yourdomain.com"
                  className="w-full rounded border border-[#E5D4C3] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#421E18] focus:border-[#AB4531] focus:outline-none"
                />
              </div>

              {isPreviewHost && !normalizedOrigin && (
                <p className="text-[11px] leading-snug text-[#AB4531]">
                  Note: <code className="font-mono">ais-dev / ais-pre</code> preview URLs are gated by Google AI Studio login. Publish the app or deploy to GitHub Pages / Vercel / Netlify for public access without login.
                </p>
              )}
            </div>

            {/* Downloads */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={!encodedValue || downloading !== null}
                onClick={() => handleDownload('png')}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#421E18] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#AB4531] disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {downloading === 'png' ? 'Exporting…' : 'Download PNG'}
              </button>
              <button
                type="button"
                disabled={!encodedValue || downloading !== null}
                onClick={() => handleDownload('svg')}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#421E18] bg-white px-4 py-2 text-xs font-bold text-[#421E18] transition-colors hover:bg-[#FAF6F2] disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {downloading === 'svg' ? 'Exporting…' : 'Download SVG'}
              </button>
            </div>
          </aside>
        </div>
      ) : (
        /* Bulk CSV Generation */
        <div className="space-y-6">
          <section className="rounded-xl border border-[#E5D4C3] bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D4C3] pb-4">
              <div>
                <h2 className="text-base font-black text-[#421E18]">CSV Bulk QR Generator</h2>
                <p className="text-xs text-[#5C4943]">
                  Upload a CSV file or paste rows to download branded QR codes in bulk.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#AB4531] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#421E18]">
                  <Upload className="h-3.5 w-3.5" />
                  Upload CSV
                  <input
                    type="file"
                    accept=".csv,text/csv,text/plain"
                    onChange={handleCsvUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCsvText(SAMPLE_CSV);
                    setHasHeader(true);
                    setLabelCol(0);
                    setValueCol(1);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D4C3] bg-white px-3 py-2 text-xs font-bold text-[#421E18] hover:bg-[#FAF6F2] cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Sample CSV
                </button>
                <button
                  type="button"
                  onClick={() => setCsvText('')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D4C3] bg-white px-3 py-2 text-xs font-bold text-[#5C4943] hover:bg-[#FAF6F2] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <textarea
                rows={5}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={`label,value\nUTR Ref,UTR123456789`}
                className="w-full rounded-lg border border-[#E5D4C3] bg-[#FAF6F2] p-3 font-mono text-xs text-[#421E18] focus:border-[#AB4531] focus:bg-white focus:outline-none"
              />

              <div className="space-y-3 rounded-lg border border-[#E5D4C3] bg-[#FAF6F2] p-4">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#421E18] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasHeader}
                    onChange={(e) => setHasHeader(e.target.checked)}
                    className="accent-[#AB4531]"
                  />
                  First row is header
                </label>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#5C4943]">
                    QR Value Column
                  </label>
                  <select
                    value={effectiveValueCol}
                    onChange={(e) => setValueCol(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#E5D4C3] bg-white px-3 py-2 text-xs font-bold text-[#421E18]"
                  >
                    {headers.map((h, idx) => (
                      <option key={idx} value={idx}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#5C4943]">
                    Label Column
                  </label>
                  <select
                    value={effectiveLabelCol}
                    onChange={(e) => setLabelCol(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#E5D4C3] bg-white px-3 py-2 text-xs font-bold text-[#421E18]"
                  >
                    <option value={-1}>Auto-number</option>
                    {headers.map((h, idx) => (
                      <option key={idx} value={idx}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[#E5D4C3] pt-4">
              <button
                type="button"
                disabled={validBulkRows.length === 0 || zipProgress !== null}
                onClick={() => handleBulkZip('png')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#421E18] px-4 py-2 text-xs font-bold text-white hover:bg-[#AB4531] disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {zipProgress?.format === 'png'
                  ? `Zipping PNG (${zipProgress.done}/${zipProgress.total})…`
                  : `Download All PNGs (.zip)`}
              </button>
              <button
                type="button"
                disabled={validBulkRows.length === 0 || zipProgress !== null}
                onClick={() => handleBulkZip('svg')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#421E18] bg-white px-4 py-2 text-xs font-bold text-[#421E18] hover:bg-[#FAF6F2] disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {zipProgress?.format === 'svg'
                  ? `Zipping SVG (${zipProgress.done}/${zipProgress.total})…`
                  : `Download All SVGs (.zip)`}
              </button>
              <span className="font-mono text-xs tabular-nums text-[#5C4943]">
                {validBulkRows.length} items ready
              </span>
            </div>
          </section>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {validBulkRows.map((row) => {
              const rowUrl = buildPublicQrUrl(row.value, 'auto');
              return (
                <article
                  key={row.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E5D4C3] bg-white p-4"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-black text-[#421E18]">{row.label}</h3>
                      <a
                        href={rowUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#AB4531] hover:text-[#421E18] shrink-0"
                      >
                        Public QR
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    <QRDisplay value={row.value} config={config} displaySize={190} framed={true} />

                    <p className="mt-3 rounded-md bg-[#FAF6F2] px-2.5 py-1.5 font-mono text-xs text-[#421E18] break-all">
                      {row.value}
                    </p>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#E5D4C3] pt-3">
                    <button
                      type="button"
                      onClick={async () => {
                        const blob = await generateQrBlob(row.value, config, 'png');
                        triggerBlobDownload(blob, `${sanitizeFilename(row.value)}.png`);
                      }}
                      className="rounded-md bg-[#AB4531] py-1.5 text-xs font-bold text-white hover:bg-[#421E18] cursor-pointer"
                    >
                      PNG
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const blob = await generateQrBlob(row.value, config, 'svg');
                        triggerBlobDownload(blob, `${sanitizeFilename(row.value)}.svg`);
                      }}
                      className="rounded-md border border-[#E5D4C3] bg-white py-1.5 text-xs font-bold text-[#421E18] hover:bg-[#FAF6F2] cursor-pointer"
                    >
                      SVG
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Keep reference to BRANDING_CONFIG defaults clear */}
      <span className="sr-only">{BRANDING_CONFIG.brandName}</span>
    </div>
  );
}
