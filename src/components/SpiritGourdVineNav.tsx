import React, { useState } from 'react';
import type { InlineWardrobeTab } from './InlineWardrobePanel';

interface GourdNodeDef {
  id: InlineWardrobeTab;
  label: string;
  char: string;
  imageUrl: string;
  glowColor: string;
  ringColor: string;
  textColor: string;
  leftPct: number;
  topPct: number;
  swayDur: string;
  swayDelay: string;
}

const GOURD_NODES: GourdNodeDef[] = [
  {
    id: 'skins',
    label: '门派仙裳',
    char: '裳',
    imageUrl: '/assets/lobby/gourd_red.png',
    glowColor: 'rgba(255, 107, 61, 0.85)',
    ringColor: 'rgba(253, 186, 116, 0.85)',
    textColor: '#ffedd5',
    leftPct: 26,
    topPct: 25,
    swayDur: '4.3s',
    swayDelay: '0s',
  },
  {
    id: 'weapons',
    label: '御风飞行',
    char: '剑',
    imageUrl: '/assets/lobby/gourd_blue.png',
    glowColor: 'rgba(56, 189, 248, 0.88)',
    ringColor: 'rgba(125, 211, 252, 0.85)',
    textColor: '#e0f2fe',
    leftPct: 73,
    topPct: 39,
    swayDur: '4.9s',
    swayDelay: '-1.1s',
  },
  {
    id: 'artifacts',
    label: '上古法宝',
    char: '宝',
    imageUrl: '/assets/lobby/gourd_gold.png',
    glowColor: 'rgba(251, 191, 36, 0.9)',
    ringColor: 'rgba(254, 240, 138, 0.88)',
    textColor: '#fef9c3',
    leftPct: 26,
    topPct: 54,
    swayDur: '4.5s',
    swayDelay: '-2.2s',
  },
  {
    id: 'pets',
    label: '灵宠仙兽',
    char: '宠',
    imageUrl: '/assets/lobby/gourd_green.png',
    glowColor: 'rgba(52, 211, 153, 0.88)',
    ringColor: 'rgba(167, 243, 208, 0.85)',
    textColor: '#d1fae5',
    leftPct: 74,
    topPct: 68,
    swayDur: '5.1s',
    swayDelay: '-0.7s',
  },
  {
    id: 'domains',
    label: '仙道领域',
    char: '域',
    imageUrl: '/assets/lobby/gourd_purple.png',
    glowColor: 'rgba(192, 132, 252, 0.9)',
    ringColor: 'rgba(233, 213, 255, 0.88)',
    textColor: '#f3e8ff',
    leftPct: 27,
    topPct: 83,
    swayDur: '4.7s',
    swayDelay: '-1.8s',
  },
];

interface SpiritGourdVineNavProps {
  activeTab: InlineWardrobeTab | null;
  onSelectTab: (tab: InlineWardrobeTab) => void;
  /** Compact mobile sizing so the Seven-Color Gourd Vine stands gracefully beside the hero on phones */
  compact?: boolean;
}

/**
 * 不周山先天灵根 · 七彩葫芦藤（左侧 5 枚万宝仙阁灵葫芦导航）
 * - 静息态：古朴仙藤微垂、5 只晶莹彩葫芦轻晃微光，腹内映出单字书法（裳/剑/宝/宠/域）
 * - 悬停/选中任意葫芦：该葫芦星芒爆亮放大，同时沿古藤纹理自下而上点亮流动的「七彩灵脉」
 */
