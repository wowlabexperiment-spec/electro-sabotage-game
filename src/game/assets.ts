import { UNIFORM_COLORS } from './types';

// Direct raw.githubusercontent.com URLs return HTTP 200 with Access-Control-Allow-Origin: *
// ensuring crossOrigin="Anonymous" pixel readback succeeds cleanly without CORS blocks.
export const LOBBY_ASSET_URL =
  'https://raw.githubusercontent.com/wowlabexperiment-spec/electro-sabotage-assets/main/lobby.jpg';
export const MAP_ASSET_URL =
  'https://raw.githubusercontent.com/wowlabexperiment-spec/electro-sabotage-assets/main/map.jpg';
export const PLAYER_SPRITE_URL =
  'https://raw.githubusercontent.com/wowlabexperiment-spec/electro-sabotage-assets/main/player.png';
export const DEVELOPER_PHOTO_URL =
  'https://raw.githubusercontent.com/wowlabexperiment-spec/electro-sabotage-assets/main/pengembang.png';

const LOCAL_LOBBY_FALLBACK = '/assets/lobby.jpg';
const LOCAL_MAP_FALLBACK = '/assets/map.jpg';
const LOCAL_SPRITE_FALLBACK = '/assets/player.png';

const UNIFORM_TINT_RGB: Record<string, [number, number, number]> = {
  blue: [0.22, 0.48, 0.95],
  red: [0.92, 0.22, 0.26],
  green: [0.16, 0.80, 0.44],
  yellow: [0.94, 0.76, 0.14],
  purple: [0.64, 0.34, 0.94],
};

export interface LoadedGameAssets {
  lobbyImage: HTMLImageElement | null;
  lobbyReady: boolean;
  mapImage: HTMLImageElement | null;
  mapReady: boolean;
  mapFailed: boolean;
  spriteBaseCanvas: HTMLCanvasElement | null;
  spriteVariants: Record<string, HTMLCanvasElement>;
  spriteReady: boolean;
  spriteFailed: boolean;
  developerImage: HTMLImageElement | null;
  developerReady: boolean;
  frameWidth: number;
  frameHeight: number;
}

export interface AssetPreloadProgress {
  percent: number;
  loadedCount: number;
  totalCount: number;
  statusText: string;
}

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Removes the two-tone grey checkerboard transparency grid from player.png
 * by sampling both checkerboard colors in the top-left corner and performing
 * a neutral-grey flood-fill from image edges + isolated transparent pockets.
 */
