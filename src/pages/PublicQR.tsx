import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { Download } from 'lucide-react';
import { getActiveBranding } from '../config/branding';
import { QRDisplay } from '../components/QRDisplay';
import { generateQrBlob, sanitizeFilename, triggerBlobDownload } from '../utils/qrGenerator';
import { parseQrRoute } from '../utils/urlParser';

export function PublicQR() {
  const location = useLocation();
  const config = useMemo(() => getActiveBranding(), []);

  const parsed = useMemo(
    () => parseQrRoute(location.pathname, location.search, location.hash),
    [location.pathname, location.search, location.hash]
  );

  // Download buttons are strictly hidden unless explicitly enabled via ?download=1
  const showOptionalDownload = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const flag = params.get('download');
    return flag === '1' || flag === 'true';
  }, [location.search]);

  if (parsed.error || !parsed.value) {
    return (
      <main className="flex min-h-screen w-full items-center justify-center bg-white p-6">
        <p className="text-center text-sm font-medium text-[#421E18]">
          {parsed.error || 'Invalid or missing QR identifier.'}
        </p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-white p-4">
      <QRDisplay
        value={parsed.value}
        config={config}
        displaySize={340}
        framed={false}
      />

      {showOptionalDownload && (
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={async () => {
              const blob = await generateQrBlob(parsed.value, config, 'png');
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
              const blob = await generateQrBlob(parsed.value, config, 'svg');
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
