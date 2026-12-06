import { PlayerState, StationId, StationState } from './types';

export const WORLD_WIDTH = 3000;
export const WORLD_HEIGHT = 2000;
export const VIEWPORT_WIDTH = 1280;
export const VIEWPORT_HEIGHT = 720;

export const PLAYER_RADIUS = 20;
export const PLAYER_SPEED = 320; // px per second across 3000x2000 lab
export const INTERACTION_RADIUS = 100;
export const STATION_AREA_RADIUS = 240;

export interface RectCollider {
  id: string;
  x: number; // top-left
  y: number; // top-left
  w: number;
  h: number;
  kind: 'wall' | 'console';
}

// Pusat Kontrol (x: 50%, y: 46%) => (1500, 920)
export const EMERGENCY_CONSOLE = {
  x: Math.round(WORLD_WIDTH * 0.5), // 1500
  y: Math.round(WORLD_HEIGHT * 0.46), // 920
  width: 96,
  height: 76,
};

export function createInitialStations(): Record<StationId, StationState> {
  return {
    // Ruang 1 - Kiri Atas (x: 13%, y: 20%) => (390, 400)
    '1': {
      id: '1',
      code: 'MODUL 1',
      title: 'Kalibrasi Resistor (4 Gelang IEC)',
      shortLabel: 'Resistor',
      x: Math.round(WORLD_WIDTH * 0.13), // 390
      y: Math.round(WORLD_HEIGHT * 0.2), // 400
      width: 96,
      height: 64,
      damaged: true,
      activeRepairerId: null,
      damagedAt: Date.now(),
    },
    // Ruang 2 - Tengah Kiri Atas (x: 37%, y: 18%) => (1110, 360)
    '2': {
      id: '2',
      code: 'MODUL 2',
      title: 'Bank Kapasitor & Baterai (Seri/Paralel)',
      shortLabel: 'Kapasitor',
      x: Math.round(WORLD_WIDTH * 0.37), // 1110
      y: Math.round(WORLD_HEIGHT * 0.18), // 360
      width: 96,
      height: 64,
      damaged: false,
      activeRepairerId: null,
      damagedAt: 0,
    },
    // Ruang 3 - Tengah Kanan Atas (x: 62%, y: 18%) => (1860, 360)
    '3': {
      id: '3',
      code: 'MODUL 3',
      title: 'Gerbang Logika Digital',
      shortLabel: 'Logika',
      x: Math.round(WORLD_WIDTH * 0.62), // 1860
      y: Math.round(WORLD_HEIGHT * 0.18), // 360
      width: 96,
      height: 64,
      damaged: true,
      activeRepairerId: null,
      damagedAt: Date.now(),
    },
    // Ruang 4 - Kanan Atas (x: 86%, y: 20%) => (2580, 400)
    '4': {
      id: '4',
      code: 'MODUL 4',
      title: 'Mikrokontroler & Pin I/O',
      shortLabel: 'MCU Pin',
      x: Math.round(WORLD_WIDTH * 0.86), // 2580
      y: Math.round(WORLD_HEIGHT * 0.2), // 400
      width: 96,
      height: 64,
      damaged: false,
      activeRepairerId: null,
      damagedAt: 0,
    },
    // Ruang 5 - Kiri Bawah (x: 13%, y: 80%) => (390, 1600)
    '5': {
      id: '5',
      code: 'MODUL 5',
      title: 'Penyearah & Polaritas Dioda/Elco',
      shortLabel: 'Polaritas',
      x: Math.round(WORLD_WIDTH * 0.13), // 390
      y: Math.round(WORLD_HEIGHT * 0.8), // 1600
      width: 96,
      height: 64,
      damaged: false,
      activeRepairerId: null,
      damagedAt: 0,
    },
    // Ruang 6 - Tengah Kiri Bawah (x: 37%, y: 82%) => (1110, 1640)
    '6': {
      id: '6',
      code: 'MODUL 6',
      title: 'Perakitan PCB & Soldering',
      shortLabel: 'PCB Solder',
      x: Math.round(WORLD_WIDTH * 0.37), // 1110
      y: Math.round(WORLD_HEIGHT * 0.82), // 1640
      width: 96,
      height: 64,
      damaged: true,
      activeRepairerId: null,
      damagedAt: Date.now(),
    },
    // Ruang 7 - Tengah Kanan Bawah (x: 62%, y: 82%) => (1860, 1640)
    '7': {
      id: '7',
      code: 'MODUL 7',
      title: 'Osiloskop & Gelombang Sinyal AC',
      shortLabel: 'Osiloskop',
      x: Math.round(WORLD_WIDTH * 0.62), // 1860
      y: Math.round(WORLD_HEIGHT * 0.82), // 1640
      width: 96,
      height: 64,
      damaged: false,
      activeRepairerId: null,
      damagedAt: 0,
    },
    // Ruang 8 - Kanan Bawah (x: 86%, y: 80%) => (2580, 1600)
    '8': {
      id: '8',
      code: 'MODUL 8',
      title: 'Multimeter & Hukum Ohm',
      shortLabel: 'Multimeter',
      x: Math.round(WORLD_WIDTH * 0.86), // 2580
      y: Math.round(WORLD_HEIGHT * 0.8), // 1600
      width: 96,
      height: 64,
      damaged: false,
      activeRepairerId: null,
      damagedAt: 0,
    },
  };
}

