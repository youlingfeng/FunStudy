import type { ElementType, PetDef, SkinPalette, WeaponEffectType } from '../types/game';
import { isBackdropActive, subscribeBackdropActivity } from '../utils/renderActivity';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'circle' | 'spark' | 'petal' | 'diamond';
  rotation: number;
  vRot: number;
}

interface SlashArc {
  x: number;
  y: number;
  radius: number;
  startAngle: number;
  endAngle: number;
  life: number;
  maxLife: number;
  color: string;
  glow: string;
  lineWidth: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  branches?: Array<Array<{ x: number; y: number }>>;
  life: number;
  maxLife: number;
  color: string;
  glow: string;
  widthScale?: number;
}

interface Projectile {
  x: number;
  y: number;
  tx: number;
  ty: number;
  progress: number;
  speed: number;
  color: string;
  secondary: string;
  vfxType: ElementType;
  sizeScale?: number;
  onHit?: () => void;
}

export class ArenaVfxEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private slashes: SlashArc[] = [];
  private shockwaves: Shockwave[] = [];
  private bolts: LightningBolt[] = [];
  private projectiles: Projectile[] = [];
  private ambientColor = '#7dd3fc';
  private ambientShape: 'petal' | 'leaf' | 'spark' = 'petal';
  private rafId = 0;
  private lastTime = 0;
  private lastRenderMs = 0;
  private running = false;
  private unsubActivity: (() => void) | null = null;
  private pendingTimers = new Set<number>();

  // Tribulation Lightning Storm state (level 0 = off, 1..9 = scales from 炼气 to 渡劫!)
  private tribulationLevel = 0;
  private stormTimer = 0;
  private skyFlashAlpha = 0;
  private skyFlashColor = '#c084fc';
  private runeAngle = 0;
  private onThunderSound?: (intensity: number) => void;

  constructor(
    canvas: HTMLCanvasElement,
    ambientColor: string,
    ambientShape: 'petal' | 'leaf' | 'spark'
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not acquire 2D canvas context');
    this.ctx = context;
    this.ambientColor = ambientColor;
    this.ambientShape = ambientShape;
    this.seedAmbient();
  }

  public setAmbient(color: string, shape: 'petal' | 'leaf' | 'spark') {
    this.ambientColor = color;
    this.ambientShape = shape;
  }

  /**
   * Enables real celestial lightning tribulation storm scaled by cultivation realm (1..9).
   * Higher realms unleash denser, multi-forked crimson/purple/golden heavenly lightning!
   */
  public setTribulationStorm(level: number, onThunderSound?: (intensity: number) => void) {
    this.tribulationLevel = Math.max(0, Math.min(9, level));
    this.onThunderSound = onThunderSound;
    this.stormTimer = 0.6;
  }

  private getTribulationPalette(level: number): { primary: string; secondary: string; flash: string } {
    if (level <= 1) return { primary: '#38bdf8', secondary: '#e0f2fe', flash: '#7dd3fc' }; // 青雷劫
    if (level === 2) return { primary: '#a855f7', secondary: '#f3e8ff', flash: '#c084fc' }; // 紫霄雷劫
    if (level === 3) return { primary: '#f59e0b', secondary: '#fef08a', flash: '#fbbf24' }; // 金丹天雷
    if (level === 4) return { primary: '#ec4899', secondary: '#fde047', flash: '#f472b6' }; // 元婴赤霄劫
    if (level <= 6) return { primary: '#ef4444', secondary: '#fde047', flash: '#fb7185' }; // 化神九霄劫
    return { primary: '#fde047', secondary: '#ffffff', flash: '#fef08a' }; // 大乘/渡劫混沌灭世神雷
  }

  public triggerTribulationStrike(targetXRatio?: number) {
    const w = this.canvas.width || 1100;
    const h = this.canvas.height || 420;
    const lvl = Math.max(1, this.tribulationLevel);
    const pal = this.getTribulationPalette(lvl);
    const boltCount = lvl >= 6 ? 3 : lvl >= 3 ? 2 : 1;

    for (let i = 0; i < boltCount; i++) {
      const tx =
        targetXRatio !== undefined
          ? w * targetXRatio + (Math.random() - 0.5) * 90
          : w * (0.14 + Math.random() * 0.72);
      const sx = tx + (Math.random() - 0.5) * 120;
      const ty = h * (0.72 + Math.random() * 0.18);
      this.spawnForkedLightning(sx, 0, tx, ty, pal.primary, pal.secondary, 1 + lvl * 0.16);
      this.shockwaves.push({
        x: tx,
        y: ty,
        radius: 10,
        maxRadius: 65 + lvl * 18,
        life: 0,
        maxLife: 0.45,
        color: pal.primary,
      });
      this.spawnBurst(tx, ty, pal.primary, pal.secondary, 10 + lvl * 3, 'spark');
    }

    this.skyFlashAlpha = Math.min(0.42, 0.14 + lvl * 0.03);
    this.skyFlashColor = pal.flash;
    this.onThunderSound?.(lvl);
  }

  private spawnForkedLightning(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    glow: string,
    core: string,
    widthScale = 1
  ) {
    const segments = 12;
    const points: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
    const branches: Array<Array<{ x: number; y: number }>> = [];

    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jitter = (1 - Math.abs(t - 0.5) * 1.4) * 56;
      const px = x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter;
      const py = y1 + (y2 - y1) * t;
      points.push({ x: px, y: py });

      // Spawn realistic fork branches mid-air
      if (i >= 3 && i <= 9 && Math.random() < 0.45) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        const bPts = [{ x: px, y: py }];
        let bx = px;
        let by = py;
        const bSteps = 3 + Math.floor(Math.random() * 3);
        for (let s = 0; s < bSteps; s++) {
          bx += dir * (14 + Math.random() * 24);
          by += 18 + Math.random() * 26;
          bPts.push({ x: bx, y: by });
        }
        branches.push(bPts);
      }
    }
    points.push({ x: x2, y: y2 });
    this.bolts.push({
      points,
      branches,
      life: 0,
      maxLife: 0.42,
      color: core,
      glow,
      widthScale,
    });
  }

  private seedAmbient() {
    for (let i = 0; i < 24; i++) {
      this.spawnAmbientParticle(true);
    }
  }

  private spawnAmbientParticle(randomY = false) {
    const w = this.canvas.width || 1200;
    const h = this.canvas.height || 520;
    this.particles.push({
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -10,
      vx: (Math.random() - 0.35) * 28,
      vy: this.ambientShape === 'spark' ? -(18 + Math.random() * 28) : 16 + Math.random() * 26,
      size: this.ambientShape === 'spark' ? 2 + Math.random() * 2.5 : 4 + Math.random() * 4,
      alpha: 0.3 + Math.random() * 0.45,
      life: 0,
      maxLife: 4 + Math.random() * 5,
      color: this.ambientColor,
      shape: this.ambientShape === 'spark' ? 'diamond' : 'petal',
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 2.2,
    });
  }

  private schedule(fn: () => void, delayMs: number) {
    const id = window.setTimeout(() => {
      this.pendingTimers.delete(id);
      if (!this.running) return;
      fn();
    }, delayMs);
    this.pendingTimers.add(id);
  }

  private hasActiveCombatBurst(): boolean {
    return (
      this.projectiles.length > 0 ||
      this.slashes.length > 0 ||
      this.shockwaves.length > 0 ||
      this.bolts.length > 0 ||
      this.skyFlashAlpha > 0.01
    );
  }

  public start() {
    if (this.running) return;
    this.running = true;

    const loop = (now: number) => {
      if (!this.running || !isBackdropActive()) {
        this.rafId = 0;
        return;
      }
      // 60 FPS during active combat bursts, 35 FPS when only ambient petals/sparks drift
      const minFrameMs = this.hasActiveCombatBurst() ? 16 : 28;
      if (this.lastRenderMs > 0 && now - this.lastRenderMs < minFrameMs) {
        this.rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.lastRenderMs = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };

    const syncActivity = () => {
      if (!this.running) return;
      if (isBackdropActive()) {
        if (this.rafId === 0) {
          this.lastTime = performance.now();
          this.lastRenderMs = 0;
          this.rafId = requestAnimationFrame(loop);
        }
      } else if (this.rafId !== 0) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    };

    this.unsubActivity = subscribeBackdropActivity(syncActivity);
    syncActivity();
  }

  public stop() {
    this.running = false;
    if (this.rafId !== 0) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.unsubActivity?.();
    this.unsubActivity = null;
    this.pendingTimers.forEach((id) => window.clearTimeout(id));
    this.pendingTimers.clear();
  }

  /**
   * Fires attack VFX combining:
   * - Skin palette + skin vfxTier (1..6) scaling
   * - Weapon signature attack effectType (sword_beam / frost_shard / flame_nova / thunder_strike / star_rain / chaos_cleave)
   * - Ultimate override
   */
  public triggerAttack(
    fromSide: 'left' | 'right',
    palette: SkinPalette,
    isCrit: boolean,
    isUltimate: boolean,
    skinVfxTier = 1,
    weaponEffect: WeaponEffectType = 'sword_beam'
  ) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const sx = fromSide === 'left' ? w * 0.25 : w * 0.75;
    const sy = h * 0.54;
    const tx = fromSide === 'left' ? w * 0.75 : w * 0.25;
    const ty = h * 0.52;

    const tierScale = 1 + (skinVfxTier - 1) * 0.16;

    if (isUltimate) {
      this.triggerUltimate(fromSide, tx, ty, palette, tierScale);
      return;
    }

    // Weapon-tier signature attack VFX!
    if (weaponEffect === 'star_rain') {
      // 仙品 太虚星河剑: 5 starlight spirit swords raining onto target
      for (let i = 0; i < 5; i++) {
        this.schedule(() => {
          const rx = fromSide === 'left' ? w * (0.2 + i * 0.08) : w * (0.8 - i * 0.08);
          this.projectiles.push({
            x: rx,
            y: h * (0.08 + Math.random() * 0.14),
            tx: tx + (Math.random() - 0.5) * 65,
            ty: ty + (Math.random() - 0.5) * 55,
            progress: 0,
            speed: 4.1,
            color: i % 2 === 0 ? '#60a5fa' : palette.primary,
            secondary: '#fde047',
            vfxType: palette.vfxType,
            sizeScale: 1.15,
            onHit: i === 2 ? () => this.spawnImpact(tx, ty, palette, (isCrit ? 1.55 : 1.25) * tierScale, skinVfxTier) : undefined,
          });
        }, i * 55);
      }
      return;
    }

    // ===== NEW MYTHIC ARTIFACT SIGNATURE VFX =====
    if (weaponEffect === 'gourd_dart') {
      // 玄品 紫金斩仙葫芦: Blazing white-gold Zhanxian flying dart piercing through target
      this.projectiles.push({
        x: sx,
        y: sy - 18,
        tx,
        ty,
        progress: 0,
        speed: 5.8,
        color: '#fef9c3',
        secondary: '#a855f7',
        vfxType: 'sword',
        sizeScale: 1.32,
        onHit: () => {
          this.shockwaves.push({
            x: tx,
            y: ty,
            radius: 10,
            maxRadius: 125 * tierScale,
            life: 0,
            maxLife: 0.42,
            color: '#c084fc',
          });
          this.spawnBurst(tx, ty, '#fef9c3', '#a855f7', 22, 'spark');
          this.spawnImpact(tx, ty, { ...palette, primary: '#fde047', secondary: '#a855f7' }, (isCrit ? 1.5 : 1.15) * tierScale, skinVfxTier);
        },
      });
      return;
    }

    if (weaponEffect === 'pagoda_seal') {
      // 天品 玲珑黄金宝塔: Radiant golden pagoda descending from above with sacred Buddhist suppression rings
      this.projectiles.push({
        x: tx,
        y: h * 0.06,
        tx,
        ty,
        progress: 0,
        speed: 4.0,
        color: '#fbbf24',
        secondary: '#fef9c3',
        vfxType: 'thunder',
        sizeScale: 1.45,
        onHit: () => {
          this.shockwaves.push({
            x: tx,
            y: ty + 14,
            radius: 14,
            maxRadius: 165 * tierScale,
            life: 0,
            maxLife: 0.52,
            color: '#fbbf24',
          });
          this.shockwaves.push({
            x: tx,
            y: ty - 14,
            radius: 10,
            maxRadius: 118 * tierScale,
            life: 0,
            maxLife: 0.44,
            color: '#fef08a',
          });
          this.spawnBurst(tx, ty, '#fde047', '#ffffff', 28, 'diamond');
          this.spawnImpact(tx, ty, { ...palette, primary: '#fbbf24', secondary: '#fef9c3' }, (isCrit ? 1.6 : 1.3) * tierScale, Math.max(4, skinVfxTier));
        },
      });
      return;
    }

    if (weaponEffect === 'heaven_seal') {
      // 仙品 昆仑番天大印: Imperial jade-gold heaven seal crashing from the heavens
      this.projectiles.push({
        x: tx,
        y: h * 0.04,
        tx,
        ty,
        progress: 0,
        speed: 4.5,
        color: '#10b981',
        secondary: '#fde047',
        vfxType: 'chaos',
        sizeScale: 1.6,
        onHit: () => {
          this.shockwaves.push({
            x: tx,
            y: ty + 18,
            radius: 18,
            maxRadius: 195 * tierScale,
            life: 0,
            maxLife: 0.52,
            color: '#10b981',
          });
          this.shockwaves.push({
            x: tx,
            y: ty,
            radius: 12,
            maxRadius: 140 * tierScale,
            life: 0,
            maxLife: 0.45,
            color: '#fde047',
          });
          this.spawnLightning(tx, 0, tx, ty + 40, { ...palette, primary: '#34d399', secondary: '#fef08a' });
          this.spawnBurst(tx, ty, '#10b981', '#fde047', 34, 'diamond');
          this.spawnImpact(tx, ty, { ...palette, primary: '#10b981', secondary: '#fde047' }, 1.65 * tierScale, Math.max(5, skinVfxTier));
        },
      });
      return;
    }

    if (weaponEffect === 'chaos_bell') {
      // 神品 东皇混沌太一钟: Triple expanding golden cosmic bell soundwaves + twin heavenly lightning pillars!
      this.projectiles.push({
        x: sx,
        y: sy - 20,
        tx,
        ty: ty - 16,
        progress: 0,
        speed: 4.6,
        color: '#fbbf24',
        secondary: '#fef9c3',
        vfxType: 'chaos',
        sizeScale: 1.65,
        onHit: () => {
          this.spawnLightning(tx - 40, 0, tx - 14, ty + 62, { ...palette, primary: '#fde047', secondary: '#ffffff' });
          this.spawnLightning(tx + 40, 0, tx + 14, ty + 62, { ...palette, primary: '#f59e0b', secondary: '#fef08a' });
          [0, 120, 240].forEach((delay, idx) => {
            this.schedule(() => {
              this.shockwaves.push({
                x: tx,
                y: ty,
                radius: 14,
                maxRadius: (140 + idx * 45) * tierScale,
                life: 0,
                maxLife: 0.52,
                color: idx === 1 ? '#ffffff' : '#fde047',
              });
            }, delay);
          });
          this.spawnBurst(tx, ty, '#fde047', '#ffffff', 42, 'spark');
          this.spawnImpact(tx, ty, { ...palette, primary: '#fbbf24', secondary: '#ffffff' }, 1.85 * tierScale, 6);
        },
      });
      return;
    }

    if (weaponEffect === 'chaos_cleave') {
      // 神品 轩辕混沌神剑: Golden X-cross slashes + twin thunder pillars + shockwave
      this.projectiles.push({
        x: sx,
        y: sy,
        tx,
        ty,
        progress: 0,
        speed: 4.8,
        color: '#fde047',
        secondary: '#ffffff',
        vfxType: 'chaos',
        sizeScale: 1.5,
        onHit: () => {
          this.spawnLightning(tx - 35, 0, tx - 10, ty + 60, { ...palette, primary: '#fde047', secondary: '#ffffff' });
          this.spawnLightning(tx + 35, 0, tx + 15, ty + 60, { ...palette, primary: '#f59e0b', secondary: '#fef08a' });
          this.shockwaves.push({
            x: tx,
            y: ty,
            radius: 16,
            maxRadius: 185 * tierScale,
            life: 0,
            maxLife: 0.48,
            color: '#fde047',
          });
          this.spawnImpact(tx, ty, { ...palette, primary: '#fde047', secondary: '#ffffff' }, 1.75 * tierScale, Math.max(5, skinVfxTier));
        },
      });
      return;
    }

    // Standard projectile + weapon on-hit effect
    const projColor =
      weaponEffect === 'frost_shard'
        ? '#67e8f9'
        : weaponEffect === 'flame_nova'
          ? '#fb7185'
          : weaponEffect === 'thunder_strike'
            ? '#c084fc'
            : palette.primary;

    this.projectiles.push({
      x: sx,
      y: sy,
      tx,
      ty,
      progress: 0,
      speed: isCrit ? 4.5 : 3.7,
      color: projColor,
      secondary: palette.secondary,
      vfxType: palette.vfxType,
      sizeScale: 0.95 + skinVfxTier * 0.08,
      onHit: () => {
        this.spawnImpact(tx, ty, palette, (isCrit ? 1.45 : 1.0) * tierScale, skinVfxTier);

        if (weaponEffect === 'frost_shard') {
          this.shockwaves.push({ x: tx, y: ty, radius: 10, maxRadius: 120, life: 0, maxLife: 0.42, color: '#67e8f9' });
          this.spawnBurst(tx, ty, '#67e8f9', '#ffffff', 16, 'diamond');
        } else if (weaponEffect === 'flame_nova') {
          this.shockwaves.push({ x: tx, y: ty, radius: 14, maxRadius: 145, life: 0, maxLife: 0.45, color: '#fb7185' });
          this.shockwaves.push({ x: tx, y: ty, radius: 8, maxRadius: 95, life: 0, maxLife: 0.36, color: '#fde047' });
          this.spawnBurst(tx, ty, '#fb7185', '#fde047', 22, 'spark');
        } else if (weaponEffect === 'thunder_strike') {
          this.spawnLightning(tx + (Math.random() - 0.5) * 70, 0, tx, ty + 55, {
            ...palette,
            primary: '#c084fc',
            secondary: '#fef08a',
          });
        }

        // Skin Tier 6 神品 bonus lightning flicker on every attack!
        if (skinVfxTier >= 6) {
          this.spawnLightning(tx + (Math.random() - 0.5) * 90, 0, tx, ty + 45, palette);
        }
      },
    });
  }

  public triggerPetAssist(fromSide: 'left' | 'right', pet: PetDef) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const sx = fromSide === 'left' ? w * 0.14 : w * 0.86;
    const sy = h * 0.44;
    const tx = fromSide === 'left' ? w * 0.75 : w * 0.25;
    const ty = h * 0.5;

    if (pet.healPercent > 0) {
      this.spawnHealAura(fromSide, pet.vfxColor);
    }
    if (pet.shieldFlat > 0) {
      this.spawnHealAura(fromSide, '#67e8f9');
    }
    if (pet.bonusDamageRatio > 0) {
      this.projectiles.push({
        x: sx,
        y: sy,
        tx,
        ty,
        progress: 0,
        speed: 3.3,
        color: pet.vfxColor,
        secondary: pet.vfxSecondary,
        vfxType: pet.tier >= 5 ? 'thunder' : 'sword',
        sizeScale: 0.85 + pet.tier * 0.08,
        onHit: () => {
          this.spawnBurst(tx, ty, pet.vfxColor, pet.vfxSecondary, 14 + pet.tier * 3, 'diamond');
          if (pet.tier >= 5) {
            this.spawnLightning(tx, 0, tx, ty + 50, {
              primary: pet.vfxColor,
              secondary: pet.vfxSecondary,
              glow: pet.vfxColor,
              trail: pet.vfxColor,
              vfxType: 'thunder',
            });
          }
        },
      });
    }
  }

  private triggerUltimate(
    fromSide: 'left' | 'right',
    tx: number,
    ty: number,
    palette: SkinPalette,
    tierScale: number
  ) {
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (palette.vfxType === 'thunder' || palette.vfxType === 'chaos') {
      const bolts = palette.vfxType === 'chaos' ? 6 : 4;
      for (let i = 0; i < bolts; i++) {
        this.schedule(() => {
          this.spawnLightning(
            tx + (Math.random() - 0.5) * 160,
            0,
            tx + (Math.random() - 0.5) * 70,
            ty + 65,
            palette
          );
          this.spawnImpact(tx, ty, palette, 1.8 * tierScale, 6);
        }, i * 100);
      }
      return;
    }

    if (palette.vfxType === 'flame' || palette.vfxType === 'nature') {
      for (let i = 0; i < 3; i++) {
        this.schedule(() => {
          this.shockwaves.push({
            x: tx,
            y: ty,
            radius: 18,
            maxRadius: (170 + i * 55) * tierScale,
            life: 0,
            maxLife: 0.55,
            color: i % 2 === 0 ? palette.primary : palette.secondary,
          });
          this.spawnImpact(tx, ty, palette, 1.85 * tierScale, 5);
        }, i * 130);
      }
      return;
    }

    const swordCount = Math.round(14 * Math.min(1.5, tierScale));
    for (let i = 0; i < swordCount; i++) {
      this.schedule(() => {
        const startX =
          fromSide === 'left'
            ? w * (0.12 + Math.random() * 0.45)
            : w * (0.43 + Math.random() * 0.45);
        const startY = h * (0.04 + Math.random() * 0.25);
        this.projectiles.push({
          x: startX,
          y: startY,
          tx: tx + (Math.random() - 0.5) * 110,
          ty: ty + (Math.random() - 0.5) * 90,
          progress: 0,
          speed: 3.8 + Math.random() * 1.4,
          color: i % 2 === 0 ? palette.primary : palette.secondary,
          secondary: '#ffffff',
          vfxType: palette.vfxType,
          onHit: i % 3 === 0 ? () => this.spawnImpact(tx, ty, palette, 1.4 * tierScale, 4) : undefined,
        });
      }, i * 42);
    }
  }

  public spawnHealAura(side: 'left' | 'right', color = '#34d399') {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = side === 'left' ? w * 0.24 : w * 0.76;
    const cy = h * 0.62;
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 16,
      maxRadius: 110,
      life: 0,
      maxLife: 0.6,
      color,
    });
    for (let i = 0; i < 22; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 90,
        y: cy + (Math.random() - 0.5) * 70,
        vx: (Math.random() - 0.5) * 30,
        vy: -(70 + Math.random() * 90),
        size: 3 + Math.random() * 4,
        alpha: 0.95,
        life: 0,
        maxLife: 0.8 + Math.random() * 0.4,
        color,
        shape: 'diamond',
        rotation: 0,
        vRot: 3,
      });
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    color1: string,
    color2: string,
    count: number,
    shape: 'spark' | 'diamond'
  ) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 100 + Math.random() * 240;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 4,
        alpha: 1,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.35,
        color: i % 2 === 0 ? color1 : color2,
        shape,
        rotation: angle,
        vRot: (Math.random() - 0.5) * 6,
      });
    }
  }

  private spawnLightning(x1: number, y1: number, x2: number, y2: number, palette: SkinPalette) {
    const segments = 11;
    const points: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jitter = (1 - Math.abs(t - 0.5) * 1.5) * 48;
      points.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
        y: y1 + (y2 - y1) * t,
      });
    }
    points.push({ x: x2, y: y2 });
    this.bolts.push({
      points,
      life: 0,
      maxLife: 0.34,
      color: palette.secondary,
      glow: palette.primary,
    });
  }

  private spawnImpact(
    x: number,
    y: number,
    palette: SkinPalette,
    scale: number,
    skinVfxTier = 1
  ) {
    const baseAngle = Math.random() * Math.PI;
    this.slashes.push({
      x,
      y,
      radius: 62 * scale,
      startAngle: baseAngle - 1.1,
      endAngle: baseAngle + 1.1,
      life: 0,
      maxLife: 0.28,
      color: palette.secondary,
      glow: palette.primary,
      lineWidth: 6 * scale,
    });

    // Tier 3+ 地品及以上附加双道交叉斩痕
    if (scale > 1.2 || skinVfxTier >= 3) {
      this.slashes.push({
        x,
        y,
        radius: 76 * scale,
        startAngle: baseAngle + 0.6,
        endAngle: baseAngle + 2.6,
        life: 0,
        maxLife: 0.32,
        color: palette.primary,
        glow: palette.glow,
        lineWidth: 5 * scale,
      });
    }

    // Tier 5+ 仙品/神品附加第三道星辉巨弧
    if (skinVfxTier >= 5) {
      this.slashes.push({
        x,
        y,
        radius: 92 * scale,
        startAngle: baseAngle - 2.3,
        endAngle: baseAngle - 0.3,
        life: 0,
        maxLife: 0.36,
        color: '#fde047',
        glow: palette.primary,
        lineWidth: 4.5 * scale,
      });
    }

    this.shockwaves.push({
      x,
      y,
      radius: 12,
      maxRadius: (86 + skinVfxTier * 14) * scale,
      life: 0,
      maxLife: 0.36,
      color: palette.primary,
    });

    const count = Math.round((18 + skinVfxTier * 5) * scale);
    this.spawnBurst(x, y, palette.primary, palette.secondary, count, 'spark');
  }

  private update(dt: number) {
    // Periodic celestial lightning storm during Tribulation mode
    if (this.tribulationLevel > 0) {
      this.runeAngle += dt * (0.28 + this.tribulationLevel * 0.08);
      if (this.skyFlashAlpha > 0) {
        this.skyFlashAlpha = Math.max(0, this.skyFlashAlpha - dt * 1.35);
      }
      this.stormTimer -= dt;
      if (this.stormTimer <= 0) {
        this.triggerTribulationStrike();
        // Higher realms = much more frequent & dramatic lightning!
        const minGap = Math.max(0.9, 3.0 - this.tribulationLevel * 0.24);
        const maxGap = Math.max(1.8, 4.6 - this.tribulationLevel * 0.3);
        this.stormTimer = minGap + Math.random() * (maxGap - minGap);
      }
    }

    if (this.particles.length < 28 + this.tribulationLevel * 5 && Math.random() < dt * (8 + this.tribulationLevel * 2)) {
      this.spawnAmbientParticle(false);
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += dt * p.speed;
      const cx = p.x + (p.tx - p.x) * p.progress;
      const cy = p.y + (p.ty - p.y) * p.progress;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 10,
        y: cy + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        size: 3 + Math.random() * 3,
        alpha: 0.9,
        life: 0,
        maxLife: 0.22,
        color: p.color,
        shape: 'circle',
        rotation: 0,
        vRot: 0,
      });

      if (p.progress >= 1) {
        p.onHit?.();
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.shape === 'spark') {
        pt.vx *= 0.94;
        pt.vy *= 0.94;
      }
      pt.rotation += pt.vRot * dt;
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life += dt;
      if (this.slashes[i].life >= this.slashes[i].maxLife) {
        this.slashes.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.shockwaves.splice(i, 1);
      } else {
        const t = sw.life / sw.maxLife;
        sw.radius = 12 + (sw.maxRadius - 12) * (1 - Math.pow(1 - t, 3));
      }
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life += dt;
      if (this.bolts[i].life >= this.bolts[i].maxLife) {
        this.bolts.splice(i, 1);
      }
    }
  }

  private render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // === TRIBULATION STORM SKY OVERLAY & CELESTIAL RUNE VORTEX ===
    if (this.tribulationLevel > 0) {
      const w = this.canvas.width;
      const h = this.canvas.height;
      const pal = this.getTribulationPalette(this.tribulationLevel);

      // Dark storm cloud gradient at top of sky
      const cloudGrad = ctx.createLinearGradient(0, 0, 0, h * 0.42);
      cloudGrad.addColorStop(0, `rgba(10, 6, 26, ${0.42 + this.tribulationLevel * 0.04})`);
      cloudGrad.addColorStop(1, 'rgba(10, 6, 26, 0)');
      ctx.fillStyle = cloudGrad;
      ctx.fillRect(0, 0, w, h * 0.42);

      // Rotating Heavenly Tribulation Formation Ring in the upper sky (tier 2+)
      if (this.tribulationLevel >= 2) {
        ctx.save();
        ctx.translate(w * 0.5, h * 0.14);
        ctx.scale(1.8, 0.42);
        ctx.rotate(this.runeAngle);
        const r = 75 + this.tribulationLevel * 12;
        ctx.strokeStyle = pal.primary;
        ctx.globalAlpha = Math.min(0.65, 0.25 + this.tribulationLevel * 0.05);
        ctx.lineWidth = 2.5;
        ctx.shadowColor = pal.primary;
        ctx.shadowBlur = 22;
        ctx.setLineDash([16, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        // Octagram rune points inside storm eye
        if (this.tribulationLevel >= 4) {
          ctx.strokeStyle = pal.secondary;
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            const nextA = ((i + 3) * Math.PI) / 4;
            ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
            ctx.lineTo(Math.cos(nextA) * r * 0.72, Math.sin(nextA) * r * 0.72);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Full-screen lightning flash illumination
      if (this.skyFlashAlpha > 0.01) {
        ctx.save();
        ctx.fillStyle = this.skyFlashColor;
        ctx.globalAlpha = this.skyFlashAlpha;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }

    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, 1 - sw.life / sw.maxLife);
      ctx.save();
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 4 * alpha + 1;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 18;
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.projectiles) {
      const cx = p.x + (p.tx - p.x) * p.progress;
      const cy = p.y + (p.ty - p.y) * p.progress;
      const angle = Math.atan2(p.ty - p.y, p.tx - p.x);
      const s = p.sizeScale ?? 1;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.scale(s, s);
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 22;

      ctx.beginPath();
      ctx.moveTo(34, 0);
      ctx.lineTo(-14, -7);
      ctx.lineTo(-28, 0);
      ctx.lineTo(-14, 7);
      ctx.closePath();
      ctx.fillStyle = p.secondary;
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    for (const s of this.slashes) {
      const alpha = Math.max(0, 1 - s.life / s.maxLife);
      ctx.save();
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, s.startAngle, s.endAngle);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = s.lineWidth * alpha;
      ctx.lineCap = 'round';
      ctx.shadowColor = s.glow;
      ctx.shadowBlur = 24;
      ctx.stroke();
      ctx.restore();
    }

    for (const b of this.bolts) {
      const alpha = Math.max(0, 1 - b.life / b.maxLife);
      const ws = b.widthScale ?? 1;
      ctx.save();
      ctx.beginPath();
      b.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = b.glow;
      ctx.lineWidth = 9 * ws * alpha;
      ctx.globalAlpha = alpha * 0.75;
      ctx.shadowColor = b.glow;
      ctx.shadowBlur = 30;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * ws * alpha;
      ctx.globalAlpha = alpha;
      ctx.stroke();

      // Render realistic lightning forks/branches
      if (b.branches) {
        for (const br of b.branches) {
          ctx.beginPath();
          br.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.strokeStyle = b.glow;
          ctx.lineWidth = 4 * ws * alpha;
          ctx.globalAlpha = alpha * 0.65;
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4 * ws * alpha;
          ctx.globalAlpha = alpha * 0.85;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    for (const pt of this.particles) {
      const ratio = 1 - pt.life / pt.maxLife;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rotation);
      ctx.globalAlpha = pt.alpha * ratio;
      ctx.fillStyle = pt.color;

      if (pt.shape === 'petal') {
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(pt.size * 0.7, 0);
        ctx.lineTo(0, pt.size);
        ctx.lineTo(-pt.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      } else if (pt.shape === 'spark') {
        ctx.fillRect(-pt.size * 1.8, -pt.size * 0.35, pt.size * 3.6, pt.size * 0.7);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
