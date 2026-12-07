import React, { useId } from 'react';
import { getCharacterBaseModel, getOutfitVisualModel } from '../data/avatarModels';
import type { FighterAnimState, SkinDef, WeaponDef } from '../types/game';

interface ModularHeroAvatarProps {
  skin: SkinDef;
  weapon: WeaponDef | null;
  animState?: FighterAnimState;
  className?: string;
}

/**
 * Renders the 6 distinct Weapons directly anchored at the Hand Socket (0, 0) = Grip center.
 * Blade extends upward along negative Y so it sits naturally in the hero's clenched right hand.
 */
const HandSocketWeapon: React.FC<{ weapon: WeaponDef; uid: string }> = ({ weapon, uid }) => {
  const t = weapon.tier;
  const gId = `hwp_${uid}`;
  const fId = `hwpf_${uid}`;

  return (
    <g filter={t >= 2 ? `url(#${fId})` : undefined}>
      <defs>
        <linearGradient id={gId} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor={weapon.accentColor} />
          <stop offset="55%" stopColor={weapon.secondaryColor} />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
        <filter id={fId} x="-50%" y="-40%" width="200%" height="180%">
          <feGaussianBlur stdDeviation={t >= 5 ? '4' : t >= 3 ? '2.6' : '1.4'} result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Grip & Pommel (below y=0, gripped by hand at y=0) */}
      <rect
        x="-4"
        y="-8"
        width="8"
        height="24"
        rx="3"
        fill="#1e293b"
        stroke={weapon.accentColor}
        strokeWidth="1.2"
      />
      <circle cx="0" cy="19" r="5" fill={weapon.secondaryColor} stroke={weapon.accentColor} strokeWidth="1.6" />
      {/* Tassel ribbon hanging from pommel */}
      <path
        d="M0,24 Q-6,35 -3,44 M0,24 Q4,34 6,41"
        stroke={weapon.accentColor}
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
        opacity="0.88"
      />

      {/* === T1: 青莲飞剑 === */}
      {weapon.visualType === 'lotus_sword' && (
        <g>
          <path d="M-15,-9 Q0,-16 15,-9 L11,-4 Q0,-8 -11,-4 Z" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.2" />
          <polygon points="0,-118 7,-98 5.5,-10 -5.5,-10 -7,-98" fill={`url(#${gId})`} stroke="#0284c7" strokeWidth="1.5" />
          <line x1="0" y1="-112" x2="0" y2="-12" stroke="#ffffff" strokeWidth="1.8" opacity="0.9" />
        </g>
      )}

      {/* === T2: 太阿寒霜剑 === */}
      {weapon.visualType === 'frost_sword' && (
        <g>
          <polygon points="-18,-8 0,-18 18,-8 10,-3 0,-7 -10,-3" fill="#67e8f9" stroke="#0891b2" strokeWidth="1.3" />
          <polygon
            points="0,-126 10,-96 6,-82 11,-64 6,-46 9,-28 6,-11 -6,-11 -9,-34 -5,-54 -10,-74 -5,-92"
            fill={`url(#${gId})`}
            stroke="#06b6d4"
            strokeWidth="1.5"
          />
          <line x1="0" y1="-120" x2="0" y2="-13" stroke="#ffffff" strokeWidth="2.2" opacity="0.95" />
          <circle cx="0" cy="-12" r="3.5" fill="#ffffff" />
        </g>
      )}

      {/* === T2: 紫金斩仙葫芦 === */}
      {weapon.visualType === 'gourd' && (
        <g>
          <ellipse cx="0" cy="-42" rx="20" ry="18" fill={`url(#${gId})`} stroke="#fde047" strokeWidth="2" />
          <ellipse cx="0" cy="-68" rx="13" ry="11" fill={`url(#${gId})`} stroke="#fde047" strokeWidth="1.8" />
          <rect x="-12" y="-58" width="24" height="5" rx="2.5" fill="#e11d48" />
          <polygon points="0,-96 5,-82 0,-75 -5,-82" fill="#fef9c3" stroke="#fde047" strokeWidth="1.2" className="animate-pulse" />
        </g>
      )}

      {/* === T3: 芭蕉离火宝扇 === */}
      {weapon.visualType === 'fan' && (
        <g>
          <path
            d="M0,-12 Q-34,-26 -38,-62 Q-26,-70 -24,-86 Q-10,-84 0,-98 Q10,-84 24,-86 Q26,-70 38,-62 Q34,-26 0,-12 Z"
            fill={`url(#${gId})`}
            stroke="#fde047"
            strokeWidth="2"
          />
          <line x1="0" y1="-14" x2="0" y2="-90" stroke="#fef08a" strokeWidth="2.4" />
          <path d="M0,-28 Q-18,-48 -24,-78 M0,-28 Q18,-48 24,-78" fill="none" stroke="#fef08a" strokeWidth="1.8" />
        </g>
      )}

      {/* === T4: 紫郢九霄飞剑 === */}
      {weapon.visualType === 'thunder_sword' && (
        <g>
          <path d="M-20,-10 Q0,-20 20,-10 L13,-3 Q0,-9 -13,-3 Z" fill="#a855f7" stroke="#fef08a" strokeWidth="1.5" />
          <polygon points="0,-138 10,-108 7.5,-11 -7.5,-11 -10,-108" fill={`url(#${gId})`} stroke="#c084fc" strokeWidth="1.8" />
          <polyline points="0,-130 4,-104 -4,-80 4,-54 -3,-28 0,-14" fill="none" stroke="#fef08a" strokeWidth="2.4" />
          <polyline points="-18,-112 -8,-94 -16,-78 -4,-62" fill="none" stroke="#fef08a" strokeWidth="1.8" className="animate-pulse" />
        </g>
      )}

      {/* === T4: 玲珑黄金宝塔 === */}
      {weapon.visualType === 'pagoda' && (
        <g>
          <line x1="0" y1="-112" x2="0" y2="-92" stroke="#fef9c3" strokeWidth="2.5" />
          <circle cx="0" cy="-110" r="3.5" fill="#fde047" />
          {[
            { y: -90, w: 14 },
            { y: -72, w: 20 },
            { y: -52, w: 26 },
            { y: -32, w: 32 },
          ].map((lv, idx) => (
            <g key={idx}>
              <polygon points={`${-lv.w},${lv.y} 0,${lv.y - 8} ${lv.w},${lv.y}`} fill="#fde047" stroke="#b45309" strokeWidth="1.2" />
              <rect x={-lv.w * 0.65} y={lv.y} width={lv.w * 1.3} height="13" fill={`url(#${gId})`} stroke="#fef08a" strokeWidth="1.2" />
              <rect x="-2.5" y={lv.y + 3} width="5" height="7" rx="2" fill="#ffffff" />
            </g>
          ))}
        </g>
      )}

      {/* === T5: 诛仙星河剑阵 === */}
      {weapon.visualType === 'sword_array' && (
        <g>
          <circle cx="0" cy="-22" r="20" fill="none" stroke="#60a5fa" strokeWidth="1.6" strokeDasharray="6 4" opacity="0.85" />
          <path d="M-22,-10 Q0,-22 22,-10 L14,-2 Q0,-10 -14,-2 Z" fill="#fbbf24" stroke="#1e3a8a" strokeWidth="1.4" />
          <polygon
            points="0,-142 12,-112 9,-11 -9,-11 -12,-112"
            fill={`url(#${gId})`}
            stroke="#3b82f6"
            strokeWidth="1.8"
          />
          <line x1="0" y1="-134" x2="0" y2="-15" stroke="#ffffff" strokeWidth="2.2" />
          <circle cx="0" cy="-106" r="3" fill="#fde047" />
          <circle cx="0" cy="-76" r="3.4" fill="#ffffff" />
          <circle cx="0" cy="-46" r="3" fill="#fde047" />
          <path d="M-20,-88 L-18,-94 L-16,-88 L-10,-86 L-16,-84 L-18,-78 L-20,-84 L-26,-86 Z" fill="#fde047" className="animate-pulse" />
          <path d="M18,-118 L20,-124 L22,-118 L28,-116 L22,-114 L20,-108 L18,-114 L12,-116 Z" fill="#93c5fd" className="animate-pulse" />
        </g>
      )}

      {/* === T5: 昆仑番天大印 === */}
      {weapon.visualType === 'seal' && (
        <g>
          <path d="M-16,-78 Q-16,-98 0,-100 Q16,-98 16,-78" fill="none" stroke="#fde047" strokeWidth="5.5" strokeLinecap="round" />
          <polygon points="-24,-78 24,-78 30,-66 -30,-66" fill="#fde047" stroke="#065f46" strokeWidth="1.4" />
          <rect x="-30" y="-66" width="60" height="34" rx="4" fill={`url(#${gId})`} stroke="#fde047" strokeWidth="2" />
          <text x="0" y="-44" textAnchor="middle" fill="#fef9c3" fontSize="14" fontWeight="900">
            番天
          </text>
        </g>
      )}

      {/* === T6: 轩辕混沌神剑 === */}
      {weapon.visualType === 'xuanyuan_sword' && (
        <g>
          <circle cx="0" cy="-28" r="28" fill="none" stroke="#fde047" strokeWidth="2.2" strokeDasharray="10 6" opacity="0.92" />
          <polygon points="0,-158 18,-122 14,-10 -14,-10 -18,-122" fill="none" stroke="#fde047" strokeWidth="2.4" opacity="0.82" />
          <path d="M-28,-12 Q-12,-28 0,-18 Q12,-28 28,-12 L16,-2 Q0,-10 -16,-2 Z" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.8" />
          <polygon points="0,-150 14,-118 11,-11 -11,-11 -14,-118" fill={`url(#${gId})`} stroke="#f59e0b" strokeWidth="2" />
          <line x1="0" y1="-142" x2="0" y2="-15" stroke="#ffffff" strokeWidth="3" />
          <polygon points="0,-124 5,-114 0,-104 -5,-114" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
          <polygon points="0,-88 6,-76 0,-64 -6,-76" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
          <polygon points="0,-52 5,-42 0,-32 -5,-42" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
          <path d="M-24,-106 L-21,-116 L-18,-106 L-8,-103 L-18,-100 L-21,-90 L-24,-100 L-34,-103 Z" fill="#fde047" className="animate-pulse" />
          <path d="M22,-134 L25,-144 L28,-134 L38,-131 L28,-128 L25,-118 L22,-128 L12,-131 Z" fill="#ffffff" className="animate-pulse" />
        </g>
      )}

      {/* === T6: 东皇混沌太一钟 === */}
      {weapon.visualType === 'bell' && (
        <g>
          <path d="M-12,-92 Q-10,-106 0,-106 Q10,-106 12,-92" fill="none" stroke="#fef08a" strokeWidth="4.5" strokeLinecap="round" />
          <path
            d="M-18,-92 Q0,-98 18,-92 L26,-42 Q30,-32 22,-29 Q0,-22 -22,-29 Q-30,-32 -26,-42 Z"
            fill={`url(#${gId})`}
            stroke="#fef9c3"
            strokeWidth="2.2"
          />
          <circle cx="0" cy="-62" r="10" fill="rgba(120,53,15,0.45)" stroke="#fef9c3" strokeWidth="1.6" />
          <text x="0" y="-57" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900">
            太一
          </text>
          <ellipse cx="0" cy="-24" rx="30" ry="6" fill="none" stroke="#fde047" strokeWidth="2" strokeDasharray="6 4" className="animate-pulse" />
        </g>
      )}
    </g>
  );
};

