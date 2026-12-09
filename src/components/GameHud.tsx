import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Pause,
  ShieldAlert,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { unlockAudio } from '../audio/soundEngine';
import { PlayerState, RoomSnapshot, StationId, StationState } from '../game/types';

interface GameHudProps {
  snapshot: RoomSnapshot;
  localPlayer: PlayerState;
  muted: boolean;
  isFullscreen: boolean;
  compactMobile: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onOpenPause: () => void;
  onRequestExit: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  snapshot,
  localPlayer,
  muted,
  isFullscreen,
  compactMobile,
  onToggleMute,
  onToggleFullscreen,
  onOpenPause,
  onRequestExit,
}) => {
  const stability = Math.round(snapshot.stability);
  const mins = Math.floor(snapshot.timeRemaining / 60);
  const secs = Math.floor(snapshot.timeRemaining % 60);
  const timerStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const stabilityTone =
    stability >= 70
      ? { bar: 'bg-emerald-500', text: 'text-emerald-300', label: 'STABIL' }
      : stability >= 35
      ? { bar: 'bg-amber-500', text: 'text-amber-300', label: 'WASPADA' }
      : { bar: 'bg-rose-500', text: 'text-rose-300', label: 'KRITIS' };

  const stations = (['1', '2', '3', '4', '5', '6', '7', '8'] as StationId[]).map(
    (id) => snapshot.stations[id]
  );

  const allPlayers = Object.values(snapshot.players);
  const activeCount = allPlayers.filter((p) => !p.ejected).length;
  const totalCount = allPlayers.length;

  const handleMutePress = () => {
    unlockAudio();
    onToggleMute();
  };

  return (
    <div className={`pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col ${compactModePadding(compactMobile)}`}>
      {/* MOBILE COMPACT SINGLE-ROW HUD (height: 36px, text-xs) */}
      {compactMobile ? (
      <div className="pointer-events-auto flex h-9 w-full items-center justify-between gap-1.5 rounded-lg border border-slate-700/90 bg-[#0b1222]/90 px-2 text-xs shadow-lg">
        {/* Stability Bar (Compact) */}
        <div className="flex items-center gap-1.5 min-w-0 flex-1 max-w-[128px]">
          <div className="flex flex-col w-full gap-0.5">
            <div className="flex items-center justify-between leading-none">
              <span className="text-[10px] font-medium text-slate-300">Reaktor</span>
              <span className={`font-mono-tabular text-[11px] font-bold ${stabilityTone.text}`}>
                {stability}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800 border border-slate-700">
              <div
                className={`h-full transition-all duration-300 ${stabilityTone.bar}`}
                style={{ width: `${Math.max(0, Math.min(100, stability))}%` }}
              />
            </div>
          </div>
        </div>

        <div className="h-5 w-px bg-slate-700 shrink-0" />

        {/* Timer */}
        <div
          className={`font-mono-tabular text-xs font-bold shrink-0 ${
            snapshot.timeRemaining <= 30 ? 'text-rose-400' : 'text-slate-100'
          }`}
        >
          {timerStr}
        </div>

        <div className="h-5 w-px bg-slate-700 shrink-0" />

        {/* Player List Count & Role Badge */}
        <div className="flex items-center gap-1 min-w-0 shrink">
          <Users className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          <span className="font-mono-tabular text-xs font-semibold text-slate-200 shrink-0">
            {activeCount}/{totalCount}
          </span>
          <span
            className={`truncate max-w-[56px] text-[11px] font-bold ${
              localPlayer.kidnapped
                ? 'text-fuchsia-300'
                : localPlayer.role === 'SABOTEUR'
                ? 'text-rose-300'
                : 'text-cyan-300'
            }`}
          >
            {localPlayer.role === 'SABOTEUR' ? 'SAB' : 'TEK'}
          </span>
        </div>

        {/* Right Compact Controls: Mute/Unmute Speaker, Fullscreen, Pause, Exit */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleMutePress}
            className="flex h-7 w-7 items-center justify-center rounded border border-slate-700 bg-slate-900/90 text-slate-200 active:scale-95"
            title={muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
            aria-label={muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-cyan-300" />}
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex h-7 w-7 items-center justify-center rounded border border-slate-700 bg-slate-900/90 text-slate-200 active:scale-95"
            title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onOpenPause}
            className="flex h-7 w-7 items-center justify-center rounded border border-slate-700 bg-slate-900/90 text-slate-200 active:scale-95"
            title="Jeda"
          >
            <Pause className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRequestExit}
            className="flex h-7 w-7 items-center justify-center rounded border border-rose-500/60 bg-rose-950/85 text-rose-200 active:scale-95"
            title="Keluar ke Lobi"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      ) : (
      /* DESKTOP FULL HUD */
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Top-Left: Reactor Stability & 8 Station Statuses */}
        <div className="pointer-events-auto flex flex-col gap-1.5 rounded-lg border border-slate-700/90 bg-[#0b1222]/90 px-3.5 py-2.5 shadow-lg min-w-[240px]">
          <div className="flex items-center justify-between gap-4 text-xs">
            <span className="font-semibold text-slate-300">Stabilitas Reaktor</span>
            <span className={`font-mono-tabular font-bold ${stabilityTone.text}`}>
              {stability}% · {stabilityTone.label}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800 border border-slate-700">
            <div
              className={`h-full transition-all duration-300 ${stabilityTone.bar}`}
              style={{ width: `${Math.max(0, Math.min(100, stability))}%` }}
            />
          </div>
          <div className="grid grid-cols-8 gap-1 pt-0.5 text-[10px] font-mono-tabular">
            {stations.map((st: StationState) => (
              <div
                key={st.id}
                title={`${st.code}: ${st.title}`}
                className={`flex items-center justify-center gap-0.5 rounded px-1 py-0.5 border ${
                  st.damaged
                    ? 'border-rose-500/60 bg-rose-950/70 text-rose-300 font-bold'
                    : 'border-emerald-500/30 bg-emerald-950/40 text-emerald-300'
                }`}
              >
                {st.damaged ? (
                  <AlertTriangle className="h-2.5 w-2.5 text-rose-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400 shrink-0" />
                )}
                <span>{st.id}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top-Center: Timer & Room Code */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-slate-700/90 bg-[#0b1222]/90 px-4 py-2 shadow-lg">
          <div className="text-center">
            <div className="text-[10px] font-medium text-slate-400">Sisa Waktu</div>
            <div
              className={`font-mono-tabular text-xl font-bold leading-tight ${
                snapshot.timeRemaining <= 30 ? 'text-rose-400' : 'text-slate-100'
              }`}
            >
              {timerStr}
            </div>
          </div>
          <div className="h-7 w-px bg-slate-700" />
          <div className="text-center">
            <div className="text-[10px] font-medium text-slate-400">Ruangan</div>
            <div className="font-mono-tabular text-sm font-bold text-cyan-300">
              {snapshot.roomCode}
            </div>
          </div>
        </div>

        {/* Top-Right: Role Indicator, Audio, Fullscreen, Pause & Exit Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold shadow-lg ${
              localPlayer.kidnapped && !localPlayer.ejected
                ? 'border-fuchsia-500/70 bg-purple-950/90 text-fuchsia-200'
                : localPlayer.role === 'SABOTEUR'
                ? 'border-rose-500/60 bg-rose-950/90 text-rose-200'
                : 'border-cyan-500/50 bg-[#0b1222]/90 text-cyan-200'
            }`}
          >
            {localPlayer.kidnapped && !localPlayer.ejected ? (
              <Lock className="h-4 w-4 text-fuchsia-400 shrink-0" />
            ) : localPlayer.role === 'SABOTEUR' ? (
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
            ) : (
              <Wrench className="h-4 w-4 text-cyan-400 shrink-0" />
            )}
            <div className="leading-tight">
              <div className="text-[10px] text-slate-400 max-w-[90px] truncate">{localPlayer.name}</div>
              <div>
                {localPlayer.ejected
                  ? 'Dikeluarkan'
                  : localPlayer.kidnapped
                  ? 'Diculik (Terkunci)'
                  : localPlayer.role === 'SABOTEUR'
                  ? 'Saboteur'
                  : 'Teknisi'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleMutePress}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#0b1222]/90 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            title={muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#0b1222]/90 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenPause}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#0b1222]/90 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            title="Menu Jeda (Esc)"
          >
            <Pause className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onRequestExit}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-950/85 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-900 hover:text-white transition-colors"
            title="Keluar dari Game ke Lobi"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
      )}

      {/* Transient Event Alert Banner */}
      {snapshot.lastEventBanner && (
        <div className={`flex px-1 ${compactMobile ? 'justify-end' : 'justify-center'}`}>
          <div
            className={`rounded-lg border font-medium shadow-md ${
              compactMobile
                ? 'max-w-[calc(100vw-115px)] truncate px-2.5 py-1 text-[11px]'
                : 'px-3.5 py-1.5 text-xs'
            } ${
              snapshot.lastEventBanner.tone === 'danger'
                ? 'border-rose-500/50 bg-rose-950/90 text-rose-100'
                : snapshot.lastEventBanner.tone === 'success'
                ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-100'
                : 'border-cyan-500/40 bg-slate-900/90 text-slate-200'
            }`}
          >
            {snapshot.lastEventBanner.text}
          </div>
        </div>
      )}
    </div>
  );
};

function compactModePadding(compact: boolean): string {
  return compact ? 'gap-1 p-1' : 'gap-2 p-4';
}
