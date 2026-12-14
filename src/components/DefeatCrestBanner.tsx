import React from 'react';
import { RotateCcw, Home } from 'lucide-react';
import { soundEngine } from '../engines/soundEngine';

interface DefeatCrestBannerProps {
  /** Short dramatic main title overlaid inside the crimson metal crest (e.g. '失败', '渡劫失败', '闯关失手') */
  crestTitle: string;
  /** Secondary contextual subtitle directly under the crest */
  subtitle?: string;
  /** Primary red action button label (matching the classic glowing crimson '继续游戏' / '再战一局' button) */
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

const EMBERS = [
  { left: '20%', bottom: '18%', size: 5, dx: '-18px', dur: '2.6s', delay: '0s' },
  { left: '34%', bottom: '12%', size: 4, dx: '-10px', dur: '3.1s', delay: '-0.8s' },
  { left: '48%', bottom: '10%', size: 6, dx: '6px', dur: '2.4s', delay: '-1.4s' },
  { left: '62%', bottom: '14%', size: 4, dx: '16px', dur: '2.9s', delay: '-0.4s' },
  { left: '76%', bottom: '20%', size: 5, dx: '22px', dur: '2.7s', delay: '-1.9s' },
  { left: '28%', bottom: '32%', size: 3, dx: '-14px', dur: '3.4s', delay: '-1.1s' },
  { left: '70%', bottom: '30%', size: 3, dx: '14px', dur: '3.2s', delay: '-2.2s' },
];

/**
 * Epic Crimson-Flame Defeat Crest Banner (绯红赤焰「失败」纹章牌匾)
 * - Features dark crimson beveled metallic shield crest, erupting crimson flames & wing tendrils
 * - Dynamic metallic rose-gold calligraphy title inside the blank crest center
 * - Glowing crimson primary button anchored right beneath the bottom ruby shard
 */
export const DefeatCrestBanner: React.FC<DefeatCrestBannerProps> = ({
  crestTitle,
  subtitle,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}) => {
  const isLongTitle = crestTitle.length >= 4;

  return (
    <div className="relative px-4 pt-6 pb-5 text-center overflow-hidden bg-gradient-to-b from-[#23060b]/95 via-[#14050a]/92 to-slate-950/95">
      {/* Crimson Radial Abyss & Shockwave Impact Ring */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 72% at 50% 42%, rgba(220,38,38,0.34) 0%, rgba(127,29,29,0.18) 45%, transparent 78%)',
        }}
      />
      <div className="pointer-events-none absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full border-2 border-red-500/70 anim-defeat-shockwave" />

      {/* Breathing Crimson Core Aura */}
      <div
        className="pointer-events-none absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 w-72 h-44 rounded-full blur-2xl anim-defeat-flame"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(239,68,68,0.62) 0%, rgba(185,28,28,0.32) 48%, transparent 76%)',
        }}
      />

      {/* Rising Crimson Embers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {EMBERS.map((e, idx) => (
          <span
            key={idx}
            className="absolute rounded-full anim-defeat-ember"
            style={{
              left: e.left,
              bottom: e.bottom,
              width: `${e.size}px`,
              height: `${e.size}px`,
              background: 'radial-gradient(circle, #fecaca 0%, #ef4444 55%, #991b1b 100%)',
              boxShadow: '0 0 10px rgba(239,68,68,0.95)',
              ['--ember-dx' as string]: e.dx,
              ['--ember-dur' as string]: e.dur,
              ['--ember-delay' as string]: e.delay,
            }}
          />
        ))}
      </div>

      {/* Centerpiece: Crimson Flame Crest Plaque + Overlaid Calligraphy Title */}
      <div className="relative z-10 mx-auto max-w-[520px] anim-defeat-slam">
        <div className="relative w-full aspect-[16/9] max-h-[245px] mx-auto flex items-center justify-center">
          <img
            src="/assets/vfx/defeat_crest_banner.png"
            alt="失败纹章"
            decoding="async"
            className="w-full h-full object-contain select-none pointer-events-none drop-shadow-[0_10px_28px_rgba(220,38,38,0.55)]"
          />

          {/* Metallic Rose-Gold Title centered inside the dark crimson shield */}
          <div className="absolute inset-0 flex items-center justify-center pb-[3%] px-10 pointer-events-none">
            <h2
              className={`font-calligraphy tracking-[0.2em] pl-[0.2em] leading-none select-none ${
                isLongTitle ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl'
              }`}
              style={{
                backgroundImage:
                  'linear-gradient(180deg, #fff1eb 0%, #fcd5ce 32%, #f4a296 68%, #b91c1c 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter:
                  'drop-shadow(0 3px 0 rgba(55,6,14,0.95)) drop-shadow(0 0 18px rgba(248,113,113,0.72))',
              }}
            >
              {crestTitle}
            </h2>
          </div>
        </div>

        {/* Classic Glowing Crimson Primary Action Button anchored beneath the crest */}
        <div className="relative -mt-4 sm:-mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onPrimary();
            }}
            className="relative group inline-flex items-center justify-center gap-2 px-7 py-2 rounded-md border border-red-300/75 bg-gradient-to-b from-red-500 via-red-700 to-rose-950 hover:from-red-400 hover:via-red-600 hover:to-rose-900 text-rose-50 font-serif-sc font-extrabold text-sm tracking-[0.14em] shadow-[0_0_24px_rgba(239,68,68,0.62),inset_0_1px_0_rgba(254,202,202,0.55)] transition active:scale-95 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-rose-100" />
            <span>{primaryLabel}</span>
          </button>

          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSecondary();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-md border border-rose-400/35 bg-slate-950/80 hover:bg-rose-950/60 hover:border-rose-300/60 text-rose-200 font-serif-sc font-bold text-sm tracking-wider transition active:scale-95 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>{secondaryLabel}</span>
            </button>
          )}
        </div>

        {subtitle && (
          <p className="mt-3 text-xs text-rose-200/80 tracking-wide">{subtitle}</p>
        )}
      </div>
    </div>
  );
};
