import React from 'react';
import { useGameStore } from '../store/useGameStore';
import type { FighterAnimState, PetDef, SkinDef, WeaponDef } from '../types/game';
import { ModularHeroAvatar } from './ModularHeroAvatar';
import { WeaponVisual } from './WeaponVisual';

interface HeroAuraDisplayProps {
  skin: SkinDef;
  weapon?: WeaponDef | null;
  side?: 'left' | 'right';
  animState?: FighterAnimState;
  sizeClass?: string;
  shieldActive?: boolean;
  pet?: PetDef | null;
  petDashing?: boolean;
  showPet?: boolean;
  showWeapon?: boolean;
  forceStyle?: 'modular' | 'portrait';
}

const MOTE_POSITIONS = [
  { left: '18%', delay: '0s', size: 6 },
  { left: '34%', delay: '0.6s', size: 8 },
  { left: '54%', delay: '1.1s', size: 7 },
  { left: '72%', delay: '0.3s', size: 9 },
  { left: '84%', delay: '1.5s', size: 6 },
  { left: '44%', delay: '1.9s', size: 7 },
];

export const HeroAuraDisplay: React.FC<HeroAuraDisplayProps> = ({
  skin,
  weapon = null,
  side = 'left',
  animState = 'idle',
  sizeClass = 'h-48 sm:h-56 md:h-68',
  shieldActive = false,
  pet = null,
  petDashing = false,
  showPet = false,
  showWeapon = false,
  forceStyle,
}) => {
  const storeStyle = useGameStore((s) => s.avatarStyle);
  const activeStyle = forceStyle ?? storeStyle ?? 'portrait';

  const tier = skin.vfxTier;
  const primary = skin.palette.primary;
  const secondary = skin.palette.secondary;
  const glow = skin.palette.glow;

  const heroAnimClass = `anim-${animState}-${side}`;
  const petAnimClass = petDashing ? `anim-pet-dash-${side}` : `anim-pet-${side}`;

  return (
    <div className="relative inline-flex items-end justify-center">
      {/* Ground Spirit Circle */}
      <div
        className="absolute -bottom-2 w-40 md:w-52 h-11 rounded-full blur-md anim-pulse-aura pointer-events-none"
        style={{
          background: `radial-gradient(ellipse at center, ${glow} 0%, transparent 72%)`,
          opacity: tier === 1 ? 0.45 : tier === 2 ? 0.72 : 0.95,
        }}
      />

      {tier >= 2 && (
        <div
          className="absolute -bottom-1 w-38 md:w-48 h-7 rounded-full border-2 pointer-events-none"
          style={{
            borderColor: `${primary}aa`,
            boxShadow: `0 0 22px ${glow}, inset 0 0 12px ${glow}`,
          }}
        />
      )}

      {/* Tier 3+ Rising Spirit Motes & Vertical Glow */}
      {tier >= 3 && (
        <>
          <div
            className="absolute inset-x-2 bottom-1 top-4 rounded-full blur-2xl opacity-40 pointer-events-none anim-pulse-aura"
            style={{
              background: `linear-gradient(to top, ${primary}, ${secondary}55 55%, transparent)`,
            }}
          />
          <div className="absolute inset-x-0 bottom-4 h-40 pointer-events-none overflow-visible">
            {MOTE_POSITIONS.slice(0, tier >= 5 ? 6 : 4).map((m, idx) => (
              <span
                key={idx}
                className="absolute bottom-0 rounded-full anim-mote-rise"
                style={{
                  left: m.left,
                  width: `${m.size}px`,
                  height: `${m.size}px`,
                  animationDelay: m.delay,
                  backgroundColor: idx % 2 === 0 ? primary : secondary,
                  boxShadow: `0 0 12px ${primary}, 0 0 20px ${secondary}`,
                }}
              />
            ))}
          </div>
        </>
      )}

      {/* Tier 4+ Rotating Celestial Halo & Orbiting Orbs */}
      {tier >= 4 && (
        <svg
          viewBox="0 0 240 240"
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-60 h-60 md:w-72 md:h-72 pointer-events-none opacity-80"
          style={{ filter: `drop-shadow(0 0 10px ${glow})` }}
        >
          <g className="origin-center anim-spin-slow">
            <circle
              cx="120"
              cy="120"
              r="94"
              fill="none"
              stroke={primary}
              strokeWidth={tier >= 6 ? '3' : '2.2'}
              strokeDasharray="12 8"
            />
            <circle
              cx="120"
              cy="120"
              r="78"
              fill="none"
              stroke={secondary}
              strokeWidth="1.5"
              strokeDasharray="5 10"
            />
            <circle cx="120" cy="26" r={tier >= 6 ? '5.5' : '4'} fill={secondary} />
            <circle cx="214" cy="120" r={tier >= 6 ? '5.5' : '4'} fill={primary} />
            <circle cx="120" cy="214" r={tier >= 6 ? '5.5' : '4'} fill={secondary} />
            <circle cx="26" cy="120" r={tier >= 6 ? '5.5' : '4'} fill={primary} />
          </g>

          {tier >= 5 && (
            <g className="origin-center anim-spin-reverse">
              <polygon
                points="120,24 142,92 212,120 142,148 120,216 98,148 28,120 98,92"
                fill="none"
                stroke={tier >= 6 ? '#fde047' : secondary}
                strokeWidth={tier >= 6 ? '2.2' : '1.6'}
                opacity="0.88"
              />
              <circle
                cx="120"
                cy="120"
                r="108"
                fill="none"
                stroke={tier >= 6 ? '#fde047' : primary}
                strokeWidth={tier >= 6 ? '2.8' : '1.8'}
                strokeDasharray="24 12"
              />
            </g>
          )}
        </svg>
      )}

      {/* Tier 6 Divine Golden Starburst */}
      {tier >= 6 && (
        <>
          <div
            className="absolute -inset-6 rounded-full blur-2xl opacity-50 pointer-events-none animate-pulse"
            style={{
              background: `radial-gradient(circle, #fde047 0%, ${primary}88 45%, transparent 72%)`,
            }}
          />
          <div
            className="absolute inset-0 rounded-full blur-xl opacity-35 pointer-events-none anim-spin-slow"
            style={{
              background: `conic-gradient(from 0deg, transparent, #fde047aa, transparent, ${primary}aa, transparent, #ffffffaa, transparent)`,
            }}
          />
        </>
      )}

      {/* Active Shield Bubble */}
      {shieldActive && (
        <div className="absolute -inset-3 rounded-full border-2 border-violet-300/80 bg-violet-500/12 shadow-[0_0_24px_rgba(167,139,250,0.45)] animate-pulse pointer-events-none" />
      )}

      {/* ===== HERO RENDERER: MODULAR 2D PAPER-DOLL (Scheme 1) vs PORTRAIT ===== */}
      {activeStyle === 'modular' ? (
        <div
          className={`relative z-10 ${heroAnimClass}`}
          style={{
            filter: [
              `drop-shadow(0 12px 18px rgba(0,0,0,0.75))`,
              tier >= 3 ? `drop-shadow(0 0 ${5 + tier * 2.5}px ${glow})` : '',
              tier >= 6 ? `drop-shadow(0 0 22px rgba(253,224,71,0.8))` : '',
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
        <>
          <img
            src={skin.imageUrl}
            alt={skin.name}
            style={{
              filter: [
                skin.imageFilter || '',
                `drop-shadow(0 12px 22px rgba(0,0,0,0.78))`,
                tier >= 3 ? `drop-shadow(0 0 ${4 + tier * 2.5}px ${glow})` : '',
                tier >= 6 ? `drop-shadow(0 0 22px rgba(253,224,71,0.85))` : '',
              ]
                .filter(Boolean)
                .join(' '),
            }}
            className={`relative z-10 ${sizeClass} w-auto object-contain ${heroAnimClass}`}
          />
          {showWeapon && weapon && (
            <div
              className={`absolute z-20 top-4 md:top-6 pointer-events-none anim-weapon-float ${
                side === 'left' ? '-right-6 sm:-right-8' : '-left-6 sm:-left-8 scale-x-[-1]'
              }`}
            >
              <WeaponVisual weapon={weapon} compact className="w-14 h-14 sm:w-16 sm:h-16" />
            </div>
          )}
        </>
      )}

      {/* Floating Spirit Pet Companion */}
      {showPet && pet && (
        <div
          className={`absolute z-20 bottom-14 md:bottom-20 pointer-events-none ${
            side === 'left'
              ? '-left-10 sm:-left-14 md:-left-18'
              : '-right-10 sm:-right-14 md:-right-18'
          }`}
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
