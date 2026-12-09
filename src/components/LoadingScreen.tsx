import React, { useEffect, useState } from 'react';
import { Cpu, Zap } from 'lucide-react';
import { AssetPreloadProgress, gameAssets } from '../game/assets';

interface LoadingScreenProps {
  onAssetsReady?: () => void;
  onReady: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onAssetsReady, onReady }) => {
  const [progress, setProgress] = useState<AssetPreloadProgress>({
    percent: 0,
    loadedCount: 0,
    totalCount: 4,
    statusText: 'Menginisialisasi sistem reaktor...',
  });
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    let mounted = true;
    let fadeTimer = 0;
    let doneTimer = 0;

    const unsub = gameAssets.subscribeProgress((p) => {
      if (mounted) setProgress(p);
    });

    gameAssets.loadAll().then(() => {
      if (!mounted) return;
      onAssetsReady?.();
      setProgress({
        percent: 100,
        loadedCount: 4,
        totalCount: 4,
        statusText: 'Semua aset laboratorium siap!',
      });
      // Brief pause at 100%, then 300ms fade-out transition
      fadeTimer = window.setTimeout(() => {
        if (!mounted) return;
        setFadingOut(true);
        doneTimer = window.setTimeout(() => {
          if (mounted) onReady();
        }, 300);
      }, 150);
    });

    return () => {
      mounted = false;
      unsub();
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onAssetsReady, onReady]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#090d16] px-6 text-slate-100 transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="status"
      aria-live="polite"
    >
      {/* Subtle sci-fi background radial glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.12)_0%,rgba(9,13,22,0)_60%)]" />

      <div className="relative flex w-full max-w-md flex-col items-center gap-6 rounded-2xl border border-cyan-500/40 bg-slate-900/75 p-7 sm:p-9 shadow-[0_0_50px_rgba(6,182,212,0.18)] backdrop-blur-md">
        {/* Pulsing Reactor Electronics Icon */}
        <div className="relative flex h-20 w-20 items-center justify-center">
          <div className="absolute inset-0 rounded-2xl border-2 border-cyan-400/50 bg-cyan-500/10 animate-ping" />
          <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-cyan-400 bg-slate-950/90 shadow-[0_0_24px_rgba(34,211,238,0.45)]">
            <Cpu className="h-10 w-10 text-cyan-400 animate-pulse" />
            <Zap className="absolute -right-2 -top-2 h-6 w-6 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)] animate-bounce" />
          </div>
        </div>

        {/* Title & Status */}
        <div className="text-center space-y-1.5">
          <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-400/90">
            Electro-Sabotage: Crisis in the Reactor
          </div>
          <h1 className="font-display text-sm sm:text-base font-bold tracking-wider text-white">
            MEMUAT SISTEM LABORATORIUM &amp; ASET...
          </h1>
          <p className="text-xs text-slate-400 min-h-[16px]">{progress.statusText}</p>
        </div>

        {/* Neon Cyan Progress Bar */}
        <div className="w-full space-y-2">
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span className="text-slate-400">
              Aset ({progress.loadedCount}/{progress.totalCount})
            </span>
            <span className="font-bold text-cyan-300">{progress.percent}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full border border-cyan-500/40 bg-slate-950 p-0.5 shadow-inner">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-sky-400 to-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.85)] transition-all duration-200 ease-out"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
