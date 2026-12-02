import React from 'react';
import type { WeaponDef } from '../types/game';

interface WeaponVisualProps {
  weapon: WeaponDef;
  className?: string;
  compact?: boolean;
}

/**
 * Renders a luminous Xianxia Spirit Weapon with tier-based glow VFX:
 * - T1/T2: Crisp blade glow
 * - T3 (地品): Animated shimmering light sweep + pulsing radial aura
 * - T4 (天品): Rotating celestial rune halo + crackling sparks
 * - T5 (仙品): Double counter-rotating starlight rings + orbiting orbs
 * - T6 (神品): Radiant golden divine starburst + triple aura + blazing shimmer!
 */
export const WeaponVisual: React.FC<WeaponVisualProps> = ({
  weapon,
  className = 'w-24 h-24',
  compact = false,
}) => {
  const tier = weapon.tier;
  const uid = `${weapon.id}_${compact ? 'c' : 'f'}`;

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      {/* Tier 2+ Ambient Glow Backdrop */}
      {tier >= 2 && (
        <div
          className="absolute inset-0 rounded-full blur-xl anim-pulse-aura pointer-events-none"
          style={{
            background: `radial-gradient(circle, ${weapon.glowColor} 0%, transparent 70%)`,
            opacity: tier >= 5 ? 0.8 : tier >= 3 ? 0.6 : 0.4,
          }}
        />
      )}

      {/* Tier 6 (神品): Golden Divine Starburst Flare */}
      {tier >= 6 && (
        <div
          className="absolute -inset-2 rounded-full blur-2xl animate-pulse pointer-events-none"
          style={{
            background: `conic-gradient(from 0deg, transparent, #fde04788, transparent, #ffffff88, transparent, #f59e0b88, transparent)`,
          }}
        />
      )}

      <svg
        viewBox="0 0 120 120"
        className="relative z-10 w-full h-full overflow-visible"
        style={{
          filter:
            tier >= 5
              ? `drop-shadow(0 0 10px ${weapon.accentColor}) drop-shadow(0 0 20px ${weapon.glowColor})`
              : tier >= 3
                ? `drop-shadow(0 0 8px ${weapon.glowColor})`
                : `drop-shadow(0 2px 6px rgba(0,0,0,0.65))`,
        }}
      >
        <defs>
          <linearGradient id={`wgrad_${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={weapon.accentColor} />
            <stop offset="52%" stopColor={weapon.secondaryColor} />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
          <filter id={`wglow_${uid}`} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation={tier >= 5 ? '3.5' : '2'} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Tier 3+ Outer Rotating Halo */}
        {tier >= 3 && (
          <g className="origin-center anim-spin-slow">
            <circle
              cx="60"
              cy="60"
              r={44 + tier * 2}
              fill="none"
              stroke={weapon.accentColor}
              strokeWidth={tier >= 5 ? '2.2' : '1.4'}
              strokeDasharray={tier >= 5 ? '14 7' : '8 7'}
              opacity={tier >= 4 ? '0.8' : '0.55'}
            />
            {tier >= 4 && (
              <>
                <circle cx="60" cy={16 - tier * 2} r={tier >= 6 ? '3.6' : '2.6'} fill={weapon.secondaryColor} />
                <circle cx="60" cy={104 + tier * 2} r={tier >= 6 ? '3.6' : '2.6'} fill={weapon.accentColor} />
              </>
            )}
          </g>
        )}

        {/* Tier 5+ Inner Counter-Rotating Star Polygon */}
        {tier >= 5 && (
          <g className="origin-center anim-spin-reverse">
            <polygon
              points="60,14 71,48 106,60 71,72 60,106 49,72 14,60 49,48"
              fill="none"
              stroke={tier >= 6 ? '#fde047' : weapon.secondaryColor}
              strokeWidth="1.5"
              opacity="0.78"
            />
          </g>
        )}

        {/* Spirit Blade Silhouette */}
        <g transform="rotate(-45 60 60)" filter={tier >= 3 ? `url(#wglow_${uid})` : undefined}>
          {/* Energy Aura Outline for High-Tier Blades (T4+) */}
          {tier >= 4 && (
            <polygon
              points="60,3 74,25 71,84 49,84 46,25"
              fill="none"
              stroke={tier >= 6 ? '#fde047' : weapon.accentColor}
              strokeWidth="2.2"
              opacity="0.7"
            />
          )}

          {/* Main Blade Body */}
          <polygon
            points="60,8 70,26 67,82 53,82 50,26"
            fill={`url(#wgrad_${uid})`}
            stroke={weapon.accentColor}
            strokeWidth="2"
          />

          {/* Central Luminous Spine */}
          <line x1="60" y1="13" x2="60" y2="80" stroke="#ffffff" strokeWidth="2.4" opacity="0.92" />

          {/* Tier 4+ Rune Markings on Blade */}
          {tier >= 4 && (
            <>
              <circle cx="60" cy="34" r="2.6" fill="#ffffff" />
              <circle cx="60" cy="50" r="2.2" fill={weapon.secondaryColor} />
              <circle cx="60" cy="65" r="2.2" fill={weapon.secondaryColor} />
            </>
          )}

          {/* Ornate Crossguard */}
          <path
            d="M40,82 Q60,72 80,82 L75,91 Q60,84 45,91 Z"
            fill={tier >= 5 ? '#fbbf24' : weapon.accentColor}
            stroke="#0f172a"
            strokeWidth="1.5"
          />

          {/* Grip & Gem Pommel */}
          <rect
            x="56"
            y="88"
            width="8"
            height="18"
            rx="3"
            fill="#1e293b"
            stroke={weapon.accentColor}
            strokeWidth="1.4"
          />
          <circle
            cx="60"
            cy="109"
            r="5.5"
            fill={weapon.secondaryColor}
            stroke={weapon.accentColor}
            strokeWidth="1.8"
          />
        </g>

        {/* Tier 3+ Sparkle Stars */}
        {tier >= 3 && !compact && (
          <>
            <path
              d="M24,24 L26,18 L28,24 L34,26 L28,28 L26,34 L24,28 L18,26 Z"
              fill={weapon.secondaryColor}
              className="animate-pulse"
            />
            {tier >= 5 && (
              <path
                d="M92,86 L94,80 L96,86 L102,88 L96,90 L94,96 L92,90 L86,88 Z"
                fill="#fde047"
                className="animate-pulse"
              />
            )}
          </>
        )}
      </svg>

      {/* Tier 3+ Animated Shimmer Sweep Overlay */}
      {tier >= 3 && !compact && (
        <div className="absolute inset-0 overflow-hidden rounded-xl pointer-events-none">
          <div
            className="w-10 h-full anim-blade-shimmer blur-sm"
            style={{
              background: `linear-gradient(90deg, transparent, ${weapon.secondaryColor}88, transparent)`,
            }}
          />
        </div>
      )}
    </div>
  );
};
