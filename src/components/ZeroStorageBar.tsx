import {useEffect, useState} from 'react';
import {EyeOff, ShieldCheck, Trash2} from 'lucide-react';
import {
  isExportBrandingAllowedToHide,
  isExportBrandingHidden,
  setHideExportBrandingPreference,
  subscribeExportBranding,
} from '../utils/crestBrand';

interface ZeroStorageBarProps {
  autoClearOnDownload: boolean;
  onToggleAutoClear: (next: boolean) => void;
  onClearNow: () => void;
  hasData?: boolean;
  clearLabel?: string;
}

export function ZeroStorageBar({
  autoClearOnDownload,
  onToggleAutoClear,
  onClearNow,
  hasData = true,
  clearLabel = 'مسح النتائج وإفراغ المساحة الآن',
}: ZeroStorageBarProps) {
  const [canHideBranding, setCanHideBranding] = useState<boolean>(() =>
    isExportBrandingAllowedToHide()
  );
  const [hideBranding, setHideBranding] = useState<boolean>(() =>
    isExportBrandingHidden()
  );

  useEffect(() => {
    const sync = () => {
      setCanHideBranding(isExportBrandingAllowedToHide());
      setHideBranding(isExportBrandingHidden());
    };
    sync();
    return subscribeExportBranding(sync);
  }, []);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] px-4 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#2E6B3E] dark:text-[#6EE7B7]">
          <ShieldCheck className="h-4 w-4" />
          <span>حفظ صفري (لا يستهلك أي مساحة تخزين)</span>
        </span>

        <label className="inline-flex items-center gap-2 cursor-pointer text-[#5C4B24] dark:text-[#D4C59A]">
          <input
            type="checkbox"
            checked={autoClearOnDownload}
            onChange={(e) => onToggleAutoClear(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#2E6B3E]"
          />
          <span>حذف المحتوى تلقائياً بعد التنزيل</span>
        </label>

        {canHideBranding && (
          <label className="inline-flex items-center gap-2 cursor-pointer rounded-md border border-[#D9A74A]/60 bg-[#FCF8E8] dark:bg-[#0F172A] px-2.5 py-1 font-semibold text-[#7D5A0E] dark:text-[#FBBF24]">
            <input
              type="checkbox"
              checked={hideBranding}
              onChange={(e) => setHideExportBrandingPreference(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#9E7316]"
            />
            <EyeOff className="h-3.5 w-3.5" />
            <span>إزالة شعار الموقع عند التنزيل</span>
          </label>
        )}
      </div>

      {hasData && (
        <button
          type="button"
          onClick={onClearNow}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5B7B1] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/40 px-3 py-1.5 font-semibold text-[#991B1B] dark:text-[#FCA5A5] hover:opacity-90 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{clearLabel}</span>
        </button>
      )}
    </div>
  );
}

