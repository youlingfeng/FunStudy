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
              decoding="async"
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
                  decoding="async"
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
