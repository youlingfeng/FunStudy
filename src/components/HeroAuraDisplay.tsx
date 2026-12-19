import React, { useEffect, useRef, useState } from 'react';
import { getDomainById, type DomainDef } from '../data/domains';
import { getHeroMountPose, getHeroNativeFacing } from '../data/weapons';
import { useGameStore } from '../store/useGameStore';
import type { FighterAnimState, PetDef, SkinDef, WeaponDef } from '../types/game';
import { isBackdropActive, prefersReducedMotion } from '../utils/renderActivity';
import { DomainShaderCanvas } from './DomainShaderCanvas';
import { MountShaderOverlay } from './MountShaderOverlay';
import { WeaponVisual } from './WeaponVisual';

interface HeroAuraDisplayProps {
  skin: SkinDef;
  /** Underfoot Wind-Riding Flying Mount (御风飞行 — hovers beneath the hero's boots!) */
  weapon?: WeaponDef | null;
  /** Top-Left Floating Mythic Artifact (上古法宝 — floats independently at hero's top-left!) */
  artifact?: WeaponDef | null;
  side?: 'left' | 'right';
  animState?: FighterAnimState;
  sizeClass?: string;
  shieldActive?: boolean;
  pet?: PetDef | null;
  petDashing?: boolean;
  showPet?: boolean;
  showWeapon?: boolean;
  showArtifact?: boolean;
  /** Set true for native left-facing Shanhaijing / Chaos Demon BOSS sprites */
  isBoss?: boolean;
  /**
   * When true (in battle arenas), automatically mirrors hero + underfoot mount
   * so left fighters always face RIGHT and right fighters always face LEFT toward the enemy.
   */
  faceEnemy?: boolean;
  /** Overrides the equipped domain for wardrobe preview; omit to use the equipped one. */
  domain?: DomainDef | null;
  /** Incrementing trigger keys for card-showcase animations (0 = inactive) */
  artifactPulseKey?: number;
  petOrbitKey?: number;
  mountFlyInKey?: number;
  /** Optional click-to-trigger callbacks for showcase cards */
  onArtifactClick?: () => void;
  onPetClick?: () => void;
  onMountClick?: () => void;
  /**
   * Optional viewport-normalized launch point [0..1, 0..1] (e.g. palace gate roof { xRatio: 0.58, yRatio: 0.44 }).
   * When set, hero+mount fly in from that exact background doorway, and pet swoops from there with a dramatic big-to-small lens zoom!
   */
  flyInOriginViewport?: { xRatio: number; yRatio: number };
  /** Optional artifact resonance phantom layer rendered directly behind hero portrait (above domain) */
  artifactBackdropVfx?: React.ReactNode;
}

