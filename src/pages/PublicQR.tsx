import { FormEvent, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download, FileCode2, FolderArchive } from 'lucide-react';
import { BRANDING_CONFIG } from '../config/branding';
import { QRDisplay } from '../components/QRDisplay';
import { generateQrBlob, sanitizeFilename, triggerBlobDownload } from '../utils/qrGenerator';
import { buildPublicQrUrl, parseQrRoute } from '../utils/urlParser';

const ALLOW_CODE_EXPORT =
  import.meta.env.VITE_HIDE_EXPORT !== 'true' &&
  (typeof window === 'undefined' ||
    !window.location.hostname.toLowerCase().endsWith('.github.io'));

export function PublicQR() {
  const location = useLocation();
  const navigate = useNavigate();
  const [quickInput, setQuickInput] = useState('');
  const [quickName, setQuickName] = useState('');
  const [exportBasePath, setExportBasePath] = useState('/');
  const [exportDefaultName, setExportDefaultName] = useState(BRANDING_CONFIG.defaultName);
  const [exporting, setExporting] = useState<string | null>(null);

  const parsed = useMemo(
    () => parseQrRoute(location.pathname, location.search, location.hash),
    [location.pathname, location.search, location.hash]
  );

  // Download buttons remain hidden unless explicitly requested via ?download=1
  const showOptionalDownload = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const flag = params.get('download');
    return flag === '1' || flag === 'true';
  }, [location.search]);

  const handleOpenQr = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed) return;
    const url = new URL(
      buildPublicQrUrl(trimmed, 'auto', undefined, undefined, quickName),
      window.location.origin
    );
    navigate(`${url.pathname}${url.search}${url.hash}`);
  };

  const handleExport = async (
    kind: 'merged' | 'zip' | 'html' | 'js' | 'css'
  ) => {
    if (!ALLOW_CODE_EXPORT) return;
    setExporting(kind);
    try {
      const {
        buildStaticExportBundle,
        downloadIndividualFile,
        downloadMergedSingleFile,
        downloadThreeFilesZip,
      } = await import('../utils/staticExporter');
      const bundle = await buildStaticExportBundle(
        BRANDING_CONFIG,
        exportBasePath,
        exportDefaultName
      );
      if (kind === 'merged') {
        downloadMergedSingleFile(bundle);
      } else if (kind === 'zip') {
        await downloadThreeFilesZip(bundle);
      } else if (kind === 'html') {
        downloadIndividualFile(bundle.html, 'index.html', 'text/html;charset=utf-8');
      } else if (kind === 'js') {
        downloadIndividualFile(bundle.js, 'app.js', 'application/javascript;charset=utf-8');
      } else if (kind === 'css') {
        downloadIndividualFile(bundle.css, 'style.css', 'text/css;charset=utf-8');
      }
    } finally {
      setExporting(null);
    }
  };

  // Root or missing-ID screen: minimal quick-open + static server code export
  if (!parsed.isViewerRoute || parsed.error || !parsed.value) {
    return (
      <main className="flex min-h-screen w-full items-center justify-center bg-white p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-3">
            <p className="font-mono text-xs text-[#5C4943]">
              {parsed.error || 'Append /qr/YOUR_ID?name=FORM_NAME to the URL'}
            </p>
            <form onSubmit={handleOpenQr} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  placeholder="IITKDF20261234"
                  className="flex-1 rounded-lg border border-[#E5D4C3] px-3 py-2 font-mono text-sm text-[#421E18] focus:border-[#AB4531] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#421E18] px-4 py-2 text-xs font-bold text-white hover:bg-[#AB4531] cursor-pointer whitespace-nowrap"
                >
                  Open
                </button>
              </div>
              <input
                type="text"
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="Form / Display Name (optional)"
                className="w-full rounded-lg border border-[#E5D4C3] px-3 py-1.5 text-xs text-[#421E18] focus:border-[#AB4531] focus:outline-none"
              />
            </form>
          </div>

          {ALLOW_CODE_EXPORT && (
            <section className="rounded-xl border border-[#E5D4C3] bg-[#FAF6F2] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#421E18]">
                Export Code for Your Own Server
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="export-base-path"
                  className="mb-1 block text-[11px] font-bold text-[#5C4943]"
                >
                  Server Base Path (<code className="font-mono">/</code> for root)
                </label>
                <input
                  id="export-base-path"
                  type="text"
                  value={exportBasePath}
                  onChange={(e) => setExportBasePath(e.target.value)}
                  placeholder="/"
                  className="w-full rounded-md border border-[#E5D4C3] bg-white px-2.5 py-1.5 font-mono text-xs text-[#421E18] focus:border-[#AB4531] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="export-default-name"
                  className="mb-1 block text-[11px] font-bold text-[#5C4943]"
                >
                  Default Form Name (optional)
                </label>
                <input
                  id="export-default-name"
                  type="text"
                  value={exportDefaultName}
                  onChange={(e) => setExportDefaultName(e.target.value)}
                  placeholder="e.g. Alumni Survey Form"
                  className="w-full rounded-md border border-[#E5D4C3] bg-white px-2.5 py-1.5 text-xs text-[#421E18] focus:border-[#AB4531] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => handleExport('merged')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#AB4531] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#421E18] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                {exporting === 'merged' ? 'Building…' : 'Single Merged HTML'}
              </button>

              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => handleExport('zip')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#421E18] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#AB4531] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <FolderArchive className="h-3.5 w-3.5 shrink-0" />
                {exporting === 'zip' ? 'Zipping…' : '3 Files Bundle (.zip)'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#E5D4C3] pt-2.5">
              <span className="text-[11px] font-bold text-[#5C4943]">
                Or download individually:
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => handleExport('html')}
                  className="rounded border border-[#E5D4C3] bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-[#421E18] hover:border-[#AB4531] cursor-pointer"
                >
                  index.html
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => handleExport('js')}
                  className="rounded border border-[#E5D4C3] bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-[#421E18] hover:border-[#AB4531] cursor-pointer"
                >
                  app.js
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => handleExport('css')}
                  className="rounded border border-[#E5D4C3] bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-[#421E18] hover:border-[#AB4531] cursor-pointer"
                >
                  style.css
                </button>
              </div>
            </div>
          </section>
          )}
        </div>
      </main>
    );
  }

  // Pure Public QR View (/qr/:id or /qr?data=...) - QR + optional form name only
  const displayName = (parsed.name ?? BRANDING_CONFIG.defaultName).trim();

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-white p-4">
      <QRDisplay value={parsed.value} config={BRANDING_CONFIG} displaySize={340} />

      {displayName && (
        <p className="mt-3 max-w-[340px] break-words text-center text-base font-bold text-[#421E18]">
          {displayName}
        </p>
      )}

      {showOptionalDownload && (
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={async () => {
              const blob = await generateQrBlob(parsed.value, BRANDING_CONFIG, 'png');
              triggerBlobDownload(blob, `${sanitizeFilename(parsed.value)}.png`);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#421E18] px-4 py-2 text-xs font-bold text-white hover:bg-[#AB4531] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            PNG
          </button>
          <button
            type="button"
            onClick={async () => {
              const blob = await generateQrBlob(parsed.value, BRANDING_CONFIG, 'svg');
              triggerBlobDownload(blob, `${sanitizeFilename(parsed.value)}.svg`);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#421E18] bg-white px-4 py-2 text-xs font-bold text-[#421E18] hover:bg-[#FAF6F2] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            SVG
          </button>
        </div>
      )}
    </main>
  );
}
