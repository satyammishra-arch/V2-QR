import { useEffect, useState } from 'react';
import { BrandingConfig } from '../config/branding';
import { generateQrPngDataUrl } from '../utils/qrGenerator';

interface QRDisplayProps {
  value: string;
  config: BrandingConfig;
  label?: string;
}

export function QRDisplay({
  value,
  config,
  label,
}: QRDisplayProps) {
  const [pngDataUrl, setPngDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function renderQr() {
      if (!value) return;

      setError(null);
      try {
        const dataUrl = await generateQrPngDataUrl(value, config, label);
        if (cancelled) return;
        setPngDataUrl(dataUrl);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to generate QR code.');
      }
    }

    renderQr();

    return () => {
      cancelled = true;
    };
  }, [value, config, label]);

  if (error) {
    return <p className="text-center text-sm text-[#AB4531]">{error}</p>;
  }

  if (!pngDataUrl) {
    return (
      <div
        className="aspect-square w-full max-w-[340px] bg-white"
        aria-busy="true"
        aria-label={`Generating QR code for ${value}`}
      />
    );
  }

  const trimmedLabel = label?.trim();
  const altText = trimmedLabel
    ? `QR code for ${value} — ${trimmedLabel}`
    : `QR code for ${value}`;

  return (
    <img
      src={pngDataUrl}
      alt={altText}
      className="block h-auto w-full max-w-[340px]"
    />
  );
}