export const HeroAuraDisplay: React.FC<HeroAuraDisplayProps> = React.memo(({
  skin,
  weapon = null,
  artifact = null,
  side = 'left',
  animState = 'idle',
  sizeClass = 'h-48 sm:h-56 md:h-68',
  shieldActive = false,
  pet = null,
  petDashing = false,
  showPet = false,
  showWeapon = false,
  showArtifact = false,
  isBoss = false,
  faceEnemy = false,
  domain,
  artifactPulseKey = 0,
  petOrbitKey = 0,
  mountFlyInKey = 0,
  onArtifactClick,
  onPetClick,
  onMountClick,
  flyInOriginViewport,
  artifactBackdropVfx,
}) => {
  const equippedDomainId = useGameStore((s) => s.equippedDomainId);
  // BOSS uses its own clean demonic aura and never inherits the player's Realm Domain!
  const activeDomain = isBoss ? null : domain !== undefined ? domain : getDomainById(equippedDomainId);

  const petOrbitWrapRef = useRef<HTMLDivElement | null>(null);
  const petSpriteFlipRef = useRef<HTMLDivElement | null>(null);
  const heroFlyInRef = useRef<HTMLDivElement | null>(null);
  const [artifactPulsing, setArtifactPulsing] = useState(false);

  // 1) Artifact resonance tremor (short 850ms burst synced with WebGL full-card phantom)
  useEffect(() => {
    if (!artifactPulseKey || !showArtifact || !artifact || prefersReducedMotion()) return;
    setArtifactPulsing(false);
    const raf = window.requestAnimationFrame(() => setArtifactPulsing(true));
    const timer = window.setTimeout(() => setArtifactPulsing(false), 900);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [artifactPulseKey, showArtifact, artifact]);

  // 2) Pet fly-in from palace gate roof (big-to-small foreground lens swoop!) OR classic 3D orbit
  useEffect(() => {
    const wrap = petOrbitWrapRef.current;
    const sprite = petSpriteFlipRef.current;
    if (!petOrbitKey || !showPet || !pet || !wrap || prefersReducedMotion()) return;

    const useGateRoofSwoop = Boolean(flyInOriginViewport && typeof window !== 'undefined');
    const durationMs = useGateRoofSwoop ? 2750 : 3100;
    let rafId = 0;
    let startTs = 0;
    let cancelled = false;

    // Measure resting viewport position once before animating so gate-roof launch aligns pixel-accurately!
    let startDx = 240;
    let startDy = -160;
    if (useGateRoofSwoop && flyInOriginViewport) {
      wrap.style.transform = '';
      const rect = wrap.getBoundingClientRect();
      const restCx = rect.left + rect.width / 2;
      const restCy = rect.top + rect.height / 2;
      startDx = flyInOriginViewport.xRatio * window.innerWidth - restCx;
      startDy = flyInOriginViewport.yRatio * window.innerHeight - restCy;
    }

    const resetStyle = () => {
      wrap.style.transform = '';
      wrap.style.opacity = '';
      wrap.style.zIndex = '20';
      wrap.style.filter = '';
      if (sprite) sprite.style.transform = '';
    };

    const tick = (now: number) => {
      if (cancelled) return;
      if (!isBackdropActive()) {
        resetStyle();
        return;
      }
      if (!startTs) startTs = now;
      const p = Math.min(1, (now - startTs) / durationMs);

      if (useGateRoofSwoop) {
        // Dramatic 3-phase "Gate Roof -> Giant Close-Up -> Big-to-Small Landing" camera-depth swoop!
        const apexX = startDx * 0.42 + 44;
        const apexY = startDy * 0.35 - 78;

        if (p < 0.28) {
          // Phase 1: Leap out from above palace gate roof and surge right toward camera (0.35x -> 1.92x!)
          const q = p / 0.28;
          const e = 1 - Math.pow(1 - q, 2.2);
          const dx = startDx + (apexX - startDx) * e;
          const dy = startDy + (apexY - startDy) * e;
          const scale = 0.38 + e * 1.54; // 0.38 -> 1.92 giant close-up!
          const op = Math.min(1, q * 3.6);
          wrap.style.opacity = op.toFixed(3);
          wrap.style.zIndex = '45';
          wrap.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
          wrap.style.filter = `brightness(${(1.0 + e * 0.16).toFixed(2)}) drop-shadow(0 14px 24px rgba(0,0,0,0.55))`;
          if (sprite) {
            const flip = apexX < startDx ? -1 : 1;
            sprite.style.transform = `scaleX(${flip}) rotate(${(-8 * (1 - e)).toFixed(1)}deg)`;
          }
        } else if (p < 0.86) {
          // Phase 2: Sweeping curved dive continuously shrinking BIG -> SMALL (1.92x -> 0.96x) into hero's side!
          const q = (p - 0.28) / 0.58;
          const e = 1 - Math.pow(1 - q, 2.05);
          const ctrlX = apexX * 0.35 - 115;
          const ctrlY = apexY * 0.45 + 56;
          const inv = 1 - e;
          const dx = inv * inv * apexX + 2 * inv * e * ctrlX;
          const dy = inv * inv * apexY + 2 * inv * e * ctrlY;
          const scale = 1.92 - e * 0.96; // Smooth unmistakable BIG -> SMALL shrink!
          const vx = 2 * inv * (ctrlX - apexX) + 2 * e * (0 - ctrlX);
          wrap.style.opacity = '1';
          wrap.style.zIndex = q < 0.72 ? '45' : '24';
          wrap.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
          wrap.style.filter = `brightness(${(1.16 - e * 0.16).toFixed(2)}) drop-shadow(0 ${(14 - e * 10).toFixed(1)}px ${(24 - e * 16).toFixed(1)}px rgba(0,0,0,0.45))`;
          if (sprite) {
            const flip = q > 0.84 ? 1 : vx < 0 ? -1 : 1;
            const bank = Math.max(-14, Math.min(14, (1 - e) * 11));
            sprite.style.transform = `scaleX(${flip}) rotate(${bank.toFixed(1)}deg)`;
          }
        } else {
          // Phase 3: Buoyant settle bounce (0.96x -> 1.0x)
          const q = (p - 0.86) / 0.14;
          const ease = 1 - Math.pow(1 - q, 2);
          const scale = 0.96 + 0.04 * ease;
          const dy = 4 * (1 - ease);
          wrap.style.opacity = '1';
          wrap.style.zIndex = '20';
          wrap.style.transform = `translate3d(0px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
          wrap.style.filter = '';
          if (sprite) sprite.style.transform = '';
        }
      } else {
        // Original elliptical orbit inside modals/cards
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const theta = eased * Math.PI * 2;
        const cx = 112;
        const dx = cx * (Math.cos(theta) - 1);
        const dy = -56 * (1 - Math.cos(theta)) * 0.52 - 36 * Math.sin(theta);
        const depth = -Math.sin(theta);
        const scale = 0.94 + depth * 0.22;
        const zIdx = depth < -0.04 ? 8 : 26;
        const bright = depth < 0 ? 0.8 + (depth + 1) * 0.2 : 1.0 + depth * 0.1;

        wrap.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        wrap.style.zIndex = String(zIdx);
        wrap.style.filter = `brightness(${bright.toFixed(2)})`;

        if (sprite) {
          const vx = -Math.sin(theta);
          const flip = p > 0.94 ? 1 : vx < 0 ? -1 : 1;
          const bankDeg = Math.max(-10, Math.min(10, -Math.cos(theta) * 7));
          sprite.style.transform = `scaleX(${flip}) rotate(${bankDeg.toFixed(1)}deg)`;
        }
      }

      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        resetStyle();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      resetStyle();
    };
  }, [petOrbitKey, showPet, pet, flyInOriginViewport]);

  // 3) Hero riding flying mount swooping in from palace gate roof (or upper-right sky fallback)
  useEffect(() => {
    const el = heroFlyInRef.current;
    if (!mountFlyInKey || !showWeapon || !weapon || isBoss || !el || prefersReducedMotion()) return;

    const durationMs = 2250;
    let rafId = 0;
    let startTs = 0;
    let cancelled = false;

    let p0x = 175;
    let p0y = -148;
    if (flyInOriginViewport && typeof window !== 'undefined') {
      el.style.transform = '';
      const rect = el.getBoundingClientRect();
      const heroCx = rect.left + rect.width / 2;
      const heroCy = rect.top + rect.height / 2;
      p0x = flyInOriginViewport.xRatio * window.innerWidth - heroCx;
      p0y = flyInOriginViewport.yRatio * window.innerHeight - heroCy;
    }
    const p1x = flyInOriginViewport ? p0x * 0.45 : 32;
    const p1y = flyInOriginViewport ? Math.min(p0y, 0) - 68 : -24;

    const resetHero = () => {
      el.style.transform = '';
      el.style.opacity = '';
    };

    const tick = (now: number) => {
      if (cancelled) return;
      if (!isBackdropActive()) {
        resetHero();
        return;
      }
      if (!startTs) startTs = now;
      const p = Math.min(1, (now - startTs) / durationMs);

      if (p < 0.16) {
        // Gentle wind-dissolve lift-off
        const q = p / 0.16;
        const ease = q * q;
        el.style.opacity = String((1 - ease).toFixed(3));
        el.style.transform = `translate3d(${(ease * 32).toFixed(1)}px, ${(-ease * 24).toFixed(1)}px, 0) scale(${(1 - ease * 0.18).toFixed(3)})`;
      } else if (p < 0.80) {
        // Swoop in along curved Bezier arc directly from above palace mountain gate roof!
        const q = (p - 0.16) / 0.64;
        const t = 1 - Math.pow(1 - q, 2.55);
        const p2x = 0;
        const p2y = 5;
        const inv = 1 - t;
        const x = inv * inv * p0x + 2 * inv * t * p1x + t * t * p2x;
        const y = inv * inv * p0y + 2 * inv * t * p1y + t * t * p2y;
        const scale = 0.13 + t * 0.93; // 0.13 -> 1.06
        const tilt = (1 - t) * -14;
        const op = Math.min(1, q * 3.0);
        el.style.opacity = op.toFixed(3);
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${tilt.toFixed(1)}deg)`;
      } else {
        // Buoyant landing settle back to idle hover
        const q = (p - 0.80) / 0.20;
        const ease = 1 - Math.pow(1 - q, 2);
        const y = 5 * (1 - ease);
        const scale = 1.06 - 0.06 * ease;
        el.style.opacity = '1';
        el.style.transform = `translate3d(0px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      }

      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        resetHero();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      resetHero();
    };
  }, [mountFlyInKey, showWeapon, weapon, isBoss, flyInOriginViewport]);

  const primary = skin.palette.primary;
  const glow = skin.palette.glow;

  // Separate motion direction (left lunges right, right lunges left) from sprite horizontal facing
  const heroAnimClass = isBoss || side === 'right' ? `anim-${animState}-boss` : `anim-${animState}-left`;
  const petAnimClass = petDashing ? `anim-pet-dash-${side}` : `anim-pet-${side}`;

  const shouldFlipSprite = isBoss
    ? false
    : faceEnemy
      ? getHeroNativeFacing(skin.imageUrl) !== (side === 'left' ? 'right' : 'left')
      : side === 'right';

  // Single lightweight drop-shadow so Chromium/Edge never re-rasterizes 3 stacked Gaussian blurs every frame!
  const heroFilter = [
    skin.imageFilter || '',
    isBoss
      ? `drop-shadow(0 0 12px ${glow})`
      : activeDomain
        ? `drop-shadow(0 0 12px ${activeDomain.color}99)`
        : 'drop-shadow(0 10px 18px rgba(0,0,0,0.72))',
  ]
    .filter(Boolean)
    .join(' ');

  const isRidingMount = Boolean(showWeapon && weapon && !isBoss);
  const isLivingBeastMount = Boolean(weapon?.mountVfxKind);
  const isDragonMount = weapon?.mountVfxKind === 'dragon_gold';
  // 九天赤炎神凰专用：前后分层，让翅膀/头部从人物身前透出，避免裙摆挡住飞行器
  const isPhoenixMount = weapon?.id === 'fb_fenghuang';
  const mountPose = getHeroMountPose(skin.imageUrl);
  // 全部 7 件飞行器（5 把飞剑 + 神龙 + 凤凰）贴图均默认朝右，统一按人物原生脸部朝向自动水平翻转，
  // 保证剑尖 / 龙头 / 凤首始终与人物面朝同向（战斗时外层再统一随 faceEnemy 同步翻转）
  const mountFlipX = getHeroNativeFacing(skin.imageUrl) === 'left';
  const nativeMountSlope = weapon?.nativeSlopeDeg ?? -19.5;
  const baseMountSlope = mountFlipX ? -nativeMountSlope : nativeMountSlope;
  // 统一绑定人物双脚坡度（footAngleDeg）：飞剑按剑身倾角差旋转（限幅 ±24°），神龙/凤凰以 0° 水平姿态对齐双脚连线（限幅 ±14°）
  const mountRotateDeg = isLivingBeastMount
    ? Math.max(-14, Math.min(14, Number(mountPose.footAngleDeg.toFixed(1))))
    : Math.max(-24, Math.min(24, Number((mountPose.footAngleDeg - baseMountSlope).toFixed(1))));
  const dragonHeadNudgeX = isDragonMount ? (mountFlipX ? -18 : 18) : 0;
  const mountOffsetX = (mountPose.offsetX ?? 0) + dragonHeadNudgeX;
  const mountOffsetY = (mountPose.offsetY ?? 0) + (isDragonMount ? 2 : 0);
  const mountTransform = `translate(${mountOffsetX}px, ${mountOffsetY}px) rotate(${mountRotateDeg}deg) scaleX(${mountFlipX ? -1 : 1})`;

  const mountGlowFilter = weapon
    ? weapon.tier >= 3
      ? `drop-shadow(0 4px 12px ${weapon.glowColor})`
      : 'drop-shadow(0 6px 12px rgba(0,0,0,0.72))'
    : undefined;

  return (
    <div className="relative inline-flex items-end justify-center">
      {/* ===== BACKGROUND LAYER: 1) BOSS 专属简洁妖气底光  2) 境界领域统一背景  3) 无领域极简微光 ===== */}
      {isBoss ? (
        <div className="absolute -inset-x-8 -top-4 -bottom-2 z-[5] pointer-events-none overflow-visible">
          <div
            className="boss-demonic-pool"
            style={{
              background: `radial-gradient(ellipse at center, ${glow} 0%, rgba(127,29,29,0.45) 48%, transparent 76%)`,
            }}
          />
          <div
            className="absolute inset-x-4 bottom-2 top-8 rounded-full blur-2xl opacity-35 anim-pulse-aura"
            style={{
              background: `radial-gradient(ellipse at 50% 65%, ${primary}99 0%, transparent 70%)`,
            }}
          />
        </div>
      ) : !activeDomain ? (
        /* 无领域时仅保留极简立足柔光，彻底与境界领域拉开层次感 */
        <div
          className="absolute -bottom-2 w-36 md:w-44 h-8 rounded-full blur-md pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(148,163,184,0.28) 0%, transparent 72%)',
          }}
        />
      ) : null}

      {/* 仙道领域统一原生 WebGL GLSL 实时渲染（火/水/雷电/八卦/时空/修罗） */}
      {activeDomain && (
        <div className="absolute -inset-x-24 sm:-inset-x-28 -top-12 -bottom-10 z-[9] pointer-events-none overflow-visible flex items-center justify-center">
          <DomainShaderCanvas
            kind={activeDomain.vfxKind}
            textureUrl={activeDomain.textureUrl}
            fallbackColor={activeDomain.color}
            className="w-full h-full"
          />
        </div>
      )}

      {/* Active Shield Bubble */}
      {shieldActive && (
        <div className="absolute -inset-3 rounded-full border-2 border-violet-300/80 bg-violet-500/12 shadow-[0_0_24px_rgba(167,139,250,0.45)] animate-pulse pointer-events-none" />
      )}

      {/* ===== HERO RENDERER: HD PORTRAIT ON UNDERFOOT FLYING MOUNT ===== */}
      <div
        ref={heroFlyInRef}
        onClick={isRidingMount && onMountClick ? onMountClick : undefined}
        title={isRidingMount && onMountClick ? '点击触发「御风凌空飞掠」动效' : undefined}
        className={`relative z-10 inline-flex items-end justify-center ${
          isRidingMount && onMountClick ? 'cursor-pointer' : ''
        }`}
      >
        <div className={`relative z-10 inline-flex flex-col items-center ${heroAnimClass}`}>
          <div
            className={`inline-flex flex-col items-center ${isRidingMount ? 'pb-4 sm:pb-5' : ''}`}
            style={{ transform: shouldFlipSprite ? 'scaleX(-1)' : undefined }}
          >
          {/* Base Hero Portrait (elevated gently onto the underfoot flying mount when riding!) */}
          <div className={`relative z-10 inline-block ${isRidingMount ? '-mb-6 sm:-mb-7' : ''}`}>
            <img
              src={skin.imageUrl}
              alt={skin.name}
              decoding="async"
              style={{ filter: heroFilter }}
              className={`relative z-10 block ${sizeClass} w-auto object-contain select-none`}
            />
          </div>

          {/* ===== UNDERFOOT WIND-RIDING FLYING MOUNT (脚底御风飞行器，方向自动绑定人物双脚站姿) ===== */}
          {isRidingMount && weapon && (
            <div
              className={`relative ${isPhoenixMount ? '' : 'z-[6]'} ${
                isDragonMount
                  ? '-mt-4 sm:-mt-5 w-[155%] min-w-[230px] max-w-[360px]'
                  : isLivingBeastMount
                    ? '-mt-9 sm:-mt-11 w-[150%] min-w-[220px] max-w-[350px]'
                    : '-mt-4 sm:-mt-5 w-[138%] min-w-[190px] max-w-[330px]'
              } flex items-center justify-center pointer-events-none select-none`}
            >
              {/* Soft Wind-Cloud Lift Aura beneath the flying sword (static radial gradient, zero blur filter) */}
              <div
                className="absolute inset-x-2 -bottom-2 h-10 rounded-full opacity-65"
                style={{
                  background: `radial-gradient(ellipse at center, ${weapon.glowColor} 0%, transparent 72%)`,
                }}
              />
              {weapon.imageUrl && weapon.mountVfxKind ? (
                <>
                  {/* 后层：完整坐骑，留在人物身后（z-6 < 人物 z-10） */}
                  <MountShaderOverlay
                    imageUrl={weapon.imageUrl}
                    alt={weapon.name}
                    vfxKind={weapon.mountVfxKind}
                    className={`relative w-full h-28 sm:h-32 transition-transform duration-300 ${
                      isPhoenixMount ? 'z-[6]' : 'z-10'
                    }`}
                    style={{
                      filter: mountGlowFilter,
                      transform: mountTransform,
                    }}
                  />
                  {/* 凤凰专用前层：头部/前胸一侧提到人物身前，并随朝向自动切换左右渐变方向，避免硬边 */}
                  {isPhoenixMount && (
                    <div
                      className="absolute inset-0 z-20 pointer-events-none"
                      style={{
                        WebkitMaskImage: mountFlipX
                          ? 'linear-gradient(to left, transparent 28%, rgba(0,0,0,0.35) 40%, #000 56%)'
                          : 'linear-gradient(to right, transparent 28%, rgba(0,0,0,0.35) 40%, #000 56%)',
                        maskImage: mountFlipX
                          ? 'linear-gradient(to left, transparent 28%, rgba(0,0,0,0.35) 40%, #000 56%)'
                          : 'linear-gradient(to right, transparent 28%, rgba(0,0,0,0.35) 40%, #000 56%)',
                      }}
                    >
                      <MountShaderOverlay
                        imageUrl={weapon.imageUrl}
                        alt={weapon.name}
                        vfxKind={weapon.mountVfxKind}
                        className="relative w-full h-28 sm:h-32 transition-transform duration-300"
                        style={{
                          filter: mountGlowFilter,
                          transform: mountTransform,
                        }}
                      />
                    </div>
                  )}
                </>
              ) : weapon.imageUrl ? (
                <img
                  src={weapon.imageUrl}
                  alt={weapon.name}
                  decoding="async"
                  className="relative z-10 w-full h-auto max-h-20 sm:max-h-24 object-contain transition-transform duration-300"
                  style={{
                    filter: mountGlowFilter,
                    transform: mountTransform,
                  }}
                />
              ) : null}
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Independent Mythic Artifact — positioned cleanly spaced at the hero's TOP-LEFT corner (人物左上角，拉开间距) */}
      {showArtifact && artifact && (
        <div className="absolute z-20 -top-2 sm:-top-3 -left-16 sm:-left-20 md:-left-24 pointer-events-none">
          {/* 法宝震荡虚影：精准位于法宝本体正后方（放大一倍，静止锚定，末段微朦胧灵韵） */}
          {artifactBackdropVfx && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[440px] h-[440px] sm:w-[560px] sm:h-[560px] md:w-[660px] md:h-[660px] z-0">
              {artifactBackdropVfx}
            </div>
          )}

          <div
            onClick={onArtifactClick}
            title={onArtifactClick ? `点击触发【${artifact.name}】震荡虚影` : undefined}
            className={`relative z-10 ${
              onArtifactClick ? 'cursor-pointer pointer-events-auto' : 'pointer-events-none'
            } anim-weapon-float`}
          >
            <div className={artifactPulsing ? 'anim-artifact-pulse' : ''}>
              <WeaponVisual weapon={artifact} className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24" />
            </div>
          </div>
        </div>
      )}

      {/* Floating Spirit Pet Companion — positioned cleanly spaced at the hero's BOTTOM-RIGHT corner (人物右下角，拉开间距) */}
      {showPet && pet && (
        <div
          ref={petOrbitWrapRef}
          onClick={onPetClick}
          title={onPetClick ? `点击触发【${pet.name}】绕身游走` : undefined}
          style={{ zIndex: 20 }}
          className={`absolute bottom-3 sm:bottom-4 -right-16 sm:-right-20 md:-right-24 ${
            onPetClick ? 'cursor-pointer pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div ref={petSpriteFlipRef} className="relative">
            <div
              className="absolute -inset-2 rounded-full opacity-55"
              style={{
                background: `radial-gradient(circle, ${pet.vfxColor}88 0%, transparent 70%)`,
              }}
            />
            <img
              src={pet.imageUrl}
              alt={pet.name}
              decoding="async"
              style={{
                filter:
                  pet.tier >= 4
                    ? `drop-shadow(0 0 10px ${pet.vfxColor})`
                    : 'drop-shadow(0 5px 10px rgba(0,0,0,0.75))',
              }}
              className={`relative w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 object-contain ${petAnimClass}`}
            />
          </div>
        </div>
      )}
    </div>
  );
});
