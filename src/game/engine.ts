import { audio } from './audio';
import { BAIT_BY_ID, BOAT_BY_ID, LINE_BY_ID, REEL_BY_ID, ROD_BY_ID } from './catalogData';
import { buildSpritePack, SpritePack } from './pixelSprites';
import { getTargetFishPreview, rollFishCatch } from './saveAndFish';
import {
  CHUNK_SIZE,
  generateTopDownWorld,
  isWalkableTile,
  isWaterTile,
  TILE,
  TopDownWorld,
  WorldProp,
} from './topDownWorld';
import {
  CaughtFish,
  Country,
  FishingPhase,
  FishSpecies,
  GroundTile,
  HudSnapshot,
  RetrieveStyle,
  SaveData,
  WaterBody,
  WeatherKind,
} from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'pixel' | 'ripple' | 'ember';
}

interface AmbientFish {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  turnTimer: number;
}

interface WeatherDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
  drift: number;
}

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onFishCaught: (species: FishSpecies, caught: CaughtFish) => void;
  onFishEscaped: (reason: string) => void;
  onLineSnap: (lineId: string) => void;
  onRodBreak: (rodId: string) => void;
  onReelBreak: (reelId: string) => void;
  onBaitConsumed: (baitId: string) => void;
  onDigWorms: () => void;
  onChopWood: (amount: number) => void;
  onOpenMarket: () => void;
  onOpenTackle: () => void;
  onOpenAtlas: () => void;
  onOpenHouse: () => void;
  onBeastAttack: () => void;
  onSeaDevilAttack: () => void;
  onTimeSave: (day: number, timeOfDay: number) => void;
}

