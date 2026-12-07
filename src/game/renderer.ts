import { gameAssets } from './assets';
import {
  PlayerState,
  Role,
  StationId,
  StationState,
  UNIFORM_COLORS,
} from './types';
import {
  EMERGENCY_CONSOLE,
  LAB_COLLIDERS,
  PLAYER_RADIUS,
  STATION_AREA_RADIUS,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  findNearestInteractable,
  findNearestKidnapTarget,
} from './world';

export interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const POOL_SIZE = 200;

export class LabCanvasRenderer {
  private particles: SparkParticle[] = Array.from({ length: POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 0.4,
    color: '#fbbf24',
    size: 2.5,
  }));

  private shakeIntensity = 0;
  private viewportW = VIEWPORT_WIDTH;
  private viewportH = VIEWPORT_HEIGHT;
  private cssViewportW = VIEWPORT_WIDTH;
  private cameraZoom = 1;
  private isMobileViewport = false;
  public cameraX = (WORLD_WIDTH - VIEWPORT_WIDTH) / 2;
  public cameraY = (WORLD_HEIGHT - VIEWPORT_HEIGHT) / 2;

  public setViewportSize(w: number, h: number, cssW?: number): void {
    this.viewportW = Math.max(320, Math.round(w));
    this.viewportH = Math.max(320, Math.round(h));
    this.cssViewportW = Math.max(320, Math.round(cssW ?? w));
  }

  public setCameraZoom(zoom: number): void {
    this.cameraZoom = Math.max(0.5, Math.min(1.5, zoom));
  }

  public setMobileViewport(isMobile: boolean): void {
    this.isMobileViewport = isMobile;
  }

  public triggerShake(amount: number): void {
    this.shakeIntensity = Math.min(14, Math.max(this.shakeIntensity, amount));
  }

  public spawnBurst(x: number, y: number, color: string, count = 16): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 55 + Math.random() * 170;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.maxLife = 0.28 + Math.random() * 0.35;
        p.life = p.maxLife;
        p.color = color;
        p.size = 2.5 + Math.random() * 3.0;
        spawned++;
      }
    }
  }

  public updateCamera(
    dt: number,
    targetX: number | null,
    targetY: number | null,
    timeSec: number
  ): void {
    const effW = this.viewportW / this.cameraZoom;
    const effH = this.viewportH / this.cameraZoom;
    let desiredX: number;
    let desiredY: number;

    if (targetX !== null && targetY !== null) {
      desiredX = targetX - effW / 2;
      desiredY = targetY - effH / 2;
    } else {
      const centerX = (WORLD_WIDTH - effW) / 2;
      const centerY = (WORLD_HEIGHT - effH) / 2;
      desiredX = centerX + Math.sin(timeSec * 0.16) * 420;
      desiredY = centerY + Math.cos(timeSec * 0.13) * 260;
    }

    const maxCamX = Math.max(0, WORLD_WIDTH - effW);
    const maxCamY = Math.max(0, WORLD_HEIGHT - effH);
    desiredX = Math.max(0, Math.min(maxCamX, desiredX));
    desiredY = Math.max(0, Math.min(maxCamY, desiredY));

    const smooth = Math.min(1, dt * 8.5);
    this.cameraX += (desiredX - this.cameraX) * smooth;
    this.cameraY += (desiredY - this.cameraY) * smooth;

    this.cameraX = Math.max(0, Math.min(maxCamX, this.cameraX));
    this.cameraY = Math.max(0, Math.min(maxCamY, this.cameraY));
  }

  private isPlayerInStationArea(
    st: StationState,
    players: Record<string, PlayerState>
  ): boolean {
    for (const p of Object.values(players)) {
      if (p.ejected) continue;
      if (Math.hypot(p.x - st.x, p.y - st.y) <= STATION_AREA_RADIUS) {
        return true;
      }
    }
    return false;
  }

  public updateEffects(
    dt: number,
    stations: Record<StationId, StationState>,
    players: Record<string, PlayerState> = {}
  ): void {
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
    }

    (Object.values(stations) as StationState[]).forEach((st) => {
      if (st.damaged && this.isPlayerInStationArea(st, players) && Math.random() < dt * 18) {
        const sx = st.x + (Math.random() - 0.5) * st.width * 1.15;
        const sy = st.y + (Math.random() - 0.5) * st.height * 1.15;
        const sparkPool = ['#fde047', '#38bdf8', '#f87171', '#ffffff'];
        const sparkColor = sparkPool[Math.floor(Math.random() * sparkPool.length)];
        this.spawnBurst(sx, sy, sparkColor, 3);
      }
    });

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    players: Record<string, PlayerState>,
    stations: Record<StationId, StationState>,
    localPlayerId: string | null,
    isBlackout: boolean,
    showPrompts: boolean,
    showMinimap: boolean,
    shiftMinimapUp: boolean
  ): void {
    ctx.save();
    ctx.clearRect(0, 0, this.viewportW, this.viewportH);

    const shakeX = this.shakeIntensity > 0.2 ? (Math.random() - 0.5) * this.shakeIntensity : 0;
    const shakeY = this.shakeIntensity > 0.2 ? (Math.random() - 0.5) * this.shakeIntensity : 0;

    ctx.save();
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(-Math.round(this.cameraX) + shakeX, -Math.round(this.cameraY) + shakeY);

    // 1. 3000x2000 World Map (map.jpg or procedural fallback)
    this.drawWorldMap(ctx);

    // 2. Fallback structural walls (hidden when map.jpg is loaded)
    this.drawRoomPartitions(ctx);

    // 3. Central Emergency Shutdown Console
    this.drawEmergencyConsole(ctx, timeSec);

    // 4. 8 Module Stations with pulsing red sabotage rings & proximity short-circuit arcs
    (Object.values(stations) as StationState[]).forEach((st) => {
      const playerInside = st.damaged && this.isPlayerInStationArea(st, players);
      this.drawStation(ctx, timeSec, st, playerInside);
    });

    // 5. Players sorted by Y
    const sortedPlayers = Object.values(players)
      .filter((p) => !p.ejected)
      .sort((a, b) => a.y - b.y);

    for (const p of sortedPlayers) {
      this.drawPlayer(ctx, timeSec, p, p.id === localPlayerId);
    }

    // 6. Sparks & Particles
    this.drawParticles(ctx);

    // 7. World-space Interaction & Kidnap Prompts
    if (showPrompts && localPlayerId && players[localPlayerId]) {
      const lp = players[localPlayerId];
      if (!lp.ejected && !lp.kidnapped) {
        const near = findNearestInteractable(lp.x, lp.y, stations);
        if (near) {
          this.drawProximityPrompt(ctx, lp.role, near);
        }
        const damagedCount = (Object.values(stations) as StationState[]).filter((s) => s.damaged).length;
        if (lp.role === 'SABOTEUR' && damagedCount > 0) {
          const victim = findNearestKidnapTarget(lp.x, lp.y, players, lp.id);
          if (victim) {
            this.drawKidnapPrompt(ctx, victim.player);
          }
        }
      }
    }

    ctx.restore();

    // 8. Automatic Full-Lab Blackout when any station is sabotaged
    if (isBlackout && localPlayerId && players[localPlayerId]) {
      this.drawBlackoutOverlay(ctx, players[localPlayerId], timeSec);
    }

    // 9. Mini-Map (all players + damaged modules)
    if (showMinimap) {
      this.drawMiniMap(ctx, players, stations, localPlayerId, shiftMinimapUp);
    }

    ctx.restore();
  }

  private drawWorldMap(ctx: CanvasRenderingContext2D): void {
    const assets = gameAssets.state;
    if (assets.mapReady && assets.mapImage) {
      ctx.drawImage(assets.mapImage, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      return;
    }

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 50; x <= WORLD_WIDTH - 50; x += 100) {
      ctx.moveTo(x, 65);
      ctx.lineTo(x, WORLD_HEIGHT - 55);
    }
    for (let y = 65; y <= WORLD_HEIGHT - 55; y += 100) {
      ctx.moveTo(50, y);
      ctx.lineTo(WORLD_WIDTH - 50, y);
    }
    ctx.stroke();
  }

  private drawRoomPartitions(ctx: CanvasRenderingContext2D): void {
    const assets = gameAssets.state;
    if (assets.mapReady && assets.mapImage) return;

    for (const box of LAB_COLLIDERS) {
      if (box.kind !== 'wall') continue;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.w, box.h);
    }
  }

  private drawEmergencyConsole(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const { x, y, width, height } = EMERGENCY_CONSOLE;
    const hasMap = gameAssets.state.mapReady && gameAssets.state.mapImage;
    const pulse = 0.55 + 0.45 * Math.sin(timeSec * 4.5);

    ctx.save();
    if (!hasMap) {
      const left = x - width / 2;
      const top = y - height / 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(left, top, width, height, 10);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, y - 4, 16, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.fill();
    }

    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    const label = 'EMERGENCY SHUTDOWN';
    const lw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(69, 10, 10, 0.9)';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - lw / 2, y + 40, lw, 22, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fecaca';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 51);
    ctx.restore();
  }

  private drawStation(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    st: StationState,
    hasPlayerInArea: boolean
  ): void {
    const hasMap = gameAssets.state.mapReady && gameAssets.state.mapImage;

    ctx.save();

    if (st.damaged) {
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(timeSec * 5.2));
      const ringRadius = 70 + 12 * Math.sin(timeSec * 5.2);
      ctx.beginPath();
      ctx.arc(st.x, st.y, ringRadius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse * 0.95})`;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(st.x, st.y, ringRadius - 14, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse * 0.22})`;
      ctx.fill();

      if (hasPlayerInArea) {
        this.drawShortCircuitEffect(ctx, timeSec, st);
      }
    } else {
      ctx.beginPath();
      ctx.arc(st.x, st.y, 58, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (!hasMap) {
      const left = st.x - st.width / 2;
      const top = st.y - st.height / 2;
      ctx.fillStyle = st.damaged ? 'rgba(40, 16, 24, 0.86)' : 'rgba(15, 23, 42, 0.82)';
      ctx.strokeStyle = st.damaged ? '#ef4444' : '#10b981';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(left, top, st.width, st.height, 8);
      ctx.fill();
      ctx.stroke();
    }

    const labelText = `${st.code} · ${st.shortLabel}`;
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    const lw = ctx.measureText(labelText).width + 16;
    ctx.fillStyle = st.damaged ? 'rgba(69, 10, 10, 0.92)' : 'rgba(6, 78, 59, 0.88)';
    ctx.strokeStyle = st.damaged ? '#ef4444' : '#10b981';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(st.x - lw / 2, st.y + 34, lw, 22, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = st.damaged ? '#fecaca' : '#a7f3d0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, st.x, st.y + 45);

    ctx.restore();
  }

  private drawShortCircuitEffect(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    st: StationState
  ): void {
    const step = Math.floor(timeSec * 20);
    const rand = (salt: number) => {
      const s = Math.sin(step * 12.9898 + salt * 78.233 + Number(st.id) * 43.17) * 43758.5453;
      return s - Math.floor(s);
    };

    ctx.save();

    // Brief electrical flash strobe inside the station area
    if (rand(1) > 0.45) {
      ctx.fillStyle = `rgba(253, 224, 71, ${(0.08 + rand(2) * 0.14).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, 76, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3 jagged high-voltage short-circuit arcs around the damaged module
    const arcCount = 3;
    for (let a = 0; a < arcCount; a++) {
      const startAngle = rand(10 + a * 7) * Math.PI * 2;
      const endAngle = startAngle + (rand(11 + a * 7) - 0.5) * 2.4;
      const r1 = 14 + rand(12 + a * 7) * 22;
      const r2 = 48 + rand(13 + a * 7) * 28;

      const x1 = st.x + Math.cos(startAngle) * r1;
      const y1 = st.y + Math.sin(startAngle) * r1;
      const x2 = st.x + Math.cos(endAngle) * r2;
      const y2 = st.y + Math.sin(endAngle) * r2;

      const segments = 5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const mx = x1 + (x2 - x1) * t + (rand(20 + a * 10 + i) - 0.5) * 24;
        const my = y1 + (y2 - y1) * t + (rand(30 + a * 10 + i) - 0.5) * 24;
        ctx.lineTo(mx, my);
      }
      ctx.lineTo(x2, y2);

      // Outer electric cyan/yellow bolt
      ctx.strokeStyle = a % 2 === 0 ? '#38bdf8' : '#fde047';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Hot white arc core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Contact flash dot at arc tip
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(x2, y2, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    p: PlayerState,
    isLocal: boolean
  ): void {
    const palette = UNIFORM_COLORS.find((c) => c.id === p.colorId) || UNIFORM_COLORS[0];

    ctx.save();
    ctx.translate(p.x, p.y);

    // Colored aura ring beneath mini technician's feet
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = palette.helmet;
    ctx.lineWidth = isLocal ? 3 : 2;
    ctx.beginPath();
    ctx.ellipse(0, 15, 24, 10, 0, 0, Math.PI * 2);
    ctx.stroke();

    const assets = gameAssets.state;
    const spriteSheet = assets.spriteVariants[p.colorId] || assets.spriteBaseCanvas;

    if (assets.spriteReady && spriteSheet && assets.frameWidth > 0) {
      const fw = assets.frameWidth;
      const fh = assets.frameHeight;
      const frameIdx = p.isRepairing ? 3 : p.frame;

      // Crop checkerboard margins vertically so the mini technician fills ~56x56 world pixels crisply
      const sy = Math.floor(fh * 0.22);
      const sh = Math.floor(fh * 0.56);
      const drawW = 56;
      const drawH = 56;

      ctx.save();
      if (p.flipX) {
        ctx.scale(-1, 1);
      }
      ctx.drawImage(
        spriteSheet,
        frameIdx * fw,
        sy,
        fw,
        sh,
        -drawW / 2,
        -drawH + 18,
        drawW,
        drawH
      );
      ctx.restore();
    } else {
      this.drawFallbackSprite(ctx, p, palette);
    }

    // Kidnapped containment cage overlay
    if (p.kidnapped) {
      const pulse = 0.65 + 0.35 * Math.sin(timeSec * 7);
      ctx.save();
      ctx.strokeStyle = `rgba(192, 132, 252, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(0, -10, 28, 32, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(88, 28, 135, 0.92)';
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-28, -73, 56, 17, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fae8ff';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DICULIK', 0, -64.5);
      ctx.restore();
    }

    // Floating wrench indicator when repairing
    if (p.isRepairing && !p.kidnapped) {
      const bob = Math.sin(timeSec * 8) * 2.5;
      ctx.save();
      ctx.translate(0, -52 + bob);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-3.5, 3.5);
      ctx.lineTo(2.5, -2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(3.5, -3.5, 2.5, 0.3, Math.PI * 1.6);
      ctx.stroke();
      ctx.restore();
    }

    // Student Nametag floating above helmet
    const tagY = p.isRepairing ? -72 : -50;
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    const textWidth = ctx.measureText(p.name).width;
    const padX = 8;
    ctx.fillStyle = isLocal ? 'rgba(8, 47, 73, 0.92)' : 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = palette.helmet;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-textWidth / 2 - padX, tagY - 11, textWidth + padX * 2, 20, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.name, 0, tagY - 1);

    ctx.restore();
  }

  private drawFallbackSprite(
    ctx: CanvasRenderingContext2D,
    p: PlayerState,
    palette: (typeof UNIFORM_COLORS)[number]
  ): void {
    const stride = p.frame === 1 ? 4 : p.frame === 2 ? -4 : 0;
    const crouch = p.isRepairing || p.frame === 3 ? 5 : 0;

    ctx.save();
    if (p.flipX) ctx.scale(-1, 1);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-8, 6 + stride * 0.4, 6, 8);
    ctx.fillRect(2, 6 - stride * 0.4, 6, 8);

    ctx.fillStyle = palette.suit;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-12, -10 + crouch, 24, 18, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -16 + crouch, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.helmet;
    ctx.beginPath();
    ctx.arc(0, -18 + crouch, 11, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  private drawBlackoutOverlay(
    ctx: CanvasRenderingContext2D,
    localPlayer: PlayerState,
    timeSec: number
  ): void {
    const screenX = (localPlayer.x - this.cameraX) * this.cameraZoom;
    const screenY = (localPlayer.y - this.cameraY) * this.cameraZoom;
    const innerR = 85 * this.cameraZoom;
    const outerR = 275 * this.cameraZoom;
    const flicker = 0.94 + 0.06 * Math.sin(timeSec * 12);

    ctx.save();
    const grad = ctx.createRadialGradient(screenX, screenY, innerR, screenX, screenY, outerR);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.05)');
    grad.addColorStop(0.55, `rgba(2, 6, 23, ${(0.84 * flicker).toFixed(2)})`);
    grad.addColorStop(1, `rgba(2, 6, 23, ${(0.96 * flicker).toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);
    ctx.restore();
  }

  private drawProximityPrompt(
    ctx: CanvasRenderingContext2D,
    role: Role,
    near: { kind: 'STATION'; station: StationState; dist: number } | { kind: 'EMERGENCY'; dist: number }
  ): void {
    let text = '';
    let px = EMERGENCY_CONSOLE.x;
    let py = EMERGENCY_CONSOLE.y - 68;
    let border = '#f87171';

    if (near.kind === 'EMERGENCY') {
      text = 'Tekan [E] atau Klik · Rapat Darurat';
    } else {
      const st = near.station;
      px = st.x;
      py = st.y - 62;
      if (st.damaged) {
        text = `Tekan [E] atau Klik untuk Perbaiki (${st.code})`;
        border = '#fbbf24';
      } else if (role === 'SABOTEUR') {
        text = `Tekan [Q] untuk Sabotase ${st.code}`;
        border = '#f43f5e';
      } else {
        text = `${st.code} Normal`;
        border = '#10b981';
      }
    }

    ctx.save();
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    const w = ctx.measureText(text).width + 24;
    ctx.fillStyle = 'rgba(9, 13, 26, 0.94)';
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px - w / 2, py - 15, w, 30, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, px, py);
    ctx.restore();
  }

  private drawKidnapPrompt(ctx: CanvasRenderingContext2D, target: PlayerState): void {
    const text = `Tekan [F] untuk Culik ${target.name}`;
    const px = target.x;
    const py = target.y - 78;
    ctx.save();
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    const w = ctx.measureText(text).width + 20;
    ctx.fillStyle = 'rgba(59, 7, 100, 0.94)';
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px - w / 2, py - 14, w, 28, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fae8ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, px, py);
    ctx.restore();
  }

  private drawMiniMap(
    ctx: CanvasRenderingContext2D,
    players: Record<string, PlayerState>,
    stations: Record<StationId, StationState>,
    localPlayerId: string | null,
    shiftUp: boolean
  ): void {
    const mobile = this.isMobileViewport;
    const uiScale = this.viewportW / Math.max(320, this.cssViewportW);
    const mapW = mobile ? Math.round(90 * uiScale) : 204;
    const mapH = mobile ? Math.round(60 * uiScale) : 136;
    const x0 = mobile ? Math.round(8 * uiScale) : 16;
    const y0 = mobile
      ? Math.round(44 * uiScale)
      : shiftUp
      ? this.viewportH - mapH - 134
      : this.viewportH - mapH - 16;
    const sx = mapW / WORLD_WIDTH;
    const sy = mapH / WORLD_HEIGHT;
    const effW = this.viewportW / this.cameraZoom;
    const effH = this.viewportH / this.cameraZoom;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 13, 26, 0.88)';
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.85)';
    ctx.lineWidth = mobile ? Math.max(1, uiScale * 1.2) : 1.5;
    ctx.beginPath();
    ctx.roundRect(x0, y0, mapW, mapH, mobile ? Math.round(6 * uiScale) : 8);
    ctx.fill();
    ctx.stroke();

    const assets = gameAssets.state;
    if (assets.mapReady && assets.mapImage) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.drawImage(assets.mapImage, x0 + 2, y0 + 2, mapW - 4, mapH - 4);
      ctx.restore();
    }

    // Camera viewport frame
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      x0 + this.cameraX * sx,
      y0 + this.cameraY * sy,
      effW * sx,
      effH * sy
    );

    // Central Emergency Console marker
    const consoleDot = mobile ? Math.max(3, 3.2 * uiScale) : 6;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(
      x0 + EMERGENCY_CONSOLE.x * sx - consoleDot / 2,
      y0 + EMERGENCY_CONSOLE.y * sy - consoleDot / 2,
      consoleDot,
      consoleDot
    );

    // 8 Module Station dots (solid red when damaged, without glow aura)
    (Object.values(stations) as StationState[]).forEach((st) => {
      const mx = x0 + st.x * sx;
      const my = y0 + st.y * sy;
      const r = mobile
        ? (st.damaged ? 2.5 : 2.1) * uiScale
        : st.damaged
        ? 3.8
        : 3.2;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fillStyle = st.damaged ? '#ef4444' : '#10b981';
      ctx.fill();
    });

    // All active players' positions on Mini-Map
    Object.values(players).forEach((p) => {
      if (p.ejected) return;
      const pal = UNIFORM_COLORS.find((c) => c.id === p.colorId) || UNIFORM_COLORS[0];
      const isLocal = p.id === localPlayerId;
      const px = x0 + p.x * sx;
      const py = y0 + p.y * sy;
      const pr = mobile
        ? (isLocal ? 3.0 : 2.2) * uiScale
        : isLocal
        ? 4.2
        : 3.2;

      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = p.kidnapped ? '#e879f9' : pal.helmet;
      ctx.fill();
      if (isLocal || p.kidnapped) {
        ctx.strokeStyle = p.kidnapped ? '#581c87' : '#ffffff';
        ctx.lineWidth = mobile ? Math.max(1, uiScale) : 1.5;
        ctx.stroke();
      }
    });

    if (!mobile) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.fillText('MINI-MAP · 8 RUANG', x0 + 7, y0 + 12);
    }

    ctx.restore();
  }
}

export function getPlayerSpriteRadius(): number {
  return PLAYER_RADIUS;
}
