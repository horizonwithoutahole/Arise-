import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { AnimatedModalShell, IconActionButton, TactileButton } from './MotionPrimitives';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <TactileButton
        onClick={install}
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-2 min-h-[44px] sm:min-h-[40px] text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span>{compact ? 'Install' : 'Install App'}</span>
      </TactileButton>
    );
  }

  if (isIOS) {
    return (
      <>
        <TactileButton
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-2 min-h-[44px] sm:min-h-[40px] text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Install iOS</span>
        </TactileButton>

        <AnimatedModalShell
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          maxWidthClass="max-w-sm"
          ariaLabel="Install on iPhone or iPad"
        >
          <div className="w-full max-h-[90dvh] overflow-y-auto overscroll-contain system-panel-active rounded-t-3xl md:rounded-2xl p-6 pb-safe-sheet space-y-4">
            <div className="md:hidden w-10 h-1 rounded-full bg-slate-700/80 mx-auto -mt-2 mb-1" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-100">Install on iPhone or iPad</h3>
              <IconActionButton
                kick="spin"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[44px] min-h-[44px] rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/50"
              >
                <X className="w-5 h-5" />
              </IconActionButton>
            </div>
            <ol className="space-y-2.5 text-sm text-slate-300 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-sky-400 font-semibold">1.</span>
                <span>
                  Tap the <strong className="text-slate-100 inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 inline" /></strong> button in the Safari toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-sky-400 font-semibold">2.</span>
                <span>Scroll down and select <strong className="text-slate-100">Add to Home Screen</strong>.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-sky-400 font-semibold">3.</span>
                <span>Launch <strong className="text-slate-100">Arise</strong> from your home screen for standalone mode and push alerts.</span>
              </li>
            </ol>
            <TactileButton
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-sky-500 text-slate-950 font-semibold text-sm hover:bg-sky-400 transition-colors cursor-pointer"
            >
              Got It
            </TactileButton>
          </div>
        </AnimatedModalShell>
      </>
    );
  }

  return null;
};
