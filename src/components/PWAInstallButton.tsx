import {useState} from 'react';
import {Download, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({compact = false}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="تثبيت التطبيق على جهازك"
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9A74A] bg-[#9E7316] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#825D10] cursor-pointer whitespace-nowrap"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="تثبيت على آيفون أو آيباد"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9A74A] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-1.5 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer whitespace-nowrap"
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>تثبيت على iPhone</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-md rounded-2xl border border-[#D9A74A] bg-[#FFFDF6] dark:bg-[#1E190E] p-6 shadow-2xl space-y-4 text-right">
              <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
                <h3 className="font-display text-lg font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  تشغيل وتثبيت EHA على آيفون وآيباد
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="إغلاق"
                  className="rounded-lg p-1 text-[#6B5A32] hover:bg-[#F7F0D4] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <ol className="space-y-3 text-xs sm:text-sm leading-relaxed text-[#241C0B] dark:text-[#FAF3DC]">
                <li className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-3">
                  <strong>١.</strong> افتح رابط الموقع المنشور مباشرةً في متصفح{' '}
                  <strong>Safari</strong> (وليس من داخل صفحة المعاينة).
                </li>
                <li className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-3 flex items-center gap-2">
                  <span>
                    <strong>٢.</strong> اضغط على زر <strong>المشاركة</strong>{' '}
                    (<Share className="inline h-3.5 w-3.5 text-[#9E7316]" />) في شريط Safari بالأسفل.
                  </span>
                </li>
                <li className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-3">
                  <strong>٣.</strong> اختر{' '}
                  <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>{' '}
                  ثم اضغط <strong>إضافة</strong> ليفتح كتطبيق مستقل دائماً.
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-xl bg-[#9E7316] hover:bg-[#825D10] py-2.5 text-sm font-bold text-white cursor-pointer"
              >
                فهمت، إغلاق
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
