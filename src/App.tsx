/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { BgmMode, soundEngine, unlockAudio } from './audio/soundEngine';
import { EmergencyMeetingModal } from './components/EmergencyMeetingModal';
import { GameHud } from './components/GameHud';
import { LandscapeLockOverlay } from './components/LandscapeLockOverlay';
import { LoadingScreen } from './components/LoadingScreen';
import { LobbyOverlay, RolePreference } from './components/LobbyOverlay';
import { MissionReportModal } from './components/MissionReportModal';
import { ModulePuzzleModal } from './components/ModulePuzzleModal';
import { TouchControls } from './components/TouchControls';
import { GameEngine } from './game/engine';
import { generateQuestionForStation } from './game/questions';
import { LabCanvasRenderer } from './game/renderer';
import {
  ModuleQuestion,
  Role,
  RoomSnapshot,
  StationId,
  StationState,
} from './game/types';
import {
  PLAYER_SPEED,
  STATION_AREA_RADIUS,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
  createInitialStations,
  findNearestInteractable,
  findNearestKidnapTarget,
  resolveMovementCollision,
} from './game/world';

interface ActivePuzzle {
  station: StationState;
  question: ModuleQuestion;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<LabCanvasRenderer>(new LabCanvasRenderer());
  const engineRef = useRef<GameEngine | null>(null);

  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [connStatus, setConnStatus] = useState<string | null>(null);
  const [connError, setConnError] = useState(false);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [showLoadingScreen, setShowLoadingScreen] = useState(true);
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [compactMobile, setCompactMobile] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? (window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 1024) ||
        window.innerWidth <= 768 ||
        window.innerHeight <= 540
      : false
  );
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768
      : false
  );
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({
    width: VIEWPORT_WIDTH,
    height: VIEWPORT_HEIGHT,
  });
  const [rolePreference, setRolePreference] = useState<RolePreference>('RANDOM');
  const [activePuzzle, setActivePuzzle] = useState<ActivePuzzle | null>(null);

  // Proximity UI state synced lightly for touch button labels
  const [proximityHud, setProximityHud] = useState<{
    actionLabel: string | null;
    actionEnabled: boolean;
    canSabotageNearest: boolean;
    canKidnapNearest: boolean;
  }>({ actionLabel: null, actionEnabled: false, canSabotageNearest: false, canKidnapNearest: false });

  // Input Refs (never trigger React re-renders during 60fps loop)
  const heldKeysRef = useRef<Set<string>>(new Set());
  const joystickVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const activePuzzleRef = useRef<ActivePuzzle | null>(null);
  const pausedRef = useRef<boolean>(false);
  const showTouchControlsRef = useRef<boolean>(false);

  useEffect(() => {
    activePuzzleRef.current = activePuzzle;
  }, [activePuzzle]);

  useEffect(() => {
    pausedRef.current = paused || confirmExit;
  }, [paused, confirmExit]);

  useEffect(() => {
    showTouchControlsRef.current = showTouchControls;
  }, [showTouchControls]);

  // Real-time 16:9 viewport sizing & Landscape orientation lock detection
  useEffect(() => {
    const updateViewport = () => {
      const cw = window.innerWidth;
      const ch = window.innerHeight;
      setIsPortrait(ch > cw);

      const isCoarse = window.matchMedia('(pointer: coarse)').matches;
      const isMobile = (isCoarse && cw <= 1024) || cw <= 768 || ch <= 540;
      const isTouch = isCoarse || cw <= 768;
      setCompactMobile(isMobile);
      setShowTouchControls(isTouch);

      // Compute rendered CSS width of the locked 16:9 container
      const cssBoxW = Math.min(cw, (ch * 16) / 9);
      const w = VIEWPORT_WIDTH;
      const h = VIEWPORT_HEIGHT;
      rendererRef.current.setViewportSize(w, h, cssBoxW);
      rendererRef.current.setCameraZoom(isMobile ? 0.75 : 1);
      rendererRef.current.setMobileViewport(isMobile);
      setCanvasSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Sync procedural lab BGM with game phase & unlock Web Audio on first user interaction
  const damagedCount = snapshot
    ? (Object.values(snapshot.stations) as StationState[]).filter((s) => s.damaged).length
    : 0;
  const phase = snapshot?.phase;

  useEffect(() => {
    let mode: BgmMode = 'LOBBY';
    if (phase === 'PLAYING') {
      mode = damagedCount > 0 ? 'ALERT' : 'PLAYING';
    } else if (phase === 'EMERGENCY_MEETING') {
      mode = 'ALERT';
    }
    soundEngine.setBgmMode(mode);
  }, [phase, damagedCount]);

  useEffect(() => {
    const handleUnlock = () => {
      unlockAudio();
    };
    window.addEventListener('touchstart', handleUnlock, { passive: true });
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('click', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('touchstart', handleUnlock);
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('click', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      soundEngine.setBgmMode('OFF');
    };
  }, []);

  // Initialize GameEngine once
  if (!engineRef.current) {
    engineRef.current = new GameEngine({
      onSnapshotChange: (snap) => {
        setSnapshot(snap);
        const lp = snap.players[engineRef.current?.localPlayerId || ''];
        if (snap.phase !== 'PLAYING' || !lp || lp.ejected || lp.kidnapped) {
          setActivePuzzle(null);
        }
      },
      onConnectionStatus: (msg, isError = false) => {
        setConnStatus(msg);
        setConnError(isError);
      },
      onSoundEvent: (ev) => {
        const renderer = rendererRef.current;
        if (ev === 'SPARK') {
          soundEngine.playSpark();
          renderer.triggerShake(7);
        } else if (ev === 'REPAIR') {
          soundEngine.playRepairSuccess();
        } else if (ev === 'SABOTAGE') {
          soundEngine.playSabotageAlarm();
          renderer.triggerShake(5);
        } else if (ev === 'BLACKOUT') {
          soundEngine.playBlackout();
          renderer.triggerShake(6);
        } else if (ev === 'KIDNAP') {
          soundEngine.playKidnap();
          renderer.triggerShake(6);
        } else if (ev === 'EMERGENCY') {
          soundEngine.playEmergencyKlaxon();
        }
      },
    });
  }

  // Trigger interaction [E] or click near station/emergency
  const handlePrimaryInteract = useCallback(() => {
    const engine = engineRef.current;
    const snap = engine?.snapshot;
    if (!engine || !snap || snap.phase !== 'PLAYING') return;
    if (activePuzzleRef.current || pausedRef.current) return;

    const lp = snap.players[engine.localPlayerId];
    if (!lp || lp.ejected || lp.kidnapped) return;

    const near = findNearestInteractable(lp.x, lp.y, snap.stations);
    if (!near) return;

    if (near.kind === 'EMERGENCY') {
      if (snap.emergencyCooldown <= 0) {
        soundEngine.playClick(700);
        engine.callEmergencyMeeting();
      }
      return;
    }

    if (near.kind === 'STATION' && near.station.damaged) {
      soundEngine.playClick(640);
      engine.setLocalRepairing(near.station.id);
      setActivePuzzle({
        station: { ...near.station },
        question: generateQuestionForStation(near.station.id),
      });
    }
  }, []);

  // Trigger Sabotage [Q]
  const handleSabotageNearest = useCallback(() => {
    const engine = engineRef.current;
    const snap = engine?.snapshot;
    if (!engine || !snap || snap.phase !== 'PLAYING') return;
    if (activePuzzleRef.current || pausedRef.current) return;
    if (snap.sabotageCooldown > 0) return;

    const lp = snap.players[engine.localPlayerId];
    if (!lp || lp.ejected || lp.kidnapped || lp.role !== 'SABOTEUR') return;

    const near = findNearestInteractable(lp.x, lp.y, snap.stations);
    if (near && near.kind === 'STATION' && !near.station.damaged) {
      engine.triggerSabotage(near.station.id);
      rendererRef.current.spawnBurst(near.station.x, near.station.y, '#ef4444', 22);
    }
  }, []);

  // Trigger Kidnap [F] (Saboteur only while sabotage is active)
  const handleKidnapNearest = useCallback(() => {
    const engine = engineRef.current;
    const snap = engine?.snapshot;
    if (!engine || !snap || snap.phase !== 'PLAYING') return;
    if (activePuzzleRef.current || pausedRef.current) return;
    if (snap.kidnapCooldown > 0) return;

    const lp = snap.players[engine.localPlayerId];
    if (!lp || lp.ejected || lp.kidnapped || lp.role !== 'SABOTEUR') return;

    const damagedCount = (Object.values(snap.stations) as StationState[]).filter(
      (s) => s.damaged
    ).length;
    if (damagedCount === 0) return;

    const victim = findNearestKidnapTarget(lp.x, lp.y, snap.players, lp.id);
    if (victim) {
      engine.triggerKidnap(victim.player.id);
      rendererRef.current.spawnBurst(victim.player.x, victim.player.y, '#c084fc', 24);
    }
  }, []);

  // Keyboard Listeners + Blur Reset
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        e.preventDefault();
      }

      if (key === 'escape') {
        if (activePuzzleRef.current) {
          engineRef.current?.setLocalRepairing(null);
          setActivePuzzle(null);
        } else if (engineRef.current?.snapshot?.phase === 'PLAYING') {
          setConfirmExit((prevExit) => {
            if (prevExit) return false;
            setPaused((prev) => !prev);
            return false;
          });
        }
        return;
      }

      if (key === 'e' || key === ' ') {
        if (!e.repeat) {
          handlePrimaryInteract();
        }
        return;
      }

      if (key === 'q') {
        if (!e.repeat) {
          handleSabotageNearest();
        }
        return;
      }

      if (key === 'f') {
        if (!e.repeat) {
          handleKidnapNearest();
        }
        return;
      }

      heldKeysRef.current.add(key);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handlePrimaryInteract, handleSabotageNearest, handleKidnapNearest]);

  // Isolated 60fps requestAnimationFrame Game Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let syncAccumulator = 0;
    let hudAccumulator = 0;
    const idleStations = createInitialStations();

    const loop = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      const timeSec = now / 1000;

      const engine = engineRef.current;
      const snap = engine?.snapshot;
      const renderer = rendererRef.current;

      if (engine && snap && snap.phase === 'PLAYING') {
        // 1. Local Player Movement
        const lp = snap.players[engine.localPlayerId];
        if (lp && !lp.ejected && !lp.kidnapped && !activePuzzleRef.current && !pausedRef.current) {
          const keys = heldKeysRef.current;
          let ix = joystickVecRef.current.x;
          let iy = joystickVecRef.current.y;

          if (keys.has('w') || keys.has('arrowup')) iy -= 1;
          if (keys.has('s') || keys.has('arrowdown')) iy += 1;
          if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
          if (keys.has('d') || keys.has('arrowright')) ix += 1;

          const mag = Math.hypot(ix, iy);
          if (mag > 0.05) {
            const normX = mag > 1 ? ix / mag : ix;
            const normY = mag > 1 ? iy / mag : iy;
            const vx = normX * PLAYER_SPEED;
            const vy = normY * PLAYER_SPEED;
            const nextPos = resolveMovementCollision(
              lp.x,
              lp.y,
              lp.x + vx * dt,
              lp.y + vy * dt
            );
            const facing = Math.atan2(vy, vx);
            const flipX = Math.abs(vx) > 6 ? vx < 0 : lp.flipX;
            const walkPhase = lp.walkPhase + dt;
            const walkFrame: 1 | 2 = Math.floor(walkPhase * 8) % 2 === 0 ? 1 : 2;
            engine.updateLocalMotion(
              nextPos.x,
              nextPos.y,
              vx,
              vy,
              facing,
              walkFrame,
              flipX,
              walkPhase
            );
            soundEngine.playFootstep();
          } else if (lp.vx !== 0 || lp.vy !== 0 || lp.frame !== 0) {
            engine.updateLocalMotion(
              lp.x,
              lp.y,
              0,
              0,
              lp.facing,
              lp.isRepairing ? 3 : 0,
              lp.flipX,
              lp.walkPhase
            );
          }
        }

        // 2. Smooth Lerp for remote players
        engine.interpolateRemotePlayers(dt);

        // 3. Host-Authoritative Simulation & Bots
        if (engine.isHost) {
          engine.stepHostSimulation(dt);
          syncAccumulator += dt;
          if (syncAccumulator >= 0.05) {
            syncAccumulator = 0;
            engine.broadcastTick();
          }
        }

        // 4. Proximity HUD update (~12Hz)
        hudAccumulator += dt;
        if (hudAccumulator >= 0.08 && lp) {
          hudAccumulator = 0;
          const near = findNearestInteractable(lp.x, lp.y, snap.stations);
          let actionLabel: string | null = null;
          let actionEnabled = false;
          let canSabotageNearest = false;
          let canKidnapNearest = false;

          if (!lp.ejected && !lp.kidnapped) {
            if (near) {
              if (near.kind === 'EMERGENCY') {
                actionLabel =
                  snap.emergencyCooldown > 0
                    ? `Darurat (${Math.ceil(snap.emergencyCooldown)}d)`
                    : 'Rapat Darurat [E]';
                actionEnabled = snap.emergencyCooldown <= 0;
              } else if (near.kind === 'STATION') {
                if (near.station.damaged) {
                  actionLabel = `Perbaiki ${near.station.id} [E]`;
                  actionEnabled = true;
                } else if (lp.role === 'SABOTEUR') {
                  canSabotageNearest = true;
                }
              }
            }
            if (lp.role === 'SABOTEUR') {
              const damagedCount = (Object.values(snap.stations) as StationState[]).filter(
                (s) => s.damaged
              ).length;
              if (damagedCount > 0 && findNearestKidnapTarget(lp.x, lp.y, snap.players, lp.id)) {
                canKidnapNearest = true;
              }
            }
          }

          setProximityHud((prev) =>
            prev.actionLabel === actionLabel &&
            prev.actionEnabled === actionEnabled &&
            prev.canSabotageNearest === canSabotageNearest &&
            prev.canKidnapNearest === canKidnapNearest
              ? prev
              : { actionLabel, actionEnabled, canSabotageNearest, canKidnapNearest }
          );
        }

        // 5. Local short-circuit crackle SFX if local player is inside a damaged module area
        if (lp && !lp.ejected && !activePuzzleRef.current && !pausedRef.current) {
          const nearShort = (Object.values(snap.stations) as StationState[]).some(
            (st) => st.damaged && Math.hypot(lp.x - st.x, lp.y - st.y) <= STATION_AREA_RADIUS
          );
          if (nearShort) {
            soundEngine.playShortCircuitCrackle();
          }
        }

        renderer.updateEffects(dt, snap.stations, snap.players);
      } else if (engine && snap && snap.phase === 'EMERGENCY_MEETING') {
        if (engine.isHost) {
          engine.stepHostSimulation(dt);
          syncAccumulator += dt;
          if (syncAccumulator >= 0.25) {
            syncAccumulator = 0;
            engine.broadcastTick();
          }
        }
        renderer.updateEffects(dt, snap.stations, snap.players);
      } else {
        renderer.updateEffects(dt, idleStations);
      }

      // Update Smooth Camera Follow (or Lobby Pan)
      const camTarget =
        snap && snap.phase === 'PLAYING' && engine?.localPlayerId && snap.players[engine.localPlayerId]
          ? snap.players[engine.localPlayerId]
          : null;
      renderer.updateCamera(dt, camTarget ? camTarget.x : null, camTarget ? camTarget.y : null, timeSec);

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          if (snap && snap.phase !== 'LOBBY') {
            const isPlaying = snap.phase === 'PLAYING';
            const showTouch =
              showTouchControlsRef.current &&
              isPlaying &&
              !activePuzzleRef.current &&
              !pausedRef.current &&
              !camTarget?.ejected &&
              !camTarget?.kidnapped;
            renderer.render(
              ctx,
              timeSec,
              snap.players,
              snap.stations,
              engine?.localPlayerId || null,
              snap.isBlackout,
              isPlaying && !activePuzzleRef.current,
              isPlaying,
              showTouch
            );
          } else {
            renderer.render(ctx, timeSec, {}, idleStations, null, false, false, false, false);
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Canvas Click -> Triggers interaction when clicking near prompt/station
  const handleCanvasClick = () => {
    if (snapshot?.phase === 'PLAYING' && !activePuzzle && !paused) {
      handlePrimaryInteract();
    }
  };

  const handleToggleMute = () => {
    unlockAudio();
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleToggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // ignore inside restricted iframes
    }
  };

  const handleBackToLobby = () => {
    setPaused(false);
    setConfirmExit(false);
    setActivePuzzle(null);
    setConnStatus(null);
    setConnError(false);
    engineRef.current?.destroy();
    setSnapshot(null);
  };

  const localPlayer = snapshot ? snapshot.players[engineRef.current?.localPlayerId || ''] : null;

  const handleAssetsReady = useCallback(() => {
    setAssetsReady(true);
  }, []);

  const handleLoaderDone = useCallback(() => {
    setShowLoadingScreen(false);
  }, []);

  return (
    <div className="relative flex h-dvh w-screen items-center justify-center bg-[#060a14] overflow-hidden select-none">
      {/* Locked 16:9 Proportional Main Game Viewport */}
      <div
        style={{
          width: 'min(100vw, calc(100dvh * 16 / 9))',
          height: 'min(100dvh, calc(100vw * 9 / 16))',
          aspectRatio: '16 / 9',
        }}
        className="relative aspect-video shrink-0 overflow-hidden bg-[#0f172a] shadow-2xl"
      >
        <canvas
          ref={canvasRef}
          width={canvasSize.width}
          height={canvasSize.height}
          onClick={handleCanvasClick}
          className="block h-full w-full bg-[#0f172a] cursor-crosshair"
        />
      </div>

      {/* Lobby / Waiting Room (shown once all preloaded assets are ready) */}
      {assetsReady && (!snapshot || snapshot.phase === 'LOBBY' || snapshot.phase === 'WAITING_ROOM') && (
        <LobbyOverlay
          snapshot={snapshot}
          localPlayerId={engineRef.current?.localPlayerId || ''}
          isHost={Boolean(engineRef.current?.isHost)}
          connectionStatus={connStatus}
          connectionError={connError}
          rolePreference={rolePreference}
          onChangeRolePreference={setRolePreference}
          onCreateHost={(name, colorId, visorOn) => {
            setConnError(false);
            engineRef.current?.createMultiplayerRoom(name, colorId, visorOn);
          }}
          onJoinRoom={(code, name, colorId, visorOn) => {
            setConnError(false);
            engineRef.current?.joinMultiplayerRoom(code, name, colorId, visorOn);
          }}
          onStartSolo={(name, colorId, visorOn, pref) => {
            setConnError(false);
            engineRef.current?.startSoloMode(name, colorId, visorOn, pref);
          }}
          onStartMultiplayerRound={() => engineRef.current?.startRound(rolePreference)}
          onLeaveWaitingRoom={handleBackToLobby}
        />
      )}

      {/* Active Playing HUD + Touch Controls */}
      {snapshot && snapshot.phase === 'PLAYING' && localPlayer && (
        <>
          <GameHud
            snapshot={snapshot}
            localPlayer={localPlayer}
            muted={muted}
            isFullscreen={isFullscreen}
            compactMobile={compactMobile}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onOpenPause={() => setPaused(true)}
            onRequestExit={() => setConfirmExit(true)}
          />

          {showTouchControls &&
            !activePuzzle &&
            !paused &&
            !confirmExit &&
            !localPlayer.ejected &&
            !localPlayer.kidnapped && (
              <TouchControls
                onVectorChange={(vx, vy) => {
                  joystickVecRef.current = { x: vx, y: vy };
                }}
                onAction={handlePrimaryInteract}
                onSabotageStation={handleSabotageNearest}
                onKidnap={handleKidnapNearest}
                actionLabel={proximityHud.actionLabel}
                actionEnabled={proximityHud.actionEnabled}
                role={localPlayer.role}
                sabotageCooldown={snapshot.sabotageCooldown}
                kidnapCooldown={snapshot.kidnapCooldown}
                canSabotageNearest={proximityHud.canSabotageNearest}
                canKidnapNearest={proximityHud.canKidnapNearest}
              />
            )}

          {localPlayer.kidnapped && !localPlayer.ejected && (
            <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center px-4">
              <div className="flex items-center gap-2.5 rounded-xl border border-fuchsia-500/70 bg-purple-950/90 px-4 py-2.5 text-xs sm:text-sm font-semibold text-fuchsia-100 shadow-2xl">
                <Lock className="h-4 w-4 text-fuchsia-400 shrink-0" />
                <span>
                  Anda sedang diculik Saboteur! Tunggu rekan Teknisi memperbaiki seluruh modul sabotase untuk bebas.
                </span>
              </div>
            </div>
          )}
        </>
      )}

      {/* Interactive Module Repair Puzzle Modal */}
      {activePuzzle && snapshot?.phase === 'PLAYING' && (
        <ModulePuzzleModal
          station={activePuzzle.station}
          question={activePuzzle.question}
          onSubmit={(success) => {
            const sid = activePuzzle.station.id;
            if (success) {
              rendererRef.current.spawnBurst(
                activePuzzle.station.x,
                activePuzzle.station.y,
                '#10b981',
                28
              );
            } else {
              rendererRef.current.spawnBurst(
                activePuzzle.station.x,
                activePuzzle.station.y,
                '#ef4444',
                28
              );
              rendererRef.current.triggerShake(9);
            }
            engineRef.current?.submitRepairResult(sid, success);
            setActivePuzzle(null);
          }}
          onClose={() => {
            engineRef.current?.setLocalRepairing(null);
            setActivePuzzle(null);
          }}
        />
      )}

      {/* Emergency Shutdown Chat & Voting Modal */}
      {snapshot && snapshot.phase === 'EMERGENCY_MEETING' && snapshot.meeting && (
        <EmergencyMeetingModal
          meeting={snapshot.meeting}
          players={snapshot.players}
          localPlayerId={engineRef.current?.localPlayerId || ''}
          onVote={(targetId) => engineRef.current?.submitVote(targetId)}
          onSendChat={(text) => engineRef.current?.sendMeetingChat(text)}
        />
      )}

      {/* Pause Modal */}
      {paused && !confirmExit && snapshot?.phase === 'PLAYING' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-[#0d1526] p-6 shadow-2xl space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-100">Misi Dijeda</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Gunakan WASD atau Tombol Panah untuk bergerak. Tekan [E] di depan modul yang berkedip merah untuk memperbaikinya.
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 py-2.5 text-sm font-semibold text-slate-950 transition-colors"
              >
                Lanjutkan Misi
              </button>
              <button
                type="button"
                onClick={handleBackToLobby}
                className="w-full rounded-lg border border-rose-500/50 bg-rose-950/70 hover:bg-rose-900 py-2.5 text-sm font-semibold text-rose-100 transition-colors"
              >
                Keluar ke Lobi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit Confirmation Modal */}
      {confirmExit && snapshot && snapshot.phase !== 'LOBBY' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-sm rounded-xl border border-rose-500/40 bg-[#0d1526] p-6 shadow-2xl space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-100">Keluar dari Game?</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Anda akan meninggalkan ruangan <span className="font-mono font-bold text-cyan-300">{snapshot.roomCode}</span> dan kembali ke layar Lobi utama.
            </p>
            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 py-2.5 text-sm font-medium text-slate-200 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleBackToLobby}
                className="flex-1 rounded-lg bg-rose-600 hover:bg-rose-500 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over / Mission Report & Teacher CSV Export */}
      {snapshot && snapshot.phase === 'GAME_OVER' && (
        <MissionReportModal
          snapshot={snapshot}
          isHost={Boolean(engineRef.current?.isHost)}
          onPlayAgain={() => engineRef.current?.startRound(rolePreference)}
          onBackToLobby={handleBackToLobby}
        />
      )}

      {/* Force Landscape Overlay (z-index: 9998) whenever screen height > width */}
      {isPortrait && <LandscapeLockOverlay />}

      {/* Asset Preloader Loading Screen (z-index: 9999) */}
      {showLoadingScreen && (
        <LoadingScreen onAssetsReady={handleAssetsReady} onReady={handleLoaderDone} />
      )}
    </div>
  );
}
