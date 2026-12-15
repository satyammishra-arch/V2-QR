import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { QRGenerator } from '../components/QRGenerator';
import { BrandingConfig, getActiveBranding } from '../config/branding';
import { buildPublicQrUrl } from '../utils/urlParser';

export function Generator() {
  const [config, setConfig] = useState<BrandingConfig>(getActiveBranding);

  const samplePublicUrl = buildPublicQrUrl('IITKDF20261234', 'auto');

  return (
    <div className="min-h-screen bg-[#FAF6F2] text-[#421E18] flex flex-col">
      <header className="border-b border-[#E5D4C3] bg-white">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-4 sm:px-6">
          <span className="text-lg font-black tracking-tight text-[#421E18] whitespace-nowrap shrink-0">
            SmartQR
          </span>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-bold text-[#5C4943]">
            <span className="border-b-2 border-[#AB4531] py-1 text-[#421E18] whitespace-nowrap shrink-0">
              Admin Generator
            </span>
          </nav>

          <a
            href={samplePublicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-[#AB4531] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#421E18] whitespace-nowrap shrink-0"
          >
            Sample Public QR
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-7 sm:px-6 sm:py-9">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-[#E5D4C3] pb-5">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-[#421E18] sm:text-3xl">
              Admin QR Code Generator
            </h1>
            <p className="mt-1 text-sm text-[#5C4943]">
              Generate branded QR codes, export PNG/SVG, or copy direct{' '}
              <code className="rounded bg-[#FCE2C5]/60 px-1.5 py-0.5 font-mono text-xs font-semibold text-[#421E18]">
                /qr/ID
              </code>{' '}
              public links.
            </p>
          </div>

          <img
            src={config.customLogoDataUrl || config.logoPath}
            alt={config.brandName}
            referrerPolicy="no-referrer"
            className="h-11 w-auto rounded-lg border border-[#E5D4C3] bg-white px-3 py-1.5 object-contain"
          />
        </div>

        <QRGenerator config={config} onConfigChange={setConfig} />
      </main>
    </div>
  );
}
