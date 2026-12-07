import Peer, { DataConnection } from 'peerjs';
import { soundEngine } from '../audio/soundEngine';
import { BotManager } from './bots';
import {
  ClientToHostMessage,
  HostToClientMessage,
  PlayerState,
  Role,
  RoomSnapshot,
  StationId,
  StationState,
  UNIFORM_COLORS,
} from './types';
import { SPAWN_POINTS, createInitialStations } from './world';

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'esab-reactor-';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

export function getTechnicianRank(player: PlayerState): string {
  if (player.role === 'SABOTEUR') {
    return player.ejected ? 'Saboteur Tertangkap' : 'Phantom Saboteur';
  }
  if (player.stats.score >= 350 && player.stats.mistakes === 0) return 'Master Engineer';
  if (player.stats.score >= 220) return 'Circuit Specialist';
  if (player.stats.score >= 100) return 'Lab Technician';
  return 'Apprentice';
}

export interface EngineCallbacks {
  onSnapshotChange: (snapshot: RoomSnapshot) => void;
  onConnectionStatus: (status: string, isError?: boolean) => void;
  onSoundEvent: (event: 'SPARK' | 'REPAIR' | 'SABOTAGE' | 'BLACKOUT' | 'EMERGENCY' | 'KIDNAP') => void;
}

export class GameEngine {
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private clientConns: Map<string, DataConnection> = new Map();
  private botManager = new BotManager();
  private callbacks: EngineCallbacks;

  public localPlayerId: string = '';
  public isHost: boolean = false;
  public snapshot: RoomSnapshot | null = null;

  // Lerp targets for remote players on client/host
  public remoteTargets: Record<
    string,
    { x: number; y: number; vx: number; vy: number; facing: number; frame: 0 | 1 | 2 | 3; flipX: boolean; walkPhase: number }
  > = {};

