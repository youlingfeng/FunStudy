import React from 'react';
import type { WeaponDef } from '../types/game';
import { MountShaderOverlay } from './MountShaderOverlay';

interface WeaponVisualProps {
  weapon: WeaponDef;
  className?: string;
}

/**
 * Renders HD Flying Swords, Living Beast Mounts & Legendary Artifacts (神兵法宝 / 御风飞行).
 */
export const WeaponVisual: React.FC<WeaponVisualProps> = React.memo(({
  weapon,
  className = 'w-24 h-24',
}) => {
  if (!weapon.imageUrl) return null;
  const tier = weapon.tier;

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      {tier >= 2 && (
        <div
          className="absolute -inset-2 rounded-full pointer-events-none"
          style={{
            background: `radial-gradient(circle, ${weapon.glowColor} 0%, transparent 68%)`,
            opacity: tier >= 5 ? 0.55 : tier >= 3 ? 0.42 : 0.3,
          }}
        />
      )}
      {weapon.mountVfxKind ? (
        <MountShaderOverlay
          imageUrl={weapon.imageUrl}
          alt={weapon.name}
          vfxKind={weapon.mountVfxKind}
          className="relative z-10 w-[96%] h-[92%] pointer-events-none select-none"
          style={{
            filter:
              tier >= 3
                ? `drop-shadow(0 0 8px ${weapon.glowColor})`
                : 'drop-shadow(0 3px 6px rgba(0,0,0,0.65))',
          }}
        />
      ) : (
        <img
          src={weapon.imageUrl}
          alt={weapon.name}
          loading="lazy"
          decoding="async"
          className={`relative z-10 object-contain pointer-events-none select-none ${
            weapon.category === 'flying_sword' ? 'w-[96%] h-[88%]' : 'h-[92%] w-auto'
          }`}
          style={{
            filter:
              tier >= 3
                ? `drop-shadow(0 0 8px ${weapon.glowColor})`
                : 'drop-shadow(0 3px 6px rgba(0,0,0,0.65))',
          }}
        />
      )}
    </div>
  );
});
