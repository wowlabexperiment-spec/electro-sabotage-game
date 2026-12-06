import { PlayerState, RoomSnapshot, StationId, StationState } from './types';
import {
  PLAYER_SPEED,
  distanceToRect,
  resolveMovementCollision,
} from './world';

export interface BotBrain {
  waypoints: { x: number; y: number }[];
  patrolTimer: number;
  actionTimer: number;
  targetStationId: StationId | null;
}

const ROOM_SPOTS: Record<StationId, { x: number; y: number }> = {
  '1': { x: 400, y: 490 },
  '2': { x: 1090, y: 450 },
  '3': { x: 1900, y: 450 },
  '4': { x: 2580, y: 490 },
  '5': { x: 400, y: 1520 },
  '6': { x: 1120, y: 1640 },
  '7': { x: 1860, y: 1640 },
  '8': { x: 2580, y: 1520 },
};

const PATROL_NODES: { x: number; y: number }[] = [
  { x: 1500, y: 740 },
  { x: 1500, y: 1100 },
  { x: 1200, y: 970 },
  { x: 1800, y: 970 },
  { x: 400, y: 970 },
  { x: 2590, y: 970 },
  ...Object.values(ROOM_SPOTS),
];

type Sector =
  | 'HUB'
  | 'CORR_L'
  | 'CORR_R'
  | 'CORR_B'
  | 'R1'
  | 'R2'
  | 'R3'
  | 'R4'
  | 'R5'
  | 'R6'
  | 'R7'
  | 'R8';

function getSector(x: number, y: number): Sector {
  if (x < 750 && y < 740) return 'R1';
  if (x >= 800 && x < 1410 && y < 680) return 'R2';
  if (x > 1590 && x <= 2190 && y < 680) return 'R3';
  if (x > 2240 && y < 740) return 'R4';
  if (x < 750 && y > 1200) return 'R5';
  if (x >= 800 && x < 1340 && y > 1350) return 'R6';
  if (x > 1660 && x <= 2190 && y > 1350) return 'R7';
  if (x > 2240 && y > 1200) return 'R8';
  if (x < 1180) return 'CORR_L';
  if (x > 1820) return 'CORR_R';
  if (y > 1210) return 'CORR_B';
  return 'HUB';
}

function buildPathTo(fromX: number, fromY: number, toX: number, toY: number): { x: number; y: number }[] {
  const path: { x: number; y: number }[] = [];
  const start = getSector(fromX, fromY);
  const end = getSector(toX, toY);

  if (start !== end) {
    // 1. Exit start room to corridor
    if (start === 'R1') {
      path.push({ x: 400, y: 780 }, { x: 400, y: 970 });
    } else if (start === 'R2') {
      path.push({ x: 1085, y: 760 }, { x: 1085, y: 970 });
    } else if (start === 'R3') {
      path.push({ x: 1915, y: 760 }, { x: 1915, y: 970 });
    } else if (start === 'R4') {
      path.push({ x: 2590, y: 780 }, { x: 2590, y: 970 });
    } else if (start === 'R5') {
      path.push({ x: 400, y: 1180 }, { x: 400, y: 970 });
    } else if (start === 'R8') {
      path.push({ x: 2590, y: 1180 }, { x: 2590, y: 970 });
    } else if (start === 'R6') {
      path.push({ x: 1340, y: 1635 }, { x: 1500, y: 1635 }, { x: 1500, y: 1120 });
    } else if (start === 'R7') {
      path.push({ x: 1660, y: 1635 }, { x: 1500, y: 1635 }, { x: 1500, y: 1120 });
    } else if (start === 'CORR_B') {
      path.push({ x: 1500, y: 1120 });
    }

    // 2. Route across Hub if changing wing
    const startLeft = start === 'R1' || start === 'R2' || start === 'R5' || start === 'CORR_L';
    const endLeft = end === 'R1' || end === 'R2' || end === 'R5' || end === 'CORR_L';
    const startRight = start === 'R3' || start === 'R4' || start === 'R8' || start === 'CORR_R';
    const endRight = end === 'R3' || end === 'R4' || end === 'R8' || end === 'CORR_R';

    if (startLeft && !endLeft) {
      path.push({ x: 1220, y: 970 });
    } else if (startRight && !endRight) {
      path.push({ x: 1780, y: 970 });
    }

    // 3. Enter destination room
    if (end === 'R1') {
      path.push({ x: 400, y: 970 }, { x: 400, y: 780 });
    } else if (end === 'R2') {
      path.push({ x: 1085, y: 970 }, { x: 1085, y: 760 });
    } else if (end === 'R3') {
      path.push({ x: 1915, y: 970 }, { x: 1915, y: 760 });
    } else if (end === 'R4') {
      path.push({ x: 2590, y: 970 }, { x: 2590, y: 780 });
    } else if (end === 'R5') {
      path.push({ x: 400, y: 970 }, { x: 400, y: 1180 });
    } else if (end === 'R8') {
      path.push({ x: 2590, y: 970 }, { x: 2590, y: 1180 });
    } else if (end === 'R6') {
      path.push({ x: 1500, y: 1120 }, { x: 1500, y: 1635 }, { x: 1340, y: 1635 });
    } else if (end === 'R7') {
      path.push({ x: 1500, y: 1120 }, { x: 1500, y: 1635 }, { x: 1660, y: 1635 });
    } else if (end === 'CORR_B') {
      path.push({ x: 1500, y: 1120 });
    } else if (end === 'CORR_L' && !startLeft) {
      path.push({ x: 1160, y: 970 });
    } else if (end === 'CORR_R' && !startRight) {
      path.push({ x: 1840, y: 970 });
    }
  }

  path.push({ x: toX, y: toY });
  return path;
}