// Collision walls matching the 8-room layout and black voids on map.jpg (3000x2000).
// Every doorway is >= 170px wide so characters glide cleanly through all corridors.
export const LAB_COLLIDERS: RectCollider[] = [
  // Outer containment perimeter
  { id: 'wall-top', x: 0, y: 0, w: WORLD_WIDTH, h: 65, kind: 'wall' },
  { id: 'wall-bottom', x: 0, y: WORLD_HEIGHT - 55, w: WORLD_WIDTH, h: 55, kind: 'wall' },
  { id: 'wall-left', x: 0, y: 0, w: 50, h: WORLD_HEIGHT, kind: 'wall' },
  { id: 'wall-right', x: WORLD_WIDTH - 50, y: 0, w: 50, h: WORLD_HEIGHT, kind: 'wall' },

  // Vertical black voids between top 4 rooms
  { id: 'void-r1-r2', x: 745, y: 65, w: 80, h: 800, kind: 'wall' },
  { id: 'void-r2-r3', x: 1410, y: 65, w: 180, h: 560, kind: 'wall' },
  { id: 'void-r3-r4', x: 2175, y: 65, w: 80, h: 800, kind: 'wall' },

  // Horizontal dividers below Top Row Rooms -> Left/Right main corridors (y: 865..1075)
  // Ruang 1 doorway: x = 310..490 (180px wide)
  { id: 'div-r1-a', x: 50, y: 695, w: 260, h: 170, kind: 'wall' },
  { id: 'div-r1-b', x: 490, y: 695, w: 255, h: 170, kind: 'wall' },

  // Ruang 2 doorway: x = 995..1175 (180px wide)
  { id: 'div-r2-a', x: 825, y: 625, w: 170, h: 240, kind: 'wall' },
  { id: 'div-r2-b', x: 1175, y: 625, w: 100, h: 240, kind: 'wall' },

  // Ruang 3 doorway: x = 1825..2005 (180px wide)
  { id: 'div-r3-a', x: 1725, y: 625, w: 100, h: 240, kind: 'wall' },
  { id: 'div-r3-b', x: 2005, y: 625, w: 170, h: 240, kind: 'wall' },

  // Ruang 4 doorway: x = 2500..2680 (180px wide)
  { id: 'div-r4-a', x: 2255, y: 695, w: 245, h: 170, kind: 'wall' },
  { id: 'div-r4-b', x: 2680, y: 695, w: 270, h: 170, kind: 'wall' },

  // Horizontal dividers above Bottom Row Rooms
  // Ruang 5 doorway: x = 310..490 (180px wide)
  { id: 'div-r5-a', x: 50, y: 1075, w: 260, h: 185, kind: 'wall' },
  { id: 'div-r5-b', x: 490, y: 1075, w: 255, h: 185, kind: 'wall' },

  // Ruang 8 doorway: x = 2500..2680 (180px wide)
  { id: 'div-r8-a', x: 2255, y: 1075, w: 245, h: 185, kind: 'wall' },
  { id: 'div-r8-b', x: 2680, y: 1075, w: 270, h: 185, kind: 'wall' },

  // Vertical voids between Bottom Row rooms
  { id: 'void-r5-r6', x: 745, y: 1075, w: 80, h: 870, kind: 'wall' },
  { id: 'void-r7-r8', x: 2175, y: 1075, w: 80, h: 870, kind: 'wall' },

  // Black voids between Left/Right corridors and Ruang 6/7 roofs
  { id: 'void-mid-l', x: 825, y: 1075, w: 460, h: 350, kind: 'wall' },
  { id: 'void-mid-r', x: 1715, y: 1075, w: 460, h: 350, kind: 'wall' },

  // Walls separating Ruang 6 & Ruang 7 from Bottom Vertical Corridor (x: 1410..1590)
  // Ruang 6 side doorway: y = 1545..1725 (180px tall)
  { id: 'div-r6-top', x: 1285, y: 1220, w: 125, h: 325, kind: 'wall' },
  { id: 'div-r6-bot', x: 1285, y: 1725, w: 125, h: 220, kind: 'wall' },

  // Ruang 7 side doorway: y = 1545..1725 (180px tall)
  { id: 'div-r7-top', x: 1590, y: 1220, w: 125, h: 325, kind: 'wall' },
  { id: 'div-r7-bot', x: 1590, y: 1725, w: 125, h: 220, kind: 'wall' },

  // Central Emergency Shutdown Console
  {
    id: 'emergency-console',
    x: EMERGENCY_CONSOLE.x - EMERGENCY_CONSOLE.width / 2,
    y: EMERGENCY_CONSOLE.y - EMERGENCY_CONSOLE.height / 2,
    w: EMERGENCY_CONSOLE.width,
    h: EMERGENCY_CONSOLE.height,
    kind: 'console',
  },
];