export class QuietWatersEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private timeSaveTimer = 0;

  private world!: TopDownWorld;
  private sprites!: SpritePack;
  private water!: WaterBody;
  private country!: Country;
  private save!: SaveData;
  private weather: WeatherKind = 'clear';
  private paused = false;
  private titleMode = true;

  private viewW = 1280;
  private viewH = 720;
  private zoom = 3; // Crisp integer pixel zoom
  private camX = 0;
  private camY = 0;

  // Player top-down state
  private px = 0;
  private py = 0;
  private facing: 'down' | 'up' | 'left' | 'right' = 'down';
  private walkAnim = 0;
  private moving = false;

  // Interactive boat state
  private inBoat = false;
  private boatX = 0;
  private boatY = 0;
  private boatFacingX = 0;
  private boatFacingY = 1;
  private boatWakeTimer = 0;
  private canDisembark = false;

  // Input (LMB strictly controls fishing — Space NEVER casts!)
  private keys = new Set<string>();
  private virtualInput = { left: false, right: false, up: false, down: false, action: false };
  private pointerScreenX = 0;
  private pointerScreenY = 0;
  private pointerInside = false;
  private lmbDown = false;

  // Fishing state machine
  private fishingPhase: FishingPhase = 'idle';
  private castPower = 0;
  private castDir = 1;
  private aimX = 0;
  private aimY = 0;
  private bobX = 0;
  private bobY = 0;
  private bobStartX = 0;
  private bobStartY = 0;
  private bobTargetX = 0;
  private bobTargetY = 0;
  private castFlightT = 0;
  private waitTimer = 0;
  private nibbleTimes: number[] = [];
  private nibbleDipTimer = 0;
  private biteTimer = 0;
  private tension = 0;
  private fishProgress = 0;
  private fishPulling = false;
  private surgeTimer = 0;
  private hookedSpecies: FishSpecies | null = null;
  private hookedCatch: CaughtFish | null = null;
  private resultTimer = 0;
  private jumpFish: { x: number; y: number; sx: number; sy: number; t: number; color: string } | null = null;

  // Spinning retrieve (1..30 speed, real depth) & 3-part load state
  private retrieveSpeed = 14;
  private retrieveProgress = 0;
  private retrieveStyle: RetrieveStyle = 'none';
  private lureDepthM = 0.5;
  private didTwitchThisCast = false;
  private twitchTimer = 0;
  private timeSinceTwitch = 0;
  private lmbHoldTime = 0;
  private reelRippleTimer = 0;
  private rodLoad = 0;
  private reelLoad = 0;
  private lineLoad = 0;
  private weakestPart: 'line' | 'rod' | 'reel' = 'line';

  private wormCooldown = 0;
  private nearSpot: HudSnapshot['nearSpot'] = 'none';
  private nearTreeRef: WorldProp | null = null;
  private shakingTrees = new Set<WorldProp>();
  private drawList: { y: number; draw: () => void }[] = [];

  // Float depth, axe woodcutting, HP, night wolves & night boat Sea Devil («Морской чёрт»)
  private floatDepthM = 1.2;
  private toolMode: 'rod' | 'axe' = 'rod';
  private chopAnimTimer = 0;
  private playerHp = 100;
  private beasts: { x: number; y: number; vx: number; vy: number; biteCd: number }[] = [];
  private beastSpawnTimer = 1.5;
  private beastHitFlash = 0;
  private seaDevilTimer = 0;
  private seaDevilWarned = false;
  private seaDevilJumpTimer = 0;
  private seaDevilBubbleTimer = 0;
  private seaDevilX = 0;
  private seaDevilY = 0;

  private day = 1;
  private timeOfDay = 0.34;
  private particles: Particle[] = [];
  private ambientFish: AmbientFish[] = [];
  private weatherDrops: WeatherDrop[] = [];
  private fireflies: Firefly[] = [];
  private floatingNotices: { x: number; y: number; text: string; color: string; life: number }[] = [];

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;

    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;
    this.callbacks = callbacks;
    this.bindEvents();
  }

  loadLocation(water: WaterBody, country: Country, save: SaveData) {
    this.water = water;
    this.country = country;
    this.save = save;
    this.day = save.day;
    this.timeOfDay = save.timeOfDay;
    this.weather = water.weatherBias || country.defaultWeather || 'clear';
    this.world = generateTopDownWorld(water);
    this.sprites = buildSpritePack(country.palette, country.treeStyle);

    this.px = this.world.spawnX;
    this.py = this.world.spawnY;
    this.inBoat = false;
    this.boatX = this.world.boatDockX;
    this.boatY = this.world.boatDockY;
    this.boatFacingX =
      this.world.pierDir === 'east' ? 1 : this.world.pierDir === 'west' ? -1 : 0;
    this.boatFacingY = this.world.pierDir === 'north' ? -1 : 1;
    this.canDisembark = false;
    this.facing =
      this.world.pierDir === 'north'
        ? 'up'
        : this.world.pierDir === 'east'
          ? 'right'
          : this.world.pierDir === 'west'
            ? 'left'
            : 'down';
    this.resetFishing();
    this.toolMode = 'rod';
    this.floatDepthM = Number(Math.min(Math.max(0.8, water.depthMeters * 0.4), Math.max(1.2, water.depthMeters)).toFixed(1));
    this.playerHp = 100;
    this.beasts = [];
    this.beastHitFlash = 0;
    this.beastSpawnTimer = 1.5;
    this.seaDevilTimer = 0;
    this.seaDevilWarned = false;
    this.seaDevilJumpTimer = 0;
    this.seaDevilBubbleTimer = 0;
    this.shakingTrees.clear();
    this.nearTreeRef = null;
    this.particles = [];
    this.floatingNotices = [];
    this.spawnAmbientLife();
    this.snapCamera();
    this.emitHud();
  }

  syncSave(save: SaveData) {
    this.save = save;
  }

  setTitleMode(active: boolean) {
    this.titleMode = active;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.lmbDown = false;
      this.keys.clear();
      this.virtualInput = { left: false, right: false, up: false, down: false, action: false };
    }
  }

  setWeather(weather: WeatherKind) {
    this.weather = weather;
    this.spawnWeatherDrops();
    this.emitHud();
  }

  setTimeOfDay(tod: number) {
    this.timeOfDay = ((tod % 1) + 1) % 1;
    this.callbacks.onTimeSave(this.day, this.timeOfDay);
    this.emitHud();
  }

  setRetrieveSpeed(speed: number) {
    const clamped = Math.max(1, Math.min(30, Math.round(speed)));
    if (this.retrieveSpeed === clamped) return;
    this.retrieveSpeed = clamped;
    this.emitHud();
  }

  private getFloatMaxDepth(): number {
    return Math.max(1.5, this.water?.depthMeters || 5);
  }

  setFloatDepth(depthM: number) {
    const maxD = this.getFloatMaxDepth();
    const clamped = Number(Math.max(0.3, Math.min(maxD, Math.round(depthM * 10) / 10)).toFixed(1));
    if (this.floatDepthM === clamped) return;
    this.floatDepthM = clamped;
    this.emitHud();
  }

  setToolMode(mode: 'rod' | 'axe') {
    if (this.fishingPhase !== 'idle' || this.toolMode === mode) return;
    this.toolMode = mode;
    audio.playClick();
    this.addNotice(
      this.px,
      this.py - 20,
      mode === 'axe' ? 'Топор в руках' : 'Удочка в руках',
      mode === 'axe' ? '#f2c482' : '#9be8ff',
    );
    this.emitHud();
  }

  private isNightDangerTime(): boolean {
    return this.timeOfDay >= 0.86 || this.timeOfDay < 0.18;
  }

  private regrowStumps() {
    if (!this.world) return;
    for (const pr of this.world.props) {
      if (pr.kind === 'tree' && pr.stump) {
        pr.stump = false;
        pr.chopsLeft = 3;
        pr.solid = true;
      }
    }
  }

  sleepAtHouse() {
    this.day += 1;
    this.timeOfDay = 0.27; // 06:30 утра
    this.beasts = [];
    this.beastHitFlash = 0;
    this.playerHp = 100;
    this.regrowStumps();
    this.resetFishing();
    this.callbacks.onTimeSave(this.day, this.timeOfDay);
    this.addNotice(this.px, this.py - 22, `Утро дня ${this.day} — вы выспались!`, '#9be8b0');
    audio.playCatch('uncommon');
    this.emitHud();
  }

  private spawnWoodChips(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y - 8 + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 65,
        vy: -28 - Math.random() * 42,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        size: 2,
        color: i % 2 === 0 ? '#a87243' : '#d6a46f',
        kind: 'pixel',
      });
    }
  }

  triggerChop(explicitTree?: WorldProp) {
    if (this.inBoat || this.fishingPhase !== 'idle' || this.paused || this.titleMode) return;
    let target = explicitTree && explicitTree.kind === 'tree' && !explicitTree.stump ? explicitTree : null;
    if (!target) {
      let bestD = 38;
      this.forEachTallPropInBounds(this.px - 42, this.px + 42, this.py - 42, this.py + 42, (pr) => {
        if (pr.kind !== 'tree' || pr.stump) return;
        const d = Math.hypot(pr.x - this.px, pr.y - this.py);
        if (d < bestD) {
          bestD = d;
          target = pr;
        }
      });
    }
    if (!target) {
      this.addNotice(this.px, this.py - 20, 'Подойдите ближе к дереву', '#f2c482');
      return;
    }

    this.facing =
      Math.abs(target.x - this.px) > Math.abs(target.y - this.py)
        ? target.x >= this.px
          ? 'right'
          : 'left'
        : target.y >= this.py
          ? 'down'
          : 'up';

    this.chopAnimTimer = 0.22;
    target.shakeTimer = 0.2;
    this.shakingTrees.add(target);
    if (target.chopsLeft === undefined) target.chopsLeft = 3;
    target.chopsLeft -= 1;
    audio.playDig();
    this.spawnWoodChips(target.x, target.y, 7);

    if (target.chopsLeft <= 0) {
      target.stump = true;
      target.solid = false;
      const gain = 3 + Math.floor(Math.random() * 2);
      this.spawnWoodChips(target.x, target.y, 14);
      this.callbacks.onChopWood(gain);
      this.addNotice(target.x, target.y - 22, `+${gain} бревна`, '#ffd682');
    } else {
      this.addNotice(target.x, target.y - 24, `Удар (${3 - target.chopsLeft}/3)`, '#e8cba0');
    }
    this.emitHud();
  }

  private getDepthZoneFromDepth(depthM: number): 'surface' | 'mid' | 'bottom' {
    const maxD = Math.max(2, this.water?.depthMeters || 6);
    const ratio = depthM / maxD;
    if (depthM <= 1.2 || ratio <= 0.25) return 'surface';
    if (ratio >= 0.68) return 'bottom';
    return 'mid';
  }

  private hasBoat(): boolean {
    const id = this.save?.equippedBoatId;
    return Boolean(id && BOAT_BY_ID[id] && this.save?.ownedBoatIds?.includes(id));
  }

  private getBoat() {
    return BOAT_BY_ID[this.save?.equippedBoatId] || BOAT_BY_ID['boat_raft'];
  }

  private getShoreDistanceAtWorld(wx: number, wy: number): { distM: number; ratio: number; label: string } {
    if (!this.world || !this.world.shoreDist) {
      return { distM: 0, ratio: 0, label: 'Прибрежье' };
    }
    const tx = Math.max(0, Math.min(this.world.cols - 1, Math.floor(wx / TILE)));
    const ty = Math.max(0, Math.min(this.world.rows - 1, Math.floor(wy / TILE)));
    const tiles = this.world.shoreDist[ty * this.world.cols + tx] || 0;
    const clampedTiles = tiles >= 254 ? 0 : tiles;
    const ratio = Math.max(0, Math.min(1, clampedTiles / Math.max(1, this.world.maxShoreDist || 1)));
    const distM = Math.round(clampedTiles * 2);
    const label =
      ratio < 0.22
        ? 'Прибрежье'
        : ratio < 0.52
          ? 'Средняя вода'
          : ratio < 0.8
            ? 'Дальний свал'
            : 'Открытая глубина';
    return { distM, ratio, label };
  }

  private getDepthAtWorld(wx: number, wy: number): number {
    const t = this.getTile(Math.floor(wx / TILE), Math.floor(wy / TILE));
    const maxD = Math.max(2, this.water?.depthMeters || 6);
    if (t === GroundTile.WATER_DEEP) return maxD;
    if (t === GroundTile.WATER_MID) return maxD * 0.62;
    if (t === GroundTile.WATER_SHALLOW) return Math.max(1.2, maxD * 0.28);
    return 1.0;
  }

  private findNearestLand(wx: number, wy: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestDist = 48;
    const baseTx = Math.floor(wx / TILE);
    const baseTy = Math.floor(wy / TILE);
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const tx = baseTx + dx;
        const ty = baseTy + dy;
        if (tx < 1 || tx >= this.world.cols - 1 || ty < 1 || ty >= this.world.rows - 1) continue;
        const t = this.getTile(tx, ty);
        if (!isWalkableTile(t)) continue;
        const lx = (tx + 0.5) * TILE;
        const ly = (ty + 0.5) * TILE;
        if (!this.canStandAt(lx, ly)) continue;
        const d = Math.hypot(lx - wx, ly - wy);
        if (d < bestDist) {
          bestDist = d;
          best = { x: lx, y: ly };
        }
      }
    }
    return best;
  }

  toggleBoat() {
    if (this.fishingPhase !== 'idle' || this.paused || this.titleMode) return;
    if (this.inBoat) {
      const land = this.findNearestLand(this.boatX, this.boatY);
      if (!land) {
        this.addNotice(this.px, this.py - 20, 'Подплывите ближе к берегу или пирсу', '#f2c482');
        return;
      }
      this.inBoat = false;
      this.px = land.x;
      this.py = land.y;
      this.canDisembark = false;
      audio.playClick();
      this.addNotice(this.px, this.py - 18, 'На берегу', '#cfe4f5');
      this.emitHud();
    } else if (this.hasBoat() && Math.hypot(this.px - this.boatX, this.py - this.boatY) < 56) {
      this.inBoat = true;
      this.px = this.boatX;
      this.py = this.boatY;
      audio.playSplash(0.5);
      this.spawnRipple(this.boatX, this.boatY, 1.6);
      this.addNotice(this.px, this.py - 20, `В лодке: ${this.getBoat().name}`, '#9be8ff');
      this.emitHud();
    } else if (!this.hasBoat() && Math.hypot(this.px - this.boatX, this.py - this.boatY) < 62) {
      this.addNotice(this.px, this.py - 20, 'Лодки пока нет — купите в Магазине снастей', '#f2c482');
    }
  }

  triggerWormDig() {
    if (this.wormCooldown > 0) return;
    this.wormCooldown = 18;
    audio.playDig();
    this.callbacks.onDigWorms();
    this.addNotice(this.px, this.py - 18, '+8 червей', '#ffd682');
    this.emitHud();
  }

  setVirtualInput(key: 'left' | 'right' | 'up' | 'down' | 'action', pressed: boolean) {
    const prev = this.virtualInput.action;
    this.virtualInput[key] = pressed;
    if (key === 'action') {
      if (pressed && !prev) {
        this.lmbDown = true;
        this.onFishingPress(false);
      } else if (!pressed && prev) {
        this.lmbDown = false;
        this.onFishingRelease();
      }
    }
  }

  private forEachTallPropInBounds(
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    cb: (pr: WorldProp) => void,
  ) {
    const w = this.world;
    if (!w) return;
    const chunkPx = CHUNK_SIZE * TILE;
    const cx0 = Math.max(0, Math.floor(minX / chunkPx));
    const cx1 = Math.min(w.chunkCols - 1, Math.floor(maxX / chunkPx));
    const cy0 = Math.max(0, Math.floor(minY / chunkPx));
    const cy1 = Math.min(w.chunkRows - 1, Math.floor(maxY / chunkPx));
    for (let cy = cy0; cy <= cy1; cy++) {
      const rowOff = cy * w.chunkCols;
      for (let cx = cx0; cx <= cx1; cx++) {
        const list = w.propChunks[rowOff + cx];
        for (let i = 0; i < list.length; i++) cb(list[i]);
      }
    }
  }

  private forEachFlatPropInBounds(
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    cb: (pr: WorldProp) => void,
  ) {
    const w = this.world;
    if (!w) return;
    const chunkPx = CHUNK_SIZE * TILE;
    const cx0 = Math.max(0, Math.floor(minX / chunkPx));
    const cx1 = Math.min(w.chunkCols - 1, Math.floor(maxX / chunkPx));
    const cy0 = Math.max(0, Math.floor(minY / chunkPx));
    const cy1 = Math.min(w.chunkRows - 1, Math.floor(maxY / chunkPx));
    for (let cy = cy0; cy <= cy1; cy++) {
      const rowOff = cy * w.chunkCols;
      for (let cx = cx0; cx <= cx1; cx++) {
        const list = w.flatChunks[rowOff + cx];
        for (let i = 0; i < list.length; i++) cb(list[i]);
      }
    }
  }

  private spawnAmbientLife() {
    // Keep ambient fish compact & performant even on giant 3× maps
    const fishCount = this.water.type === 'river' ? 32 : this.water.type === 'pond' ? 16 : 26;
    this.ambientFish = [];
    for (let i = 0; i < fishCount; i++) {
      let fx = this.world.waterCenterX;
      let fy = this.world.waterCenterY;
      for (let t = 0; t < 40; t++) {
        const rx = (3 + Math.random() * (this.world.cols - 6)) * TILE;
        const ry = (3 + Math.random() * (this.world.rows - 6)) * TILE;
        const tile = this.getTile(Math.floor(rx / TILE), Math.floor(ry / TILE));
        if (tile === GroundTile.WATER_MID || tile === GroundTile.WATER_DEEP) {
          fx = rx;
          fy = ry;
          break;
        }
      }
      this.ambientFish.push({
        x: fx,
        y: fy,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.5) * 8 + (this.water.type === 'river' ? 10 : 0),
        phase: Math.random() * Math.PI * 2,
        turnTimer: 2 + Math.random() * 3,
      });
    }

    // Fireflies & weather wrap directly around the camera viewport for O(1) cost on huge worlds
    const vw = Math.max(240, this.viewW / Math.max(1, this.zoom));
    const vh = Math.max(160, this.viewH / Math.max(1, this.zoom));
    this.fireflies = Array.from({ length: 22 }, () => ({
      x: Math.random() * vw,
      y: Math.random() * vh,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 14,
      phase: Math.random() * Math.PI * 2,
    }));

    this.spawnWeatherDrops();
  }

  private spawnWeatherDrops() {
    const count =
      this.weather === 'rain' ? 88 : this.weather === 'snow' ? 56 : this.weather === 'petals' ? 32 : 0;
    const vw = Math.max(240, this.viewW / Math.max(1, this.zoom));
    const vh = Math.max(160, this.viewH / Math.max(1, this.zoom));
    this.weatherDrops = Array.from({ length: count }, () => ({
      x: Math.random() * vw,
      y: Math.random() * vh,
      speed: this.weather === 'rain' ? 210 + Math.random() * 80 : 18 + Math.random() * 18,
      len: this.weather === 'rain' ? 7 : 2,
      drift: this.weather === 'rain' ? -28 : (Math.random() - 0.5) * 16,
    }));
  }

  resize(width: number, height: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, width);
    this.viewH = Math.max(240, height);
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    // Crisp integer pixel zoom so 16x16 tiles are razor-sharp
    if (this.viewW < 640) this.zoom = 2;
    else if (this.viewW < 1100) this.zoom = 3;
    else this.zoom = 3;

    this.lightCanvas.width = Math.max(160, Math.floor(this.viewW / 2));
    this.lightCanvas.height = Math.max(120, Math.floor(this.viewH / 2));
  }

  start() {
    this.lastTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private bindEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private handleWheel = (e: WheelEvent) => {
    if (this.paused || this.titleMode) return;
    if (this.hasEquippedRod() && this.getRod().kind === 'spinning') {
      const step = e.shiftKey ? 5 : 1;
      const dir = e.deltaY < 0 ? step : -step;
      this.setRetrieveSpeed(this.retrieveSpeed + dir);
    } else if (this.hasEquippedRod()) {
      const step = e.shiftKey ? 0.5 : 0.2;
      const dir = e.deltaY < 0 ? step : -step;
      this.setFloatDepth(this.floatDepthM + dir);
    }
  };

  private handleContextMenu = (e: MouseEvent) => e.preventDefault();

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.paused || this.titleMode) return;
    // IMPORTANT: Do NOT bind Space to fishing! Only WASD/Arrows move, E interacts with buildings/worms/boat.
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);

    if (e.code === 'Digit1' && !e.repeat) {
      this.setToolMode('rod');
      return;
    }
    if (e.code === 'Digit2' && !e.repeat) {
      this.setToolMode('axe');
      return;
    }
    if (e.code === 'KeyF' && !e.repeat) {
      this.triggerChop();
      return;
    }
    if (e.code === 'KeyB' && !e.repeat) {
      this.toggleBoat();
      return;
    }

    if (e.code === 'KeyE' && !e.repeat) {
      if (this.inBoat && this.canDisembark) {
        this.toggleBoat();
      } else if (this.nearSpot === 'boat') {
        this.toggleBoat();
      } else if (this.nearSpot === 'house') {
        audio.playClick();
        this.callbacks.onOpenHouse();
      } else if (this.nearSpot === 'market') {
        audio.playClick();
        this.callbacks.onOpenMarket();
      } else if (this.nearSpot === 'tackle') {
        audio.playClick();
        this.callbacks.onOpenTackle();
      } else if (this.nearSpot === 'atlas') {
        audio.playClick();
        this.callbacks.onOpenAtlas();
      } else if (this.nearSpot === 'worms') {
        this.triggerWormDig();
      } else if (this.nearSpot === 'tree') {
        this.triggerChop(this.nearTreeRef || undefined);
      }
    }

    if (this.hasEquippedRod() && this.getRod().kind === 'spinning') {
      const step = e.shiftKey ? 5 : 1;
      if (e.code === 'Minus' || e.code === 'BracketLeft') this.setRetrieveSpeed(this.retrieveSpeed - step);
      else if (e.code === 'Equal' || e.code === 'BracketRight') this.setRetrieveSpeed(this.retrieveSpeed + step);
    } else if (this.hasEquippedRod()) {
      const step = e.shiftKey ? 0.5 : 0.2;
      if (e.code === 'Minus' || e.code === 'BracketLeft') this.setFloatDepth(this.floatDepthM - step);
      else if (e.code === 'Equal' || e.code === 'BracketRight') this.setFloatDepth(this.floatDepthM + step);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerScreenX = e.clientX - rect.left;
    this.pointerScreenY = e.clientY - rect.top;
    this.pointerInside = true;
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.paused || this.titleMode) return;
    if (e.button !== 0) return; // Strictly Left Click (ЛКМ)!
    audio.unlock();

    const rect = this.canvas.getBoundingClientRect();
    this.pointerScreenX = e.clientX - rect.left;
    this.pointerScreenY = e.clientY - rect.top;
    this.pointerInside = true;

    const wx = this.camX + this.pointerScreenX / this.zoom;
    const wy = this.camY + this.pointerScreenY / this.zoom;

    // Click directly on shore buildings / boat when nearby
    if (this.fishingPhase === 'idle') {
      if (this.hasBoat() && !this.inBoat && Math.hypot(wx - this.boatX, wy - this.boatY) < 28 && Math.hypot(this.px - this.boatX, this.py - this.boatY) < 56) {
        this.toggleBoat();
        return;
      }
      if (
        !this.inBoat &&
        this.nearSpot === 'house' &&
        Math.hypot(wx - this.world.houseZone.x, wy - (this.world.houseZone.y - 16)) < 36
      ) {
        audio.playClick();
        this.callbacks.onOpenHouse();
        return;
      }
      if (
        !this.inBoat &&
        this.nearSpot === 'market' &&
        Math.hypot(wx - this.world.marketZone.x, wy - (this.world.marketZone.y - 12)) < 32
      ) {
        audio.playClick();
        this.callbacks.onOpenMarket();
        return;
      }
      if (
        !this.inBoat &&
        this.nearSpot === 'tackle' &&
        Math.hypot(wx - this.world.tackleZone.x, wy - (this.world.tackleZone.y - 14)) < 34
      ) {
        audio.playClick();
        this.callbacks.onOpenTackle();
        return;
      }
      if (
        !this.inBoat &&
        this.nearSpot === 'atlas' &&
        Math.hypot(wx - this.world.atlasZone.x, wy - (this.world.atlasZone.y - 10)) < 24
      ) {
        audio.playClick();
        this.callbacks.onOpenAtlas();
        return;
      }
      if (
        !this.inBoat &&
        this.nearSpot === 'worms' &&
        Math.hypot(wx - this.world.wormZone.x, wy - this.world.wormZone.y) < 26
      ) {
        this.triggerWormDig();
        return;
      }
      if (this.toolMode === 'axe' && !this.inBoat) {
        let clickedTree: WorldProp | undefined;
        let bestD = 42;
        this.forEachTallPropInBounds(this.px - 50, this.px + 50, this.py - 50, this.py + 50, (pr) => {
          if (pr.kind !== 'tree' || pr.stump) return;
          const dPlayer = Math.hypot(pr.x - this.px, pr.y - this.py);
          const dClick = Math.hypot(pr.x - wx, pr.y - 12 - wy);
          if (dPlayer < 46 && dClick < 26 && dPlayer < bestD) {
            bestD = dPlayer;
            clickedTree = pr;
          }
        });
        this.triggerChop(clickedTree);
        return;
      }
    }

    this.lmbDown = true;
    this.onFishingPress(true);
  };

  private handlePointerUp = () => {
    if (this.lmbDown) {
      this.lmbDown = false;
      this.onFishingRelease();
    }
  };

  private hasEquippedRod(): boolean {
    const id = this.save?.equippedRodId;
    return Boolean(id && ROD_BY_ID[id] && this.save.ownedRodIds.includes(id));
  }

  private hasEquippedReel(): boolean {
    const id = this.save?.equippedReelId;
    return Boolean(id && REEL_BY_ID[id] && this.save.ownedReelIds.includes(id));
  }

  private getRod() {
    return ROD_BY_ID[this.save?.equippedRodId] || ROD_BY_ID['rod_bamboo'];
  }

  private getReel() {
    return REEL_BY_ID[this.save?.equippedReelId] || REEL_BY_ID['reel_basic'];
  }

  private getActiveLine() {
    const id = this.save?.equippedLineId;
    if (!id) return null;
    const count = this.save?.lines?.[id] || 0;
    if (count <= 0) return null;
    return LINE_BY_ID[id] || null;
  }

  private isBaitCompatibleWithRod(rodKind: 'float' | 'spinning', baitId: string): boolean {
    const spec = BAIT_BY_ID[baitId];
    if (!spec) return false;
    return rodKind === 'float' ? spec.kind === 'bait' : spec.kind !== 'bait';
  }

  private getActiveBait() {
    const rod = this.getRod();
    const id = this.save?.equippedBaitId;
    if (id && BAIT_BY_ID[id] && this.isBaitCompatibleWithRod(rod.kind, id)) {
      const spec = BAIT_BY_ID[id];
      if (spec.reusable && this.save.ownedLureIds.includes(id)) return spec;
      if (!spec.reusable && (this.save.baits[id] || 0) > 0) return spec;
    }
    return null;
  }

  private getCastDirection(usePointer: boolean): { dx: number; dy: number } {
    if (usePointer && this.pointerInside) {
      const wx = this.camX + this.pointerScreenX / this.zoom;
      const wy = this.camY + this.pointerScreenY / this.zoom;
      const dx = wx - this.px;
      const dy = wy - this.py;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        if (Math.abs(dx) > Math.abs(dy)) this.facing = dx >= 0 ? 'right' : 'left';
        else this.facing = dy >= 0 ? 'down' : 'up';
        return { dx: dx / len, dy: dy / len };
      }
    }
    if (this.facing === 'up') return { dx: 0, dy: -1 };
    if (this.facing === 'left') return { dx: -1, dy: 0 };
    if (this.facing === 'right') return { dx: 1, dy: 0 };
    return { dx: 0, dy: 1 };
  }

  private onFishingPress(usePointer: boolean) {
    if (this.fishingPhase === 'idle') {
      if (this.toolMode === 'axe') {
        this.triggerChop();
        return;
      }
      if (!this.hasEquippedRod()) {
        this.addNotice(this.px, this.py - 22, 'Нет удилища! Купите в магазине снастей', '#ff8c78');
        return;
      }
      if (!this.hasEquippedReel()) {
        this.addNotice(this.px, this.py - 22, 'Нет катушки! Купите в магазине снастей', '#ff8c78');
        return;
      }
      const line = this.getActiveLine();
      if (!line) {
        this.addNotice(this.px, this.py - 22, 'Нет лески! Идите в магазин снастей', '#ff8c78');
        return;
      }
      const rod = this.getRod();
      const bait = this.getActiveBait();
      if (!bait) {
        const msg =
          rod.kind === 'spinning'
            ? 'Для спиннинга нужна блесна (магазин снастей)!'
            : 'Нет наживки! Накопайте червей у хижины';
        this.addNotice(this.px, this.py - 22, msg, '#ffab78');
        return;
      }
      const dir = this.getCastDirection(usePointer);
      this.aimX = dir.dx;
      this.aimY = dir.dy;
      this.fishingPhase = 'charging';
      this.castPower = 0.18;
      this.castDir = 1;
      this.emitHud();
    } else if (this.fishingPhase === 'waiting' || this.fishingPhase === 'nibble') {
      audio.playClick();
      this.resetFishing();
    } else if (this.fishingPhase === 'retrieving') {
      this.lmbHoldTime = 0;
      const bait = this.getActiveBait();
      if (bait?.kind === 'wobbler') {
        // Physical wobbler twitch dart: short lateral jerk, brief dive, and splash on surface poppers!
        this.didTwitchThisCast = true;
        this.retrieveStyle = bait.depthZone === 'surface' ? 'surface' : 'twitch';
        this.retrieveProgress = Math.max(0, this.retrieveProgress - (0.045 + (this.retrieveSpeed / 30) * 0.045));
        if (bait.depthZone === 'surface') {
          this.lureDepthM = Math.max(0.15, this.lureDepthM - 0.35);
          this.spawnSplash(this.bobX, this.bobY, 6);
        } else {
          this.lureDepthM = Math.min(this.water.depthMeters * 0.92, this.lureDepthM + 0.32);
          this.spawnSplash(this.bobX, this.bobY, 3);
        }
        this.twitchTimer = 0.24;
        this.timeSinceTwitch = 0;
        this.spawnRipple(this.bobX, this.bobY, 1.15);
        audio.playSplash(bait.depthZone === 'surface' ? 0.42 : 0.25);
        if (this.retrieveProgress <= 0.04) {
          this.addNotice(this.px, this.py - 20, 'Проводка завершена', '#cfe4f5');
          this.resetFishing();
          return;
        }
        this.emitHud();
      }
    } else if (this.fishingPhase === 'bite') {
      this.hookFish();
    }
  }

  private onFishingRelease() {
    if (this.fishingPhase === 'charging') {
      this.launchCast();
    }
    this.lmbHoldTime = 0;
  }

  private resetFishing() {
    this.fishingPhase = 'idle';
    this.castPower = 0;
    this.tension = 0;
    this.fishProgress = 0;
    this.fishPulling = false;
    this.hookedSpecies = null;
    this.hookedCatch = null;
    this.waitTimer = 0;
    this.nibbleTimes = [];
    this.nibbleDipTimer = 0;
    this.biteTimer = 0;
    this.retrieveProgress = 0;
    this.retrieveStyle = 'none';
    this.lureDepthM = 0.5;
    this.didTwitchThisCast = false;
    this.twitchTimer = 0;
    this.timeSinceTwitch = 0;
    this.lmbHoldTime = 0;
    this.reelRippleTimer = 0;
    this.rodLoad = 0;
    this.reelLoad = 0;
    this.lineLoad = 0;
    this.weakestPart = 'line';
    this.emitHud();
  }

  private launchCast() {
    const rod = this.getRod();
    const dist = (38 + this.castPower * 76) * Math.min(1.45, rod.castPower);
    const tx = Math.max(TILE, Math.min((this.world.cols - 2) * TILE, this.px + this.aimX * dist));
    const ty = Math.max(TILE, Math.min((this.world.rows - 2) * TILE, this.py + this.aimY * dist));

    this.bobStartX = this.px;
    this.bobStartY = this.py - 8;
    this.bobTargetX = tx;
    this.bobTargetY = ty;
    this.bobX = this.bobStartX;
    this.bobY = this.bobStartY;
    this.castFlightT = 0;
    this.fishingPhase = 'casting';
    audio.playCast();
    this.emitHud();
  }

  private computeLoads(weightKg: number, strength: number) {
    const rod = this.getRod();
    const reel = this.getReel();
    const line = this.getActiveLine();
    const lineKg = line?.strengthKg || 3.5;
    const reelMaxKg = reel.maxDragKg ?? reel.reelPower * 6.5;

    // Unclamped physical ratios! A 45 kg halibut on a 4.5 kg line is 10.0x overload — guaranteed snap.
    this.rodLoad = Math.max(0, weightKg / Math.max(1, rod.maxFishKg));
    this.reelLoad = Math.max(0, (weightKg * 0.88 + strength * 0.55) / Math.max(2, reelMaxKg));
    this.lineLoad = Math.max(0, weightKg / Math.max(0.8, lineKg));

    this.weakestPart =
      this.lineLoad >= this.rodLoad && this.lineLoad >= this.reelLoad
        ? 'line'
        : this.rodLoad >= this.reelLoad
          ? 'rod'
          : 'reel';
  }

  private hookFish() {
    const bait = this.getActiveBait();
    const castTile = this.getTile(Math.floor(this.bobX / TILE), Math.floor(this.bobY / TILE));
    const depthRatio =
      castTile === GroundTile.WATER_DEEP
        ? 1.0
        : castTile === GroundTile.WATER_MID
          ? 0.62
          : 0.25;

    const rod = this.getRod();
    const targetDepthM = rod.kind === 'spinning' ? this.lureDepthM : this.floatDepthM;
    const shoreInfo = this.getShoreDistanceAtWorld(this.bobX, this.bobY);
    const roll = rollFishCatch(
      this.water,
      this.timeOfDay,
      this.save.equippedRodId,
      bait?.id || 'bait_worm',
      this.retrieveSpeed,
      this.getDepthZoneFromDepth(targetDepthM),
      this.didTwitchThisCast,
      depthRatio,
      shoreInfo.ratio,
    );
    const best = this.save.codex[roll.species.id]?.bestWeightKg || 0;
    roll.caught.isRecord = roll.caught.weightKg > best;

    this.hookedSpecies = roll.species;
    this.hookedCatch = roll.caught;
    this.computeLoads(roll.caught.weightKg, roll.species.strength);
    const maxLoad = Math.max(this.rodLoad, this.reelLoad, this.lineLoad);
    this.fishingPhase = 'fighting';
    this.tension = Math.min(0.62, 0.1 + maxLoad * 0.16);
    this.fishProgress = 0.22;
    this.fishPulling = maxLoad > 1.6;
    this.surgeTimer = maxLoad > 1.8 ? 0.55 + Math.random() * 0.4 : 0.9 + Math.random() * 1.1;
    if (maxLoad > 1.35) {
      this.addNotice(
        this.px,
        this.py - 26,
        `Снасть перегружена! (${roll.caught.weightKg} кг)`,
        '#ff7c6e',
      );
    }
    this.spawnRipple(this.bobX, this.bobY, 1.8);
    this.spawnSplash(this.bobX, this.bobY, 8);
    audio.playSplash(0.95);
    this.emitHud();
  }

  private finishCatch() {
    if (!this.hookedSpecies || !this.hookedCatch) {
      this.resetFishing();
      return;
    }
    const bait = this.getActiveBait();
    // Reusable lures (spoons, wobblers, spinners) are NOT consumed!
    if (bait && !bait.reusable) {
      this.callbacks.onBaitConsumed(bait.id);
    }

    const sp = this.hookedSpecies;
    const caught = this.hookedCatch;
    this.jumpFish = {
      x: this.bobX,
      y: this.bobY,
      sx: this.bobX,
      sy: this.bobY,
      t: 0,
      color: sp.primaryColor,
    };
    this.spawnSplash(this.bobX, this.bobY, 12);
    audio.playCatch(sp.rarity);
    this.fishingPhase = 'caught';
    this.resultTimer = 0.65;
    this.addNotice(this.px, this.py - 24, `В садок: ${sp.name}`, '#ffd682');
    this.callbacks.onFishCaught(sp, caught);
    this.emitHud();
  }

  private snapLine() {
    const activeLine = this.getActiveLine();
    audio.playEscape();
    this.spawnSplash(this.bobX, this.bobY, 9);
    this.fishingPhase = 'escaped';
    this.resultTimer = 0.7;
    this.addNotice(this.px, this.py - 24, 'Леска порвалась! Купите новую', '#ff7b6b');
    if (activeLine) {
      this.callbacks.onLineSnap(activeLine.id);
    }
    this.callbacks.onFishEscaped('Леска порвалась!');
    this.emitHud();
  }

  private breakRod() {
    const rod = this.getRod();
    audio.playEscape();
    this.spawnSplash(this.bobX, this.bobY, 10);
    this.fishingPhase = 'escaped';
    this.resultTimer = 0.85;
    this.addNotice(this.px, this.py - 24, `Сломалось удилище: ${rod.name}!`, '#ff6659');
    if (this.hasEquippedRod()) {
      this.callbacks.onRodBreak(rod.id);
    }
    this.callbacks.onFishEscaped('Удилище сломалось!');
    this.emitHud();
  }

  private breakReel() {
    const reel = this.getReel();
    audio.playEscape();
    this.spawnSplash(this.bobX, this.bobY, 10);
    this.fishingPhase = 'escaped';
    this.resultTimer = 0.85;
    this.addNotice(this.px, this.py - 24, `Сломалась катушка: ${reel.name}!`, '#ff6659');
    if (this.hasEquippedReel()) {
      this.callbacks.onReelBreak(reel.id);
    }
    this.callbacks.onFishEscaped('Катушка сломалась!');
    this.emitHud();
  }

  private escapeFish(reason: string) {
    audio.playEscape();
    this.spawnSplash(this.bobX, this.bobY, 7);
    this.fishingPhase = 'escaped';
    this.resultTimer = 0.55;
    this.addNotice(this.px, this.py - 22, reason, '#ff9c87');
    this.callbacks.onFishEscaped(reason);
    this.emitHud();
  }

  private getTile(tx: number, ty: number): GroundTile {
    if (!this.world || tx < 0 || tx >= this.world.cols || ty < 0 || ty >= this.world.rows) {
      return GroundTile.WATER_DEEP;
    }
    return this.world.tiles[ty * this.world.cols + tx] as GroundTile;
  }

  private addNotice(x: number, y: number, text: string, color: string) {
    this.floatingNotices.push({ x, y, text, color, life: 1.7 });
  }

  private spawnRipple(x: number, y: number, scale = 1) {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0.95,
      maxLife: 0.95,
      size: 4 * scale,
      color: '#e8f8ff',
      kind: 'ripple',
    });
  }

  private spawnSplash(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 55,
        vy: -25 - Math.random() * 45,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        size: 2,
        color: i % 2 === 0 ? '#ffffff' : '#9ee5ff',
        kind: 'pixel',
      });
    }
  }

  private update(dt: number) {
    if (!this.world) return;
    this.elapsed += dt;

    if (!this.paused) {
      if (this.wormCooldown > 0) this.wormCooldown = Math.max(0, this.wormCooldown - dt);
      if (this.chopAnimTimer > 0) this.chopAnimTimer = Math.max(0, this.chopAnimTimer - dt);
      if (this.beastHitFlash > 0) this.beastHitFlash = Math.max(0, this.beastHitFlash - dt);
      const isNight = this.isNightDangerTime();
      // Slightly faster day/night cycle; brisk tense nights!
      const speed = this.titleMode ? 0.0032 : isNight ? 0.0042 : 0.0024;
      this.timeOfDay += dt * speed;
      if (this.timeOfDay >= 1) {
        this.timeOfDay -= 1;
        this.day += 1;
        this.regrowStumps();
      }
      this.timeSaveTimer += dt;
      if (this.timeSaveTimer > 12) {
        this.timeSaveTimer = 0;
        this.callbacks.onTimeSave(this.day, this.timeOfDay);
      }
    }

    // Update ambient swimming fish shadows
    for (const f of this.ambientFish) {
      f.turnTimer -= dt;
      if (f.turnTimer <= 0) {
        f.turnTimer = 2 + Math.random() * 3;
        f.vx = (Math.random() - 0.5) * 14;
        f.vy = (Math.random() - 0.5) * 8;
      }
      const nx = f.x + f.vx * dt;
      const ny = f.y + f.vy * dt;
      const tile = this.getTile(Math.floor(nx / TILE), Math.floor(ny / TILE));
      if (tile === GroundTile.WATER_MID || tile === GroundTile.WATER_DEEP) {
        f.x = nx;
        f.y = ny;
      } else {
        f.vx = -f.vx;
        f.vy = -f.vy;
      }
    }

    // Viewport-wrapped weather particles & fireflies (O(1) on giant maps!)
    const vw = Math.max(240, this.viewW / Math.max(1, this.zoom));
    const vh = Math.max(160, this.viewH / Math.max(1, this.zoom));
    for (const d of this.weatherDrops) {
      d.y += d.speed * dt;
      d.x += (d.drift + (this.weather === 'petals' ? Math.sin(this.elapsed * 2 + d.y * 0.05) * 12 : 0)) * dt;
      if (d.y > vh + 8) {
        d.y = -6;
        d.x = Math.random() * vw;
      }
      if (d.x < -8) d.x += vw + 16;
      else if (d.x > vw + 8) d.x -= vw + 16;
    }

    for (const ff of this.fireflies) {
      ff.x += (ff.vx + Math.sin(this.elapsed * 1.4 + ff.phase) * 8) * dt;
      ff.y += (ff.vy + Math.cos(this.elapsed * 1.2 + ff.phase) * 8) * dt;
      if (ff.x < 0) ff.x += vw;
      else if (ff.x > vw) ff.x -= vw;
      if (ff.y < 0) ff.y += vh;
      else if (ff.y > vh) ff.y -= vh;
    }

    // Tree chop shakes (only actively shaking trees)
    if (this.shakingTrees.size > 0) {
      for (const pr of this.shakingTrees) {
        pr.shakeTimer = Math.max(0, (pr.shakeTimer || 0) - dt);
        if (pr.shakeTimer <= 0) this.shakingTrees.delete(pr);
      }
    }

    // Campfire embers & chimney smoke (only specialProps — ~10 items instead of thousands!)
    for (let i = 0; i < this.world.specialProps.length; i++) {
      const pr = this.world.specialProps[i];
      if (pr.kind === 'campfire' && Math.random() < 0.22) {
        this.particles.push({
          x: pr.x + (Math.random() - 0.5) * 6,
          y: pr.y - 4,
          vx: (Math.random() - 0.5) * 8,
          vy: -16 - Math.random() * 14,
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9,
          size: 1,
          color: Math.random() < 0.5 ? '#ffbe4d' : '#ff6b38',
          kind: 'ember',
        });
      } else if (
        pr.kind === 'cabin' &&
        this.save?.house?.stage === 2 &&
        this.save?.house?.hasStove &&
        Math.random() < 0.14
      ) {
        this.particles.push({
          x: pr.x + 12 + (Math.random() - 0.5) * 2,
          y: pr.y - 44,
          vx: 5 + Math.random() * 4,
          vy: -12 - Math.random() * 6,
          life: 1.3 + Math.random() * 0.6,
          maxLife: 1.9,
          size: 3,
          color: 'rgba(225, 228, 235, 0.55)',
          kind: 'ember',
        });
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind !== 'ripple') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'pixel') p.vy += 150 * dt;
      }
    }

    // Jump fish arc
    if (this.jumpFish) {
      this.jumpFish.t += dt * 1.9;
      if (this.jumpFish.t >= 1) this.jumpFish = null;
      else {
        const k = this.jumpFish.t;
        this.jumpFish.x = this.jumpFish.sx + (this.px - this.jumpFish.sx) * k;
        this.jumpFish.y = this.jumpFish.sy + (this.py - this.jumpFish.sy) * k - Math.sin(k * Math.PI) * 28;
      }
    }

    // Notices
    for (let i = this.floatingNotices.length - 1; i >= 0; i--) {
      const n = this.floatingNotices[i];
      n.life -= dt;
      n.y -= 14 * dt;
      if (n.life <= 0) this.floatingNotices.splice(i, 1);
    }

    if (!this.paused && !this.titleMode) {
      this.updatePlayer(dt);
      this.updateFishing(dt);
      this.updateBeasts(dt);
    }

    // Smooth integer-snapped camera
    const targetX = this.titleMode
      ? this.world.spawnX - this.viewW / this.zoom / 2
      : this.px - this.viewW / this.zoom / 2;
    const targetY = this.titleMode
      ? this.world.spawnY - this.viewH / this.zoom / 2
      : this.py - this.viewH / this.zoom / 2;
    const maxX = Math.max(0, this.world.cols * TILE - this.viewW / this.zoom);
    const maxY = Math.max(0, this.world.rows * TILE - this.viewH / this.zoom);
    this.camX += (Math.max(0, Math.min(maxX, targetX)) - this.camX) * Math.min(1, dt * 8);
    this.camY += (Math.max(0, Math.min(maxY, targetY)) - this.camY) * Math.min(1, dt * 8);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private snapCamera() {
    const maxX = Math.max(0, this.world.cols * TILE - this.viewW / this.zoom);
    const maxY = Math.max(0, this.world.rows * TILE - this.viewH / this.zoom);
    this.camX = Math.max(0, Math.min(maxX, this.px - this.viewW / this.zoom / 2));
    this.camY = Math.max(0, Math.min(maxY, this.py - this.viewH / this.zoom / 2));
  }

  private canStandAt(x: number, y: number): boolean {
    const checks = [
      [x - 4, y - 2],
      [x + 4, y - 2],
      [x - 4, y + 2],
      [x + 4, y + 2],
    ];
    for (const [cx, cy] of checks) {
      if (!isWalkableTile(this.getTile(Math.floor(cx / TILE), Math.floor(cy / TILE)))) return false;
    }
    let blocked = false;
    this.forEachTallPropInBounds(x - 48, x + 48, y - 48, y + 48, (pr) => {
      if (blocked || !pr.solid) return;
      const hw = pr.halfW || 6;
      const hh = pr.halfH || 5;
      if (Math.abs(x - pr.x) < hw + 3 && Math.abs(y - (pr.y - 2)) < hh + 2) {
        blocked = true;
      }
    });
    return !blocked;
  }

  private updateBeasts(dt: number) {
    if (!this.isNightDangerTime()) {
      if (this.beasts.length > 0) this.beasts = [];
      this.seaDevilTimer = 0;
      this.seaDevilWarned = false;
      this.seaDevilJumpTimer = 0;
      if (this.playerHp < 100) this.playerHp = Math.min(100, this.playerHp + dt * 8);
      return;
    }

    // ---- Night boat Sea Devil («Морской чёрт») monster! ----
    if (this.inBoat) {
      if (this.seaDevilJumpTimer > 0) {
        this.seaDevilJumpTimer -= dt;
        if (this.seaDevilJumpTimer <= 0) {
          this.day += 1;
          this.timeOfDay = 0.27;
          this.px = this.world.spawnX;
          this.py = this.world.spawnY;
          this.boatX = this.world.boatDockX;
          this.boatY = this.world.boatDockY;
          this.inBoat = false;
          this.canDisembark = false;
          this.beasts = [];
          this.seaDevilTimer = 0;
          this.seaDevilWarned = false;
          this.seaDevilJumpTimer = 0;
          this.playerHp = 100;
          this.regrowStumps();
          this.resetFishing();
          this.snapCamera();
          this.callbacks.onSeaDevilAttack();
          this.callbacks.onTimeSave(this.day, this.timeOfDay);
          this.emitHud();
        }
        return;
      }

      this.seaDevilTimer += dt;
      this.seaDevilBubbleTimer -= dt;
      if (this.seaDevilBubbleTimer <= 0) {
        this.seaDevilBubbleTimer = Math.max(0.18, 0.55 - this.seaDevilTimer * 0.06);
        const approach = Math.max(6, 48 - this.seaDevilTimer * 8);
        const bx = this.boatX + Math.cos(this.elapsed * 2.2) * approach;
        const by = this.boatY + Math.sin(this.elapsed * 2.2) * approach * 0.65;
        this.spawnRipple(bx, by, 1.35);
      }

      if (this.seaDevilTimer >= 1.2 && !this.seaDevilWarned) {
        this.seaDevilWarned = true;
        audio.playSplash(0.65);
        this.addNotice(
          this.px,
          this.py - 28,
          'Ночью на воде опасно! К лодке плывёт Морской чёрт!',
          '#6ef5d8',
        );
      }

      if (this.seaDevilTimer >= 5.2) {
        this.seaDevilJumpTimer = 0.85;
        this.seaDevilX = this.boatX;
        this.seaDevilY = this.boatY;
        this.beastHitFlash = 0.5;
        this.spawnSplash(this.boatX, this.boatY, 22);
        this.spawnRipple(this.boatX, this.boatY, 2.8);
        audio.playEscape();
        this.addNotice(this.px, this.py - 32, 'Морской чёрт поглотил вас!', '#ff5e57');
        this.emitHud();
      }
      return;
    } else {
      this.seaDevilTimer = 0;
      this.seaDevilWarned = false;
      this.seaDevilJumpTimer = 0;
    }

    // Spawn up to 3 stalking pixel wolves around the player during deep night on shore
    this.beastSpawnTimer -= dt;
    if (this.beasts.length < 3 && this.beastSpawnTimer <= 0) {
      this.beastSpawnTimer = 3.2 + Math.random() * 2.2;
      for (let attempt = 0; attempt < 24; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 115 + Math.random() * 55;
        const sx = this.px + Math.cos(ang) * dist;
        const sy = this.py + Math.sin(ang) * dist;
        const t = this.getTile(Math.floor(sx / TILE), Math.floor(sy / TILE));
        if (isWalkableTile(t)) {
          this.beasts.push({ x: sx, y: sy, vx: 0, vy: 0, biteCd: 0.5 });
          break;
        }
      }
    }

    for (const b of this.beasts) {
      if (b.biteCd > 0) b.biteCd = Math.max(0, b.biteCd - dt);
      const dx = this.px - b.x;
      const dy = this.py - b.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const speed = 50;
        const nx = b.x + (dx / d) * speed * dt;
        const ny = b.y + (dy / d) * speed * dt;
        if (isWalkableTile(this.getTile(Math.floor(nx / TILE), Math.floor(b.y / TILE)))) {
          b.vx = (nx - b.x) / dt;
          b.x = nx;
        }
        if (isWalkableTile(this.getTile(Math.floor(b.x / TILE), Math.floor(ny / TILE)))) {
          b.vy = (ny - b.y) / dt;
          b.y = ny;
        }
      }

      if (d < 13 && b.biteCd <= 0) {
        b.biteCd = 1.45;
        this.playerHp = Math.max(0, this.playerHp - 32);
        this.beastHitFlash = 0.28;
        audio.playEscape();
        for (let i = 0; i < 6; i++) {
          this.particles.push({
            x: this.px + (Math.random() - 0.5) * 6,
            y: this.py - 8 + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 50,
            vy: -20 - Math.random() * 25,
            life: 0.35,
            maxLife: 0.35,
            size: 2,
            color: '#ff5247',
            kind: 'pixel',
          });
        }
        this.addNotice(this.px, this.py - 26, '-32 HP! Волки!', '#ff6b5e');
        if (this.playerHp <= 0) {
          this.day += 1;
          this.timeOfDay = 0.27;
          this.px = this.world.spawnX;
          this.py = this.world.spawnY;
          this.inBoat = false;
          this.beasts = [];
          this.playerHp = 100;
          this.regrowStumps();
          this.resetFishing();
          this.snapCamera();
          this.callbacks.onBeastAttack();
          this.callbacks.onTimeSave(this.day, this.timeOfDay);
          this.emitHud();
          return;
        }
        this.emitHud();
      }
    }
  }

  private canBoatFloatAt(x: number, y: number): boolean {
    if (x < TILE * 1.5 || x > (this.world.cols - 1.5) * TILE) return false;
    if (y < TILE * 1.5 || y > (this.world.rows - 1.5) * TILE) return false;
    const checks = [
      [x - 7, y - 3],
      [x + 7, y - 3],
      [x - 7, y + 3],
      [x + 7, y + 3],
    ];
    for (const [cx, cy] of checks) {
      if (!isWaterTile(this.getTile(Math.floor(cx / TILE), Math.floor(cy / TILE)))) return false;
    }
    return true;
  }

  private updatePlayer(dt: number) {
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.virtualInput.left;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.virtualInput.right;
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.virtualInput.up;
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.virtualInput.down;

    let ix = (right ? 1 : 0) - (left ? 1 : 0);
    let iy = (down ? 1 : 0) - (up ? 1 : 0);
    const canMove = this.fishingPhase === 'idle';

    if (this.inBoat) {
      const boat = this.getBoat();
      if (canMove && (ix !== 0 || iy !== 0)) {
        const len = Math.hypot(ix, iy);
        ix /= len;
        iy /= len;
        this.boatFacingX = ix;
        this.boatFacingY = iy;
        const nx = this.boatX + ix * boat.speed * dt;
        const ny = this.boatY + iy * boat.speed * dt;
        if (this.canBoatFloatAt(nx, this.boatY)) this.boatX = nx;
        if (this.canBoatFloatAt(this.boatX, ny)) this.boatY = ny;

        if (Math.abs(ix) > Math.abs(iy)) this.facing = ix > 0 ? 'right' : 'left';
        else this.facing = iy > 0 ? 'down' : 'up';

        this.moving = true;
        this.boatWakeTimer -= dt;
        if (this.boatWakeTimer <= 0) {
          this.boatWakeTimer = boat.engineKind === 'motor' || boat.engineKind === 'cruiser' ? 0.08 : 0.16;
          this.spawnRipple(this.boatX - ix * 10, this.boatY - iy * 6, boat.engineKind === 'cruiser' ? 1.35 : 0.9);
        }
      } else {
        this.moving = false;
        // Subtle river current drift when unanchored on rivers
        if (this.water.type === 'river' && canMove) {
          const driftY = this.boatY + (10 / boat.stability) * dt;
          if (this.canBoatFloatAt(this.boatX, driftY)) this.boatY = driftY;
        }
      }

      this.px = this.boatX;
      this.py = this.boatY;
      const land = this.findNearestLand(this.boatX, this.boatY);
      this.canDisembark = land !== null;
      this.nearSpot = 'none';
      return;
    }

    if (canMove && (ix !== 0 || iy !== 0)) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      const speed = 76;
      const nx = this.px + ix * speed * dt;
      const ny = this.py + iy * speed * dt;

      if (this.canStandAt(nx, this.py)) this.px = nx;
      if (this.canStandAt(this.px, ny)) this.py = ny;

      if (Math.abs(ix) > Math.abs(iy)) this.facing = ix > 0 ? 'right' : 'left';
      else this.facing = iy > 0 ? 'down' : 'up';

      this.moving = true;
      this.walkAnim += dt * 9;
    } else {
      this.moving = false;
    }

    const dHouse = Math.hypot(this.px - this.world.houseZone.x, this.py - this.world.houseZone.y);
    const dMarket = Math.hypot(this.px - this.world.marketZone.x, this.py - this.world.marketZone.y);
    const dTackle = Math.hypot(this.px - this.world.tackleZone.x, this.py - this.world.tackleZone.y);
    const dAtlas = Math.hypot(this.px - this.world.atlasZone.x, this.py - this.world.atlasZone.y);
    const dWorms = Math.hypot(this.px - this.world.wormZone.x, this.py - this.world.wormZone.y);
    const dBoat = Math.hypot(this.px - this.boatX, this.py - this.boatY);

    let nearTree: WorldProp | null = null;
    let bestTreeD = 36;
    this.forEachTallPropInBounds(this.px - 40, this.px + 40, this.py - 40, this.py + 40, (pr) => {
      if (pr.kind !== 'tree' || pr.stump) return;
      const d = Math.hypot(pr.x - this.px, pr.y - this.py);
      if (d < bestTreeD) {
        bestTreeD = d;
        nearTree = pr;
      }
    });
    this.nearTreeRef = nearTree;

    const candidates: { id: HudSnapshot['nearSpot']; d: number; r: number }[] = [
      { id: 'house', d: dHouse, r: this.world.houseZone.r },
      { id: 'market', d: dMarket, r: this.world.marketZone.r },
      { id: 'tackle', d: dTackle, r: this.world.tackleZone.r },
      { id: 'atlas', d: dAtlas, r: this.world.atlasZone.r },
      { id: 'worms', d: dWorms, r: this.world.wormZone.r },
    ];
    if (this.hasBoat()) {
      candidates.push({ id: 'boat', d: dBoat, r: 54 });
    }
    if (nearTree) {
      candidates.push({ id: 'tree', d: bestTreeD + (this.toolMode === 'axe' ? -12 : 12), r: 38 });
    }
    let nearest: HudSnapshot['nearSpot'] = 'none';
    let bestD = Infinity;
    for (const c of candidates) {
      if (c.d < c.r && c.d < bestD) {
        bestD = c.d;
        nearest = c.id;
      }
    }
    this.nearSpot = nearest;
    this.canDisembark = false;
  }

  private updateFishing(dt: number) {
    const rod = this.getRod();
    const reel = this.getReel();
    const line = this.getActiveLine();

    if (this.fishingPhase === 'charging') {
      this.castPower += this.castDir * dt * 1.15;
      if (this.castPower >= 1) {
        this.castPower = 1;
        this.castDir = -1;
      } else if (this.castPower <= 0.16) {
        this.castPower = 0.16;
        this.castDir = 1;
      }
      return;
    }

    if (this.fishingPhase === 'casting') {
      this.castFlightT += dt * 2.4;
      if (this.castFlightT >= 1) {
        const landTile = this.getTile(Math.floor(this.bobTargetX / TILE), Math.floor(this.bobTargetY / TILE));
        if (isWaterTile(landTile)) {
          this.bobX = this.bobTargetX;
          this.bobY = this.bobTargetY;
          this.spawnRipple(this.bobX, this.bobY, 1.3);
          this.spawnSplash(this.bobX, this.bobY, 5);
          audio.playSplash(0.55);

          if (rod.kind === 'spinning') {
            this.fishingPhase = 'retrieving';
            this.retrieveProgress = 1.0;
            this.retrieveStyle = 'pause';
            this.lureDepthM = 0.4;
            this.didTwitchThisCast = false;
            this.twitchTimer = 0;
            this.timeSinceTwitch = 0.4;
            this.lmbHoldTime = 0;
            this.reelRippleTimer = 0.2;
          } else {
            this.fishingPhase = 'waiting';
            // Random unpredictable wait: mostly 5–20s (with occasional fast 3–5s or rarer 20–26s)
            const r = Math.random();
            let baseWait: number;
            if (r < 0.1) baseWait = 3 + Math.random() * 2;
            else if (r < 0.94) baseWait = 5 + Math.random() * 15;
            else baseWait = 20 + Math.random() * 6;
            const activeBait = this.getActiveBait();
            const speedBoost = activeBait ? Math.min(1.22, 1 + (activeBait.biteSpeedMult - 1) * 0.65) : 1;
            this.waitTimer = Math.max(2.6, Math.min(26, baseWait / speedBoost));
            // 0 to 2 random false nibbles spread unpredictably before the real bite
            const nibbleCount = Math.floor(Math.random() * 3);
            this.nibbleTimes = [];
            for (let i = 0; i < nibbleCount; i++) {
              const at = 1.2 + Math.random() * Math.max(0.8, this.waitTimer - 2.2);
              if (at < this.waitTimer - 0.8) this.nibbleTimes.push(at);
            }
            this.nibbleTimes.sort((a, b) => b - a);
            this.nibbleDipTimer = 0;
          }
          this.emitHud();
        } else {
          this.addNotice(this.px, this.py - 20, 'Снасть упала на берег', '#f2c482');
          this.resetFishing();
        }
      } else {
        const t = this.castFlightT;
        this.bobX = this.bobStartX + (this.bobTargetX - this.bobStartX) * t;
        this.bobY = this.bobStartY + (this.bobTargetY - this.bobStartY) * t - Math.sin(t * Math.PI) * 28;
      }
      return;
    }

    if (this.fishingPhase === 'retrieving') {
      const bait = this.getActiveBait();
      const lureKind = bait?.kind || 'spoon';
      const maxD = Math.max(2, this.water.depthMeters);
      const speedNorm = this.retrieveSpeed / 30; // 0.03 .. 1.0
      const reelSpeedMult = reel.speedMult || 1.0;
      const speedRate = (0.025 + speedNorm * 0.195) * reelSpeedMult;
      const sinkRate = bait?.sinkRate ?? (lureKind === 'spoon' ? 0.85 : lureKind === 'spinner' ? 0.5 : 0.28);

      this.timeSinceTwitch += dt;
      if (this.twitchTimer > 0) this.twitchTimer = Math.max(0, this.twitchTimer - dt);
      if (this.lmbDown) this.lmbHoldTime += dt;
      else this.lmbHoldTime = 0;

      const reelingStraight = this.lmbDown && (lureKind !== 'wobbler' || this.lmbHoldTime > 0.34);

      if (reelingStraight) {
        this.retrieveProgress -= speedRate * dt;
        // Real hydrodynamic lift: faster retrieve raises lure toward surface; slower hugs deeper water!
        const zoneBias = bait?.depthZone === 'surface' ? 0.15 : bait?.depthZone === 'bottom' ? 0.88 : 0.52;
        const targetDepth = Math.max(0.2, maxD * (zoneBias * (1 - speedNorm * 0.72) + 0.08));
        this.lureDepthM += (targetDepth - this.lureDepthM) * Math.min(1, dt * (1.2 + speedNorm));

        const depthZone = this.getDepthZoneFromDepth(this.lureDepthM);
        this.retrieveStyle =
          depthZone === 'surface' ? 'surface' : depthZone === 'bottom' ? 'bottom' : 'steady';

        this.reelRippleTimer -= dt;
        if (this.reelRippleTimer <= 0) {
          this.reelRippleTimer = Math.max(0.12, 0.38 - speedNorm * 0.2);
          this.spawnRipple(this.bobX, this.bobY, depthZone === 'surface' ? 0.95 : 0.62);
          audio.playReelTick(0.12 + speedNorm * 0.24);
        }
      } else {
        // Sinking gently on pause! Surface poppers barely sink.
        this.lureDepthM = Math.min(maxD * 0.95, this.lureDepthM + sinkRate * dt);
        if (this.twitchTimer <= 0) {
          this.retrieveStyle = 'pause';
        }
      }

      // Interpolate lure position along cast vector with crisp physical wobble / twitch dart
      const k = Math.max(0, Math.min(1, this.retrieveProgress));
      const baseX = this.px + (this.bobTargetX - this.px) * k;
      const baseY = this.py - 4 + (this.bobTargetY - (this.py - 4)) * k;
      const dx = this.bobTargetX - this.px;
      const dy = this.bobTargetY - this.py;
      const len = Math.max(1, Math.hypot(dx, dy));
      const perpX = -dy / len;
      const perpY = dx / len;
      const wobble = reelingStraight
        ? Math.sin(this.elapsed * (4 + speedNorm * 14)) * (lureKind === 'spoon' ? 3.6 : lureKind === 'wobbler' ? 2.6 : 1.7)
        : this.twitchTimer > 0
          ? Math.sin(this.twitchTimer * 28) * 5.6
          : 0;
      this.bobX = baseX + perpX * wobble;
      this.bobY = baseY + perpY * wobble;

      // Natural strike probability (NO fake luck! Driven by lure motion, pause ambush, and speed match)
      const activeWork =
        reelingStraight ||
        (lureKind === 'wobbler' && this.timeSinceTwitch < 1.5) ||
        (bait?.depthZone === 'bottom' && this.lureDepthM >= maxD * 0.6);
      if (activeWork && this.retrieveProgress < 0.95 && this.retrieveProgress > 0.06) {
        const [iMin, iMax] = bait?.idealSpeed || [8, 22];
        const inLureRange = this.retrieveSpeed >= iMin && this.retrieveSpeed <= iMax;
        const speedResponse = inLureRange ? 1.15 : 0.78;
        const twitchTrigger = lureKind === 'wobbler' && this.didTwitchThisCast && this.timeSinceTwitch < 1.1 ? 1.25 : 1.0;
        const strikeRate = 0.16 * speedResponse * twitchTrigger;
        if (Math.random() < strikeRate * dt) {
          this.fishingPhase = 'bite';
          this.biteTimer = 2.0 + rod.control * 0.25;
          this.spawnRipple(this.bobX, this.bobY, 1.75);
          this.spawnSplash(this.bobX, this.bobY, 8);
          audio.playBiteAlert();
          this.emitHud();
          return;
        }
      }

      if (this.retrieveProgress <= 0.04) {
        this.addNotice(this.px, this.py - 20, 'Проводка завершена', '#cfe4f5');
        this.resetFishing();
      }
      return;
    }

    if (this.fishingPhase === 'waiting' || this.fishingPhase === 'nibble') {
      this.waitTimer -= dt;
      if (this.nibbleDipTimer > 0) {
        this.nibbleDipTimer -= dt;
        if (this.nibbleDipTimer <= 0 && this.fishingPhase === 'nibble') {
          this.fishingPhase = 'waiting';
        }
      }
      if (this.nibbleTimes.length > 0 && this.waitTimer <= this.nibbleTimes[0]) {
        this.nibbleTimes.shift();
        this.fishingPhase = 'nibble';
        this.nibbleDipTimer = 0.7 + Math.random() * 0.55;
        this.spawnRipple(this.bobX, this.bobY, 0.9);
        audio.playSplash(0.28);
      }
      if (this.waitTimer <= 0) {
        this.fishingPhase = 'bite';
        this.biteTimer = 2.2 + rod.control * 0.25;
        this.spawnRipple(this.bobX, this.bobY, 1.6);
        this.spawnSplash(this.bobX, this.bobY, 7);
        audio.playBiteAlert();
        this.emitHud();
      }
      return;
    }

    if (this.fishingPhase === 'bite') {
      this.biteTimer -= dt;
      if (this.biteTimer <= 0) {
        this.escapeFish('Рыба сорвалась...');
      }
      return;
    }

    if (this.fishingPhase === 'fighting' && this.hookedSpecies) {
      const strength = this.hookedSpecies.strength;
      const weightKg = this.hookedCatch?.weightKg || 1;
      const pulling = this.lmbDown;

      const lineRes = line?.tensionResistance || 1.0;
      this.computeLoads(weightKg, strength);
      const maxLoad = Math.max(this.rodLoad, this.reelLoad, this.lineLoad);
      const overloadedHard = maxLoad > 1.75;

      // Big fish visibly tug the player's boat slightly!
      if (this.inBoat && this.fishPulling) {
        const stab = this.getBoat().stability;
        const tug = Math.min(28, weightKg * 0.45) / stab;
        const bdx = this.bobX - this.boatX;
        const bdy = this.bobY - this.boatY;
        const blen = Math.max(1, Math.hypot(bdx, bdy));
        const nx = this.boatX + (bdx / blen) * tug * dt;
        const ny = this.boatY + (bdy / blen) * tug * dt;
        if (this.canBoatFloatAt(nx, this.boatY)) this.boatX = nx;
        if (this.canBoatFloatAt(this.boatX, ny)) this.boatY = ny;
        this.px = this.boatX;
        this.py = this.boatY;
      }

      this.surgeTimer -= dt;
      if (this.surgeTimer <= 0) {
        this.fishPulling = !this.fishPulling;
        this.surgeTimer = this.fishPulling
          ? 0.65 + Math.random() * (0.4 + Math.min(2.2, maxLoad * 0.45) + strength * 0.08)
          : overloadedHard
            ? 0.35 + Math.random() * 0.35
            : 0.9 + Math.random() * 0.85;
        if (this.fishPulling) {
          this.spawnRipple(this.bobX, this.bobY, maxLoad > 1.4 ? 1.9 : 1.4);
          audio.playSplash(maxLoad > 1.4 ? 0.72 : 0.45);
        }
      }

      const overloadFactor =
        maxLoad <= 1.0
          ? maxLoad
          : maxLoad <= 1.6
            ? 1.0 + (maxLoad - 1.0) * 2.1
            : 2.26 + Math.pow(maxLoad - 1.6, 1.35) * 1.4;

      if (pulling) {
        // Slightly tougher fight pacing so upgrades really matter over a couple hours of play
        const gainDiv = Math.max(1.0, (0.76 + strength * 0.115) * Math.max(1, Math.pow(maxLoad, 1.45)));
        const gain = (0.25 + reel.reelPower * 0.145) / gainDiv;
        this.fishProgress += gain * dt * (this.fishPulling ? (overloadedHard ? -0.46 : 0.13) : 1.0);

        const denom = 0.68 + rod.control * 0.15 + reel.dragControl * 0.15 + (lineRes - 1) * 0.26;
        const tRise = this.fishPulling
          ? (0.18 + overloadFactor * 0.68) / denom
          : (0.045 + overloadFactor * (overloadedHard ? 0.38 : 0.145)) / denom;
        this.tension += tRise * dt;
        audio.playReelTick(this.tension);
      } else {
        // When massively overloaded, deadweight alone pulls line off the spool & keeps tension high!
        const pullBack =
          (this.fishPulling ? 0.08 : 0.03) +
          strength * 0.008 +
          Math.max(0, maxLoad - 1.0) * 0.085;
        this.fishProgress -= pullBack * dt;

        const relax = this.fishPulling
          ? overloadedHard
            ? -0.22 // cannot relieve a screaming run on 3x+ underpowered gear
            : Math.max(0.04, 0.22 - Math.max(0, maxLoad - 1.0) * 0.12)
          : Math.max(0.18, 0.64 - Math.max(0, maxLoad - 1.2) * 0.22);
        this.tension -= relax * (0.85 + reel.dragControl * 0.15) * dt;
      }

      this.tension = Math.max(0, Math.min(1, this.tension));
      this.fishProgress = Math.max(0, Math.min(1, this.fishProgress));

      if (this.tension >= 1) {
        if (this.weakestPart === 'rod') {
          this.breakRod();
        } else if (this.weakestPart === 'reel') {
          this.breakReel();
        } else {
          this.snapLine();
        }
      } else if (this.fishProgress <= 0) {
        this.escapeFish(
          overloadedHard ? `Рыба (${weightKg} кг) утащила снасть — нужна мощнее!` : 'Улов ушёл...',
        );
      } else if (this.fishProgress >= 1) {
        this.finishCatch();
      }
      return;
    }

    if (this.fishingPhase === 'caught' || this.fishingPhase === 'escaped') {
      this.resultTimer -= dt;
      if (this.resultTimer <= 0) this.resetFishing();
    }
  }

  private getHintText(): string {
    switch (this.fishingPhase) {
      case 'idle':
        if (this.inBoat) {
          return this.canDisembark
            ? 'WASD — плыть · B/E — выйти на берег · ЛКМ — забросить'
            : `WASD — плыть по воде · глубина ${this.getDepthAtWorld(this.boatX, this.boatY).toFixed(1)} м · ЛКМ — заброс`;
        }
        if (this.nearSpot === 'boat') return `B/E или клик по лодке — сесть в «${this.getBoat().name}»`;
        if (this.nearSpot === 'house') {
          const st = this.save?.house?.stage ?? 0;
          return st === 0
            ? 'E или клик по участку — Начать стройку дома'
            : st === 1
              ? 'E или клик по дому — Достроить стены и крышу'
              : 'E или клик по дому — Мебель и сон (спасение от зверей)';
        }
        if (this.nearSpot === 'market') return 'E или клик по лавке — Рыбный рынок (продать улов)';
        if (this.nearSpot === 'tackle') return 'E или клик по дому — Магазин снастей и лодок';
        if (this.nearSpot === 'atlas') return 'E или клик по стенду — Карта водоёмов (6 стран · 100 мест)';
        if (this.nearSpot === 'worms') {
          return this.wormCooldown > 0
            ? `Черви появятся через ${Math.ceil(this.wormCooldown)}с`
            : 'E или клик по грядке — Накопать червей';
        }
        if (this.nearSpot === 'tree' || this.toolMode === 'axe') {
          return 'F или ЛКМ (с топором) — рубить дерево на брёвна · 1/2 — сменить инструмент';
        }
        if (!this.hasEquippedRod()) return 'Нет удилища! Дойдите до магазина снастей';
        if (!this.hasEquippedReel()) return 'Нет катушки! Дойдите до магазина снастей';
        if (!this.getActiveLine()) return 'Нет лески! Дойдите до магазина снастей';
        if (this.getRod().kind === 'spinning') {
          return `Зажмите ЛКМ для заброса · скорость ${this.retrieveSpeed}/30 · 2 — топор`;
        }
        return `Поплавок · глубина ${this.floatDepthM.toFixed(1)} м · колесо — сменить · 2 — топор`;
      case 'charging':
        return 'Отпустите ЛКМ, чтобы забросить';
      case 'retrieving': {
        const bait = this.getActiveBait();
        if (bait?.kind === 'wobbler') {
          return 'Твичинг: короткие клики ЛКМ с паузами · глубина меняется сама';
        }
        return `Держите ЛКМ — проводка ${this.retrieveSpeed}/30 · глубина ${this.lureDepthM.toFixed(1)} м`;
      }
      case 'waiting':
      case 'nibble':
        return 'Ждём поклёвку... (ЛКМ — убрать снасть)';
      case 'bite':
        return 'Клюёт! Жмите ЛКМ!';
      case 'fighting':
        return this.fishPulling ? 'Отпустите ЛКМ — рыба тянет!' : 'Держите ЛКМ — тянем!';
      default:
        return '';
    }
  }

  private emitHud() {
    const hasRod = this.hasEquippedRod();
    const rod = this.getRod();
    const bait = hasRod ? this.getActiveBait() : null;
    const maxLoad = Math.max(this.rodLoad, this.reelLoad, this.lineLoad);
    const floatMaxD = this.getFloatMaxDepth();
    const floatZone = this.getDepthZoneFromDepth(this.floatDepthM);
    const spinZone = this.getDepthZoneFromDepth(this.lureDepthM);
    const previewZone = hasRod && rod.kind === 'spinning' ? spinZone : floatZone;
    const targetFishPreview =
      hasRod && bait && this.water
        ? getTargetFishPreview(this.water, rod.kind, bait.id, previewZone)
        : [];
    const dxPier = this.world ? this.world.spawnX - this.px : 0;
    const dyPier = this.world ? this.world.spawnY - this.py : 0;
    const distPier = Math.hypot(dxPier, dyPier);
    const hasBoat = this.hasBoat();
    const shoreInfo = this.getShoreDistanceAtWorld(
      this.inBoat ? this.boatX : this.px,
      this.inBoat ? this.boatY : this.py,
    );
    this.callbacks.onHudUpdate({
      day: this.day,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      fishingPhase: this.fishingPhase,
      castPower: this.castPower,
      tension: this.tension,
      fishProgress: this.fishProgress,
      fishPulling: this.fishPulling,
      hookedFishName: this.fishingPhase === 'fighting' && this.hookedSpecies ? this.hookedSpecies.name : null,
      nearSpot: this.nearSpot,
      hintText: this.getHintText(),
      wormsCooldownSec: Math.ceil(this.wormCooldown),
      isSpinning: hasRod && rod.kind === 'spinning',
      activeLureKind: bait?.kind || null,
      retrieveSpeed: this.retrieveSpeed,
      retrieveProgress: this.retrieveProgress,
      retrieveStyle: this.retrieveStyle,
      lureDepthM: Number(this.lureDepthM.toFixed(1)),
      depthZone: spinZone,
      activeLureSpeedRange: bait?.idealSpeed || null,
      floatDepthM: Number(this.floatDepthM.toFixed(1)),
      floatDepthZone: floatZone,
      floatMaxDepthM: Number(floatMaxD.toFixed(1)),
      targetFishPreview,
      rodLoad: this.rodLoad,
      reelLoad: this.reelLoad,
      lineLoad: this.lineLoad,
      weakestPart: this.weakestPart,
      hookedWeightKg: this.fishingPhase === 'fighting' ? this.hookedCatch?.weightKg ?? null : null,
      overloaded: this.fishingPhase === 'fighting' && maxLoad > 1.25,
      inBoat: this.inBoat,
      hasBoat,
      boatName: hasBoat ? this.getBoat().name : null,
      canDisembark: this.canDisembark,
      shoreDistanceM: shoreInfo.distM,
      waterZoneLabel: shoreInfo.label,
      mapWaterType: this.water.type,
      currentDepthM: Number(
        (this.inBoat
          ? this.getDepthAtWorld(this.boatX, this.boatY)
          : this.fishingPhase === 'retrieving'
            ? this.lureDepthM
            : this.floatDepthM
        ).toFixed(1),
      ),
      toolMode: this.toolMode,
      wood: this.save?.wood || 0,
      houseStage: this.save?.house?.stage ?? 0,
      houseHasBed: Boolean(this.save?.house?.hasBed),
      insideHouse: false,
      houseSceneState: 'none',
      nearHouseSpot: 'none',
      isNightDanger: this.isNightDangerTime(),
      beastActive: this.beasts.length > 0 || (this.inBoat && this.seaDevilTimer > 1.0),
      playerHp: Math.round(this.playerHp),
      pierDistanceM: Math.round(distPier / 8),
      pierDirX: distPier > 1 ? dxPier / distPier : 0,
      pierDirY: distPier > 1 ? dyPier / distPier : 0,
    });
  }

  // ==================== CRISP PIXEL RENDERING ====================
  private getNightAmount(): number {
    const t = this.timeOfDay;
    if (t >= 0.28 && t < 0.7) return 0;
    if (t >= 0.7 && t < 0.84) return ((t - 0.7) / 0.14) * 0.8;
    if (t >= 0.18 && t < 0.28) return (1 - (t - 0.18) / 0.1) * 0.8;
    return 0.8;
  }

  private render() {
    if (!this.world || !this.sprites) return;
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = this.country.palette.waterDeep;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const snapCamX = Math.round(this.camX);
    const snapCamY = Math.round(this.camY);

    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-snapCamX, -snapCamY);

    const startX = Math.max(0, Math.floor(snapCamX / TILE) - 1);
    const endX = Math.min(this.world.cols - 1, Math.ceil((snapCamX + this.viewW / this.zoom) / TILE) + 1);
    const startY = Math.max(0, Math.floor(snapCamY / TILE) - 1);
    const endY = Math.min(this.world.rows - 1, Math.ceil((snapCamY + this.viewH / this.zoom) / TILE) + 1);

    // 1. Ground & Water Pixel Tiles
    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        const t = this.getTile(tx, ty);
        const hash = Math.abs((tx * 73856093) ^ (ty * 19349663));
        let img: HTMLCanvasElement;
        switch (t) {
          case GroundTile.GRASS:
            img = this.sprites.grass[hash % 3];
            break;
          case GroundTile.GRASS_ALT:
            img = this.sprites.grassAlt;
            break;
          case GroundTile.PATH:
            img = this.sprites.path[hash % 2];
            break;
          case GroundTile.SAND:
            img = this.sprites.sand[hash % 2];
            break;
          case GroundTile.PIER_PLANK:
            img = this.sprites.pierPlank;
            break;
          case GroundTile.PIER_EDGE:
            img = this.sprites.pierEdge;
            break;
          case GroundTile.WATER_SHALLOW:
            img = this.sprites.waterShallow;
            break;
          case GroundTile.WATER_MID:
            img = this.sprites.waterMid;
            break;
          default:
            img = this.sprites.waterDeep;
            break;
        }
        ctx.drawImage(img, tx * TILE, ty * TILE);

        // Wet shoreline rim on land adjacent to water
        if (!isWaterTile(t) && t !== GroundTile.PIER_PLANK && t !== GroundTile.PIER_EDGE) {
          const adjWaterS = isWaterTile(this.getTile(tx, ty + 1));
          const adjWaterN = isWaterTile(this.getTile(tx, ty - 1));
          const adjWaterW = isWaterTile(this.getTile(tx - 1, ty));
          const adjWaterE = isWaterTile(this.getTile(tx + 1, ty));
          ctx.fillStyle = 'rgba(20, 32, 42, 0.16)';
          if (adjWaterS) ctx.fillRect(tx * TILE, ty * TILE + 13, TILE, 3);
          if (adjWaterN) ctx.fillRect(tx * TILE, ty * TILE, TILE, 2);
          if (adjWaterW) ctx.fillRect(tx * TILE, ty * TILE, 2, TILE);
          if (adjWaterE) ctx.fillRect(tx * TILE + 14, ty * TILE, 2, TILE);
        }

        // Crisp animated pixel foam along shoreline water edges
        if (isWaterTile(t)) {
          const shift = (Math.floor(this.elapsed * 2.1) + tx + ty) % 3;
          ctx.fillStyle = 'rgba(235, 252, 255, 0.52)';
          if (!isWaterTile(this.getTile(tx, ty - 1))) {
            ctx.fillRect(tx * TILE + shift, ty * TILE + 1, 5, 1);
            ctx.fillRect(tx * TILE + 9 - shift, ty * TILE + 1, 5, 1);
          }
          if (!isWaterTile(this.getTile(tx, ty + 1))) {
            ctx.fillRect(tx * TILE + 2 + shift, ty * TILE + 14, 5, 1);
          }
        }
        // Flowing downstream current streaks on rivers!
        if (this.water.type === 'river' && isWaterTile(t)) {
          if (hash % 5 === 0) {
            const flowY = Math.floor((this.elapsed * 22 + tx * 7 + ty * 13) % TILE);
            ctx.fillStyle =
              t === GroundTile.WATER_DEEP
                ? 'rgba(180, 232, 255, 0.28)'
                : 'rgba(225, 248, 255, 0.34)';
            ctx.fillRect(tx * TILE + (hash % 11) + 2, ty * TILE + flowY, 1, 5);
          }
        } else if (isWaterTile(t) && (hash % 9 === Math.floor(this.elapsed * 1.6 + hash * 0.1) % 9)) {
          ctx.fillStyle = t === GroundTile.WATER_SHALLOW ? 'rgba(255, 255, 255, 0.48)' : 'rgba(200, 240, 255, 0.3)';
          ctx.fillRect(tx * TILE + (hash % 10) + 2, ty * TILE + ((hash >> 3) % 10) + 2, 3, 1);
        }
      }
    }

    // Viewport culling bounds for silky 60 FPS even on giant 148x88 rivers!
    const minVx = snapCamX - 54;
    const maxVx = snapCamX + this.viewW / this.zoom + 54;
    const minVy = snapCamY - 54;
    const maxVy = snapCamY + this.viewH / this.zoom + 54;

    // 2. Ambient fish shadows underwater (culled)
    for (const f of this.ambientFish) {
      if (f.x < minVx || f.x > maxVx || f.y < minVy || f.y > maxVy) continue;
      const sway = Math.sin(this.elapsed * 4 + f.phase) * 1;
      ctx.fillStyle = 'rgba(10, 26, 40, 0.34)';
      ctx.fillRect(Math.round(f.x - 3), Math.round(f.y - 1 + sway), 6, 3);
      const tx = f.vx >= 0 ? -5 : 3;
      ctx.fillRect(Math.round(f.x + tx), Math.round(f.y + sway), 2, 2);
    }

    // 3. Flat water/ground props drawn underneath everything (spatial chunk culled!)
    this.forEachFlatPropInBounds(minVx, maxVx, minVy, maxVy, (pr) => {
      if (pr.x < minVx || pr.x > maxVx || pr.y < minVy || pr.y > maxVy) return;
      if (pr.kind === 'lily') ctx.drawImage(this.sprites.lilyPad, Math.round(pr.x - 8), Math.round(pr.y - 8));
      else if (pr.kind === 'lily_flower') ctx.drawImage(this.sprites.lilyFlower, Math.round(pr.x - 8), Math.round(pr.y - 8));
      else if (pr.kind === 'flower') ctx.drawImage(this.sprites.flowers[pr.variant || 0], Math.round(pr.x - 8), Math.round(pr.y - 10));
      else if (pr.kind === 'worm_patch') ctx.drawImage(this.sprites.wormPatch, Math.round(pr.x - 16), Math.round(pr.y - 12));
      else if (pr.kind === 'rope') ctx.drawImage(this.sprites.ropeCoil, Math.round(pr.x - 7), Math.round(pr.y - 6));
    });

    // 4. Cast aim preview reticle on water
    if (!this.titleMode && !this.paused && this.fishingPhase === 'charging') {
      const rod = this.getRod();
      const dist = (38 + this.castPower * 76) * Math.min(1.45, rod.castPower);
      const tx = this.px + this.aimX * dist;
      const ty = this.py + this.aimY * dist;
      const overWater = isWaterTile(this.getTile(Math.floor(tx / TILE), Math.floor(ty / TILE)));
      ctx.strokeStyle = overWater ? '#ffe073' : '#ff8c73';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(tx - 4), Math.round(ty - 4), 8, 8);
      ctx.fillStyle = overWater ? 'rgba(255,224,115,0.28)' : 'rgba(255,140,115,0.22)';
      ctx.fillRect(Math.round(tx - 3), Math.round(ty - 3), 6, 6);
    }

    // 5. Y-Sorted Props + Night Beasts + Player (spatial chunk culled & zero-allocation drawList!)
    const drawList = this.drawList;
    drawList.length = 0;

    this.forEachTallPropInBounds(minVx, maxVx, minVy, maxVy, (pr) => {
      if (pr.x < minVx || pr.x > maxVx || pr.y < minVy || pr.y > maxVy) return;
      drawList.push({
        y: pr.y,
        draw: () => this.drawProp(pr),
      });
    });

    for (const b of this.beasts) {
      if (b.x < minVx || b.x > maxVx || b.y < minVy || b.y > maxVy) continue;
      drawList.push({
        y: b.y,
        draw: () => this.drawWolf(b.x, b.y, b.vx),
      });
    }

    if (this.hasBoat() && !this.inBoat) {
      drawList.push({
        y: this.boatY,
        draw: () => this.drawInteractiveBoat(this.boatX, this.boatY, false),
      });
    }

    drawList.push({
      y: this.py,
      draw: () => {
        if (this.inBoat) this.drawInteractiveBoat(this.boatX, this.boatY, true);
        this.drawPlayer();
      },
    });

    drawList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < drawList.length; i++) drawList[i].draw();

    // 6. Fishing line & bobber
    this.drawFishingLineAndBobber();

    // 6b. Giant leaping Sea Devil («Морской чёрт») animation
    if (this.seaDevilJumpTimer > 0) {
      this.drawSeaDevil(this.seaDevilX, this.seaDevilY, 1 - this.seaDevilJumpTimer / 0.85);
    }

    // 7. Jumping caught fish sprite
    if (this.jumpFish) {
      ctx.fillStyle = '#141c24';
      ctx.fillRect(Math.round(this.jumpFish.x - 4), Math.round(this.jumpFish.y - 3), 8, 5);
      ctx.fillStyle = this.jumpFish.color;
      ctx.fillRect(Math.round(this.jumpFish.x - 3), Math.round(this.jumpFish.y - 2), 6, 3);
    }

    // 8. World labels for interactive shore spots (soft guide labels + bright [E] when close)
    if (!this.titleMode) {
      this.drawPixelTag(
        this.world.atlasZone.x,
        this.world.atlasZone.y - 30,
        this.nearSpot === 'atlas' ? 'Карта [E]' : 'Карта',
        this.nearSpot === 'atlas' ? '#9be0ff' : 'rgba(220,235,245,0.68)',
      );
      this.drawPixelTag(
        this.world.marketZone.x,
        this.world.marketZone.y - 38,
        this.nearSpot === 'market' ? 'Рынок [E]' : 'Рынок',
        this.nearSpot === 'market' ? '#ffe08a' : 'rgba(245,220,160,0.72)',
      );
      this.drawPixelTag(
        this.world.tackleZone.x,
        this.world.tackleZone.y - 46,
        this.nearSpot === 'tackle' ? 'Снасти [E]' : 'Снасти',
        this.nearSpot === 'tackle' ? '#9be8b0' : 'rgba(195,235,205,0.72)',
      );
      if (this.hasBoat() && !this.inBoat) {
        this.drawPixelTag(
          this.boatX,
          this.boatY - 17,
          this.nearSpot === 'boat' ? 'Лодка [B/E]' : 'Лодка',
          this.nearSpot === 'boat' ? '#8be8ff' : 'rgba(170,225,245,0.72)',
        );
      } else if (this.hasBoat() && this.canDisembark && this.fishingPhase === 'idle') {
        this.drawPixelTag(this.boatX, this.boatY - 26, 'Берег [B/E]', '#9be8b0');
      }
      const hStage = this.save?.house?.stage ?? 0;
      const hLabel =
        hStage === 0
          ? this.nearSpot === 'house'
            ? 'Участок [E]'
            : 'Участок'
          : hStage === 1
            ? this.nearSpot === 'house'
              ? 'Стройка [E]'
              : 'Стройка'
            : this.nearSpot === 'house'
              ? 'Дом [E]'
              : 'Дом';
      this.drawPixelTag(
        this.world.houseZone.x,
        this.world.houseZone.y - (hStage === 2 ? 46 : 26),
        hLabel,
        this.nearSpot === 'house' ? '#ffd682' : 'rgba(245,220,170,0.75)',
      );
      if (this.nearSpot === 'tree' && this.nearTreeRef && !this.nearTreeRef.stump) {
        this.drawPixelTag(
          this.nearTreeRef.x,
          this.nearTreeRef.y - 36,
          'Рубить [F]',
          '#f2c482',
        );
      }
      if (this.nearSpot === 'worms') {
        const txt = this.wormCooldown > 0 ? `${Math.ceil(this.wormCooldown)}с` : 'Черви [E]';
        this.drawPixelTag(this.world.wormZone.x, this.world.wormZone.y - 20, txt, '#f0d49c');
      }
    }

    // 9. Particles (culled)
    for (const pt of this.particles) {
      if (pt.x < minVx || pt.x > maxVx || pt.y < minVy || pt.y > maxVy) continue;
      const a = Math.max(0, pt.life / pt.maxLife);
      if (pt.kind === 'ripple') {
        const r = pt.size + (1 - a) * 10;
        ctx.strokeStyle = `rgba(235, 252, 255, ${a * 0.72})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r, r * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
        ctx.globalAlpha = 1;
      }
    }

    // 10. Viewport-space weather & fireflies (dense on any map size, O(1) cost!)
    const night = this.getNightAmount();
    if (night > 0.25) {
      for (const ff of this.fireflies) {
        const blink = Math.max(0, Math.sin(this.elapsed * 2.8 + ff.phase));
        ctx.fillStyle = `rgba(255, 232, 130, ${night * blink * 0.9})`;
        ctx.fillRect(Math.round(snapCamX + ff.x), Math.round(snapCamY + ff.y), 1, 1);
      }
    }

    for (const d of this.weatherDrops) {
      const wx = snapCamX + d.x;
      const wy = snapCamY + d.y;
      if (this.weather === 'rain') {
        ctx.strokeStyle = 'rgba(186, 224, 245, 0.5)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx - 1.5, wy + d.len);
        ctx.stroke();
      } else if (this.weather === 'snow') {
        ctx.fillStyle = 'rgba(245, 250, 255, 0.85)';
        ctx.fillRect(Math.round(wx), Math.round(wy), 2, 2);
      } else if (this.weather === 'petals') {
        ctx.fillStyle = 'rgba(255, 190, 214, 0.9)';
        ctx.fillRect(Math.round(wx), Math.round(wy), 2, 1);
      }
    }

    // 11. Floating notices
    ctx.font = 'bold 6px Rubik, sans-serif';
    ctx.textAlign = 'center';
    for (const n of this.floatingNotices) {
      ctx.globalAlpha = Math.min(1, n.life);
      ctx.fillStyle = '#0c1218';
      ctx.fillText(n.text, Math.round(n.x) + 0.6, Math.round(n.y) + 0.6);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, Math.round(n.x), Math.round(n.y));
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // 12. Soft dusk/night lighting with warm glow pools + glowing wolf eyes + Sea Devil lure
    if (night > 0.08) {
      this.renderLighting(night, snapCamX, snapCamY);
      if (this.beasts.length > 0 || (this.inBoat && this.seaDevilTimer > 0.6)) {
        ctx.save();
        ctx.scale(this.zoom, this.zoom);
        ctx.translate(-snapCamX, -snapCamY);
        if (this.beasts.length > 0) {
          ctx.fillStyle = '#ffe566';
          for (const b of this.beasts) {
            if (b.x < minVx || b.x > maxVx || b.y < minVy || b.y > maxVy) continue;
            const dir = b.vx < -0.5 ? -3 : 2;
            ctx.fillRect(Math.round(b.x + dir), Math.round(b.y - 6), 1, 1);
            ctx.fillRect(Math.round(b.x + dir + 2), Math.round(b.y - 6), 1, 1);
          }
        }
        // Glowing cyan-green anglerfish lure circling closer to the boat at night!
        if (this.inBoat && this.seaDevilTimer > 0.6 && this.seaDevilJumpTimer <= 0) {
          const dist = Math.max(8, 48 - this.seaDevilTimer * 8);
          const lx = this.boatX + Math.cos(this.elapsed * 2.2) * dist;
          const ly = this.boatY + Math.sin(this.elapsed * 2.2) * dist * 0.65;
          const pulse = 0.65 + Math.sin(this.elapsed * 12) * 0.35;
          ctx.fillStyle = `rgba(90, 255, 220, ${pulse * 0.45})`;
          ctx.beginPath();
          ctx.arc(lx, ly, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#d9fff6';
          ctx.fillRect(Math.round(lx - 1), Math.round(ly - 1), 3, 3);
        }
        ctx.restore();
      }
    }

    // 13. Brief red flash when bitten by night beasts
    if (this.beastHitFlash > 0) {
      ctx.fillStyle = `rgba(210, 40, 30, ${this.beastHitFlash * 1.15})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private drawPixelTag(wx: number, wy: number, text: string, color: string) {
    const ctx = this.ctx;
    ctx.font = 'bold 6px Rubik, sans-serif';
    const w = ctx.measureText(text).width + 6;
    ctx.fillStyle = 'rgba(15, 22, 30, 0.88)';
    ctx.fillRect(Math.round(wx - w / 2), Math.round(wy - 6), Math.round(w), 9);
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.6;
    ctx.strokeRect(Math.round(wx - w / 2), Math.round(wy - 6), Math.round(w), 9);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(text, Math.round(wx), Math.round(wy + 0.5));
  }

  private drawProp(pr: TopDownWorld['props'][number]) {
    const ctx = this.ctx;
    const x = Math.round(pr.x);
    const y = Math.round(pr.y);

    switch (pr.kind) {
      case 'tree': {
        if (pr.stump) {
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(x - 5, y - 2, 10, 3);
          ctx.fillStyle = '#1b1612';
          ctx.fillRect(x - 4, y - 6, 8, 6);
          ctx.fillStyle = '#6b472b';
          ctx.fillRect(x - 3, y - 4, 6, 3);
          ctx.fillStyle = '#cfa674';
          ctx.fillRect(x - 3, y - 5, 6, 2);
          ctx.fillStyle = '#9e7144';
          ctx.fillRect(x - 1, y - 5, 2, 1);
          break;
        }
        const shake = pr.shakeTimer && pr.shakeTimer > 0 ? Math.round(Math.sin(this.elapsed * 55) * 2) : 0;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x - 8, y - 3, 16, 4);
        ctx.drawImage(this.sprites.trees[pr.variant || 0], x - 14 + shake, y - 34);
        break;
      }
      case 'rock':
        ctx.drawImage(this.sprites.rock, x - 8, y - 13);
        break;
      case 'reed': {
        const sw = Math.round(Math.sin(this.elapsed * 2.2 + pr.x * 0.1) * 1);
        ctx.drawImage(this.sprites.reed, x - 8 + sw, y - 15);
        break;
      }
      case 'cabin': {
        const stage = this.save?.house?.stage ?? 0;
        if (stage === 0) {
          // Empty staked building plot + timber stack
          ctx.fillStyle = 'rgba(92, 66, 42, 0.35)';
          ctx.fillRect(x - 22, y - 18, 44, 18);
          ctx.strokeStyle = '#d6b47c';
          ctx.lineWidth = 0.8;
          ctx.strokeRect(x - 22, y - 18, 44, 18);
          // Corner stakes
          ctx.fillStyle = '#6e4928';
          ctx.fillRect(x - 23, y - 21, 2, 5);
          ctx.fillRect(x + 21, y - 21, 2, 5);
          ctx.fillRect(x - 23, y - 3, 2, 5);
          ctx.fillRect(x + 21, y - 3, 2, 5);
          // Small pile of starter logs
          ctx.fillStyle = '#8c5d36';
          ctx.fillRect(x - 10, y - 8, 14, 3);
          ctx.fillStyle = '#6b4324';
          ctx.fillRect(x - 8, y - 11, 12, 3);
        } else if (stage === 1) {
          // Timber log wall frame under construction
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(x - 24, y - 4, 48, 6);
          ctx.fillStyle = '#241a12';
          ctx.fillRect(x - 23, y - 24, 46, 22);
          ctx.fillStyle = '#8f5e36';
          ctx.fillRect(x - 22, y - 23, 44, 20);
          ctx.fillStyle = '#694324';
          for (let ry = -19; ry <= -5; ry += 4) ctx.fillRect(x - 22, y + ry, 44, 1);
          // Open doorway
          ctx.fillStyle = '#1f160f';
          ctx.fillRect(x - 5, y - 15, 10, 12);
          // Roof rafters
          ctx.fillStyle = '#b58453';
          ctx.fillRect(x - 24, y - 26, 48, 3);
          ctx.fillRect(x - 18, y - 32, 3, 7);
          ctx.fillRect(x - 1, y - 35, 3, 10);
          ctx.fillRect(x + 15, y - 32, 3, 7);
        } else {
          ctx.drawImage(this.sprites.cabin, x - 28, y - 42);
          if (this.save?.house?.hasStove) {
            ctx.fillStyle = '#474f57';
            ctx.fillRect(x + 10, y - 44, 6, 10);
            ctx.fillStyle = '#6d7680';
            ctx.fillRect(x + 9, y - 45, 8, 2);
          }
          if (this.save?.house?.hasLamp) {
            ctx.fillStyle = '#ffe994';
            ctx.fillRect(x - 15, y - 16, 6, 5);
            ctx.fillRect(x + 9, y - 16, 6, 5);
          }
        }
        break;
      }
      case 'market':
        ctx.drawImage(this.sprites.market, x - 26, y - 32);
        break;
      case 'tackle_shop':
        ctx.drawImage(this.sprites.tackleShop, x - 28, y - 40);
        break;
      case 'atlas_sign':
        ctx.drawImage(this.sprites.atlasSign, x - 13, y - 24);
        break;
      case 'barrel':
        ctx.drawImage(this.sprites.barrel, x - 8, y - 15);
        break;
      case 'lantern':
        ctx.drawImage(this.sprites.lanternPost, x - 8, y - 22);
        break;
      case 'bench':
        ctx.drawImage(this.sprites.bench, x - 12, y - 11);
        break;
      case 'sign':
        ctx.drawImage(this.sprites.signPost, x - 8, y - 17);
        break;
      case 'boat': {
        const bob = Math.round(Math.sin(this.elapsed * 1.7 + pr.x * 0.05) * 1);
        ctx.strokeStyle = 'rgba(220, 248, 255, 0.28)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(x, y - 1 + bob, 16, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.drawImage(this.sprites.boat, x - 15, y - 11 + bob);
        break;
      }
      case 'water_rock': {
        const pulse = Math.sin(this.elapsed * 2.4 + pr.x) > 0 ? 1 : 0;
        ctx.fillStyle = 'rgba(230, 250, 255, 0.38)';
        ctx.fillRect(x - 9 - pulse, y - 2, 18 + pulse * 2, 2);
        ctx.drawImage(this.sprites.waterRock, x - 9, y - 12);
        break;
      }
      case 'snag':
        ctx.drawImage(this.sprites.snag, x - 11, y - 10);
        break;
      case 'crate':
        ctx.drawImage(this.sprites.crate, x - 8, y - 13);
        break;
      case 'torii':
        ctx.drawImage(this.sprites.torii, x - 17, y - 30);
        break;
      case 'stone_lantern':
        ctx.drawImage(this.sprites.stoneLantern, x - 8, y - 21);
        break;
      case 'lighthouse':
        ctx.drawImage(this.sprites.lighthouse, x - 13, y - 44);
        break;
      case 'campfire': {
        // River stones
        ctx.fillStyle = '#5c6670';
        ctx.fillRect(x - 6, y - 4, 12, 6);
        ctx.fillStyle = '#3c434a';
        ctx.fillRect(x - 4, y - 3, 8, 4);
        // Logs
        ctx.fillStyle = '#6b472b';
        ctx.fillRect(x - 5, y - 2, 10, 2);
        // Flickering pixel flame
        const f = Math.floor(this.elapsed * 7) % 2;
        ctx.fillStyle = '#ff5b2e';
        ctx.fillRect(x - 3, y - 7 - f, 6, 6 + f);
        ctx.fillStyle = '#ffbe4d';
        ctx.fillRect(x - 2, y - 6, 4, 4);
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(x - 1, y - 4, 2, 2);
        break;
      }
      default:
        break;
    }
  }

  private drawInteractiveBoat(wx: number, wy: number, occupied: boolean) {
    const ctx = this.ctx;
    const boat = this.getBoat();
    const x = Math.round(wx);
    const bob = Math.round(Math.sin(this.elapsed * (occupied && this.moving ? 4.5 : 1.9) + wx * 0.04) * 1);
    const y = Math.round(wy) + bob;

    // Animated water ring / wake around hull
    ctx.strokeStyle = occupied && this.moving ? 'rgba(235, 252, 255, 0.56)' : 'rgba(215, 245, 255, 0.3)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(x, y + 1, boat.engineKind === 'cruiser' ? 20 : 16, 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    const horiz = Math.abs(this.boatFacingX) >= Math.abs(this.boatFacingY);
    const w = boat.engineKind === 'cruiser' ? 30 : boat.engineKind === 'motor' ? 26 : 24;
    const h = boat.engineKind === 'cruiser' ? 14 : 12;
    const hw = Math.round(horiz ? w / 2 : h / 2 + 2);
    const hh = Math.round(horiz ? h / 2 : w / 2 - 2);

    // Outer hull silhouette
    ctx.fillStyle = '#141c24';
    ctx.fillRect(x - hw - 1, y - hh - 1, hw * 2 + 2, hh * 2 + 2);
    ctx.fillStyle = boat.hullColor;
    ctx.fillRect(x - hw, y - hh, hw * 2, hh * 2);

    // Inner deck trim
    ctx.fillStyle = boat.trimColor;
    ctx.fillRect(x - hw + 2, y - hh + 2, hw * 2 - 4, hh * 2 - 4);
    ctx.fillStyle = boat.hullColor;
    ctx.fillRect(x - hw + 4, y - hh + 4, hw * 2 - 8, hh * 2 - 8);

    // Wooden bench slats or bow detail
    ctx.fillStyle = 'rgba(255,245,220,0.35)';
    if (horiz) {
      ctx.fillRect(x - 2, y - hh + 2, 2, hh * 2 - 4);
    } else {
      ctx.fillRect(x - hw + 2, y - 1, hw * 2 - 4, 2);
    }

    // Engine / oars / cruiser cabin details
    if (boat.engineKind === 'oars' && occupied && this.moving) {
      const swing = Math.sin(this.elapsed * 9) * 3;
      ctx.fillStyle = '#d9b589';
      ctx.fillRect(x - hw - 4, y + Math.round(swing) - 1, 5, 2);
      ctx.fillRect(x + hw - 1, y - Math.round(swing) - 1, 5, 2);
    } else if (boat.engineKind === 'motor') {
      const ox = horiz ? (this.boatFacingX >= 0 ? x - hw - 2 : x + hw) : x - 2;
      const oy = horiz ? y - 2 : this.boatFacingY >= 0 ? y - hh - 2 : y + hh;
      ctx.fillStyle = '#222b33';
      ctx.fillRect(ox, oy, 3, 4);
      if (occupied && this.moving) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(ox - 1, oy + 4, 4, 2);
      }
    } else if (boat.engineKind === 'cruiser') {
      ctx.fillStyle = '#dbe7f0';
      ctx.fillRect(x - 5, y - hh - 2, 10, 6);
      ctx.fillStyle = '#f2b84b';
      ctx.fillRect(x - 4, y - hh - 3, 8, 1);
      ctx.fillStyle = '#3f6d8c';
      ctx.fillRect(x - 3, y - hh, 6, 2);
    }
  }

  private drawPlayer() {
    const ctx = this.ctx;
    const x = Math.round(this.px);
    const y = Math.round(this.py);
    const step = this.moving && !this.inBoat ? Math.sin(this.walkAnim) : 0;
    const bob = this.moving && !this.inBoat ? Math.abs(step) * 1.2 : this.inBoat ? Math.round(Math.sin(this.elapsed * (this.moving ? 4.5 : 1.9) + this.boatX * 0.04) * 1) : 0;

    // Ground shadow only when on land
    if (!this.inBoat) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x - 5, y - 1, 10, 3);
    }

    // Crisp 12x18 pixel fisher character with dark outline
    const by = Math.round(y - bob + (this.inBoat ? 2 : 0));

    // Boots / Legs (hidden when seated inside boat)
    if (!this.inBoat) {
      ctx.fillStyle = '#1b2229';
      ctx.fillRect(x - 4, by - 4 + (step > 0.2 ? -1 : 0), 3, 4);
      ctx.fillRect(x + 1, by - 4 + (step < -0.2 ? -1 : 0), 3, 4);
      ctx.fillStyle = '#354f6b';
      ctx.fillRect(x - 3, by - 4 + (step > 0.2 ? -1 : 0), 2, 3);
      ctx.fillRect(x + 1, by - 4 + (step < -0.2 ? -1 : 0), 2, 3);
    }

    // Torso / Cozy sweater
    ctx.fillStyle = '#1b2229';
    ctx.fillRect(x - 5, by - 11, 10, 8);
    ctx.fillStyle = '#c97b38';
    ctx.fillRect(x - 4, by - 10, 8, 6);
    ctx.fillStyle = '#a35d24';
    ctx.fillRect(x - 4, by - 6, 8, 2);
    // Red scarf stripe
    ctx.fillStyle = '#cf493c';
    ctx.fillRect(x - 4, by - 10, 8, 2);

    // Head
    ctx.fillStyle = '#1b2229';
    ctx.fillRect(x - 4, by - 17, 8, 7);
    ctx.fillStyle = '#f0cba8';
    ctx.fillRect(x - 3, by - 16, 6, 5);
    // Eyes based on facing direction
    ctx.fillStyle = '#181f26';
    if (this.facing === 'down') {
      ctx.fillRect(x - 2, by - 14, 1, 2);
      ctx.fillRect(x + 1, by - 14, 1, 2);
    } else if (this.facing === 'left') {
      ctx.fillRect(x - 2, by - 14, 1, 2);
    } else if (this.facing === 'right') {
      ctx.fillRect(x + 1, by - 14, 1, 2);
    }

    // Fisherman bucket hat
    ctx.fillStyle = '#1b2229';
    ctx.fillRect(x - 6, by - 18, 12, 3);
    ctx.fillRect(x - 4, by - 21, 8, 4);
    ctx.fillStyle = '#476b4c';
    ctx.fillRect(x - 5, by - 17, 10, 1);
    ctx.fillRect(x - 3, by - 20, 6, 3);
    ctx.fillStyle = '#e3b354';
    ctx.fillRect(x - 3, by - 18, 6, 1);

    // Draw held axe OR fishing rod (only if rod actually owned & equipped!)
    if (this.toolMode === 'axe' && !this.inBoat) {
      const swing = this.chopAnimTimer > 0 ? Math.sin((this.chopAnimTimer / 0.22) * Math.PI) * 7 : 0;
      const side = this.facing === 'left' ? -1 : 1;
      const hx = x + side * 5;
      const hy = by - 8;
      ctx.strokeStyle = '#6e4726';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + side * (5 + swing * 0.5), hy - 7 + swing);
      ctx.stroke();
      const bx = Math.round(hx + side * (5 + swing * 0.5));
      const byAxe = Math.round(hy - 8 + swing);
      ctx.fillStyle = '#c4cfd9';
      ctx.fillRect(bx - 1, byAxe, 4, 3);
      ctx.fillStyle = '#e8f1f7';
      ctx.fillRect(side > 0 ? bx + 2 : bx - 1, byAxe, 1, 3);
    } else if (
      this.hasEquippedRod() &&
      (this.fishingPhase !== 'idle' || this.facing === 'down' || this.facing === 'left' || this.facing === 'right')
    ) {
      const rod = this.getRod();
      const dx = this.fishingPhase !== 'idle' ? this.aimX : this.facing === 'left' ? -0.9 : this.facing === 'right' ? 0.9 : 0.65;
      const dy = this.fishingPhase !== 'idle' ? this.aimY : this.facing === 'up' ? -0.9 : 0.35;
      const handX = x + (this.facing === 'left' ? -3 : 3);
      const handY = by - 8;
      const bendAmt = this.fishingPhase === 'fighting' ? Math.min(8, 1.8 + this.tension * 6 + this.rodLoad * 2) : 0;
      const tipX = Math.round(x + dx * 14);
      const tipY = Math.round(by - 10 + dy * 10 - (this.fishingPhase === 'fighting' ? 2 - bendAmt * 0.65 : 5));
      const ctrlX = Math.round((handX + tipX) * 0.5);
      const ctrlY = Math.round((handY + tipY) * 0.5 - bendAmt * 0.8);
      ctx.strokeStyle = rod.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();
      ctx.fillStyle = rod.accentColor;
      ctx.fillRect(tipX, tipY, 1, 1);
    }
  }

  private drawWolf(wx: number, wy: number, vx: number) {
    const ctx = this.ctx;
    const x = Math.round(wx);
    const y = Math.round(wy);
    const dir = vx < -0.5 ? -1 : 1;
    const trot = Math.round(Math.sin(this.elapsed * 11 + wx * 0.2));

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(x - 6, y - 1, 12, 3);
    // Legs
    ctx.fillStyle = '#252930';
    ctx.fillRect(x - 4, y - 3 + trot, 2, 3);
    ctx.fillRect(x + 2, y - 3 - trot, 2, 3);
    // Body
    ctx.fillStyle = '#14171c';
    ctx.fillRect(x - 6, y - 7, 12, 5);
    ctx.fillStyle = '#474e59';
    ctx.fillRect(x - 5, y - 6, 10, 3);
    // Tail
    ctx.fillStyle = '#2c3138';
    ctx.fillRect(dir > 0 ? x - 8 : x + 6, y - 6 + (trot > 0 ? -1 : 0), 3, 2);
    // Head & ears
    ctx.fillStyle = '#14171c';
    ctx.fillRect(dir > 0 ? x + 2 : x - 7, y - 9, 5, 5);
    ctx.fillStyle = '#5c6470';
    ctx.fillRect(dir > 0 ? x + 3 : x - 6, y - 8, 3, 3);
    ctx.fillRect(dir > 0 ? x + 3 : x - 6, y - 10, 1, 2);
    // Glowing yellow eyes
    ctx.fillStyle = '#ffe566';
    ctx.fillRect(dir > 0 ? x + 5 : x - 6, y - 7, 1, 1);
  }

  private drawSeaDevil(wx: number, wy: number, progress: number) {
    const ctx = this.ctx;
    const x = Math.round(wx);
    const jump = Math.sin(progress * Math.PI) * 34;
    const y = Math.round(wy - jump + 6);

    // Abyssal dark water burst shadow
    ctx.fillStyle = 'rgba(10, 22, 34, 0.72)';
    ctx.beginPath();
    ctx.ellipse(x, Math.round(wy + 4), 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Huge anglerfish body & jaws
    ctx.fillStyle = '#090e17';
    ctx.fillRect(x - 16, y - 14, 32, 24);
    ctx.fillStyle = '#182438';
    ctx.fillRect(x - 14, y - 12, 28, 20);
    ctx.fillStyle = '#253954';
    ctx.fillRect(x - 11, y - 10, 22, 8);

    // Yawning mouth
    ctx.fillStyle = '#070a10';
    ctx.fillRect(x - 12, y - 1, 24, 9);
    // Razor white teeth
    ctx.fillStyle = '#e8f5ff';
    for (let tx = -11; tx <= 9; tx += 4) {
      ctx.fillRect(x + tx, y - 2, 2, 3);
      ctx.fillRect(x + tx + 1, y + 6, 2, 3);
    }

    // Angry glowing eyes
    ctx.fillStyle = '#ff5952';
    ctx.fillRect(x - 9, y - 7, 3, 2);
    ctx.fillRect(x + 6, y - 7, 3, 2);

    // Angler stalk & glowing lure
    ctx.strokeStyle = '#182438';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 13);
    ctx.quadraticCurveTo(x + 6, y - 26, x - 3, y - 21);
    ctx.stroke();
    ctx.fillStyle = 'rgba(90, 255, 220, 0.55)';
    ctx.beginPath();
    ctx.arc(x - 3, y - 20, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0fff8';
    ctx.fillRect(x - 4, y - 21, 3, 3);
  }

  private drawFishingLineAndBobber() {
    if (
      this.fishingPhase === 'idle' ||
      this.fishingPhase === 'charging' ||
      this.fishingPhase === 'caught' ||
      this.fishingPhase === 'escaped'
    ) {
      return;
    }

    const ctx = this.ctx;
    const tipX = this.px + this.aimX * 13;
    const tipY = this.py - 14 + this.aimY * 10;

    const bobDip =
      this.fishingPhase === 'bite'
        ? 2 + Math.sin(this.elapsed * 22) * 1.5
        : this.fishingPhase === 'nibble'
          ? 1 + Math.sin(this.elapsed * 14) * 1
          : Math.sin(this.elapsed * 3.5) * 0.8;

    const bx = this.bobX;
    const by = this.bobY + bobDip;

    // Fishing line
    ctx.strokeStyle = this.fishingPhase === 'fighting' && this.tension > 0.78 ? '#ff7c6e' : 'rgba(240, 248, 255, 0.78)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    if (this.fishingPhase === 'fighting') ctx.lineTo(bx, by);
    else ctx.quadraticCurveTo((tipX + bx) * 0.5, (tipY + by) * 0.5 + 8, bx, by);
    ctx.stroke();

    // Crisp bobber (for float rods) or gleaming lure (for spinning rods)
    const rod = this.getRod();
    const activeBait = this.getActiveBait();
    if (rod.kind === 'spinning' && activeBait) {
      ctx.fillStyle = '#181f26';
      ctx.fillRect(Math.round(bx - 2), Math.round(by - 2), 5, 4);
      ctx.fillStyle = activeBait.color;
      ctx.fillRect(Math.round(bx - 1), Math.round(by - 1), 3, 2);
      if (Math.floor(this.elapsed * 8) % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(bx), Math.round(by - 1), 1, 1);
      }
    } else {
      ctx.fillStyle = '#181f26';
      ctx.fillRect(Math.round(bx - 2), Math.round(by - 2), 4, 4);
      ctx.fillStyle = '#e0493e';
      ctx.fillRect(Math.round(bx - 1), Math.round(by - 1), 2, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(bx - 1), Math.round(by), 2, 1);
    }

    if (this.fishingPhase === 'bite') {
      this.drawPixelTag(bx, by - 9, '!', '#ffd447');
    } else if (this.fishingPhase === 'fighting' && this.fishPulling) {
      this.drawPixelTag(bx, by - 9, '!!', '#ff7b6b');
    }
  }

  private renderLighting(night: number, snapCamX: number, snapCamY: number) {
    const lctx = this.lightCtx;
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const sx = lw / this.viewW;
    const sy = lh / this.viewH;

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = `rgba(10, 16, 30, ${night * 0.68})`;
    lctx.fillRect(0, 0, lw, lh);

    lctx.globalCompositeOperation = 'destination-out';
    const punch = (wx: number, wy: number, rWorld: number, strength = 1) => {
      const px = (wx - snapCamX) * this.zoom * sx;
      const py = (wy - snapCamY) * this.zoom * sy;
      const r = rWorld * this.zoom * sx;
      const g = lctx.createRadialGradient(px, py, 2, px, py, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(px, py, r, 0, Math.PI * 2);
      lctx.fill();
    };

    punch(this.px, this.py - 8, 42, 0.72);
    const minVx = snapCamX - 96;
    const maxVx = snapCamX + this.viewW / this.zoom + 96;
    const minVy = snapCamY - 96;
    const maxVy = snapCamY + this.viewH / this.zoom + 96;
    for (let i = 0; i < this.world.specialProps.length; i++) {
      const pr = this.world.specialProps[i];
      if (pr.x < minVx || pr.x > maxVx || pr.y < minVy || pr.y > maxVy) continue;
      if (pr.kind === 'campfire') punch(pr.x, pr.y - 4, 64 + Math.sin(this.elapsed * 9) * 3, 0.96);
      else if (pr.kind === 'lantern') punch(pr.x, pr.y - 16, 56, 0.92);
      else if (pr.kind === 'cabin' && (this.save?.house?.stage ?? 0) === 2) {
        punch(pr.x, pr.y - 10, this.save?.house?.hasLamp ? 78 : 50, this.save?.house?.hasLamp ? 0.9 : 0.65);
      }
      else if (pr.kind === 'market') punch(pr.x, pr.y - 12, 44, 0.62);
      else if (pr.kind === 'tackle_shop') punch(pr.x, pr.y - 12, 54, 0.72);
      else if (pr.kind === 'atlas_sign') punch(pr.x, pr.y - 12, 28, 0.45);
      else if (pr.kind === 'stone_lantern') punch(pr.x, pr.y - 12, 34, 0.78);
      else if (pr.kind === 'lighthouse') punch(pr.x, pr.y - 38, 92 + Math.sin(this.elapsed * 2.2) * 8, 0.96);
    }

    this.ctx.drawImage(this.lightCanvas, 0, 0, this.viewW, this.viewH);
  }
}