export class BotManager {
  private brains: Record<string, BotBrain> = {};

  public reset(): void {
    this.brains = {};
  }

  public stepBots(
    snapshot: RoomSnapshot,
    dt: number,
    onBotRepairSuccess: (botId: string, stationId: StationId) => void,
    onBotSabotage: (botId: string, stationId: StationId) => void,
    onBotKidnap?: (botId: string, targetId: string) => void
  ): void {
    const stations = Object.values(snapshot.stations) as StationState[];

    for (const bot of Object.values(snapshot.players)) {
      if (!bot.isBot || bot.ejected) continue;
      if (bot.kidnapped) {
        bot.vx = 0;
        bot.vy = 0;
        bot.frame = 0;
        bot.isRepairing = false;
        bot.repairingStationId = null;
        continue;
      }

      if (!this.brains[bot.id]) {
        const node = PATROL_NODES[Math.floor(Math.random() * PATROL_NODES.length)];
        this.brains[bot.id] = {
          waypoints: buildPathTo(bot.x, bot.y, node.x, node.y),
          patrolTimer: 1 + Math.random() * 2,
          actionTimer: 0,
          targetStationId: null,
        };
      }

      const brain = this.brains[bot.id];
      if (bot.role === 'TECHNICIAN') {
        this.stepTechnicianBot(bot, brain, stations, dt, onBotRepairSuccess);
      } else {
        this.stepSaboteurBot(bot, brain, snapshot, stations, dt, onBotSabotage, onBotKidnap);
      }
    }
  }

  private stepTechnicianBot(
    bot: PlayerState,
    brain: BotBrain,
    stations: StationState[],
    dt: number,
    onBotRepairSuccess: (botId: string, stationId: StationId) => void
  ): void {
    if (bot.isRepairing && bot.repairingStationId) {
      const st = stations.find((s) => s.id === bot.repairingStationId);
      if (!st || !st.damaged) {
        bot.isRepairing = false;
        bot.repairingStationId = null;
        bot.frame = 0;
        brain.actionTimer = 0;
      } else {
        bot.vx = 0;
        bot.vy = 0;
        bot.frame = 3;
        brain.actionTimer -= dt;
        if (brain.actionTimer <= 0) {
          bot.isRepairing = false;
          bot.frame = 0;
          const sid = bot.repairingStationId;
          bot.repairingStationId = null;
          onBotRepairSuccess(bot.id, sid);
        }
        return;
      }
    }

    const damaged = stations.filter((s) => s.damaged);
    if (
      damaged.length > 0 &&
      (!brain.targetStationId || !stations.find((s) => s.id === brain.targetStationId)?.damaged)
    ) {
      damaged.sort(
        (a, b) =>
          Math.hypot(a.x - bot.x, a.y - bot.y) - Math.hypot(b.x - bot.x, b.y - bot.y)
      );
      const chosen = damaged[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * damaged.length)];
      brain.targetStationId = chosen.id;
      const spot = ROOM_SPOTS[chosen.id];
      brain.waypoints = buildPathTo(bot.x, bot.y, spot.x, spot.y);
    } else if (damaged.length === 0) {
      brain.targetStationId = null;
    }

    this.followWaypoints(bot, brain, dt, 0.85);

