import React from 'react';
import { getDomainById, type DomainDef } from '../data/domains';
import { getHeroMountPose } from '../data/weapons';
import { useGameStore } from '../store/useGameStore';
import type { FighterAnimState, PetDef, SkinDef, WeaponDef } from '../types/game';
import { DomainShaderCanvas } from './DomainShaderCanvas';
import { ModularHeroAvatar } from './ModularHeroAvatar';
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
  forceStyle?: 'modular' | 'portrait';
  /** Set true for native left-facing Shanhaijing / Chaos Demon BOSS sprites */
  isBoss?: boolean;
  /** Overrides the equipped domain for wardrobe preview; omit to use the equipped one. */
  domain?: DomainDef | null;
}

/** Sakura skin-exclusive VFX: drifting petals + flowing dawn glow, bound to this skin only. */
const SAKURA_PETALS = [
  { left: '6%', delay: '0s', dur: '5.2s', size: 9, drift: 22 },
  { left: '18%', delay: '1.4s', dur: '6.1s', size: 7, drift: -18 },
  { left: '30%', delay: '0.7s', dur: '5.8s', size: 10, drift: 16 },
  { left: '42%', delay: '2.3s', dur: '6.6s', size: 6, drift: -24 },
  { left: '55%', delay: '0.2s', dur: '5.5s', size: 8, drift: 20 },
  { left: '67%', delay: '1.8s', dur: '6.3s', size: 7, drift: -14 },
  { left: '79%', delay: '0.9s', dur: '5.9s', size: 9, drift: 26 },
  { left: '91%', delay: '2.7s', dur: '6.8s', size: 6, drift: -20 },
];

const LOTUS_EMBERS = [
  { left: '14%', delay: '0s', dur: '3.4s', drift: 28 },
  { left: '32%', delay: '1.1s', dur: '4.2s', drift: -22 },
  { left: '52%', delay: '0.5s', dur: '3.8s', drift: 34 },
  { left: '70%', delay: '1.9s', dur: '4.6s', drift: -18 },
  { left: '86%', delay: '0.8s', dur: '3.6s', drift: 24 },
];

const CRIMSON_EMBERS = [
  { left: '22%', delay: '0s', dur: '4.8s', drift: 14, size: 5 },
  { left: '48%', delay: '1.3s', dur: '5.4s', drift: -12, size: 6 },
  { left: '74%', delay: '0.7s', dur: '4.2s', drift: 18, size: 4 },
];

const FROST_MOTES = [
  { left: '12%', delay: '0s', dur: '6.2s', drift: 18, size: 5 },
  { left: '30%', delay: '1.6s', dur: '5.8s', drift: -14, size: 4 },
  { left: '49%', delay: '0.8s', dur: '6.6s', drift: 20, size: 6 },
  { left: '66%', delay: '2.3s', dur: '5.4s', drift: -16, size: 5 },
  { left: '84%', delay: '1.1s', dur: '6.9s', drift: 12, size: 4 },
];

const MOON_STARS = [
  { left: '10%', top: '24%', delay: '0s', dur: '5.2s', drift: 12, size: 6 },
  { left: '28%', top: '10%', delay: '1.4s', dur: '4.8s', drift: -16, size: 5 },
  { left: '46%', top: '34%', delay: '0.7s', dur: '5.6s', drift: 18, size: 7 },
  { left: '64%', top: '16%', delay: '2.1s', dur: '4.4s', drift: -14, size: 5 },
  { left: '82%', top: '30%', delay: '1.0s', dur: '5.9s', drift: 16, size: 6 },
];

const PHOENIX_FEATHERS = [
  { left: '16%', delay: '0s', dur: '4.2s', drift: 26, size: 8 },
  { left: '34%', delay: '1.2s', dur: '4.8s', drift: -20, size: 6 },
  { left: '52%', delay: '0.5s', dur: '3.9s', drift: 30, size: 9 },
  { left: '70%', delay: '1.8s', dur: '4.5s', drift: -24, size: 7 },
  { left: '86%', delay: '0.9s', dur: '4.1s', drift: 22, size: 6 },
];

