import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'footer';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const buttonClass =
    variant === 'footer'
      ? 'inline-flex items-center gap-2 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded transition-colors cursor-pointer whitespace-nowrap'
      : 'inline-flex items-center gap-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1.5 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClass}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === 'footer' ? 'Install UGASHOPA App' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowIOSGuide(true)} className={buttonClass}>
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{variant === 'footer' ? 'Install UGASHOPA App' : 'Install'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Install UGASHOPA App"
              className="w-full max-w-sm rounded-lg bg-white p-5 shadow-2xl text-[#282828]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/app-icon.png"
                    alt="UGASHOPA app icon"
                    className="w-12 h-12 rounded-xl object-contain shrink-0"
                  />
                  <div>
                    <h3 className="font-display text-base font-bold">Install UGASHOPA</h3>
                    <p className="text-xs text-[#75757A]">Add to your iPhone or iPad</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1 rounded hover:bg-[#F1F1F2] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-xs text-[#55555A] leading-relaxed">
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[#DC2626]">1.</span>
                  <span>
                    Tap the <strong className="text-[#282828] inline-flex items-center gap-1"><Share className="w-3 h-3" /> Share</strong> button in Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[#DC2626]">2.</span>
                  <span>Scroll down and tap <strong className="text-[#282828]">Add to Home Screen</strong>.</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[#DC2626]">3.</span>
                  <span>Tap <strong className="text-[#282828]">Add</strong> to place UGASHOPA on your home screen.</span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full h-9 rounded bg-[#282828] hover:bg-black text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
