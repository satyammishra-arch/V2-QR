import { useEffect, useRef, useState } from 'react';
import QRCodeStyling from 'qr-code-styling';
import { BrandingConfig } from '../config/branding';
import { buildStyledQrOptions, verifyQrCanvasScannable } from '../utils/qrGenerator';

interface QRDisplayProps {
  value: string;
  config: BrandingConfig;
  displaySize?: number;
  framed?: boolean;
  onScanResult?: (result: { scannable: boolean; decodedText: string | null }) => void;
}

export function QRDisplay({
  value,
  config,
  displaySize = 320,
  framed = true,
  onScanResult,
}: QRDisplayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function renderQr() {
      const container = containerRef.current;
      if (!container) return;

      if (!value) {
        container.innerHTML = '';
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        // Render at 2x resolution onto canvas so rounded modules are sharp with zero SVG subpixel seams
        const renderPixels = displaySize * 2;
        const options = await buildStyledQrOptions(
          value,
          config,
          renderPixels,
          'canvas',
          true
        );

        if (cancelled) return;

        const qr = new QRCodeStyling(options);
        container.innerHTML = '';
        qr.append(container);

        // Wait a frame for canvas draw + logo image composition, then style and verify scannability
        requestAnimationFrame(() => {
          setTimeout(() => {
            if (cancelled) return;
            const canvas = container.querySelector('canvas');
            if (canvas) {
              canvas.style.width = '100%';
              canvas.style.height = 'auto';
              canvas.style.display = 'block';
              canvas.style.maxWidth = `${displaySize}px`;
              canvas.style.margin = '0 auto';

              if (onScanResult) {
                try {
                  const check = verifyQrCanvasScannable(canvas, value);
                  onScanResult(check);
                } catch {
                  // Ignore canvas readback failures if any
                }
              }
            }
            setLoading(false);
          }, 60);
        });
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to generate QR code.');
        setLoading(false);
      }
    }

    renderQr();

    return () => {
      cancelled = true;
    };
  }, [value, config, displaySize]);

  if (error) {
    return (
      <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-[#E5D4C3] bg-white p-6 text-center">
        <p className="text-sm font-bold text-[#AB4531]">Unable to encode value</p>
        <p className="mt-1 text-xs text-[#5C4943]">{error}</p>
      </div>
    );
  }

  return (
    <div
      className={
        framed
          ? 'relative mx-auto flex items-center justify-center rounded-xl border border-[#E5D4C3] p-4'
          : 'relative flex items-center justify-center'
      }
      style={{
        backgroundColor: config.backgroundColor || '#FFFFFF',
        maxWidth: framed ? `${displaySize + 32}px` : `${displaySize}px`,
        width: '100%',
      }}
    >
      {loading && framed && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-white/60">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#E5D4C3] border-t-[#AB4531]" />
        </div>
      )}
      <div
        ref={containerRef}
        className="w-full"
        aria-label={value ? `Branded QR code for ${value}` : 'QR code'}
      />
    </div>
  );
}