export const SPAWN_POINTS: { x: number; y: number }[] = [
  { x: 1500, y: 760 },
  { x: 1500, y: 1080 },
  { x: 1320, y: 920 },
  { x: 1680, y: 920 },
  { x: 1360, y: 780 },
  { x: 1640, y: 1060 },
  { x: 1360, y: 1060 },
  { x: 1640, y: 780 },
  { x: 1500, y: 1180 },
  { x: 1260, y: 970 },
];

export function resolveMovementCollision(
  curX: number,
  curY: number,
  nextX: number,
  nextY: number,
  radius = PLAYER_RADIUS
): { x: number; y: number } {
  let x = nextX;
  let y = nextY;

  for (let pass = 0; pass < 2; pass++) {
    for (const box of LAB_COLLIDERS) {
      const closestX = Math.max(box.x, Math.min(x, box.x + box.w));
      const closestY = Math.max(box.y, Math.min(y, box.y + box.h));
      const dx = x - closestX;
      const dy = y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = radius - dist;
          x += (dx / dist) * overlap;
          y += (dy / dist) * overlap;
        } else {
          const leftPen = Math.abs(x - box.x);
          const rightPen = Math.abs(box.x + box.w - x);
          const topPen = Math.abs(y - box.y);
          const bottomPen = Math.abs(box.y + box.h - y);
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) x = box.x - radius;
          else if (minPen === rightPen) x = box.x + box.w + radius;
          else if (minPen === topPen) y = box.y - radius;
          else y = box.y + box.h + radius;
        }
      }
    }
  }

  x = Math.max(50 + radius, Math.min(WORLD_WIDTH - 50 - radius, x));
  y = Math.max(65 + radius, Math.min(WORLD_HEIGHT - 55 - radius, y));

  if (Number.isNaN(x) || Number.isNaN(y)) {
    return { x: curX, y: curY };
  }
  return { x, y };
}

export function distanceToRect(
  px: number,
  py: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): number {
  const cx = Math.max(rx - rw / 2, Math.min(px, rx + rw / 2));
  const cy = Math.max(ry - rh / 2, Math.min(py, ry + rh / 2));
  return Math.hypot(px - cx, py - cy);
}

export function findNearestInteractable(
  px: number,
  py: number,
  stations: Record<StationId, StationState>
): { kind: 'STATION'; station: StationState; dist: number } | { kind: 'EMERGENCY'; dist: number } | null {
  let bestDist = INTERACTION_RADIUS;
  let best: { kind: 'STATION'; station: StationState; dist: number } | { kind: 'EMERGENCY'; dist: number } | null = null;

  const emDist = distanceToRect(
    px,
    py,
    EMERGENCY_CONSOLE.x,
    EMERGENCY_CONSOLE.y,
    EMERGENCY_CONSOLE.width,
    EMERGENCY_CONSOLE.height
  );
  if (emDist <= bestDist) {
    bestDist = emDist;
    best = { kind: 'EMERGENCY', dist: emDist };
  }

  (Object.values(stations) as StationState[]).forEach((st) => {
    const d = distanceToRect(px, py, st.x, st.y, st.width, st.height);
    if (d <= bestDist) {
      bestDist = d;
      best = { kind: 'STATION', station: st, dist: d };
    }
  });

  return best;
}

export function findNearestKidnapTarget(
  px: number,
  py: number,
  players: Record<string, PlayerState>,
  selfId: string,
  maxRadius = 115
): { player: PlayerState; dist: number } | null {
  let bestDist = maxRadius;
  let best: { player: PlayerState; dist: number } | null = null;

  for (const p of Object.values(players)) {
    if (p.id === selfId || p.ejected || p.kidnapped || p.role !== 'TECHNICIAN') continue;
    const d = Math.hypot(p.x - px, p.y - py);
    if (d <= bestDist) {
      bestDist = d;
      best = { player: p, dist: d };
    }
  }
  return best;
}

export const STATION_CABLES: Record<StationId, { x: number; y: number }[]> = {
  '1': [
    { x: 390, y: 400 },
    { x: 400, y: 970 },
    { x: 1450, y: 970 },
  ],
  '2': [
    { x: 1110, y: 360 },
    { x: 1085, y: 970 },
    { x: 1450, y: 970 },
  ],
  '3': [
    { x: 1860, y: 360 },
    { x: 1915, y: 970 },
    { x: 1550, y: 970 },
  ],
  '4': [
    { x: 2580, y: 400 },
    { x: 2590, y: 970 },
    { x: 1550, y: 970 },
  ],
  '5': [
    { x: 390, y: 1600 },
    { x: 400, y: 970 },
    { x: 1450, y: 970 },
  ],
  '6': [
    { x: 1110, y: 1640 },
    { x: 1500, y: 1635 },
    { x: 1500, y: 960 },
  ],
  '7': [
    { x: 1860, y: 1640 },
    { x: 1500, y: 1635 },
    { x: 1500, y: 960 },
  ],
  '8': [
    { x: 2580, y: 1600 },
    { x: 2590, y: 970 },
    { x: 1550, y: 970 },
  ],
};