export const HeroAuraDisplay: React.FC<HeroAuraDisplayProps> = ({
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
  forceStyle,
  isBoss = false,
  domain,
}) => {
  const storeStyle = useGameStore((s) => s.avatarStyle);
  const equippedDomainId = useGameStore((s) => s.equippedDomainId);
  // BOSS uses its own clean demonic aura and never inherits the player's Realm Domain!
  const activeDomain = isBoss ? null : domain !== undefined ? domain : getDomainById(equippedDomainId);
  const activeStyle = isBoss ? 'portrait' : (forceStyle ?? storeStyle ?? 'portrait');

  const primary = skin.palette.primary;
  const secondary = skin.palette.secondary;
  const glow = skin.palette.glow;

  const heroAnimClass = isBoss ? `anim-${animState}-boss` : `anim-${animState}-${side}`;
  const petAnimClass = petDashing ? `anim-pet-dash-${side}` : `anim-pet-${side}`;

  // Silhouette rim glow is now unified under Realm Domain (or demonic rim glow for BOSS)!
  const heroFilter = [
    skin.imageFilter || '',
    `drop-shadow(0 12px 22px rgba(0,0,0,0.78))`,
    isBoss ? `drop-shadow(0 0 14px ${glow})` : activeDomain ? activeDomain.rimGlow : '',
  ]
    .filter(Boolean)
    .join(' ');

  const isRidingMount = Boolean(showWeapon && weapon && !isBoss);
  const mountPose = getHeroMountPose(skin.imageUrl);
  const nativeMountSlope = weapon?.nativeSlopeDeg ?? -19.5;
  const baseMountSlope = mountPose.flipX ? -nativeMountSlope : nativeMountSlope;
  // Rotate in screen space after optional horizontal flip so the blade aligns strictly with both feet!
  const mountRotateDeg = Math.max(-18, Math.min(18, Number((mountPose.footAngleDeg - baseMountSlope).toFixed(1))));
  const mountTransform = `translate(${mountPose.offsetX ?? 0}px, ${mountPose.offsetY ?? 0}px) rotate(${mountRotateDeg}deg) scaleX(${mountPose.flipX ? -1 : 1})`;

  const mountGlowFilter = weapon
    ? weapon.tier >= 5
      ? `drop-shadow(0 0 10px ${weapon.accentColor}) drop-shadow(0 6px 20px ${weapon.glowColor})`
      : weapon.tier >= 3
        ? `drop-shadow(0 0 8px ${weapon.glowColor}) drop-shadow(0 6px 14px rgba(0,0,0,0.7))`
        : `drop-shadow(0 6px 14px rgba(0,0,0,0.75))`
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

      {/* ===== HERO RENDERER: MODULAR 2D PAPER-DOLL vs HD PORTRAIT ON UNDERFOOT FLYING MOUNT ===== */}
      {activeStyle === 'modular' ? (
        <div
          className={`relative z-10 ${heroAnimClass}`}
          style={{
            filter: [
              `drop-shadow(0 12px 18px rgba(0,0,0,0.75))`,
              activeDomain ? activeDomain.rimGlow : '',
            ]
              .filter(Boolean)
              .join(' '),
          }}
        >
          <ModularHeroAvatar
            skin={skin}
            weapon={weapon}
            animState={animState}
            className={`${sizeClass} w-auto`}
          />
        </div>
      ) : (
        <div
          className={`relative z-10 inline-flex flex-col items-center ${heroAnimClass} ${
            isRidingMount ? 'pb-4 sm:pb-5' : ''
          }`}
        >
          {/* Base Hero Portrait (elevated gently onto the underfoot flying mount when riding!) */}
          <div className={`relative z-10 inline-block ${isRidingMount ? '-mb-6 sm:-mb-7' : ''}`}>
            <img
              src={skin.imageUrl}
              alt={skin.name}
              style={{ filter: heroFilter }}
              className={`relative z-10 block ${sizeClass} w-auto object-contain select-none`}
            />

            {/* Realm Domain: subtle alpha-masked body aura shimmer unified for all equipped domains */}
            {activeDomain && (
              <div
                className="absolute inset-0 z-[11] pointer-events-none overflow-hidden anim-qinglan-absorb"
                style={{
                  WebkitMaskImage: `url(${skin.imageUrl})`,
                  maskImage: `url(${skin.imageUrl})`,
                  WebkitMaskSize: '100% 100%',
                  maskSize: '100% 100%',
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                  background: `linear-gradient(to top, ${activeDomain.color}00 5%, ${activeDomain.secondaryColor}4d 38%, ${activeDomain.color}6b 62%, transparent 88%)`,
                }}
              />
            )}

            {/* Skin-exclusive VFX ON THE COSTUME — masked to the portrait alpha so petals/glow flow across the fabric */}
            {skin.skinVfx === 'sakura' && (
              <div
                className="absolute inset-0 z-[12] pointer-events-none overflow-hidden"
                style={{
                  WebkitMaskImage: `url(${skin.imageUrl})`,
                  maskImage: `url(${skin.imageUrl})`,
                  WebkitMaskSize: '100% 100%',
                  maskSize: '100% 100%',
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                }}
              >
                {[
                  { left: '32%', top: '44%', delay: '0s', size: 7 },
                  { left: '58%', top: '60%', delay: '1.2s', size: 6 },
                  { left: '44%', top: '74%', delay: '2.1s', size: 8 },
                  { left: '66%', top: '40%', delay: '3.1s', size: 6 },
                ].map((p, idx) => (
                  <span
                    key={`surface-${idx}`}
                    className="absolute anim-sakura-surface-petal"
                    style={{
                      left: p.left,
                      top: p.top,
                      width: `${p.size}px`,
                      height: `${p.size * 0.72}px`,
                      animationDelay: p.delay,
                      background: idx % 2 === 0 ? secondary : primary,
                      boxShadow: `0 0 9px ${primary}`,
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* ===== UNDERFOOT WIND-RIDING FLYING MOUNT (脚底御风飞行器，方向自动绑定人物双脚站姿) ===== */}
          {isRidingMount && weapon && (
            <div className="relative z-[6] -mt-4 sm:-mt-5 w-[138%] min-w-[190px] max-w-[330px] flex items-center justify-center pointer-events-none select-none anim-mount-hover">
              {/* Soft Wind-Cloud Lift Aura beneath the flying sword */}
              <div
                className="absolute inset-x-4 bottom-0 h-8 rounded-full blur-xl opacity-75"
                style={{
                  background: `radial-gradient(ellipse at center, ${weapon.glowColor} 0%, transparent 72%)`,
                }}
              />
              {/* Animated Xianxia Wind Wake Streaks aligned with the hero's foot/blade angle */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{ transform: `rotate(${mountPose.footAngleDeg}deg)` }}
              >
                <span
                  className="absolute left-[10%] bottom-1.5 h-[2px] w-14 rounded-full anim-wind-stream"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${weapon.secondaryColor}, transparent)`,
                    animationDelay: '0s',
                  }}
                />
                <span
                  className="absolute right-[14%] bottom-3 h-[2px] w-16 rounded-full anim-wind-stream"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${weapon.accentColor}, transparent)`,
                    animationDelay: '0.65s',
                  }}
                />
                <span
                  className="absolute left-[26%] -bottom-0.5 h-[2px] w-12 rounded-full anim-wind-stream"
                  style={{
                    background: `linear-gradient(90deg, transparent, #ffffffcc, transparent)`,
                    animationDelay: '1.25s',
                  }}
                />
              </div>
              {weapon.imageUrl ? (
                <img
                  src={weapon.imageUrl}
                  alt={weapon.name}
                  className="relative z-10 w-full h-auto max-h-20 sm:max-h-24 object-contain transition-transform duration-300"
                  style={{
                    filter: mountGlowFilter,
                    transform: mountTransform,
                  }}
                />
              ) : (
                <div style={{ transform: mountTransform }}>
                  <WeaponVisual weapon={weapon} compact className="w-28 h-16" />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Skin-exclusive VFX · 绯樱流霞: drifting cherry petals in front of the hero */}
      {skin.skinVfx === 'sakura' && (
        <div className="absolute -inset-x-4 -top-6 bottom-0 z-30 overflow-visible pointer-events-none">
          {SAKURA_PETALS.map((p, idx) => (
            <span
              key={`petal-${idx}`}
              className="absolute top-0 anim-sakura-fall"
              style={
                {
                  left: p.left,
                  width: `${p.size}px`,
                  height: `${p.size * 0.72}px`,
                  animationDelay: p.delay,
                  animationDuration: p.dur,
                  background: idx % 3 === 0 ? '#fff1f2' : idx % 3 === 1 ? secondary : primary,
                  boxShadow: `0 0 8px ${primary}`,
                  '--petal-drift': `${p.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Skin-exclusive VFX · 业火金莲: pulsing golden lotus phantom at the hero's feet */}
      {skin.skinVfx === 'lotus_flame' && (
        <div className="absolute left-1/2 bottom-[3%] -translate-x-1/2 z-[13] w-[62%] h-[18%] pointer-events-none anim-lotus-breathe">
          <div
            className="absolute inset-0 rounded-[50%] blur-md opacity-70"
            style={{ background: `radial-gradient(ellipse at 50% 55%, #fde04799 0%, ${primary}66 45%, transparent 72%)` }}
          />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <span
              key={`lotus-${i}`}
              className="absolute left-1/2 top-1/2 anim-lotus-petal"
              style={{
                width: '26%',
                height: '58%',
                marginLeft: '-13%',
                marginTop: '-29%',
                transformOrigin: '50% 100%',
                transform: `rotate(${i * 45}deg)`,
                animationDelay: `${i * 0.22}s`,
                background: `linear-gradient(to top, ${primary}cc, ${secondary}88, transparent)`,
                clipPath: 'ellipse(50% 100% at 50% 100%)',
              }}
            />
          ))}
        </div>
      )}

      {/* Skin-exclusive VFX · 业火金莲: rising embers in front of the hero */}
      {skin.skinVfx === 'lotus_flame' && (
        <div className="absolute -inset-x-4 -top-4 bottom-0 z-30 overflow-visible pointer-events-none">
          {LOTUS_EMBERS.map((p, idx) => (
            <span
              key={`ember-${idx}`}
              className="absolute bottom-0 anim-lotus-ember"
              style={
                {
                  left: p.left,
                  width: `${5 + (idx % 2) * 2}px`,
                  height: `${7 + (idx % 3) * 2}px`,
                  animationDelay: p.delay,
                  animationDuration: p.dur,
                  background: idx % 2 === 0 ? '#fde047' : secondary,
                  boxShadow: `0 0 9px ${primary}`,
                  '--ember-drift': `${p.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Skin-exclusive VFX · 红袖霓裳: crimson sparks */}
      {skin.skinVfx === 'crimson_ember' && (
        <div className="absolute -inset-x-4 -top-2 bottom-0 z-30 overflow-visible pointer-events-none">
          {CRIMSON_EMBERS.map((p, idx) => (
            <span
              key={`crimson-${idx}`}
              className="absolute bottom-0 anim-crimson-ember"
              style={
                {
                  left: p.left,
                  width: `${p.size}px`,
                  height: `${p.size * 1.8}px`,
                  animationDelay: p.delay,
                  animationDuration: p.dur,
                  background: idx % 2 === 0 ? secondary : primary,
                  boxShadow: `0 0 10px ${primary}`,
                  '--crimson-drift': `${p.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Skin-exclusive VFX · 冰魄瑶姬: falling frost crystals */}
      {skin.skinVfx === 'frost_moon' && (
        <div className="absolute -inset-x-4 -top-4 bottom-0 z-30 overflow-visible pointer-events-none">
          {FROST_MOTES.map((p, idx) => (
            <span
              key={`frost-${idx}`}
              className="absolute top-0 anim-frost-fall"
              style={
                {
                  left: p.left,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  animationDelay: p.delay,
                  animationDuration: p.dur,
                  background: idx % 2 === 0 ? '#ffffff' : secondary,
                  boxShadow: `0 0 10px ${primary}`,
                  clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
                  '--frost-drift': `${p.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Skin-exclusive VFX · 幽月灵狐: drifting star sparks */}
      {skin.skinVfx === 'moon_fox' && (
        <div className="absolute -inset-x-4 top-2 bottom-0 z-30 overflow-visible pointer-events-none">
          {MOON_STARS.map((p, idx) => (
            <span
              key={`moon-${idx}`}
              className="absolute anim-moon-spark"
              style={
                {
                  left: p.left,
                  top: p.top,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  animationDelay: p.delay,
                  animationDuration: p.dur,
                  background: idx % 2 === 0 ? secondary : primary,
                  clipPath: 'polygon(50% 0%, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0% 50%, 39% 39%)',
                  boxShadow: `0 0 10px ${primary}`,
                  '--moon-drift': `${p.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Skin-exclusive VFX · 九天凤皇神衣: rising phoenix feathers */}
      {skin.skinVfx === 'phoenix_flame' && (
        <div className="absolute -inset-x-4 -top-2 bottom-0 z-30 overflow-visible pointer-events-none">
          {PHOENIX_FEATHERS.map((p, idx) => (
            <span
              key={`phoenix-${idx}`}
              className="absolute bottom-0 anim-phoenix-feather"
              style={
                {
                  left: p.left,
                  width: `${p.size}px`,
                  height: `${p.size * 4}px`,
                  animationDelay: p.delay,
                  animationDuration: p.dur,
                  background: `linear-gradient(to top, ${primary}, ${secondary}, transparent)`,
                  clipPath: 'ellipse(42% 100% at 50% 100%)',
                  boxShadow: `0 0 12px ${primary}`,
                  '--phoenix-drift': `${p.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Independent Mythic Artifact — positioned cleanly spaced at the hero's TOP-LEFT corner (人物左上角，拉开间距) */}
      {showArtifact && artifact && (
        <div
          className="absolute z-20 -top-2 sm:-top-3 -left-16 sm:-left-20 md:-left-24 pointer-events-none anim-weapon-float"
        >
          <WeaponVisual weapon={artifact} compact className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24" />
        </div>
      )}

      {/* Floating Spirit Pet Companion — positioned cleanly spaced at the hero's BOTTOM-RIGHT corner (人物右下角，拉开间距) */}
      {showPet && pet && (
        <div
          className="absolute z-20 bottom-3 sm:bottom-4 -right-16 sm:-right-20 md:-right-24 pointer-events-none"
        >
          <div
            className="absolute inset-0 rounded-full blur-lg opacity-60 animate-pulse"
            style={{ backgroundColor: pet.vfxColor }}
          />
          <img
            src={pet.imageUrl}
            alt={pet.name}
            style={{
              filter:
                pet.tier >= 4
                  ? `drop-shadow(0 0 12px ${pet.vfxColor}) drop-shadow(0 6px 14px rgba(0,0,0,0.85))`
                  : 'drop-shadow(0 6px 14px rgba(0,0,0,0.8))',
            }}
            className={`relative w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 object-contain ${petAnimClass}`}
          />
        </div>
      )}
    </div>
  );
};