    if (brain.targetStationId) {
      const st = stations.find((s) => s.id === brain.targetStationId);
      if (st && st.damaged) {
        const dist = distanceToRect(bot.x, bot.y, st.x, st.y, st.width, st.height);
        if (dist <= 85) {
          bot.isRepairing = true;
          bot.repairingStationId = st.id;
          bot.frame = 3;
          bot.vx = 0;
          bot.vy = 0;
          brain.actionTimer = 7.5 + Math.random() * 3.0;
        }
      }
    }
  }

  private stepSaboteurBot(
    bot: PlayerState,
    brain: BotBrain,
    snapshot: RoomSnapshot,
    stations: StationState[],
    dt: number,
    onBotSabotage: (botId: string, stationId: StationId) => void,
    onBotKidnap?: (botId: string, targetId: string) => void
  ): void {
    const damagedCount = stations.filter((s) => s.damaged).length;
    if (onBotKidnap && damagedCount > 0 && snapshot.kidnapCooldown <= 0) {
      const freeTechs = Object.values(snapshot.players).filter(
        (p) => p.role === 'TECHNICIAN' && !p.ejected && !p.kidnapped
      );
      if (freeTechs.length >= 2) {
        const nearVictim = freeTechs.find((p) => Math.hypot(p.x - bot.x, p.y - bot.y) <= 105);
        if (nearVictim && Math.random() < dt * 2.5) {
          onBotKidnap(bot.id, nearVictim.id);
        }
      }
    }

    const healthy = stations.filter((s) => !s.damaged);
    if (snapshot.sabotageCooldown <= 0 && healthy.length > 0) {
      if (!brain.targetStationId || !healthy.find((s) => s.id === brain.targetStationId)) {
        const pick = healthy[Math.floor(Math.random() * healthy.length)];
        brain.targetStationId = pick.id;
        const spot = ROOM_SPOTS[pick.id];
        brain.waypoints = buildPathTo(bot.x, bot.y, spot.x, spot.y);
      }
    }

    this.followWaypoints(bot, brain, dt, 0.9);

    if (brain.targetStationId && snapshot.sabotageCooldown <= 0) {
      const st = stations.find((s) => s.id === brain.targetStationId);
      if (st && !st.damaged) {
        const dist = distanceToRect(bot.x, bot.y, st.x, st.y, st.width, st.height);
        if (dist <= 88) {
          onBotSabotage(bot.id, st.id);
          brain.targetStationId = null;
          const node = PATROL_NODES[Math.floor(Math.random() * PATROL_NODES.length)];
          brain.waypoints = buildPathTo(bot.x, bot.y, node.x, node.y);
        }
      }
    }
  }

  private followWaypoints(
    bot: PlayerState,
    brain: BotBrain,
    dt: number,
    speedScale: number
  ): void {
    if (brain.waypoints.length === 0) {
      bot.vx = 0;
      bot.vy = 0;
      bot.frame = 0;
      brain.patrolTimer -= dt;
      if (brain.patrolTimer <= 0 && !brain.targetStationId) {
        const node = PATROL_NODES[Math.floor(Math.random() * PATROL_NODES.length)];
        brain.waypoints = buildPathTo(bot.x, bot.y, node.x, node.y);
        brain.patrolTimer = 1.2 + Math.random() * 2.0;
      }
      return;
    }

    const target = brain.waypoints[0];
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 28) {
      brain.waypoints.shift();
      return;
    }

    const speed = PLAYER_SPEED * speedScale;
    let vx = (dx / dist) * speed;
    let vy = (dy / dist) * speed;

    const next = resolveMovementCollision(bot.x, bot.y, bot.x + vx * dt, bot.y + vy * dt);
    const moved = Math.hypot(next.x - bot.x, next.y - bot.y);

    if (moved < speed * dt * 0.25) {
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const side = bot.id.charCodeAt(bot.id.length - 1) % 2 === 0 ? 1 : -1;
      vx = perpX * speed * side;
      vy = perpY * speed * side;
      const slideNext = resolveMovementCollision(bot.x, bot.y, bot.x + vx * dt, bot.y + vy * dt);
      bot.x = slideNext.x;
      bot.y = slideNext.y;
    } else {
      bot.x = next.x;
      bot.y = next.y;
    }

    bot.vx = vx;
    bot.vy = vy;
    bot.facing = Math.atan2(vy, vx);
    if (Math.abs(vx) > 6) {
      bot.flipX = vx < 0;
    }
    bot.walkPhase += dt;
    bot.frame = Math.floor(bot.walkPhase * 7) % 2 === 0 ? 1 : 2;
  }
}