function processChromaKeySprite(img: HTMLImageElement): {
  base: HTMLCanvasElement;
  variants: Record<string, HTMLCanvasElement>;
  frameWidth: number;
  frameHeight: number;
} {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const base = document.createElement('canvas');
  base.width = w;
  base.height = h;
  const ctx = base.getContext('2d', { willReadFrequently: true });

  let baseData: ImageData | null = null;

  if (ctx) {
    ctx.drawImage(img, 0, 0);
    try {
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      const c1R = data[0];
      const c1G = data[1];
      const c1B = data[2];
      const c1A = data[3];

      if (c1A > 15) {
        let c2R = c1R;
        let c2G = c1G;
        let c2B = c1B;
        outer: for (let sy = 0; sy < Math.min(120, h); sy += 4) {
          for (let sx = 0; sx < Math.min(120, w); sx += 4) {
            const idx = (sy * w + sx) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            if (sat <= 14 && colorDist(r, g, b, c1R, c1G, c1B) > 18) {
              c2R = r;
              c2G = g;
              c2B = b;
              break outer;
            }
          }
        }

        const isCheckerBg = (idx: number): boolean => {
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (sat > 18) return false;
          return (
            colorDist(r, g, b, c1R, c1G, c1B) <= 28 ||
            colorDist(r, g, b, c2R, c2G, c2B) <= 28
          );
        };

        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        const enqueue = (px: number, py: number) => {
          const p = py * w + px;
          if (visited[p]) return;
          if (!isCheckerBg(p * 4)) return;
          visited[p] = 1;
          queue[tail++] = p;
        };

        for (let x = 0; x < w; x++) {
          enqueue(x, 0);
          enqueue(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          enqueue(0, y);
          enqueue(w - 1, y);
        }

        for (let py = 0; py < h; py += 8) {
          for (let px = 0; px < w; px += 8) {
            const p = py * w + px;
            if (!visited[p]) {
              const idx = p * 4;
              const r = data[idx];
              const g = data[idx + 1];
              const b = data[idx + 2];
              const sat = Math.max(r, g, b) - Math.min(r, g, b);
              if (
                sat <= 6 &&
                (colorDist(r, g, b, c1R, c1G, c1B) <= 12 ||
                  colorDist(r, g, b, c2R, c2G, c2B) <= 12)
              ) {
                visited[p] = 1;
                queue[tail++] = p;
              }
            }
          }
        }

        while (head < tail) {
          const p = queue[head++];
          data[p * 4 + 3] = 0;
          const x = p % w;
          const y = (p - x) / w;
          if (x > 0) enqueue(x - 1, y);
          if (x < w - 1) enqueue(x + 1, y);
          if (y > 0) enqueue(x, y - 1);
          if (y < h - 1) enqueue(x, y + 1);
        }

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const p = y * w + x;
            if (visited[p]) continue;
            const idx = p * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            if (
              sat <= 22 &&
              (visited[p - 1] || visited[p + 1] || visited[p - w] || visited[p + w]) &&
              (colorDist(r, g, b, c1R, c1G, c1B) <= 44 ||
                colorDist(r, g, b, c2R, c2G, c2B) <= 44)
            ) {
              data[idx + 3] = Math.round(data[idx + 3] * 0.25);
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
      }
      baseData = imageData;
    } catch {
      // Keep original draw if pixel readback is blocked
    }
  }

  const variants: Record<string, HTMLCanvasElement> = {};
  for (const col of UNIFORM_COLORS) {
    const vCanvas = document.createElement('canvas');
    vCanvas.width = w;
    vCanvas.height = h;
    const vCtx = vCanvas.getContext('2d');

    if (vCtx && baseData && col.id !== 'blue') {
      const tint = UNIFORM_TINT_RGB[col.id];
      const cloned = new ImageData(new Uint8ClampedArray(baseData.data), w, h);
      const d = cloned.data;

      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 20) continue;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];

        if (b - r >= 14 && b - g >= 6 && b > 55 && r < 145) {
          const lum = Math.max(45, 0.26 * r + 0.52 * g + 0.22 * b);
          const strength = Math.min(1, (b - r) / 36);
          const tr = Math.min(255, Math.round(lum * tint[0] * 1.95));
          const tg = Math.min(255, Math.round(lum * tint[1] * 1.95));
          const tb = Math.min(255, Math.round(lum * tint[2] * 1.95));

          d[i] = Math.round(r * (1 - strength) + tr * strength);
          d[i + 1] = Math.round(g * (1 - strength) + tg * strength);
          d[i + 2] = Math.round(b * (1 - strength) + tb * strength);
        }
      }
      vCtx.putImageData(cloned, 0, 0);
    } else if (vCtx) {
      vCtx.drawImage(base, 0, 0);
    }
    variants[col.id] = vCanvas;
  }

  return {
    base,
    variants,
    frameWidth: Math.floor(w / 4),
    frameHeight: h,
  };
}

export class AssetLoader {
  public state: LoadedGameAssets = {
    lobbyImage: null,
    lobbyReady: false,
    mapImage: null,
    mapReady: false,
    mapFailed: false,
    spriteBaseCanvas: null,
    spriteVariants: {},
    spriteReady: false,
    spriteFailed: false,
    developerImage: null,
    developerReady: false,
    frameWidth: 688,
    frameHeight: 1536,
  };

  private loadPromise: Promise<void> | null = null;
  private listeners: Array<() => void> = [];
  private progressListeners: Array<(progress: AssetPreloadProgress) => void> = [];
  private currentProgress: AssetPreloadProgress = {
    percent: 0,
    loadedCount: 0,
    totalCount: 4,
    statusText: 'Menginisialisasi sistem reaktor...',
  };

