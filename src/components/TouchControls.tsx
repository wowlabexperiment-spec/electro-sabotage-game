import React, { useRef, useState } from 'react';
import { AlertOctagon, Lock, Wrench, Zap } from 'lucide-react';
import { unlockAudio } from '../audio/soundEngine';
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
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);

  const maxRadius = 28;
  const zoneSize = 90;

  const updateStick = (clientX: number, clientY: number, currentOrigin: { x: number; y: number }) => {
    let dx = clientX - currentOrigin.x;
    let dy = clientY - currentOrigin.y;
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
    setOrigin(null);
    setKnob({ x: 0, y: 0 });
    onVectorChange(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-3">
      {/* Left Floating / Dynamic Transparent Touch Zone (max diameter 90px, opacity-40) */}
      <div
        ref={zoneRef}
        onPointerDown={(e) => {
          unlockAudio();
          const el = zoneRef.current;
          if (!el) return;
          el.setPointerCapture(e.pointerId);
          activePointerId.current = e.pointerId;
          const rect = el.getBoundingClientRect();
          // Anchor dynamic stick center inside the 90px touch zone
          const ox = Math.max(rect.left + 20, Math.min(rect.right - 20, e.clientX));
          const oy = Math.max(rect.top + 20, Math.min(rect.bottom - 20, e.clientY));
          const nextOrigin = { x: ox, y: oy };
          setOrigin(nextOrigin);
          updateStick(e.clientX, e.clientY, nextOrigin);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current === e.pointerId && origin) {
            updateStick(e.clientX, e.clientY, origin);
          }
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        style={{ width: `${zoneSize}px`, height: `${zoneSize}px` }}
        className="pointer-events-auto relative rounded-full border border-cyan-400/50 bg-slate-900/40 opacity-40 touch-none select-none transition-opacity"
        aria-label="Joystick Gerak"
      >
        <div className="absolute inset-2.5 rounded-full border border-dashed border-cyan-300/60" />
        <div
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
          className="absolute left-1/2 top-1/2 -ml-4 -mt-4 h-8 w-8 rounded-full border border-cyan-300 bg-cyan-400/70 shadow-md"
        />
      </div>

      {/* Right Compact Circular Action Buttons (56px x 56px, bg-opacity-60) */}
      <div className="pointer-events-auto flex items-center gap-2">
        {role === 'SABOTEUR' && (
          <>
            <button
              type="button"
              disabled={kidnapCooldown > 0 || !canKidnapNearest}
              onClick={() => {
                unlockAudio();
                onKidnap();
              }}
              className="flex h-[56px] w-[56px] flex-col items-center justify-center rounded-full border border-fuchsia-400/80 bg-purple-700/60 text-white text-[10px] font-bold leading-tight disabled:opacity-35 active:scale-95 transition-transform"
              title="Culik teknisi terdekat saat sabotase aktif [F]"
            >
              <Lock className="h-4 w-4 mb-0.5" />
              <span>{kidnapCooldown > 0 ? `${Math.ceil(kidnapCooldown)}d` : 'Culik [F]'}</span>
            </button>

            <button
              type="button"
              disabled={sabotageCooldown > 0 || !canSabotageNearest}
              onClick={() => {
                unlockAudio();
                onSabotageStation();
              }}
              className="flex h-[56px] w-[56px] flex-col items-center justify-center rounded-full border border-rose-400/85 bg-rose-600/60 text-white text-[10px] font-bold leading-tight disabled:opacity-35 active:scale-95 transition-transform"
              title="Sabotase modul terdekat [Q]"
            >
              <Zap className="h-4 w-4 mb-0.5" />
              <span>{sabotageCooldown > 0 ? `${Math.ceil(sabotageCooldown)}d` : 'Sabo [Q]'}</span>
            </button>
          </>
        )}

        <button
          type="button"
          disabled={!actionEnabled}
          onClick={() => {
            unlockAudio();
            onAction();
          }}
          className={`flex h-[56px] w-[56px] flex-col items-center justify-center rounded-full border text-[10px] font-bold leading-tight transition-transform active:scale-95 ${
            actionEnabled
              ? 'border-amber-300 bg-amber-500/60 text-white shadow-lg'
              : 'border-slate-600/80 bg-slate-900/60 text-slate-400'
          }`}
          title={actionLabel || 'Aksi [E]'}
        >
          {actionLabel?.includes('Darurat') ? (
            <AlertOctagon className="h-4 w-4 mb-0.5" />
          ) : (
            <Wrench className="h-4 w-4 mb-0.5" />
          )}
          <span>
            {actionLabel?.includes('Darurat')
              ? 'Rapat'
              : actionEnabled
              ? 'Fix [E]'
              : 'Aksi [E]'}
          </span>
        </button>
      </div>
    </div>
  );
};
