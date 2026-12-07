import React from 'react';
import type { WeaponDef } from '../types/game';
import { MountShaderOverlay } from './MountShaderOverlay';

interface WeaponVisualProps {
  weapon: WeaponDef;
  className?: string;
  compact?: boolean;
}

/**
 * Renders 10 distinct mythological Chinese Flying Swords & Legendary Artifacts (神兵法宝)
 * with tier-based Xianxia glow VFX (T1 凡品 -> T6 神品):
 * - Flying Swords: 青莲飞剑 / 太阿寒霜剑 / 紫郢九霄飞剑 / 诛仙星河剑阵 / 轩辕混沌神剑
 * - Artifacts: 紫金斩仙葫芦 / 芭蕉离火宝扇 / 玲珑黄金宝塔 / 昆仑番天大印 / 东皇混沌太一钟
 */
export const WeaponVisual: React.FC<WeaponVisualProps> = React.memo(({
  weapon,
  className = 'w-24 h-24',
  compact = false,
}) => {
  const tier = weapon.tier;
  const uid = `${weapon.id}_${compact ? 'c' : 'f'}`;
  const gradId = `wgrad_${uid}`;
  const glowId = `wglow_${uid}`;

  const renderShape = () => {
    switch (weapon.visualType) {
      /* ===== 1. 青莲飞剑 (Lotus Flying Sword) ===== */
      case 'lotus_sword':
        return (
          <g transform="rotate(-42 60 60)" filter={tier >= 3 ? `url(#${glowId})` : undefined}>
            <polygon
              points="60,10 68,28 65,80 55,80 52,28"
              fill={`url(#${gradId})`}
              stroke="#38bdf8"
              strokeWidth="1.8"
            />
            <line x1="60" y1="14" x2="60" y2="78" stroke="#ffffff" strokeWidth="2.2" opacity="0.92" />
            {/* Blooming Lotus Crossguard */}
            <path d="M40,80 Q50,68 60,77 Q70,68 80,80 Q70,88 60,84 Q50,88 40,80 Z" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.4" />
            <path d="M51,78 Q60,64 69,78 Q60,84 51,78 Z" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.2" />
            <rect x="57" y="84" width="6" height="17" rx="2.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.3" />
            <circle cx="60" cy="105" r="4.8" fill="#7dd3fc" stroke="#ffffff" strokeWidth="1.4" />
          </g>
        );

      /* ===== 2. 太阿寒霜剑 (Frost Flying Sword) ===== */
      case 'frost_sword':
        return (
          <g transform="rotate(-42 60 60)" filter={`url(#${glowId})`}>
            {/* Crystalline frost blade with notched ice edges */}
            <polygon
              points="60,7 71,24 67,38 71,48 66,80 54,80 49,48 53,38 49,24"
              fill={`url(#${gradId})`}
              stroke="#67e8f9"
              strokeWidth="1.9"
            />
            <line x1="60" y1="12" x2="60" y2="78" stroke="#ffffff" strokeWidth="2.4" />
            <polygon points="60,26 64,34 60,42 56,34" fill="#ffffff" opacity="0.9" />
            {/* Winged Frost Guard */}
            <path d="M35,77 L50,72 L60,80 L70,72 L85,77 L74,88 L60,84 L46,88 Z" fill="#22d3ee" stroke="#ecfeff" strokeWidth="1.5" />
            <rect x="56.5" y="84" width="7" height="18" rx="3" fill="#0f172a" stroke="#67e8f9" strokeWidth="1.4" />
            <polygon points="60,101 66,107 60,113 54,107" fill="#cffafe" stroke="#22d3ee" strokeWidth="1.4" />
          </g>
        );

      /* ===== 3. 紫金斩仙葫芦 (Purple-Gold Immortal Gourd + Flying Dart) ===== */
      case 'gourd':
        return (
          <g filter={`url(#${glowId})`}>
            {/* Emerging white-gold Zhanxian Flying Dart above mouth */}
            <g className="animate-pulse">
              <polygon points="60,6 64,20 60,27 56,20" fill="#fef9c3" stroke="#fde047" strokeWidth="1.2" />
              <line x1="60" y1="9" x2="60" y2="25" stroke="#ffffff" strokeWidth="1.8" />
            </g>
            {/* Gourd Neck & Cork */}
            <rect x="53" y="25" width="14" height="6" rx="2.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.3" />
            {/* Upper Bulb */}
            <ellipse cx="60" cy="44" rx="17" ry="15" fill={`url(#${gradId})`} stroke="#fde047" strokeWidth="1.8" />
            {/* Lower Bulb */}
            <ellipse cx="60" cy="78" rx="26" ry="24" fill={`url(#${gradId})`} stroke="#fde047" strokeWidth="2" />
            {/* Golden Belly Emblem */}
            <circle cx="60" cy="78" r="10" fill="none" stroke="#fef08a" strokeWidth="1.5" strokeDasharray="4 3" />
            <circle cx="60" cy="78" r="4" fill="#fde047" />
            {/* Cinnabar Red Ribbon Tied Around Gourd Waist */}
            <rect x="44" y="54" width="32" height="6" rx="3" fill="#e11d48" stroke="#fde047" strokeWidth="1.2" />
            <path d="M74,57 Q92,52 96,68 Q86,66 76,61 Z" fill="#f43f5e" stroke="#fda4af" strokeWidth="1" />
            <path d="M46,57 Q30,62 28,76 Q37,72 46,61 Z" fill="#f43f5e" stroke="#fda4af" strokeWidth="1" />
          </g>
        );

      /* ===== 4. 芭蕉离火宝扇 (Blazing Banana-Leaf Flame Fan) ===== */
      case 'fan':
        return (
          <g transform="rotate(-18 60 64)" filter={`url(#${glowId})`}>
            {/* Scalloped Banana-Leaf Flame Body */}
            <path
              d="M60,82 Q24,72 18,44 Q28,36 30,22 Q44,24 52,12 Q60,22 68,12 Q76,24 90,22 Q92,36 102,44 Q96,72 60,82 Z"
              fill={`url(#${gradId})`}
              stroke="#fde047"
              strokeWidth="2"
            />
            {/* Glowing Phoenix Leaf Ribs */}
            <path d="M60,82 L60,18" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M60,72 Q42,56 30,30" fill="none" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M60,72 Q78,56 90,30" fill="none" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M60,64 Q36,56 23,44" fill="none" stroke="#fed7aa" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M60,64 Q84,56 97,44" fill="none" stroke="#fed7aa" strokeWidth="1.5" strokeLinecap="round" />
            {/* Flame Core Jewel */}
            <circle cx="60" cy="50" r="6" fill="#fef08a" stroke="#f43f5e" strokeWidth="1.5" />
            {/* Jade Handle & Gold Tassel */}
            <rect x="56" y="80" width="8" height="24" rx="3.5" fill="#7c2d12" stroke="#fde047" strokeWidth="1.6" />
            <circle cx="60" cy="107" r="4.5" fill="#fde047" />
          </g>
        );

      /* ===== 5. 紫郢九霄飞剑 (Violet Nine-Heavens Thunder Sword) ===== */
      case 'thunder_sword':
        return (
          <g transform="rotate(-42 60 60)" filter={`url(#${glowId})`}>
            {/* Outer Lightning Aura Outline */}
            <polygon
              points="60,4 73,25 70,82 50,82 47,25"
              fill="none"
              stroke="#c084fc"
              strokeWidth="2"
              opacity="0.72"
            />
            <polygon
              points="60,8 69,26 66,80 54,80 51,26"
              fill={`url(#${gradId})`}
              stroke="#e9d5ff"
              strokeWidth="1.8"
            />
            {/* Zigzag Thunder Spine */}
            <polyline
              points="60,14 63,28 57,40 63,54 58,68 60,78"
              fill="none"
              stroke="#fef08a"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Twin Thunder-Bolt Crossguard */}
            <path d="M34,76 L49,73 L60,82 L71,73 L86,76 L76,88 L60,84 L44,88 Z" fill="#a855f7" stroke="#fef08a" strokeWidth="1.6" />
            <rect x="56" y="84" width="8" height="19" rx="3" fill="#1e1b4b" stroke="#c084fc" strokeWidth="1.4" />
            <circle cx="60" cy="107" r="5.5" fill="#fef08a" stroke="#a855f7" strokeWidth="1.8" />
          </g>
        );

      /* ===== 6. 玲珑黄金宝塔 (Exquisite Golden Pagoda) ===== */
      case 'pagoda':
        return (
          <g filter={`url(#${glowId})`}>
            {/* Sacred Spire (塔刹) */}
            <line x1="60" y1="8" x2="60" y2="24" stroke="#fef9c3" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="60" cy="11" r="3.6" fill="#fef08a" />
            <circle cx="60" cy="18" r="2.6" fill="#fbbf24" />

            {/* 4 Graduated Pagoda Tiers with Upturned Eaves */}
            {[
              { y: 26, w: 18, h: 13 },
              { y: 42, w: 26, h: 14 },
              { y: 60, w: 34, h: 15 },
              { y: 79, w: 42, h: 16 },
            ].map((lv, idx) => (
              <g key={idx}>
                {/* Upturned Roof Eave */}
                <path
                  d={`M${60 - lv.w - 6},${lv.y + 4} Q${60 - lv.w * 0.5},${lv.y - 3} 60,${lv.y - 5} Q${60 + lv.w * 0.5},${lv.y - 3} ${60 + lv.w + 6},${lv.y + 4} L${60 + lv.w},${lv.y + 7} L${60 - lv.w},${lv.y + 7} Z`}
                  fill="#fde047"
                  stroke="#b45309"
                  strokeWidth="1.3"
                />
                {/* Tower Wall */}
                <rect
                  x={60 - lv.w * 0.72}
                  y={lv.y + 6}
                  width={lv.w * 1.44}
                  height={lv.h}
                  rx="1.5"
                  fill={`url(#${gradId})`}
                  stroke="#fef08a"
                  strokeWidth="1.3"
                />
                {/* Glowing Relic Arch Window */}
                <rect
                  x="57.5"
                  y={lv.y + 9}
                  width="5"
                  height={lv.h - 5}
                  rx="2.5"
                  fill="#ffffff"
                  opacity="0.92"
                />
              </g>
            ))}

            {/* Floating Lotus Pedestal */}
            <ellipse cx="60" cy="102" rx="34" ry="6" fill="#fbbf24" stroke="#fef9c3" strokeWidth="1.6" />
          </g>
        );

      /* ===== 7. 诛仙星河剑阵 (Zhuxian Four-Sword Starlight Array) ===== */
      case 'sword_array':
        return (
          <g filter={`url(#${glowId})`}>
            {/* Central Celestial Array Core */}
            <circle cx="60" cy="60" r="14" fill="rgba(59,130,246,0.28)" stroke="#fde047" strokeWidth="1.8" />
            <circle cx="60" cy="60" r="6" fill="#ffffff" className="animate-pulse" />
            {/* Four Orbiting Miniature Starlight Flying Swords (诛·戮·陷·绝) */}
            {[
              { angle: -38, dx: 0, dy: -28 },
              { angle: 38, dx: 28, dy: 0 },
              { angle: 142, dx: 0, dy: 28 },
              { angle: -142, dx: -28, dy: 0 },
            ].map((s, idx) => (
              <g key={idx} transform={`translate(${60 + s.dx}, ${60 + s.dy}) rotate(${s.angle})`}>
                <polygon
                  points="0,-24 5,-10 3.5,14 -3.5,14 -5,-10"
                  fill={idx % 2 === 0 ? `url(#${gradId})` : '#fef08a'}
                  stroke="#ffffff"
                  strokeWidth="1.3"
                />
                <line x1="0" y1="-21" x2="0" y2="12" stroke="#ffffff" strokeWidth="1.4" />
                <rect x="-8" y="13" width="16" height="3.5" rx="1.5" fill="#fbbf24" />
                <rect x="-2" y="16.5" width="4" height="8" rx="1.5" fill="#1e293b" stroke="#60a5fa" strokeWidth="1" />
              </g>
            ))}
          </g>
        );

      /* ===== 8. 昆仑番天大印 (Kunlun Heaven-Turning Imperial Seal) ===== */
      case 'seal':
        return (
          <g filter={`url(#${glowId})`}>
            {/* Coiled Golden Dragon Finial (金龙印钮) */}
            <path
              d="M42,46 Q42,20 60,18 Q78,20 78,46"
              fill="none"
              stroke="#fde047"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M46,44 Q48,26 60,24 Q72,26 74,44"
              fill="none"
              stroke="#b45309"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
            <circle cx="60" cy="18" r="5.5" fill="#fef9c3" stroke="#f59e0b" strokeWidth="1.6" />

            {/* Top Beveled Jade-Gold Platform */}
            <polygon points="30,46 90,46 98,58 22,58" fill="#fde047" stroke="#065f46" strokeWidth="1.6" />

            {/* Main Imperial Jade Square Seal Body */}
            <rect
              x="22"
              y="58"
              width="76"
              height="38"
              rx="4"
              fill={`url(#${gradId})`}
              stroke="#fde047"
              strokeWidth="2.2"
            />
            {/* Engraved Ancient Rune Panel ("番天") */}
            <rect x="30" y="64" width="60" height="26" rx="2" fill="rgba(6,78,59,0.55)" stroke="#fef08a" strokeWidth="1.3" />
            <text
              x="60"
              y="82"
              textAnchor="middle"
              fill="#fef9c3"
              fontSize="16"
              fontWeight="900"
              fontFamily='"Ma Shan Zheng", "Noto Serif SC", serif'
            >
              番天
            </text>
            {/* Golden Energy Under-Glow */}
            <ellipse cx="60" cy="102" rx="40" ry="5" fill="#fde047" opacity="0.55" />
          </g>
        );

      /* ===== 9. 轩辕混沌神剑 (Xuanyuan Golden Divine Broadsword) ===== */
      case 'xuanyuan_sword':
        return (
          <g transform="rotate(-42 60 60)" filter={`url(#${glowId})`}>
            {/* Blazing Outer Divine Silhouette */}
            <polygon
              points="60,2 76,24 72,83 48,83 44,24"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.5"
              opacity="0.82"
            />
            {/* Imperial Golden Broadsword Blade */}
            <polygon
              points="60,7 72,25 68,81 52,81 48,25"
              fill={`url(#${gradId})`}
              stroke="#fef9c3"
              strokeWidth="2"
            />
            <line x1="60" y1="12" x2="60" y2="79" stroke="#ffffff" strokeWidth="2.8" />
            {/* Sun-Moon-Star Engravings on Spine */}
            <circle cx="60" cy="30" r="3.4" fill="#ffffff" />
            <circle cx="60" cy="46" r="2.8" fill="#fef08a" />
            <circle cx="60" cy="62" r="2.8" fill="#fef08a" />
            {/* Twin Golden Dragon-Wing Crossguard */}
            <path
              d="M32,74 Q46,66 60,79 Q74,66 88,74 L80,91 Q60,82 40,91 Z"
              fill="#fbbf24"
              stroke="#fef9c3"
              strokeWidth="1.8"
            />
            <circle cx="60" cy="82" r="4.5" fill="#ffffff" stroke="#d97706" strokeWidth="1.5" />
            <rect x="55.5" y="87" width="9" height="18" rx="3" fill="#451a03" stroke="#fde047" strokeWidth="1.6" />
            <circle cx="60" cy="109" r="6" fill="#fef9c3" stroke="#f59e0b" strokeWidth="2" />
          </g>
        );

      /* ===== 10. 东皇混沌太一钟 (Donghuang Chaos Bell) ===== */
      case 'bell':
        return (
          <g filter={`url(#${glowId})`}>
            {/* Twin Dragon Bell Handle (蒲牢钟钮) */}
            <path
              d="M46,26 Q48,10 60,10 Q72,10 74,26"
              fill="none"
              stroke="#fef08a"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <circle cx="60" cy="12" r="4.5" fill="#ffffff" />

            {/* Bell Dome & Flared Ancient Bronze-Gold Skirt */}
            <path
              d="M40,26 Q60,20 80,26 L90,82 Q96,92 86,95 Q60,102 34,95 Q24,92 30,82 Z"
              fill={`url(#${gradId})`}
              stroke="#fef9c3"
              strokeWidth="2.2"
            />
            {/* Decorative Ancient Bands */}
            <path d="M36,44 Q60,50 84,44" fill="none" stroke="#78350f" strokeWidth="2.2" opacity="0.7" />
            <path d="M31,78 Q60,85 89,78" fill="none" stroke="#fef9c3" strokeWidth="2.2" opacity="0.9" />

            {/* Glowing Cosmic Taiji Core on Bell Front */}
            <circle cx="60" cy="61" r="12" fill="rgba(120,53,15,0.45)" stroke="#fef9c3" strokeWidth="1.8" />
            <text
              x="60"
              y="67"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="14"
              fontWeight="900"
              fontFamily='"Ma Shan Zheng", "Noto Serif SC", serif'
            >
              太一
            </text>

            {/* Radiating Golden Soundwave Arcs beneath the Bell */}
            <ellipse
              cx="60"
              cy="101"
              rx="38"
              ry="7"
              fill="none"
              stroke="#fde047"
              strokeWidth="2"
              strokeDasharray="8 5"
              className="animate-pulse"
            />
          </g>
        );
    }
  };

  // Fast path: when high-res WebP artwork exists, skip the hidden SVG + feGaussianBlur + blur-2xl layers completely!
  if (weapon.imageUrl) {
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
  }

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      {/* Tier 2+ Ambient Glow Backdrop */}
      {tier >= 2 && (
        <div
          className="absolute inset-0 rounded-full blur-xl anim-pulse-aura pointer-events-none"
          style={{
            background: `radial-gradient(circle, ${weapon.glowColor} 0%, transparent 70%)`,
            opacity: tier >= 5 ? 0.82 : tier >= 3 ? 0.62 : 0.42,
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
          <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={weapon.accentColor} />
            <stop offset="52%" stopColor={weapon.secondaryColor} />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
          <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation={tier >= 5 ? '3.5' : '2'} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Artifact SVG or High-Res PNG Spirit Weapon */}
        {!weapon.imageUrl && renderShape()}
      </svg>

      {/* High-Res PNG Underfoot Flying Mount or Artifact Overlay */}
      {weapon.imageUrl && (
        <img
          src={weapon.imageUrl}
          alt={weapon.name}
          loading="lazy"
          decoding="async"
          className={`absolute z-20 object-contain pointer-events-none select-none ${
            weapon.category === 'flying_sword' ? 'w-[96%] h-[88%]' : 'h-[92%] w-auto'
          }`}
          style={{
            filter:
              tier >= 5
                ? `drop-shadow(0 0 8px ${weapon.accentColor}) drop-shadow(0 0 18px ${weapon.glowColor})`
                : tier >= 3
                  ? `drop-shadow(0 0 7px ${weapon.glowColor})`
                  : 'drop-shadow(0 3px 6px rgba(0,0,0,0.65))',
          }}
        />
      )}
    </div>
  );
});
