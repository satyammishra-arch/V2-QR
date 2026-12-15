import { useEffect, useRef, useState } from 'react';
import QRCodeStyling from 'qr-code-styling';
import { BrandingConfig } from '../config/branding';
import { buildStyledQrOptions } from '../utils/qrGenerator';

interface QRDisplayProps {
  value: string;
  config: BrandingConfig;
  displaySize?: number;
}

export function QRDisplay({
  value,
  config,
  displaySize = 340,
}: QRDisplayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function renderQr() {
      const container = containerRef.current;
      if (!container || !value) return;

      setError(null);
      try {
        const renderPixels = displaySize * 2;
        const options = await buildStyledQrOptions(value, config, renderPixels, 'canvas');
        if (cancelled) return;

        const qr = new QRCodeStyling(options);
        container.innerHTML = '';
        qr.append(container);

        requestAnimationFrame(() => {
          if (cancelled) return;
          const canvas = container.querySelector('canvas');
          if (canvas) {
            canvas.style.width = '100%';
            canvas.style.height = 'auto';
            canvas.style.display = 'block';
            canvas.style.maxWidth = `${displaySize}px`;
            canvas.style.margin = '0 auto';
          }
        });
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to generate QR code.');
      }
    }

    renderQr();

    return () => {
      cancelled = true;
    };
  }, [value, config, displaySize]);

  if (error) {
    return <p className="text-center text-sm text-[#AB4531]">{error}</p>;
  }

  return (
    <div
      ref={containerRef}
      style={{ maxWidth: `${displaySize}px`, width: '100%' }}
      aria-label={`QR code for ${value}`}
    />
  );
}
