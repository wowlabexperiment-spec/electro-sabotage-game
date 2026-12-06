import React, { useRef, useState } from 'react';
import { AlertOctagon, Lock, Wrench, Zap } from 'lucide-react';
import { Role } from '../game/types';

interface TouchControlsProps {
  onVectorChange: (vx: number, vy: number) => void;
  onAction: () => void;
  onSabotageStation: () => void;
  onKidnap: () => void;
  actionLabel: string | null;
  actionEnabled: boolean;
  role: Role;
  sabotageCooldown: number;
  kidnapCooldown: number;
  canSabotageNearest: boolean;
  canKidnapNearest: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onVectorChange,
  onAction,
  onSabotageStation,
  onKidnap,
  actionLabel,
  actionEnabled,
  role,
  sabotageCooldown,
  kidnapCooldown,
  canSabotageNearest,
  canKidnapNearest,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);

  const maxRadius = 32;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    onVectorChange(dx / maxRadius, dy / maxRadius);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onVectorChange(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-3 sm:p-5">
      {/* Virtual Joystick (Left) */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          activePointerId.current = e.pointerId;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current === e.pointerId) {
            updateStick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative h-20 w-20 sm:h-24 sm:w-24 rounded-full border border-slate-600/70 bg-slate-900/65 touch-none select-none md:opacity-75 hover:opacity-100 transition-opacity"
        aria-label="Joystick Gerak"
      >
        <div className="absolute inset-3 rounded-full border border-dashed border-slate-700/80" />
        <div
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
          className="absolute left-1/2 top-1/2 -ml-4 -mt-4 sm:-ml-5 sm:-mt-5 h-8 w-8 sm:h-10 sm:w-10 rounded-full border border-cyan-400/80 bg-cyan-500/40 shadow-lg"
        />
      </div>

      {/* Action Buttons (Right) */}
      <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5">
        {role === 'SABOTEUR' && (
          <>
            <button
              type="button"
              disabled={kidnapCooldown > 0 || !canKidnapNearest}
              onClick={onKidnap}
              className="flex h-12 sm:h-14 px-3 sm:px-3.5 items-center gap-1.5 rounded-xl border border-fuchsia-400/80 bg-purple-700/90 text-white text-xs font-bold disabled:opacity-40 active:scale-95 transition-transform whitespace-nowrap"
              title="Culik teknisi terdekat saat sabotase aktif [F]"
            >
              <Lock className="h-4 w-4" />
              <span>
                {kidnapCooldown > 0
                  ? `Culik (${Math.ceil(kidnapCooldown)}d)`
                  : 'Culik [F]'}
              </span>
            </button>
            <button
              type="button"
              disabled={sabotageCooldown > 0 || !canSabotageNearest}
              onClick={onSabotageStation}
              className="flex h-12 sm:h-14 px-3 sm:px-3.5 items-center gap-1.5 rounded-xl border border-rose-500 bg-rose-600/90 text-white text-xs font-bold disabled:opacity-40 active:scale-95 transition-transform whitespace-nowrap"
            >
              <Zap className="h-4 w-4" />
              <span>
                {sabotageCooldown > 0
                  ? `Sabotase (${Math.ceil(sabotageCooldown)}d)`
                  : 'Sabotase [Q]'}
              </span>
            </button>
          </>
        )}

        <button
          type="button"
          disabled={!actionEnabled}
          onClick={onAction}
          className={`flex h-12 sm:h-14 min-w-[104px] sm:min-w-[116px] items-center justify-center gap-2 rounded-xl border px-3 sm:px-4 text-xs sm:text-sm font-bold transition-transform active:scale-95 whitespace-nowrap ${
            actionEnabled
              ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-lg'
              : 'border-slate-700 bg-slate-900/75 text-slate-500'
          }`}
        >
          {actionLabel?.includes('Darurat') ? (
            <AlertOctagon className="h-4 w-4" />
          ) : (
            <Wrench className="h-4 w-4" />
          )}
          <span>{actionLabel || 'Aksi [E]'}</span>
        </button>
      </div>
    </div>
  );
};