export const SpiritGourdVineNav: React.FC<SpiritGourdVineNavProps> = ({
  activeTab,
  onSelectTab,
  compact = false,
}) => {
  const [hoveredId, setHoveredId] = useState<InlineWardrobeTab | null>(null);
  const isVineLit = hoveredId !== null || activeTab !== null;
  const activeGlowNode = GOURD_NODES.find((n) => n.id === (hoveredId ?? activeTab));

  return (
    <div
      className={`relative select-none flex items-center justify-center ${
        compact
          ? 'w-[104px] sm:w-[128px] h-[330px] sm:h-[400px]'
          : 'w-[166px] xl:w-[184px] h-[510px] xl:h-[570px] max-h-[72vh]'
      }`}
      aria-label="七彩葫芦藤万宝仙阁导航"
    >
      {/* Ambient Seven-Color Spirit Aura Behind Vine when Lit */}
      <div
        className={`pointer-events-none absolute -inset-4 rounded-full blur-3xl transition-opacity duration-500 ${
          isVineLit ? 'opacity-65' : 'opacity-15'
        }`}
        style={{
          background: activeGlowNode
            ? `radial-gradient(ellipse 65% 80% at 50% 52%, ${activeGlowNode.glowColor} 0%, rgba(168,85,247,0.22) 45%, transparent 78%)`
            : 'linear-gradient(180deg, rgba(251,113,133,0.18), rgba(251,191,36,0.18), rgba(52,211,153,0.18), rgba(56,189,248,0.18), rgba(192,132,252,0.18))',
        }}
      />

      {/* Layer 1: Ancient Painted Gourd Vine Base */}
      <img
        src="/assets/lobby/gourd_vine_base.png"
        alt=""
        aria-hidden="true"
        decoding="async"
        className={`pointer-events-none absolute inset-0 w-full h-full object-contain transition-all duration-500 ${
          isVineLit
            ? 'brightness-115 contrast-105 drop-shadow-[0_0_16px_rgba(253,224,71,0.45)]'
            : 'brightness-90 opacity-90 drop-shadow-[0_8px_18px_rgba(2,8,18,0.8)]'
        }`}
      />

      {/* Layer 2: Iridescent Seven-Color Rainbow Spirit Vein Masked Strictly to the Vine Silhouette! */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 w-full h-full anim-vine-rainbow transition-opacity duration-500 ${
          isVineLit ? 'opacity-95' : 'opacity-12'
        }`}
        style={{
          backgroundImage:
            'linear-gradient(180deg, #ff3b6b 0%, #ff922b 16%, #ffe066 32%, #40c057 48%, #22d3ee 64%, #7950f2 80%, #f06595 94%, #ff3b6b 100%)',
          mixBlendMode: 'screen',
          WebkitMaskImage: `url('/assets/lobby/gourd_vine_base.png')`,
          WebkitMaskSize: 'contain',
          WebkitMaskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskImage: `url('/assets/lobby/gourd_vine_base.png')`,
          maskSize: 'contain',
          maskRepeat: 'no-repeat',
          maskPosition: 'center',
          filter: isVineLit ? 'brightness(1.35) saturate(1.45)' : 'brightness(0.9)',
        }}
      />

      {/* Layer 3: Soft Rainbow Rim Glow Overlay on Active/Hover */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 w-full h-full anim-vine-rainbow transition-opacity duration-500 ${
          isVineLit ? 'opacity-60' : 'opacity-0'
        }`}
        style={{
          backgroundImage:
            'linear-gradient(180deg, #ff4d6d 0%, #fbbf24 25%, #34d399 50%, #38bdf8 75%, #c084fc 100%)',
          mixBlendMode: 'color-dodge',
          WebkitMaskImage: `url('/assets/lobby/gourd_vine_base.png')`,
          WebkitMaskSize: 'contain',
          WebkitMaskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskImage: `url('/assets/lobby/gourd_vine_base.png')`,
          maskSize: 'contain',
          maskRepeat: 'no-repeat',
          maskPosition: 'center',
          filter: 'blur(3px) brightness(1.4)',
        }}
      />

      {/* Layer 4: 5 Interactive Crystalline Spirit Gourds Hanging Along the Vine Tendrils */}
      {GOURD_NODES.map((node) => {
        const isHovered = hoveredId === node.id;
        const isActive = activeTab === node.id;
        const isLit = isHovered || isActive;

        return (
          <button
            key={node.id}
            type="button"
            onMouseEnter={() => setHoveredId(node.id)}
            onMouseLeave={() => setHoveredId((prev) => (prev === node.id ? null : prev))}
            onFocus={() => setHoveredId(node.id)}
            onBlur={() => setHoveredId((prev) => (prev === node.id ? null : prev))}
            onClick={() => onSelectTab(node.id)}
            className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none z-20"
            style={{
              left: `${node.leftPct}%`,
              top: `${node.topPct}%`,
            }}
            title={`打开万宝仙阁 · ${node.label}`}
          >
            {/* Swaying Gourd Container */}
            <div
              className="relative anim-gourd-sway flex items-center justify-center"
              style={{
                ['--sway-dur' as string]: node.swayDur,
                ['--sway-delay' as string]: node.swayDelay,
              }}
            >
              {/* Starlight Radial Bloom Behind Lit Gourd */}
              <div
                className={`pointer-events-none absolute -inset-3 rounded-full blur-xl transition-all duration-300 ${
                  isLit ? 'opacity-95 scale-125' : 'opacity-25 scale-90'
                }`}
                style={{
                  background: `radial-gradient(circle, ${node.glowColor} 0%, transparent 70%)`,
                }}
              />

              {/* Gourd Sprite + Inner Calligraphy Seal */}
              <div
                className={`relative flex items-center justify-center transition-all duration-300 ${
                  compact
                    ? 'w-[36px] h-[56px] sm:w-[44px] sm:h-[68px]'
                    : 'w-[54px] h-[84px] xl:w-[60px] xl:h-[94px]'
                } ${isLit ? 'scale-[1.18] -translate-y-0.5' : 'scale-100'}`}
              >
                <img
                  src={node.imageUrl}
                  alt={node.label}
                  decoding="async"
                  className="w-full h-full object-contain select-none transition-all duration-300"
                  style={{
                    filter: isLit
                      ? `brightness(1.26) saturate(1.3) drop-shadow(0 0 14px ${node.glowColor})`
                      : `brightness(0.76) saturate(0.86) drop-shadow(0 4px 10px rgba(2,8,18,0.85))`,
                  }}
                />

                {/* Glowing Single Calligraphy Character Inside Lower Gourd Belly */}
                <span
                  className={`pointer-events-none absolute bottom-[21%] left-1/2 -translate-x-1/2 font-calligraphy leading-none transition-all duration-300 ${
                    compact
                      ? isLit
                        ? 'text-lg sm:text-xl opacity-100 scale-110'
                        : 'text-base sm:text-lg opacity-85'
                      : isLit
                        ? 'text-2xl opacity-100 scale-110'
                        : 'text-xl opacity-85'
                  }`}
                  style={{
                    color: '#ffffff',
                    textShadow: isLit
                      ? `0 0 10px ${node.glowColor}, 0 0 18px ${node.ringColor}, 0 1px 3px rgba(0,0,0,0.95)`
                      : '0 1px 4px rgba(0,0,0,0.95)',
                  }}
                >
                  {node.char}
                </span>
              </div>
            </div>

            {/* Whisper-Light Permanent Label Pill Beneath Gourd (Illuminates Gold on Hover/Active) */}
            <span
              className={`-mt-1 rounded-full font-serif-sc font-bold tracking-wider whitespace-nowrap border backdrop-blur-sm transition-all duration-300 ${
                compact ? 'px-1.5 py-[1px] text-[9px] sm:text-[10px]' : 'px-2 py-0.5 text-[10px]'
              } ${
                isLit
                  ? 'bg-[#091728]/92 text-amber-100 scale-105 shadow-lg'
                  : 'bg-[#06111e]/55 text-slate-200/80 border-white/10'
              }`}
              style={{
                borderColor: isLit ? node.ringColor : undefined,
                boxShadow: isLit ? `0 0 14px ${node.glowColor}` : undefined,
                color: isLit ? node.textColor : undefined,
              }}
            >
              {node.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
