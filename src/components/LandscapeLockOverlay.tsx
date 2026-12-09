import React from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import { unlockAudio } from '../audio/soundEngine';

export const LandscapeLockOverlay: React.FC = () => {
  const handleForceLandscape = async () => {
    unlockAudio();
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked on some iOS Safari or iframe contexts
    }
    try {
      const orient = screen.orientation as unknown as {
        lock?: (orientation: 'landscape' | 'landscape-primary') => Promise<void>;
      };
      if (orient && typeof orient.lock === 'function') {
        await orient.lock('landscape').catch(() => {});
      }
    } catch {
      // Orientation lock unsupported on iOS Safari; user can rotate device physically
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9998] flex flex-col items-center justify-center bg-[#090d16]/98 px-6 text-center text-slate-100 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="landscape-lock-title"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-5 rounded-2xl border-2 border-cyan-500/60 bg-slate-900/90 p-6 shadow-[0_0_40px_rgba(6,182,212,0.2)]">
        {/* Animated Portrait -> Landscape Phone Icon */}
        <div className="flex h-24 w-24 items-center justify-center rounded-2xl border border-cyan-400/40 bg-slate-950/90 shadow-inner">
          <Smartphone className="h-14 w-14 text-cyan-300 animate-phone-rotate" />
        </div>

        <div className="space-y-2">
          <h2
            id="landscape-lock-title"
            className="font-display text-lg font-bold tracking-wider text-cyan-300"
          >
            MODE LANDSCAPE DIPERLUKAN
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Putar perangkat Anda ke posisi mendatar agar seluruh area laboratorium dan kontrol terlihat sempurna.
          </p>
        </div>

        <button
          type="button"
          onClick={handleForceLandscape}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-300/80 bg-cyan-500 hover:bg-cyan-400 px-4 py-3 font-display text-xs sm:text-sm font-bold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.35)] transition-all active:scale-95"
        >
          <Maximize2 className="h-4 w-4 shrink-0" />
          <span>AKTIFKAN LAYAR PENUH &amp; PUTAR OTOMATIS</span>
        </button>
      </div>
    </div>
  );
};
