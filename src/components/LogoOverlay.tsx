import { ChangeEvent } from 'react';
import { RotateCcw, Upload } from 'lucide-react';
import { BrandingConfig } from '../config/branding';

interface LogoOverlayProps {
  config: BrandingConfig;
  onUpdateLogo: (customLogoDataUrl: string | null) => void;
  onUpdateSize: (logoSize: number) => void;
}

export function LogoOverlay({
  config,
  onUpdateLogo,
  onUpdateSize,
}: LogoOverlayProps) {
  const activeLogoSrc = config.customLogoDataUrl || config.logoPath;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateLogo(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-3 rounded-lg border border-[#E5D4C3] bg-[#FAF6F2] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#421E18]">Centre Brand Logo</span>
        <div className="flex items-center gap-2">
          {config.customLogoDataUrl && (
            <button
              type="button"
              onClick={() => onUpdateLogo(null)}
              className="inline-flex items-center gap-1 rounded-md border border-[#E5D4C3] bg-white px-2.5 py-1 text-xs font-bold text-[#5C4943] hover:text-[#421E18] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Use Default
            </button>
          )}
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#AB4531] px-3 py-1 text-xs font-bold text-white transition-colors hover:bg-[#421E18]">
            <Upload className="h-3 w-3" />
            Upload Logo
            <input
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-md border border-[#E5D4C3] bg-white p-1.5">
          <img
            src={activeLogoSrc}
            alt={config.brandName}
            referrerPolicy="no-referrer"
            className="max-h-full max-w-full object-contain"
          />
        </div>

        <div className="flex-1">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-bold text-[#5C4943]">Center Logo Scale</span>
            <span className="font-mono tabular-nums text-[#421E18]">
              {Math.round(config.logoSize * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.22}
            max={0.44}
            step={0.02}
            value={config.logoSize}
            onChange={(e) => onUpdateSize(parseFloat(e.target.value))}
            className="w-full accent-[#AB4531]"
          />
        </div>
      </div>
    </div>
  );
}