  private lastSyncSent = 0;
  private eventCounter = 1;
  private lastKnownPhase: string = '';
  private lastKnownBlackout = false;
  private lastKnownDamagedCount = 0;
  private lastKnownKidnappedCount = 0;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
  }

  public destroy(): void {
    this.clientConns.forEach((conn) => {
      try {
        conn.close();
      } catch {
        // ignore
      }
    });
    this.clientConns.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.botManager.reset();
    this.snapshot = null;
    this.remoteTargets = {};
  }

  public startSoloMode(
    studentName: string,
    colorId: string,
    visorOn: boolean,
    preferredRole: 'RANDOM' | Role = 'RANDOM'
  ): void {
    this.destroy();
    this.isHost = true;
    this.localPlayerId = `host-${Math.random().toString(36).slice(2, 8)}`;

    const otherColors = UNIFORM_COLORS.filter((c) => c.id !== colorId);
    const botPresets = [
      { name: '02_Raka', colorId: otherColors[0]?.id || 'red', visorOn: true },
      { name: '14_Sinta', colorId: otherColors[1]?.id || 'green', visorOn: false },
      { name: '21_Diko', colorId: otherColors[2]?.id || 'yellow', visorOn: true },
      { name: '09_Laras', colorId: otherColors[3]?.id || 'purple', visorOn: false },
    ];

    const players: Record<string, PlayerState> = {};
    players[this.localPlayerId] = this.makePlayer(
      this.localPlayerId,
      studentName,
      colorId,
      visorOn,
      0,
      false,
      true
    );

    botPresets.forEach((bp, idx) => {
      const bid = `bot-${idx + 1}`;
      players[bid] = this.makePlayer(bid, bp.name, bp.colorId, bp.visorOn, idx + 1, true, false);
    });

    this.snapshot = {
      roomCode: 'SOLO',
      phase: 'WAITING_ROOM',
      mode: 'SOLO',
      players,
      stations: createInitialStations(),
      stability: 50,
      timeRemaining: 240,
      isBlackout: false,
      sabotageCooldown: 8,
      kidnapCooldown: 10,
      emergencyCooldown: 10,
      meeting: null,
      winner: null,
      winReason: null,
      lastEventBanner: null,
    };

    this.startRound(preferredRole);
  }

  public createMultiplayerRoom(studentName: string, colorId: string, visorOn: boolean): void {
    this.destroy();
    this.isHost = true;
    this.localPlayerId = `host-${Math.random().toString(36).slice(2, 8)}`;
    const roomCode = generateRoomCode();
    const peerId = `${PEER_PREFIX}${roomCode}`;

    this.callbacks.onConnectionStatus('Membuka saluran WebRTC Host...');

    const peer = new Peer(peerId);
    this.peer = peer;

    peer.on('open', () => {
      const players: Record<string, PlayerState> = {};
      players[this.localPlayerId] = this.makePlayer(
        this.localPlayerId,
        studentName,
        colorId,
        visorOn,
        0,
        false,
        true
      );
      this.snapshot = {
        roomCode,
        phase: 'WAITING_ROOM',
        mode: 'MULTIPLAYER',
        players,
        stations: createInitialStations(),
        stability: 50,
        timeRemaining: 240,
        isBlackout: false,
        sabotageCooldown: 8,
        kidnapCooldown: 10,
        emergencyCooldown: 10,
        meeting: null,
        winner: null,
        winReason: null,
        lastEventBanner: null,
      };
      this.callbacks.onConnectionStatus(`Ruangan ${roomCode} aktif. Menunggu siswa lain...`);
      this.emitSnapshot();
    });

    peer.on('connection', (conn) => {
      conn.on('data', (raw) => {
        const msg = raw as ClientToHostMessage;
        this.handleClientMessage(conn, msg);
      });
      conn.on('close', () => {
        // Remove disconnected client if in waiting room or mark ejected
        let removedId: string | null = null;
        this.clientConns.forEach((c, pid) => {
          if (c === conn) removedId = pid;
        });
        if (removedId && this.snapshot) {
          this.clientConns.delete(removedId);
          if (this.snapshot.phase === 'WAITING_ROOM') {
            delete this.snapshot.players[removedId];
          } else if (this.snapshot.players[removedId]) {
            this.snapshot.players[removedId].ejected = true;
          }
          this.broadcastState();
          this.emitSnapshot();
        }
      });
    });

    peer.on('error', (err) => {
      this.callbacks.onConnectionStatus(
        `Koneksi PeerJS gagal (${err.type}). Coba buat ruangan baru atau gunakan Mode Solo.`,
        true
      );
    });
  }

  public joinMultiplayerRoom(
    roomCodeInput: string,
    studentName: string,
    colorId: string,
    visorOn: boolean
  ): void {
    this.destroy();
    this.isHost = false;
    const roomCode = roomCodeInput.trim().toUpperCase();
    this.localPlayerId = `cli-${Math.random().toString(36).slice(2, 8)}`;

    this.callbacks.onConnectionStatus(`Menghubungkan ke ruangan ${roomCode}...`);
    const peer = new Peer();
    this.peer = peer;

    peer.on('open', () => {
      const conn = peer.connect(`${PEER_PREFIX}${roomCode}`, { reliable: true });
      this.hostConn = conn;

      const timeout = window.setTimeout(() => {
        if (!this.snapshot) {
          this.callbacks.onConnectionStatus(
            `Tidak menemukan ruangan ${roomCode}. Pastikan Host aktif dan kode benar.`,
            true
          );
        }
      }, 9000);

      conn.on('open', () => {
        const req: ClientToHostMessage = {
          type: 'JOIN_REQUEST',
          playerId: this.localPlayerId,
          name: studentName,
          colorId,
          visorOn,
        };
        conn.send(req);
      });

      conn.on('data', (raw) => {
        window.clearTimeout(timeout);
        const msg = raw as HostToClientMessage;
        if (msg.type === 'JOIN_REJECTED') {
          this.callbacks.onConnectionStatus(msg.reason, true);
          this.destroy();
          return;
        }
        if (msg.type === 'JOIN_ACCEPTED' || msg.type === 'STATE_SYNC') {
          this.applyHostSnapshot(msg.snapshot);
        }
      });

      conn.on('close', () => {
        this.callbacks.onConnectionStatus('Koneksi ke Host terputus.', true);
      });

      conn.on('error', () => {
        window.clearTimeout(timeout);
        this.callbacks.onConnectionStatus('Gagal terhubung ke Host ruangan.', true);
      });
    });

    peer.on('error', (err) => {
      this.callbacks.onConnectionStatus(`Kesalahan jaringan WebRTC: ${err.type}`, true);
    });
  }

  private applyHostSnapshot(incoming: RoomSnapshot): void {
    // Detect audio cues on state transitions
    const kidnappedCount = Object.values(incoming.players).filter((p) => p.kidnapped).length;
    if (this.snapshot) {
      if (incoming.isBlackout && !this.lastKnownBlackout) {
        this.callbacks.onSoundEvent('BLACKOUT');
      }
      if (kidnappedCount > this.lastKnownKidnappedCount) {
        this.callbacks.onSoundEvent('KIDNAP');
      }
      if (incoming.phase === 'EMERGENCY_MEETING' && this.lastKnownPhase !== 'EMERGENCY_MEETING') {
        this.callbacks.onSoundEvent('EMERGENCY');
      }
      const damagedCount = Object.values(incoming.stations).filter((s) => s.damaged).length;
      if (damagedCount > this.lastKnownDamagedCount && !incoming.isBlackout) {
        this.callbacks.onSoundEvent('SABOTAGE');
      } else if (damagedCount < this.lastKnownDamagedCount) {
        this.callbacks.onSoundEvent('REPAIR');
      }
      this.lastKnownDamagedCount = damagedCount;
      this.lastKnownBlackout = incoming.isBlackout;
      this.lastKnownKidnappedCount = kidnappedCount;
      this.lastKnownPhase = incoming.phase;
    } else {
      this.lastKnownDamagedCount = Object.values(incoming.stations).filter((s) => s.damaged).length;
      this.lastKnownBlackout = incoming.isBlackout;
      this.lastKnownKidnappedCount = kidnappedCount;
      this.lastKnownPhase = incoming.phase;
    }

    // Store remote player positions in lerpTargets while preserving smooth interpolated positions
    const prevPlayers = this.snapshot?.players || {};
    const mergedPlayers: Record<string, PlayerState> = {};

    for (const [id, p] of Object.entries(incoming.players)) {
      if (id === this.localPlayerId && prevPlayers[id] && incoming.phase === 'PLAYING' && this.snapshot?.phase === 'PLAYING') {
        // Keep local responsive client position, accept authoritative role/ejected/stats/repair
        mergedPlayers[id] = {
          ...p,
          x: prevPlayers[id].x,
          y: prevPlayers[id].y,
          vx: prevPlayers[id].vx,
          vy: prevPlayers[id].vy,
          facing: prevPlayers[id].facing,
          frame: p.isRepairing ? 3 : prevPlayers[id].frame,
          flipX: prevPlayers[id].flipX,
          walkPhase: prevPlayers[id].walkPhase,
        };
      } else if (id !== this.localPlayerId && prevPlayers[id] && incoming.phase === 'PLAYING') {
        this.remoteTargets[id] = {
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          facing: p.facing,
          frame: p.frame,
          flipX: p.flipX,
          walkPhase: p.walkPhase,
        };
        mergedPlayers[id] = {
          ...p,
          x: prevPlayers[id].x,
          y: prevPlayers[id].y,
        };
      } else {
        this.remoteTargets[id] = {
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          facing: p.facing,
          frame: p.frame,
          flipX: p.flipX,
          walkPhase: p.walkPhase,
        };
        mergedPlayers[id] = { ...p };
      }
    }

    this.snapshot = {
      ...incoming,
      players: mergedPlayers,
    };
    this.emitSnapshot();
  }

  public startRound(forcedLocalRole: 'RANDOM' | Role = 'RANDOM'): void {
    if (!this.isHost || !this.snapshot) return;
    this.botManager.reset();

    const playerIds = Object.keys(this.snapshot.players);
    const saboteurCount = playerIds.length >= 6 ? 2 : 1;

    // Assign roles
    let saboteurIds: Set<string>;
    if (forcedLocalRole === 'SABOTEUR') {
      saboteurIds = new Set([this.localPlayerId]);
    } else if (forcedLocalRole === 'TECHNICIAN') {
      const others = playerIds.filter((id) => id !== this.localPlayerId);
      const picked = others[Math.floor(Math.random() * others.length)];
      saboteurIds = new Set(picked ? [picked] : []);
    } else {
      const shuffled = [...playerIds].sort(() => Math.random() - 0.5);
      saboteurIds = new Set(shuffled.slice(0, saboteurCount));
    }

    this.remoteTargets = {};
    playerIds.forEach((id, idx) => {
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      const p = this.snapshot!.players[id];
      p.x = sp.x;
      p.y = sp.y;
      p.vx = 0;
      p.vy = 0;
      p.facing = 0;
      p.frame = 0;
      p.flipX = false;
      p.walkPhase = 0;
      p.ejected = false;
      p.kidnapped = false;
      p.isRepairing = false;
      p.repairingStationId = null;
      p.role = saboteurIds.has(id) ? 'SABOTEUR' : 'TECHNICIAN';
      p.stats = { repairs: 0, mistakes: 0, correctVotes: 0, sabotages: 0, score: 0 };
      if (!p.isBot && id !== this.localPlayerId) {
        this.remoteTargets[id] = {
          x: sp.x,
          y: sp.y,
          vx: 0,
          vy: 0,
          facing: 0,
          frame: 0,
          flipX: false,
          walkPhase: 0,
        };
      }
    });

    this.snapshot.phase = 'PLAYING';
    this.snapshot.stations = createInitialStations();
    this.snapshot.stability = 50;
    this.snapshot.timeRemaining = 240;
    this.snapshot.isBlackout = false;
    this.snapshot.sabotageCooldown = 10;
    this.snapshot.kidnapCooldown = 10;
    this.snapshot.emergencyCooldown = 12;
    this.snapshot.meeting = null;
    this.snapshot.winner = null;
    this.snapshot.winReason = null;
    this.snapshot.lastEventBanner = {
      id: ++this.eventCounter,
      text: 'Misi Dimulai! Stabilkan Reaktor ke 100% atau temukan Saboteur.',
      tone: 'info',
    };

    this.broadcastState();
    this.emitSnapshot();
  }

  public updateLocalMotion(
    x: number,
    y: number,
    vx: number,
    vy: number,
    facing: number,
    frame: 0 | 1 | 2 | 3,
    flipX: boolean,
    walkPhase: number
  ): void {
    if (!this.snapshot || !this.snapshot.players[this.localPlayerId]) return;
    const lp = this.snapshot.players[this.localPlayerId];
    lp.x = x;
    lp.y = y;
    lp.vx = vx;
    lp.vy = vy;
    lp.facing = facing;
    lp.frame = lp.isRepairing ? 3 : frame;
    lp.flipX = flipX;
    lp.walkPhase = walkPhase;

    if (!this.isHost && this.hostConn?.open) {
      const now = performance.now();
      const isStopping = vx === 0 && vy === 0;
      if (isStopping || now - this.lastSyncSent >= 45) {
        this.lastSyncSent = now;
        const msg: ClientToHostMessage = {
          type: 'MOVE_INPUT',
          playerId: this.localPlayerId,
          x,
          y,
          vx,
          vy,
          facing,
          frame: lp.frame,
          flipX,
          walkPhase,
        };
        this.hostConn.send(msg);
      }
    }
  }

  public interpolateRemotePlayers(dt: number): void {
    if (!this.snapshot) return;
    const alpha = Math.min(1, dt * 14);
    for (const [id, target] of Object.entries(this.remoteTargets)) {
      if (id === this.localPlayerId) continue;
      const p = this.snapshot.players[id];
      if (!p || (this.isHost && p.isBot)) continue;
      p.x += (target.x - p.x) * alpha;
      p.y += (target.y - p.y) * alpha;
      p.vx = target.vx;
      p.vy = target.vy;
      p.facing = target.facing;
      p.frame = p.isRepairing ? 3 : target.frame;
      p.flipX = target.flipX;
      p.walkPhase = target.walkPhase;
    }
  }

  public setLocalRepairing(stationId: StationId | null): void {
    if (!this.snapshot) return;
    if (this.isHost) {
      this.applySetRepairing(this.localPlayerId, stationId);
    } else if (this.hostConn?.open) {
      this.hostConn.send({
        type: 'SET_REPAIRING',
        playerId: this.localPlayerId,
        stationId,
      } satisfies ClientToHostMessage);
    }
  }

  public submitRepairResult(stationId: StationId, success: boolean): void {
    if (!this.snapshot) return;
    if (this.isHost) {
      this.applySubmitRepair(this.localPlayerId, stationId, success);
    } else if (this.hostConn?.open) {
      this.hostConn.send({
        type: 'SUBMIT_REPAIR',
        playerId: this.localPlayerId,
        stationId,
        success,
      } satisfies ClientToHostMessage);
    }
  }

  public triggerSabotage(stationId: StationId): void {
    if (!this.snapshot) return;
    if (this.isHost) {
      this.applySabotage(this.localPlayerId, stationId);
    } else if (this.hostConn?.open) {
      this.hostConn.send({
        type: 'SABOTAGE_ACTION',
        playerId: this.localPlayerId,
        stationId,
      } satisfies ClientToHostMessage);
    }
  }

  public triggerKidnap(targetId: string): void {
    if (!this.snapshot) return;
    if (this.isHost) {
      this.applyKidnap(this.localPlayerId, targetId);
    } else if (this.hostConn?.open) {
      this.hostConn.send({
        type: 'KIDNAP_ACTION',
        playerId: this.localPlayerId,
        targetId,
      } satisfies ClientToHostMessage);
    }
  }

  public callEmergencyMeeting(): void {
    if (!this.snapshot) return;
    if (this.isHost) {
      this.applyCallEmergency(this.localPlayerId);
    } else if (this.hostConn?.open) {
      this.hostConn.send({
        type: 'CALL_EMERGENCY',
        playerId: this.localPlayerId,
      } satisfies ClientToHostMessage);
    }
  }

  public sendMeetingChat(text: string): void {
    const clean = text.trim();
    if (!clean || !this.snapshot) return;
    if (this.isHost) {
      this.applyMeetingChat(this.localPlayerId, clean);
    } else if (this.hostConn?.open) {
      this.hostConn.send({
        type: 'MEETING_CHAT',
        playerId: this.localPlayerId,
        text: clean,
      } satisfies ClientToHostMessage);
    }
  }

  public submitVote(targetId: string): void {
    if (!this.snapshot) return;
    if (this.isHost) {
      this.applyMeetingVote(this.localPlayerId, targetId);
    } else if (this.hostConn?.open) {
      this.hostConn.send({
        type: 'MEETING_VOTE',
        playerId: this.localPlayerId,
        targetId,
      } satisfies ClientToHostMessage);
    }
  }

  // Host Tick Simulation (called at ~20Hz or inside rAF accumulator)
  public stepHostSimulation(dt: number): boolean {
    if (!this.isHost || !this.snapshot) return false;
    const snap = this.snapshot;

    if (snap.phase === 'PLAYING') {
      // Timers
      snap.timeRemaining = Math.max(0, snap.timeRemaining - dt);
      if (snap.sabotageCooldown > 0) {
        snap.sabotageCooldown = Math.max(0, snap.sabotageCooldown - dt);
      }
      if (snap.kidnapCooldown > 0) {
        snap.kidnapCooldown = Math.max(0, snap.kidnapCooldown - dt);
      }
      if (snap.emergencyCooldown > 0) {
        snap.emergencyCooldown = Math.max(0, snap.emergencyCooldown - dt);
      }

      // Stability drain & automatic blackout based on damaged stations
      const damagedCount = (Object.values(snap.stations) as StationState[]).filter((s) => s.damaged).length;
      snap.isBlackout = damagedCount > 0;
      if (damagedCount > 0) {
        const perStationDrain = snap.mode === 'SOLO' ? 0.11 : 0.2;
        const drainRate = damagedCount * perStationDrain; // % per sec
        snap.stability = Math.max(0, snap.stability - drainRate * dt);
      } else {
        Object.values(snap.players).forEach((pl) => {
          if (pl.kidnapped) pl.kidnapped = false;
        });
      }

      // Step AI Bots
      this.botManager.stepBots(
        snap,
        dt,
        (botId, sid) => this.applySubmitRepair(botId, sid, true),
        (botId, sid) => this.applySabotage(botId, sid),
        (botId, targetId) => this.applyKidnap(botId, targetId)
      );

      // Check win/loss conditions
      if (snap.stability >= 100) {
        snap.stability = 100;
        this.finishGame('TECHNICIAN', 'Reaktor berhasil distabilkan hingga 100%!');
      } else if (snap.stability <= 0) {
        snap.stability = 0;
        this.finishGame('SABOTEUR', 'Stabilitas reaktor kolaps mencapai 0%!');
      } else if (snap.timeRemaining <= 0) {
        this.finishGame('SABOTEUR', 'Waktu praktikum habis sebelum reaktor stabil 100%!');
      }

      return true;
    }

    if (snap.phase === 'EMERGENCY_MEETING' && snap.meeting) {
      if (!snap.meeting.resolved) {
        snap.meeting.timeRemaining = Math.max(0, snap.meeting.timeRemaining - dt);

        // Bots cast votes naturally within first 4 seconds
        for (const p of Object.values(snap.players)) {
          if (p.isBot && !p.ejected && !p.kidnapped && !snap.meeting.votes[p.id] && snap.meeting.timeRemaining < 41) {
            const candidates = Object.values(snap.players).filter((c) => !c.ejected && c.id !== p.id);
            if (Math.random() < 0.35 || candidates.length === 0) {
              snap.meeting.votes[p.id] = 'SKIP';
            } else {
              const pick = candidates[Math.floor(Math.random() * candidates.length)];
              snap.meeting.votes[p.id] = pick.id;
            }
          }
        }

        const living = Object.values(snap.players).filter((p) => !p.ejected && !p.kidnapped);
        const allVoted = living.every((p) => Boolean(snap.meeting!.votes[p.id]));

        if (allVoted || snap.meeting.timeRemaining <= 0) {
          this.resolveMeetingVotes();
        }
      } else {
        snap.meeting.timeRemaining -= dt;
        if (snap.meeting.timeRemaining <= 0) {
          this.closeMeetingAndCheckWin();
        }
      }
      return true;
    }

    return false;
  }

  public broadcastTick(): void {
    if (!this.isHost || !this.snapshot) return;
    this.broadcastState();
    this.emitSnapshot();
  }

  private handleClientMessage(conn: DataConnection, msg: ClientToHostMessage): void {
    if (!this.snapshot) return;

    switch (msg.type) {
      case 'JOIN_REQUEST': {
        if (this.snapshot.phase !== 'WAITING_ROOM') {
          conn.send({
            type: 'JOIN_REJECTED',
            reason: 'Misi sudah dimulai. Tunggu ronde berikutnya.',
          } satisfies HostToClientMessage);
          return;
        }
        if (Object.keys(this.snapshot.players).length >= 10) {
          conn.send({
            type: 'JOIN_REJECTED',
            reason: 'Ruangan sudah penuh (maksimal 10 siswa).',
          } satisfies HostToClientMessage);
          return;
        }
        const idx = Object.keys(this.snapshot.players).length;
        this.snapshot.players[msg.playerId] = this.makePlayer(
          msg.playerId,
          msg.name,
          msg.colorId,
          msg.visorOn ?? true,
          idx,
          false,
          false
        );
        this.clientConns.set(msg.playerId, conn);
        conn.send({
          type: 'JOIN_ACCEPTED',
          snapshot: this.snapshot,
        } satisfies HostToClientMessage);
        this.broadcastState();
        this.emitSnapshot();
        break;
      }

      case 'MOVE_INPUT': {
        const p = this.snapshot.players[msg.playerId];
        if (p && !p.ejected && !p.kidnapped) {
          this.remoteTargets[msg.playerId] = {
            x: msg.x,
            y: msg.y,
            vx: msg.vx,
            vy: msg.vy,
            facing: msg.facing,
            frame: msg.frame,
            flipX: msg.flipX,
            walkPhase: msg.walkPhase,
          };
          p.x = msg.x;
          p.y = msg.y;
          p.vx = msg.vx;
          p.vy = msg.vy;
          p.facing = msg.facing;
          p.frame = p.isRepairing ? 3 : msg.frame;
          p.flipX = msg.flipX;
          p.walkPhase = msg.walkPhase;
        }
        break;
      }

      case 'SET_REPAIRING':
        this.applySetRepairing(msg.playerId, msg.stationId);
        break;

      case 'SUBMIT_REPAIR':
        this.applySubmitRepair(msg.playerId, msg.stationId, msg.success);
        break;

      case 'SABOTAGE_ACTION':
        this.applySabotage(msg.playerId, msg.stationId);
        break;

      case 'KIDNAP_ACTION':
        this.applyKidnap(msg.playerId, msg.targetId);
        break;

      case 'CALL_EMERGENCY':
        this.applyCallEmergency(msg.playerId);
        break;

      case 'MEETING_CHAT':
        this.applyMeetingChat(msg.playerId, msg.text);
        break;

      case 'MEETING_VOTE':
        this.applyMeetingVote(msg.playerId, msg.targetId);
        break;
    }
  }

  private applySetRepairing(playerId: string, stationId: StationId | null): void {
    if (!this.snapshot) return;
    const p = this.snapshot.players[playerId];
    if (!p || p.ejected || p.kidnapped) return;
    p.isRepairing = stationId !== null;
    p.repairingStationId = stationId;
    p.frame = p.isRepairing ? 3 : 0;
    this.broadcastState();
    this.emitSnapshot();
  }

  private applySubmitRepair(playerId: string, stationId: StationId, success: boolean): void {
    if (!this.snapshot || this.snapshot.phase !== 'PLAYING') return;
    const p = this.snapshot.players[playerId];
    const st = this.snapshot.stations[stationId];
    if (!p || !st || p.ejected || p.kidnapped) return;

    p.isRepairing = false;
    p.repairingStationId = null;

    if (success) {
      if (st.damaged) {
        st.damaged = false;
        st.activeRepairerId = null;
        const anyDamaged = (Object.values(this.snapshot.stations) as StationState[]).some(
          (s) => s.damaged
        );
        this.snapshot.isBlackout = anyDamaged;
        let freedCount = 0;
        if (!anyDamaged) {
          Object.values(this.snapshot.players).forEach((pl) => {
            if (pl.kidnapped) {
              pl.kidnapped = false;
              freedCount++;
            }
          });
        }
        this.snapshot.stability = Math.min(100, this.snapshot.stability + 16);
        p.stats.repairs += 1;
        p.stats.score += 100;
        this.snapshot.lastEventBanner = {
          id: ++this.eventCounter,
          text: anyDamaged
            ? `${p.name} memperbaiki ${st.code} (+16% Stabilitas)!`
            : freedCount > 0
            ? `${p.name} memperbaiki ${st.code}! Listrik pulih & ${freedCount} siswa yang diculik bebas!`
            : `${p.name} memperbaiki ${st.code} (+16% Stabilitas)! Listrik lab kembali normal.`,
          tone: 'success',
        };
        soundEngine.playRepairSuccess();
        this.callbacks.onSoundEvent('REPAIR');
      }
    } else {
      p.stats.mistakes += 1;
      p.stats.score = Math.max(0, p.stats.score - 20);
      this.snapshot.stability = Math.max(0, this.snapshot.stability - 4);
      this.snapshot.lastEventBanner = {
        id: ++this.eventCounter,
        text: `Korsleting di ${st.code}! ${p.name} salah kalibrasi (-4% Stabilitas).`,
        tone: 'danger',
      };
      soundEngine.playSpark();
      this.callbacks.onSoundEvent('SPARK');
    }

    if (this.snapshot.stability >= 100) {
      this.snapshot.stability = 100;
      this.finishGame('TECHNICIAN', 'Seluruh modul stabil! Daya reaktor berhasil distabilkan.');
    } else if (this.snapshot.stability <= 0) {
      this.snapshot.stability = 0;
      this.finishGame('SABOTEUR', 'Terlalu banyak korsleting! Reaktor padam total (0%).');
    }

    this.broadcastState();
    this.emitSnapshot();
  }

  private applySabotage(playerId: string, stationId: StationId): void {
    if (!this.snapshot || this.snapshot.phase !== 'PLAYING') return;
    const p = this.snapshot.players[playerId];
    if (!p || p.role !== 'SABOTEUR' || p.ejected || p.kidnapped) return;
    if (this.snapshot.sabotageCooldown > 0) return;

    const st = this.snapshot.stations[stationId];
    if (!st || st.damaged) return;
    st.damaged = true;
    st.damagedAt = Date.now();
    this.snapshot.isBlackout = true;
    this.snapshot.sabotageCooldown = 15;
    p.stats.sabotages += 1;
    p.stats.score += 80;
    this.snapshot.lastEventBanner = {
      id: ++this.eventCounter,
      text: `SABOTASE di ${st.code} (${st.shortLabel})! Seluruh area lab BLACKOUT hingga modul diperbaiki!`,
      tone: 'danger',
    };
    soundEngine.playBlackout();
    soundEngine.playSabotageAlarm();
    this.callbacks.onSoundEvent('BLACKOUT');

    this.broadcastState();
    this.emitSnapshot();
  }

  private applyKidnap(playerId: string, targetId: string): void {
    if (!this.snapshot || this.snapshot.phase !== 'PLAYING') return;
    const p = this.snapshot.players[playerId];
    const target = this.snapshot.players[targetId];
    if (!p || !target || p.role !== 'SABOTEUR' || p.ejected || p.kidnapped) return;
    if (target.role !== 'TECHNICIAN' || target.ejected || target.kidnapped) return;
    if (this.snapshot.kidnapCooldown > 0) return;

    const damagedCount = (Object.values(this.snapshot.stations) as StationState[]).filter(
      (s) => s.damaged
    ).length;
    if (damagedCount === 0) return;

    const dist = Math.hypot(target.x - p.x, target.y - p.y);
    if (dist > 155) return;

    target.kidnapped = true;
    target.isRepairing = false;
    target.repairingStationId = null;
    target.vx = 0;
    target.vy = 0;
    target.frame = 0;

    this.snapshot.kidnapCooldown = 18;
    p.stats.sabotages += 1;
    p.stats.score += 90;

    const freeTechs = Object.values(this.snapshot.players).filter(
      (pl) => pl.role === 'TECHNICIAN' && !pl.ejected && !pl.kidnapped
    );
    if (freeTechs.length === 0) {
      this.finishGame('SABOTEUR', 'Seluruh Teknisi berhasil diculik saat sabotase berlangsung!');
      this.broadcastState();
      this.emitSnapshot();
      return;
    }

    this.snapshot.lastEventBanner = {
      id: ++this.eventCounter,
      text: `PENCULIKAN: ${target.name} diculik Saboteur! Perbaiki seluruh modul sabotase untuk membebaskannya!`,
      tone: 'danger',
    };
    soundEngine.playKidnap();
    this.callbacks.onSoundEvent('KIDNAP');

    this.broadcastState();
    this.emitSnapshot();
  }

  private applyCallEmergency(playerId: string): void {
    if (!this.snapshot || this.snapshot.phase !== 'PLAYING') return;
    if (this.snapshot.emergencyCooldown > 0) return;
    const caller = this.snapshot.players[playerId];
    if (!caller || caller.ejected || caller.kidnapped) return;

    // Clear repairing states
    Object.values(this.snapshot.players).forEach((p) => {
      p.isRepairing = false;
      p.repairingStationId = null;
    });

    this.snapshot.phase = 'EMERGENCY_MEETING';
    this.snapshot.isBlackout = false;
    this.snapshot.meeting = {
      callerId: caller.id,
      callerName: caller.name,
      timeRemaining: 45,
      votes: {},
      chat: [
        {
          id: `sys-${Date.now()}`,
          senderId: 'SYSTEM',
          senderName: 'SISTEM REAKTOR',
          senderColorId: 'red',
          text: `${caller.name} menekan tombol Emergency Shutdown! Diskusikan dan pilih terduga Saboteur dalam 45 detik.`,
          timestamp: Date.now(),
          isSystem: true,
        },
      ],
      resolved: false,
      resultText: null,
    };

    soundEngine.playEmergencyKlaxon();
    this.callbacks.onSoundEvent('EMERGENCY');
    this.broadcastState();
    this.emitSnapshot();
  }

  private applyMeetingChat(playerId: string, text: string): void {
    if (!this.snapshot || this.snapshot.phase !== 'EMERGENCY_MEETING' || !this.snapshot.meeting) return;
    const p = this.snapshot.players[playerId];
    if (!p || p.ejected || p.kidnapped) return;

    this.snapshot.meeting.chat.push({
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      senderId: p.id,
      senderName: p.name,
      senderColorId: p.colorId,
      text: text.slice(0, 180),
      timestamp: Date.now(),
    });
    this.broadcastState();
    this.emitSnapshot();
  }

  private applyMeetingVote(playerId: string, targetId: string): void {
    if (!this.snapshot || this.snapshot.phase !== 'EMERGENCY_MEETING' || !this.snapshot.meeting) return;
    if (this.snapshot.meeting.resolved) return;
    const p = this.snapshot.players[playerId];
    if (!p || p.ejected || p.kidnapped) return;

    this.snapshot.meeting.votes[playerId] = targetId;
    this.broadcastState();
    this.emitSnapshot();
  }

  private resolveMeetingVotes(): void {
    if (!this.snapshot || !this.snapshot.meeting) return;
    const meeting = this.snapshot.meeting;
    meeting.resolved = true;
    meeting.timeRemaining = 3.5; // Show verdict for 3.5s

    const counts: Record<string, number> = {};
    Object.values(meeting.votes).forEach((t) => {
      counts[t] = (counts[t] || 0) + 1;
    });

    let topTarget: string | null = null;
    let topCount = 0;
    let tie = false;

    for (const [target, count] of Object.entries(counts)) {
      if (count > topCount) {
        topCount = count;
        topTarget = target;
        tie = false;
      } else if (count === topCount) {
        tie = true;
      }
    }

    if (!topTarget || topTarget === 'SKIP' || tie) {
      meeting.resultText = tie
        ? 'Hasil voting SERI. Tidak ada siswa yang dikeluarkan.'
        : 'Mayoritas memilih Lewati (Skip). Tidak ada yang dikeluarkan.';
    } else {
      const ejectedPlayer = this.snapshot.players[topTarget];
      if (ejectedPlayer) {
        ejectedPlayer.ejected = true;
        const wasSaboteur = ejectedPlayer.role === 'SABOTEUR';
        meeting.resultText = wasSaboteur
          ? `${ejectedPlayer.name} dikeluarkan! Ternyata dia adalah SABOTEUR!`
          : `${ejectedPlayer.name} dikeluarkan. Dia adalah Teknisi yang tidak bersalah.`;

        // Award +150 pts to voters who accurately caught a Saboteur
        if (wasSaboteur) {
          for (const [voterId, votedFor] of Object.entries(meeting.votes)) {
            if (votedFor === ejectedPlayer.id && this.snapshot.players[voterId]) {
              this.snapshot.players[voterId].stats.correctVotes += 1;
              this.snapshot.players[voterId].stats.score += 150;
            }
          }
        }
      }
    }

    this.broadcastState();
    this.emitSnapshot();
  }

  private closeMeetingAndCheckWin(): void {
    if (!this.snapshot) return;
    const living = Object.values(this.snapshot.players).filter((p) => !p.ejected);
    const livingSaboteurs = living.filter((p) => p.role === 'SABOTEUR');
    const livingTechs = living.filter((p) => p.role === 'TECHNICIAN');

    this.snapshot.meeting = null;
    this.snapshot.emergencyCooldown = 25;

    if (livingSaboteurs.length === 0) {
      this.finishGame('TECHNICIAN', 'Seluruh Saboteur berhasil diidentifikasi dan dikeluarkan!');
    } else if (livingSaboteurs.length >= livingTechs.length) {
      this.finishGame('SABOTEUR', 'Saboteur berhasil menguasai ruang kontrol reaktor!');
    } else {
      this.snapshot.phase = 'PLAYING';
      this.snapshot.isBlackout = (Object.values(this.snapshot.stations) as StationState[]).some(
        (s) => s.damaged
      );
      // Reset player positions safely around center
      living.forEach((p, idx) => {
        const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
        p.x = sp.x;
        p.y = sp.y;
        p.vx = 0;
        p.vy = 0;
        p.frame = 0;
        if (!p.isBot && p.id !== this.localPlayerId) {
          this.remoteTargets[p.id] = {
            x: sp.x,
            y: sp.y,
            vx: 0,
            vy: 0,
            facing: p.facing,
            frame: 0,
            flipX: p.flipX,
            walkPhase: p.walkPhase,
          };
        }
      });
    }

    this.broadcastState();
    this.emitSnapshot();
  }

  private finishGame(winner: Role, reason: string): void {
    if (!this.snapshot) return;
    this.snapshot.phase = 'GAME_OVER';
    this.snapshot.winner = winner;
    this.snapshot.winReason = reason;
    this.snapshot.isBlackout = false;

    // Bonus points for winning team
    Object.values(this.snapshot.players).forEach((p) => {
      if (p.role === winner) {
        p.stats.score += 100;
      }
    });
  }

  private makePlayer(
    id: string,
    name: string,
    colorId: string,
    visorOn: boolean,
    spawnIdx: number,
    isBot: boolean,
    isHost: boolean
  ): PlayerState {
    const sp = SPAWN_POINTS[spawnIdx % SPAWN_POINTS.length];
    return {
      id,
      name,
      colorId,
      visorOn,
      x: sp.x,
      y: sp.y,
      vx: 0,
      vy: 0,
      facing: 0,
      frame: 0,
      flipX: false,
      walkPhase: 0,
      role: 'TECHNICIAN',
      ejected: false,
      kidnapped: false,
      isBot,
      isHost,
      isRepairing: false,
      repairingStationId: null,
      stats: {
        repairs: 0,
        mistakes: 0,
        correctVotes: 0,
        sabotages: 0,
        score: 0,
      },
    };
  }

  private broadcastState(): void {
    if (!this.isHost || !this.snapshot) return;
    const msg: HostToClientMessage = {
      type: 'STATE_SYNC',
      snapshot: this.snapshot,
    };
    this.clientConns.forEach((conn) => {
      if (conn.open) {
        conn.send(msg);
      }
    });
  }

  private emitSnapshot(): void {
    if (!this.snapshot) return;
    // Deep-enough clone for React HUD updates without mutating references in-flight
    this.callbacks.onSnapshotChange(structuredClone(this.snapshot));
  }
}
