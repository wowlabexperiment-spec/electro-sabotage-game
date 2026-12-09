import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Copy, Play } from 'lucide-react';
import { soundEngine, unlockAudio } from '../audio/soundEngine';
import { LOBBY_ASSET_URL, gameAssets } from '../game/assets';
import { Role, RoomSnapshot, UNIFORM_COLORS } from '../game/types';
import { PropertiModal } from './PropertiModal';

export type RolePreference = 'RANDOM' | Role;

interface LobbyOverlayProps {
  snapshot: RoomSnapshot | null;
  localPlayerId: string;
  isHost: boolean;
  connectionStatus: string | null;
  connectionError: boolean;
  rolePreference: RolePreference;
  onChangeRolePreference: (pref: RolePreference) => void;
  onCreateHost: (name: string, colorId: string, visorOn: boolean) => void;
  onJoinRoom: (code: string, name: string, colorId: string, visorOn: boolean) => void;
  onStartSolo: (name: string, colorId: string, visorOn: boolean, pref: RolePreference) => void;
  onStartMultiplayerRound: () => void;
  onLeaveWaitingRoom: () => void;
}

export const LobbyOverlay: React.FC<LobbyOverlayProps> = ({
  snapshot,
  localPlayerId,
  isHost,
  connectionStatus,
  connectionError,
  rolePreference,
  onChangeRolePreference,
  onCreateHost,
  onJoinRoom,
  onStartSolo,
  onStartMultiplayerRound,
  onLeaveWaitingRoom,
}) => {
  const [studentName, setStudentName] = useState('');
  const [colorId, setColorId] = useState<string>(UNIFORM_COLORS[0].id);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showProperti, setShowProperti] = useState(false);
  const [lobbySrc, setLobbySrc] = useState<string>(LOBBY_ASSET_URL);
  const [assetsTick, setAssetsTick] = useState(0);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Re-render character preview canvas when sprite sheet loads or color/visor changes
  useEffect(() => {
    const unsub = gameAssets.subscribe(() => setAssetsTick((t) => t + 1));
    return unsub;
  }, []);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#101826';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle floor glow in preview box
    const pal = UNIFORM_COLORS.find((c) => c.id === colorId) || UNIFORM_COLORS[0];
    ctx.strokeStyle = pal.helmet;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(canvas.width / 2, canvas.height - 20, 38, 10, 0, 0, Math.PI * 2);
    ctx.stroke();

    const assets = gameAssets.state;
    const sheet = assets.spriteVariants[colorId] || assets.spriteBaseCanvas;
    if (assets.spriteReady && sheet && assets.frameWidth > 0) {
      const fw = assets.frameWidth;
      const fh = assets.frameHeight;
      const sy = Math.floor(fh * 0.22);
      const sh = Math.floor(fh * 0.56);
      const targetH = canvas.height - 26;
      const targetW = (fw / sh) * targetH;
      const dx = (canvas.width - targetW) / 2;
      const dy = 10;

      ctx.drawImage(sheet, 0, sy, fw, sh, dx, dy, targetW, targetH);
    } else {
      // Fallback silhouette while sprite loads
      ctx.fillStyle = pal.suit;
      ctx.beginPath();
      ctx.roundRect(canvas.width / 2 - 22, 72, 44, 52, 10);
      ctx.fill();
      ctx.fillStyle = pal.helmet;
      ctx.beginPath();
      ctx.arc(canvas.width / 2, 56, 22, Math.PI, 0);
      ctx.fill();
    }
  }, [colorId, assetsTick]);

  const validateName = (): string | null => {
    const clean = studentName.trim();
    if (clean.length < 2) {
      setFormError('Isi Nama Siswa terlebih dahulu (misal: Bayu).');
      return null;
    }
    setFormError(null);
    return clean;
  };

  return (
    <div className="fixed inset-0 z-30 flex h-dvh w-screen items-center justify-center bg-[#060a14] p-1 sm:p-2 overflow-hidden">
      {/* 16:9 Interactive Lobby Container strictly locked to aspect-video and centered on all screens */}
      <div
        style={{
          width: 'min(calc(100vw - 0.5rem), calc((100dvh - 0.5rem) * 16 / 9))',
          aspectRatio: '16 / 9',
          containerType: 'size',
        }}
        className="aspect-video relative mx-auto shrink-0 shadow-2xl rounded-lg sm:rounded-xl overflow-hidden border border-slate-800 bg-[#090d16]"
      >
        <img
          src={lobbySrc}
          alt="Lobby Electro-Sabotage"
          onError={() => {
            if (lobbySrc !== '/assets/lobby.jpg') setLobbySrc('/assets/lobby.jpg');
          }}
          className="block h-full w-full object-fill select-none pointer-events-none"
        />

        {/* ================================================================
            BINGKAI PANEL KIRI: PROFIL SISWA
           ================================================================ */}
        <div
          style={{ left: '8.3%', top: '34.0%', width: '22.0%', height: '52.6%' }}
          className="absolute flex flex-col px-[1.1%] pb-[1.0%] text-slate-100 overflow-hidden"
        >
          <div className="h-[11.2%] flex items-center justify-center shrink-0">
            <span className="font-display text-[clamp(6px,1.25cqw,18px)] font-bold tracking-wider text-cyan-300 drop-shadow leading-none">
              PROFIL SISWA
            </span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-between pt-[3.5%] gap-[0.55cqw]">
            <div className="shrink-0 space-y-[0.25cqw]">
              <label className="block text-[clamp(5.5px,0.92cqw,13px)] font-medium text-cyan-100/90 leading-none">
                Nama Siswa
              </label>
              <input
                type="text"
                maxLength={22}
                value={studentName}
                onChange={(e) => {
                  setStudentName(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Bayu"
                className="w-full min-w-0 rounded-[0.45cqw] bg-[#111927] px-[0.6cqw] py-[0.35cqw] text-[clamp(6px,1.08cqw,15px)] font-mono text-cyan-200 placeholder:text-slate-500 border border-cyan-500/40 focus:border-cyan-400 focus:outline-none leading-tight"
                aria-label="Nama Siswa"
              />
            </div>

            <div className="flex flex-1 min-h-0 gap-[0.45cqw] overflow-visible">
              {/* Character Preview Canvas (Frame 0 from player.png) */}
              <div className="flex-1 min-w-0 min-h-0 h-full rounded-[0.55cqw] border border-cyan-500/35 bg-[#101826] p-[0.3cqw] flex items-center justify-center overflow-hidden">
                <canvas
                  ref={previewCanvasRef}
                  width={160}
                  height={180}
                  className="max-h-full max-w-full object-contain rounded"
                />
              </div>

              {/* 5 Uniform Color Swatches (with padding & inset ring so outline never clips) */}
              <div className="w-[36%] min-h-0 h-full flex flex-col p-[0.35cqw] overflow-visible">
                <div className="grid grid-cols-1 gap-[0.38cqw] flex-1 min-h-0 overflow-visible">
                  {UNIFORM_COLORS.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      title={`Seragam ${col.label}`}
                      onClick={() => {
                        unlockAudio();
                        soundEngine.playClick(620);
                        setColorId(col.id);
                      }}
                      className={`flex items-center justify-center rounded-[0.38cqw] transition-all min-h-0 ${
                        colorId === col.id
                          ? 'border-2 border-white ring-2 ring-inset ring-white shadow-[0_0_8px_rgba(255,255,255,0.65)]'
                          : 'border border-slate-600/80 opacity-85 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: col.suit }}
                      aria-label={`Pilih warna ${col.label}`}
                    >
                      <span className="text-[clamp(5px,0.72cqw,11px)] font-bold text-white drop-shadow leading-none">
                        {col.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================
            BINGKAI PANEL TENGAH: PILIHAN MODE PERAN
           ================================================================ */}
        <div
          style={{ left: '39.3%', top: '34.0%', width: '22.0%', height: '52.6%' }}
          className="absolute flex flex-col px-[1.1%] pb-[1.0%] text-slate-100 overflow-hidden"
        >
          <div className="h-[11.2%] flex items-center justify-center shrink-0">
            <span className="font-display text-[clamp(6px,1.25cqw,18px)] font-bold tracking-wider text-cyan-300 drop-shadow leading-none">
              PILIHAN MODE PERAN
            </span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-between pt-[3.5%] gap-[0.65cqw]">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick(640);
                onChangeRolePreference('RANDOM');
              }}
              className={`flex flex-1 min-h-0 flex-col items-center justify-center rounded-[0.6cqw] border px-[0.5cqw] text-center transition-all ${
                rolePreference === 'RANDOM'
                  ? 'border-cyan-400 ring-1 sm:ring-2 ring-cyan-400/70 bg-cyan-500/15 shadow-lg'
                  : 'border-slate-700/90 bg-slate-900/70 hover:bg-slate-800/80'
              }`}
            >
              <span className="font-display text-[clamp(6px,1.1cqw,15px)] font-bold text-cyan-200 leading-tight">
                ACAK (OTOMATIS)
              </span>
              <span className="text-[clamp(4.5px,0.74cqw,11px)] text-slate-300 mt-[0.15cqw] leading-tight">
                Peran dibagi acak oleh sistem
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick(640);
                onChangeRolePreference('TECHNICIAN');
              }}
              className={`flex flex-1 min-h-0 flex-col items-center justify-center rounded-[0.6cqw] border px-[0.5cqw] text-center transition-all ${
                rolePreference === 'TECHNICIAN'
                  ? 'border-emerald-400 ring-1 sm:ring-2 ring-emerald-400/70 bg-emerald-500/15 shadow-lg'
                  : 'border-slate-700/90 bg-slate-900/70 hover:bg-slate-800/80'
              }`}
            >
              <span className="font-display text-[clamp(6px,1.1cqw,15px)] font-bold text-emerald-300 leading-tight">
                TEKNISI
              </span>
              <span className="text-[clamp(4.5px,0.74cqw,11px)] text-slate-300 mt-[0.15cqw] leading-tight">
                Perbaiki 8 modul &amp; stabilkan reaktor
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick(640);
                onChangeRolePreference('SABOTEUR');
              }}
              className={`flex flex-1 min-h-0 flex-col items-center justify-center rounded-[0.6cqw] border px-[0.5cqw] text-center transition-all ${
                rolePreference === 'SABOTEUR'
                  ? 'border-rose-400 ring-1 sm:ring-2 ring-rose-400/70 bg-rose-500/15 shadow-lg'
                  : 'border-slate-700/90 bg-slate-900/70 hover:bg-slate-800/80'
              }`}
            >
              <span className="font-display text-[clamp(6px,1.1cqw,15px)] font-bold text-rose-300 leading-tight">
                SABOTEUR
              </span>
              <span className="text-[clamp(4.5px,0.74cqw,11px)] text-slate-300 mt-[0.15cqw] leading-tight">
                Sabotase modul &amp; culik teknisi
              </span>
            </button>
          </div>
        </div>

        {/* ================================================================
            BINGKAI PANEL KANAN: MULTIPLAYER LOBBY
           ================================================================ */}
        <div
          style={{ left: '70.3%', top: '34.0%', width: '22.0%', height: '52.6%' }}
          className="absolute flex flex-col px-[1.1%] pb-[1.0%] text-slate-100 overflow-hidden"
        >
          <div className="h-[11.2%] flex items-center justify-center shrink-0">
            <span className="font-display text-[clamp(6px,1.25cqw,18px)] font-bold tracking-wider text-cyan-300 drop-shadow leading-none">
              MULTIPLAYER LOBBY
            </span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-between pt-[2.8%] gap-[0.42cqw]">
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                const name = validateName();
                if (!name) return;
                soundEngine.playClick(740);
                onStartSolo(name, colorId, false, rolePreference);
              }}
              className="w-full flex-1 min-h-0 flex flex-col items-center justify-center rounded-[0.55cqw] border border-amber-400/80 bg-amber-500 hover:bg-amber-400 px-[0.5cqw] font-display text-slate-950 shadow-md transition-all active:scale-[0.98] leading-tight"
            >
              <span className="text-[clamp(5.5px,1cqw,14px)] font-bold">SINGLE PLAYER</span>
              <span className="text-[clamp(4.2px,0.68cqw,10px)] font-semibold opacity-85">+4 Bot AI</span>
            </button>

            <button
              type="button"
              onClick={() => {
                unlockAudio();
                const name = validateName();
                if (!name) return;
                soundEngine.playClick(700);
                onCreateHost(name, colorId, false);
              }}
              className="w-full flex-1 min-h-0 flex items-center justify-center rounded-[0.55cqw] border border-emerald-400/80 bg-emerald-600/85 hover:bg-emerald-500 px-[0.5cqw] font-display text-[clamp(5.5px,1cqw,14px)] font-bold text-white shadow-md transition-all active:scale-[0.98] leading-tight"
            >
              BUAT ROOM (HOST)
            </button>

            <div className="rounded-[0.55cqw] border border-slate-700/80 bg-slate-900/70 p-[0.45cqw] space-y-[0.35cqw] shrink-0">
              <div className="flex items-center justify-between gap-[0.35cqw]">
                <label className="text-[clamp(5px,0.82cqw,12px)] font-medium text-cyan-200 whitespace-nowrap leading-none">
                  Room Code
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={roomCodeInput}
                  onChange={(e) => {
                    setRoomCodeInput(e.target.value.toUpperCase());
                    if (formError) setFormError(null);
                  }}
                  placeholder="KODE"
                  className="w-[52%] min-w-0 rounded-[0.35cqw] bg-[#111927] px-[0.3cqw] py-[0.2cqw] text-center text-[clamp(5.5px,0.95cqw,13px)] font-mono uppercase font-bold tracking-widest text-cyan-200 placeholder:text-slate-500 border border-cyan-500/40 focus:border-cyan-400 focus:outline-none leading-tight"
                  aria-label="Room Code"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  const name = validateName();
                  if (!name) return;
                  if (roomCodeInput.trim().length < 4) {
                    setFormError('Masukkan 4 karakter Room Code dari Host terlebih dahulu.');
                    return;
                  }
                  soundEngine.playClick(660);
                  onJoinRoom(roomCodeInput, name, colorId, false);
                }}
                className="w-full rounded-[0.42cqw] border border-cyan-400/80 bg-sky-600/90 hover:bg-sky-500 py-[0.38cqw] px-[0.4cqw] font-display text-[clamp(5.5px,0.92cqw,13px)] font-bold text-white shadow transition-all active:scale-[0.98] leading-tight"
              >
                GABUNG ROOM (JOIN)
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                unlockAudio();
                soundEngine.playClick(660);
                setShowProperti(true);
              }}
              className="w-full flex-[0.82] min-h-0 flex items-center justify-center gap-[0.4cqw] rounded-[0.55cqw] border border-rose-400/80 bg-rose-900/90 hover:bg-rose-800 px-[0.5cqw] font-display text-[clamp(5.2px,0.92cqw,13px)] font-bold tracking-wider text-rose-100 shadow-md transition-all active:scale-[0.98] leading-tight"
            >
              <BookOpen className="h-[0.95cqw] w-[0.95cqw] min-h-[8px] min-w-[8px] shrink-0 text-rose-200" />
              <span>PROPERTI</span>
            </button>
          </div>
        </div>

        {/* Validation / Network Status Toast inside bottom center */}
        {(formError || connectionStatus) && snapshot?.phase !== 'WAITING_ROOM' && (
          <div
            className={`absolute left-1/2 bottom-[5%] -translate-x-1/2 rounded-[0.5cqw] border px-[1.1cqw] py-[0.35cqw] text-[clamp(7px,0.95cqw,14px)] font-medium shadow-lg whitespace-nowrap ${
              formError || connectionError
                ? 'border-rose-500/70 bg-rose-950/95 text-rose-100'
                : 'border-cyan-500/60 bg-slate-950/95 text-cyan-200'
            }`}
          >
            {formError || connectionStatus}
          </div>
        )}
      </div>

      {/* WAITING ROOM MODAL OVERLAY (responsive across mobile & desktop) */}
      {snapshot && snapshot.phase === 'WAITING_ROOM' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 sm:p-4">
          <div className="w-full max-w-xl max-h-[92dvh] overflow-y-auto lab-scroll rounded-xl border border-cyan-500/40 bg-[#0d1526]/95 p-4 sm:p-6 shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-slate-100">
                  Ruang Tunggu Misi Reaktor
                </h2>
                <p className="text-xs text-slate-400">
                  Bagikan Room Code 4 huruf kepada siswa lain untuk bergabung
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-cyan-500/50 bg-slate-900 px-3.5 py-2">
                <div>
                  <div className="text-[10px] text-slate-400">Room Code</div>
                  <div className="font-mono-tabular text-xl font-bold tracking-widest text-cyan-300">
                    {snapshot.roomCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(snapshot.roomCode);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                  title="Salin Room Code"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Daftar Siswa di Ruangan ({Object.keys(snapshot.players).length}/10)</span>
                <span>
                  Mode Peran:{' '}
                  <strong className="text-cyan-300">
                    {rolePreference === 'RANDOM'
                      ? 'Acak'
                      : rolePreference === 'TECHNICIAN'
                      ? 'Teknisi'
                      : 'Saboteur'}
                  </strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto lab-scroll">
                {Object.values(snapshot.players).map((p) => {
                  const pal = UNIFORM_COLORS.find((c) => c.id === p.colorId) || UNIFORM_COLORS[0];
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-3.5 w-3.5 rounded-sm shrink-0"
                          style={{ backgroundColor: pal.helmet }}
                        />
                        <span className="text-sm font-semibold text-slate-100 truncate">
                          {p.name}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono-tabular text-slate-400">
                        {p.isHost ? 'Host' : p.id === localPlayerId ? 'Anda' : 'Siap'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onLeaveWaitingRoom}
                className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
              >
                Keluar
              </button>

              {isHost ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick(740);
                    onStartMultiplayerRound();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors"
                >
                  <Play className="h-4 w-4" />
                  <span>MULAI MISI SEKARANG</span>
                </button>
              ) : (
                <div className="text-xs text-cyan-300">
                  Menunggu Host menekan MULAI MISI SEKARANG...
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* PROPERTI MODAL OVERLAY (CP, TP, Cara Bermain, Pengembang Game) */}
      {showProperti && <PropertiModal onClose={() => setShowProperti(false)} />}
    </div>
  );
};