  public subscribe(cb: () => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== cb);
    };
  }

  public subscribeProgress(cb: (progress: AssetPreloadProgress) => void): () => void {
    this.progressListeners.push(cb);
    cb(this.currentProgress);
    return () => {
      this.progressListeners = this.progressListeners.filter((l) => l !== cb);
    };
  }

  private notify(): void {
    this.listeners.forEach((l) => l());
  }

  private emitProgress(loadedCount: number, totalCount: number, statusText: string): void {
    const percent = Math.min(100, Math.round((loadedCount / totalCount) * 100));
    this.currentProgress = {
      percent,
      loadedCount,
      totalCount,
      statusText,
    };
    this.progressListeners.forEach((cb) => cb(this.currentProgress));
  }

  public loadAll(): Promise<void> {
    if (this.loadPromise) return this.loadPromise;

    const total = 4;
    let doneCount = 0;

    const markStep = (label: string) => {
      doneCount = Math.min(total, doneCount + 1);
      this.emitProgress(doneCount, total, label);
    };

    const pLobby = this.loadImageAsync(LOBBY_ASSET_URL, LOCAL_LOBBY_FALLBACK, true)
      .then((img) => {
        if (img) {
          this.state.lobbyImage = img;
          this.state.lobbyReady = true;
          this.notify();
        }
      })
      .finally(() => markStep('Memuat antarmuka lobi utama...'));

    const pMap = this.loadImageAsync(MAP_ASSET_URL, LOCAL_MAP_FALLBACK, true)
      .then((img) => {
        if (img) {
          this.state.mapImage = img;
          this.state.mapReady = true;
          this.state.mapFailed = false;
        } else {
          this.state.mapFailed = true;
        }
        this.notify();
      })
      .finally(() => markStep('Memuat peta laboratorium 8 ruangan...'));

    const pSprite = this.loadImageAsync(PLAYER_SPRITE_URL, LOCAL_SPRITE_FALLBACK, true)
      .then((img) => {
        if (img) {
          const processed = processChromaKeySprite(img);
          this.state.spriteBaseCanvas = processed.base;
          this.state.spriteVariants = processed.variants;
          this.state.frameWidth = processed.frameWidth;
          this.state.frameHeight = processed.frameHeight;
          this.state.spriteReady = true;
          this.state.spriteFailed = false;
        } else {
          this.state.spriteFailed = true;
        }
        this.notify();
      })
      .finally(() => markStep('Memproses sprite mini teknisi...'));

    const pDev = this.loadImageAsync(DEVELOPER_PHOTO_URL, null, false)
      .then((img) => {
        if (img) {
          this.state.developerImage = img;
          this.state.developerReady = true;
          this.notify();
        }
      })
      .finally(() => markStep('Menyiapkan modul & profil pengembang...'));

    this.loadPromise = Promise.all([pLobby, pMap, pSprite, pDev]).then(() => {
      this.emitProgress(total, total, 'Sistem laboratorium siap!');
    });

    return this.loadPromise;
  }

  private loadImageAsync(
    primaryUrl: string,
    fallbackUrl: string | null,
    useCors: boolean
  ): Promise<HTMLImageElement | null> {
    const attempt = (url: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        let settled = false;
        const finish = (result: HTMLImageElement | null) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve(result);
        };

        const timer = window.setTimeout(() => finish(null), 12000);
        const img = new Image();
        if (useCors) {
          img.crossOrigin = 'Anonymous';
        }
        img.onload = async () => {
          try {
            if (typeof img.decode === 'function') {
              await img.decode();
            }
          } catch {
            // decode() may reject on some browsers even after successful onload
          }
          finish(img);
        };
        img.onerror = () => finish(null);
        img.src = url;
      });

    return attempt(primaryUrl).then((img) => {
      if (img) return img;
      if (fallbackUrl && fallbackUrl !== primaryUrl) {
        return attempt(fallbackUrl);
      }
      return null;
    });
  }
}

export const gameAssets = new AssetLoader();