/**
 * Modular 2D Skeletal Paper-Doll Xianxia Avatar (方案 1):
 * Strictly decouples:
 * 1. Base Character Model (hair, face, eyes, build)
 * 2. Independent Outfit Model (36 skins across 6 tiers with capes, ribbons, armor pauldrons, divine wings)
 * 3. Independent Hand-Held Weapon Model anchored right inside the articulated RightHandSocket!
 */
export const ModularHeroAvatar: React.FC<ModularHeroAvatarProps> = React.memo(({
  skin,
  weapon,
  animState = 'idle',
  className = 'h-56 md:h-68 w-auto',
}) => {
  const uid = useId().replace(/:/g, '');
  const base = getCharacterBaseModel(skin.characterId);
  const outfit = getOutfitVisualModel(skin);
  const tier = outfit.vfxTier;

  const isFemale = base.gender === 'female';
  const isBroad = base.build === 'broad';
  const shoulderW = isBroad ? 34 : isFemale ? 22 : 27;
  const waistW = isBroad ? 24 : isFemale ? 15 : 19;

  const armAnimClass =
    animState === 'ult'
      ? 'anim-arm-ult'
      : animState === 'attack'
        ? 'anim-arm-slash'
        : 'anim-arm-idle';

  return (
    <svg
      viewBox="0 0 260 320"
      className={`${className} overflow-visible select-none`}
      aria-label={`${skin.name} 分层角色模型`}
    >
      <defs>
        <linearGradient id={`robe_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={outfit.robeMain} />
          <stop offset="100%" stopColor={outfit.robeDark} />
        </linearGradient>
        <linearGradient id={`cape_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={outfit.capeColor} />
          <stop offset="100%" stopColor={outfit.robeDark} />
        </linearGradient>
        <linearGradient id={`hair_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={base.hairHighlight} />
          <stop offset="45%" stopColor={base.hairColor} />
          <stop offset="100%" stopColor="#090d16" />
        </linearGradient>
        <filter id={`oglow_${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* ================================================================
          LAYER 1: BACK OUTFIT LAYER (Cape, Celestial Ribbons, Back Hair)
         ================================================================ */}

      {/* Tier 6 (神品): Radiant Golden Immortal Wings behind shoulders */}
      {tier >= 6 && (
        <g filter={`url(#oglow_${uid})`} opacity="0.88">
          <path
            d="M118,128 Q62,80 34,114 Q68,124 88,146 Q56,144 46,166 Q82,162 114,154 Z"
            fill={outfit.trimColor}
            opacity="0.52"
          />
          <path
            d="M142,128 Q198,80 226,114 Q192,124 172,146 Q204,144 214,166 Q178,162 146,154 Z"
            fill={outfit.trimColor}
            opacity="0.52"
          />
        </g>
      )}

      {/* Tier 4+ (天品及以上): Floating Xianxia Celestial Silk Ribbon (仙霞飘带) */}
      {tier >= 4 && (
        <g className="anim-ribbon-wave" style={{ transformOrigin: '130px 130px' }}>
          <path
            d="M74,158 Q56,92 130,84 Q204,92 186,158 Q208,196 226,222"
            fill="none"
            stroke={outfit.ribbonColor}
            strokeWidth={tier >= 6 ? '7' : '5'}
            strokeLinecap="round"
            opacity="0.78"
            filter={`url(#oglow_${uid})`}
          />
          <path
            d="M74,158 Q52,196 36,226"
            fill="none"
            stroke={outfit.ribbonColor}
            strokeWidth={tier >= 6 ? '7' : '5'}
            strokeLinecap="round"
            opacity="0.72"
            filter={`url(#oglow_${uid})`}
          />
        </g>
      )}

      {/* Tier 3+ (地品及以上) OR War Armor: Flowing Back Cape (侠客披风) */}
      {(tier >= 3 || outfit.silhouette === 'war_armor') && (
        <path
          d={`M${130 - shoulderW - 6},122 Q86,192 66,274 Q130,260 194,274 Q174,192 ${130 + shoulderW + 6},122 Z`}
          fill={`url(#cape_${uid})`}
          stroke={outfit.trimColor}
          strokeWidth="1.6"
          opacity="0.92"
        />
      )}

      {/* Back Hair Layer (Per Character Base Model) */}
      {base.hairStyle === 'high_ponytail' && (
        <path
          d="M116,52 Q72,48 56,108 Q74,104 86,122 Q98,92 118,86 Z"
          fill={`url(#hair_${uid})`}
          stroke="#0f172a"
          strokeWidth="1.4"
        />
      )}
      {base.hairStyle === 'flowing_phoenix' && (
        <path
          d="M98,64 Q64,116 66,188 Q88,176 102,162 L158,162 Q172,176 190,184 Q188,112 162,64 Z"
          fill={`url(#hair_${uid})`}
          stroke="#0f172a"
          strokeWidth="1.4"
        />
      )}
      {base.hairStyle === 'silver_long' && (
        <path
          d="M96,64 Q76,136 74,218 Q130,206 184,218 Q182,136 164,64 Z"
          fill={`url(#hair_${uid})`}
          stroke="#64748b"
          strokeWidth="1.2"
        />
      )}
      {base.hairStyle === 'scholar_bun' && (
        <path
          d="M104,70 Q84,126 88,172 Q130,164 170,172 Q174,126 156,70 Z"
          fill={`url(#hair_${uid})`}
          stroke="#0f172a"
          strokeWidth="1.3"
        />
      )}
      {base.hairStyle === 'twin_lotus' && (
        <g>
          <path
            d="M98,68 Q74,122 80,182 Q130,170 178,182 Q184,122 162,68 Z"
            fill={`url(#hair_${uid})`}
            stroke="#0f172a"
            strokeWidth="1.3"
          />
          <circle cx="96" cy="54" r="12" fill={`url(#hair_${uid})`} stroke={base.ornamentColor} strokeWidth="2" />
          <circle cx="164" cy="54" r="12" fill={`url(#hair_${uid})`} stroke={base.ornamentColor} strokeWidth="2" />
        </g>
      )}
      {base.hairStyle === 'wild_mane' && (
        <path
          d="M112,50 Q62,60 52,126 Q72,118 82,140 Q94,104 118,92 Z"
          fill={`url(#hair_${uid})`}
          stroke="#0f172a"
          strokeWidth="1.5"
        />
      )}

      {/* ================================================================
          LAYER 2: LEGS & BOOTS (Outfit Model)
         ================================================================ */}
      <g>
        {/* Left Leg & Boot */}
        <path d="M112,216 L102,276 L120,276 L126,216 Z" fill="#1e293b" />
        <path
          d="M101,264 L96,296 Q106,304 122,298 L121,264 Z"
          fill={outfit.bootColor}
          stroke={outfit.trimColor}
          strokeWidth="1.4"
        />
        {/* Right Leg & Boot */}
        <path d="M134,216 L140,276 L158,276 L148,216 Z" fill="#1e293b" />
        <path
          d="M139,264 L138,298 Q154,304 166,296 L159,264 Z"
          fill={outfit.bootColor}
          stroke={outfit.trimColor}
          strokeWidth="1.4"
        />
      </g>

      {/* ================================================================
          LAYER 3: INDEPENDENT OUTFIT ROBES, SKIRT & ARMOR (36 Skins!)
         ================================================================ */}
      <g>
        {/* Lower Split Skirt / Flowing Robe Hem */}
        <path
          d={
            isFemale
              ? `M${130 - waistW},184 Q88,236 78,284 Q106,292 126,278 L130,214 L134,278 Q154,292 182,284 Q172,236 ${130 + waistW},184 Z`
              : `M${130 - waistW - 2},184 Q96,232 84,278 L118,282 L130,216 L142,282 L176,278 Q164,232 ${130 + waistW + 2},184 Z`
          }
          fill={`url(#robe_${uid})`}
          stroke={outfit.trimColor}
          strokeWidth={tier >= 4 ? '2' : '1.4'}
        />

        {/* Center Embroidered Apron Tabard (前摆中幅) */}
        <path
          d="M118,186 L112,268 Q130,282 148,268 L142,186 Z"
          fill={outfit.innerRobe}
          stroke={outfit.trimColor}
          strokeWidth="1.6"
        />
        {/* Decorative Cloud / Constellation Pattern on Tabard */}
        <path
          d="M123,214 Q130,206 137,214 Q130,224 123,234 Q130,242 137,234"
          fill="none"
          stroke={outfit.trimColor}
          strokeWidth="1.8"
          opacity="0.85"
        />
        {tier >= 5 && (
          <g fill={outfit.trimColor} opacity="0.9">
            <circle cx="130" cy="200" r="2.2" />
            <circle cx="122" cy="248" r="1.8" />
            <circle cx="138" cy="252" r="2" />
          </g>
        )}

        {/* Upper Torso Inner Robe + Cross-Collar (交领右衽) */}
        <path
          d={`M${130 - shoulderW},118 L${130 + shoulderW},118 L${130 + waistW},186 L${130 - waistW},186 Z`}
          fill={`url(#robe_${uid})`}
          stroke="#0f172a"
          strokeWidth="1.5"
        />
        {/* Inner Cross Collar */}
        <polygon
          points={`116,114 130,152 144,114 136,114 130,136 124,114`}
          fill={outfit.innerRobe}
          stroke={outfit.trimColor}
          strokeWidth="1.4"
        />
        {/* Outer Diagonal Collar Trim */}
        <path
          d={`M${130 - shoulderW + 8},118 L138,164 L${130 + waistW},182`}
          fill="none"
          stroke={outfit.trimColor}
          strokeWidth={tier >= 4 ? '2.6' : '2'}
        />

        {/* Waist Belt / Sash + Hanging Jade Pendant (束腰玉佩) */}
        <rect
          x={130 - waistW - 2}
          y="174"
          width={(waistW + 2) * 2}
          height="13"
          rx="4"
          fill={outfit.sashColor}
          stroke={outfit.trimColor}
          strokeWidth="1.6"
        />
        <circle cx="130" cy="180.5" r="5.5" fill={outfit.trimColor} stroke="#0f172a" strokeWidth="1.2" />
        {/* Waist Tassels */}
        <path
          d="M116,187 Q110,208 112,226 M144,187 Q150,208 148,226"
          stroke={outfit.trimColor}
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />

        {/* Tier 3+ OR War Armor: Shoulder Pauldrons / Armored Guards (肩甲) */}
        {(tier >= 3 || outfit.silhouette === 'war_armor') && (
          <g filter={tier >= 5 ? `url(#oglow_${uid})` : undefined}>
            <path
              d={`M${130 - shoulderW - 10},126 Q${130 - shoulderW},108 ${130 - shoulderW + 14},122 L${130 - shoulderW + 6},134 Q${130 - shoulderW - 4},134 ${130 - shoulderW - 10},126 Z`}
              fill={tier >= 5 ? outfit.trimColor : outfit.robeDark}
              stroke={outfit.trimColor}
              strokeWidth="1.8"
            />
            <path
              d={`M${130 + shoulderW + 10},126 Q${130 + shoulderW},108 ${130 + shoulderW - 14},122 L${130 + shoulderW - 6},134 Q${130 + shoulderW + 4},134 ${130 + shoulderW + 10},126 Z`}
              fill={tier >= 5 ? outfit.trimColor : outfit.robeDark}
              stroke={outfit.trimColor}
              strokeWidth="1.8"
            />
          </g>
        )}
      </g>

      {/* ================================================================
          LAYER 4: LEFT ARM (Sword-Finger Seal 剑指)
         ================================================================ */}
      <g>
        {/* Flowing left wide sleeve */}
        <path
          d={`M${130 - shoulderW},122 Q74,140 78,176 Q96,174 106,158 L112,146 Z`}
          fill={`url(#robe_${uid})`}
          stroke={outfit.trimColor}
          strokeWidth="1.4"
        />
        {/* Left forearm + wrist bracer */}
        <path
          d="M90,152 L114,148 L116,158 L92,162 Z"
          fill={outfit.robeDark}
          stroke={outfit.trimColor}
          strokeWidth="1.2"
        />
        {/* Left hand making sword-finger gesture */}
        <circle cx="117" cy="152" r="6" fill={base.skinTone} stroke="#8c624d" strokeWidth="1" />
        <path
          d="M118,147 L122,134 M121,148 L125,136"
          stroke={base.skinTone}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </g>

      {/* ================================================================
          LAYER 5: CHARACTER BASE HEAD, FACE & FRONT HAIR (Base Model)
         ================================================================ */}
      <g>
        {/* Neck */}
        <rect x="122" y="98" width="16" height="20" rx="6" fill={base.skinShadow} />

        {/* Head / Anime Face */}
        <path
          d={
            isFemale
              ? 'M105,66 Q105,40 130,40 Q155,40 155,66 Q155,94 130,104 Q105,94 105,66 Z'
              : 'M104,64 Q104,38 130,38 Q156,38 156,64 Q156,92 130,105 Q104,92 104,64 Z'
          }
          fill={base.skinTone}
          stroke="#9a6d56"
          strokeWidth="1.2"
        />

        {/* Subtle Cheek Blush for Female Heroes */}
        {isFemale && (
          <>
            <ellipse cx="114" cy="82" rx="5" ry="2.6" fill="#fda4af" opacity="0.45" />
            <ellipse cx="146" cy="82" rx="5" ry="2.6" fill="#fda4af" opacity="0.45" />
          </>
        )}

        {/* Anime Eyes (Looking confidently rightwards) */}
        <g>
          {/* Left eye */}
          <ellipse cx="120" cy="73" rx="4.5" ry={isFemale ? '5.2' : '4.2'} fill="#ffffff" />
          <circle cx="121.2" cy="73.2" r={isFemale ? '3.4' : '3'} fill={base.eyeColor} />
          <circle cx="121.6" cy="73.4" r="1.5" fill="#090d16" />
          <circle cx="120" cy="71.6" r="1.2" fill="#ffffff" />
          <path d="M114,69 Q120,66 126,69" fill="none" stroke="#1e293b" strokeWidth={isFemale ? '2.2' : '1.9'} strokeLinecap="round" />

          {/* Right eye */}
          <ellipse cx="142" cy="73" rx="4.5" ry={isFemale ? '5.2' : '4.2'} fill="#ffffff" />
          <circle cx="143.2" cy="73.2" r={isFemale ? '3.4' : '3'} fill={base.eyeColor} />
          <circle cx="143.6" cy="73.4" r="1.5" fill="#090d16" />
          <circle cx="142" cy="71.6" r="1.2" fill="#ffffff" />
          <path d="M136,69 Q142,66 148,69" fill="none" stroke="#1e293b" strokeWidth={isFemale ? '2.2' : '1.9'} strokeLinecap="round" />
        </g>

        {/* Eyebrows */}
        <path
          d={isBroad ? 'M113,64 L126,66 M136,66 L149,64' : 'M114,65 Q120,63 126,65 M136,65 Q142,63 148,65'}
          fill="none"
          stroke={base.browColor}
          strokeWidth={isBroad ? '2.4' : '1.6'}
          strokeLinecap="round"
        />

        {/* Nose & Confident Smile */}
        <path d="M131,79 L132,83" stroke="#b5836b" strokeWidth="1.2" strokeLinecap="round" />
        <path
          d={isBroad ? 'M125,90 Q131,92 138,89' : 'M125,89 Q131,94 137,89'}
          fill="none"
          stroke="#a16254"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Front Hair Bangs & Side Locks */}
        <path
          d="M101,68 Q100,32 130,30 Q160,32 159,68 Q154,54 146,66 Q142,50 132,64 Q124,48 114,66 Q108,54 101,68 Z"
          fill={`url(#hair_${uid})`}
          stroke="#0f172a"
          strokeWidth="1.2"
        />
        {/* Side framing hair strands */}
        <path d="M102,62 Q98,88 104,110 Q109,94 107,68 Z" fill={`url(#hair_${uid})`} />
        <path d="M158,62 Q162,88 156,110 Q151,94 153,68 Z" fill={`url(#hair_${uid})`} />

        {/* Hair Crown / Topknot / Hairpin */}
        <ellipse cx="130" cy="30" rx="13" ry="9" fill={`url(#hair_${uid})`} stroke="#0f172a" strokeWidth="1.2" />
        <path
          d="M114,32 L146,32 L142,24 Q130,19 118,24 Z"
          fill={tier >= 5 ? outfit.trimColor : base.ornamentColor}
          stroke="#0f172a"
          strokeWidth="1.1"
        />
        <line x1="108" y1="28" x2="152" y2="28" stroke={outfit.trimColor} strokeWidth="2.2" strokeLinecap="round" />
      </g>

      {/* ================================================================
          LAYER 6: ARTICULATED RIGHT WEAPON ARM + HAND WEAPON SOCKET!
          Shoulder Pivot: (130 + shoulderW - 4, 126)
         ================================================================ */}
      <g
        className={armAnimClass}
        style={{ transformOrigin: `${130 + shoulderW - 4}px 126px` }}
      >
        {/* Right Sleeve */}
        <path
          d={`M${130 + shoulderW - 6},120 L182,146 Q188,166 172,174 L${130 + shoulderW - 10},146 Z`}
          fill={`url(#robe_${uid})`}
          stroke={outfit.trimColor}
          strokeWidth="1.5"
        />
        {/* Forearm Bracer */}
        <path
          d="M156,138 L184,150 L180,162 L152,150 Z"
          fill={outfit.robeDark}
          stroke={outfit.trimColor}
          strokeWidth="1.4"
        />

        {/* === HAND SOCKET AT (185, 155) === */}
        <g transform="translate(185, 155) rotate(24)">
          {/* 1. Back of Palm */}
          <circle cx="0" cy="0" r="8" fill={base.skinShadow} />

          {/* 2. WEAPON MODEL OR BARE-HAND SPIRIT QI ORB */}
          {weapon ? (
            <HandSocketWeapon weapon={weapon} uid={uid} />
          ) : (
            <g filter={`url(#oglow_${uid})`}>
              <circle cx="0" cy="-14" r="11" fill={outfit.trimColor} opacity="0.35" className="animate-pulse" />
              <circle cx="0" cy="-14" r="6" fill="#ffffff" opacity="0.88" />
            </g>
          )}

          {/* 3. Front Curled Fingers & Thumb wrapping OVER the weapon grip! */}
          <rect
            x="-7"
            y="-5"
            width="14"
            height="11"
            rx="4.5"
            fill={base.skinTone}
            stroke="#8c624d"
            strokeWidth="1.1"
          />
          <line x1="-2" y1="-4" x2="-2" y2="5" stroke="#c4957a" strokeWidth="1" />
          <line x1="2" y1="-4" x2="2" y2="5" stroke="#c4957a" strokeWidth="1" />
          <ellipse cx="-6" cy="-2" rx="3.5" ry="5" fill={base.skinTone} stroke="#8c624d" strokeWidth="1" />
        </g>
      </g>
    </svg>
  );
});
