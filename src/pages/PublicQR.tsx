import { FormEvent, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import { BRANDING_CONFIG } from '../config/branding';
import { QRDisplay } from '../components/QRDisplay';
import { generateQrBlob, sanitizeFilename, triggerBlobDownload } from '../utils/qrGenerator';
import { buildPublicQrUrl, parseQrRoute } from '../utils/urlParser';

export function PublicQR() {
  const location = useLocation();
  const navigate = useNavigate();
  const [quickInput, setQuickInput] = useState('');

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
    const url = new URL(buildPublicQrUrl(trimmed, 'auto'), window.location.origin);
    navigate(`${url.pathname}${url.search}${url.hash}`);
  };

  if (!parsed.isViewerRoute || parsed.error || !parsed.value) {
    return (
      <main className="flex min-h-screen w-full items-center justify-center bg-white p-6">
        <div className="w-full max-w-sm text-center space-y-4">
          <p className="font-mono text-xs text-[#5C4943]">
            {parsed.error || 'Append /qr/YOUR_ID to the URL'}
          </p>
          <form onSubmit={handleOpenQr} className="flex gap-2">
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
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-white p-4">
      <QRDisplay value={parsed.value} config={BRANDING_CONFIG} displaySize={340} />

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
