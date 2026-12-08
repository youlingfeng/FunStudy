import React, { ComponentProps, ReactNode } from 'react';
import { HeroAuraDisplay } from './HeroAuraDisplay';
import { HeroCardVfxEvent, HeroCardVfxOverlay } from './HeroCardVfxOverlay';

export type WardrobeAccent = 'cyan' | 'amber' | 'emerald';

const ACCENT_BORDER: Record<WardrobeAccent, string> = {
  cyan: 'border-cyan-400/40',
  amber: 'border-amber-400/40',
  emerald: 'border-emerald-400/40',
};

// 五个 tab 共用的人物预览卡。
// 外壳、高度、圆角、内边距、立绘尺寸、特效层、底部信息栏样式全部在此固定，
// 调用方只能替换文案与交互内容，避免各 tab 尺寸再次漂移。
interface WardrobeHeroCardProps {
  accent?: WardrobeAccent;
  /** 完整 CSS background 值，如 radial-gradient(...)；不传则不渲染光晕层 */
  glow?: string;
  badge: ReactNode;
  status?: ReactNode;
  /** 立绘上方的额外控件（如御风的门派/皮肤快捷切换） */
  controls?: ReactNode;
  display: Omit<ComponentProps<typeof HeroAuraDisplay>, 'sizeClass'>;
  /** 传 null 或事件对象才会挂载特效层；不传则整个不渲染 */
  vfxEvent?: HeroCardVfxEvent | null;
  footer: ReactNode;
}

export const WardrobeHeroCard: React.FC<WardrobeHeroCardProps> = ({
  accent = 'cyan',
  glow,
  badge,
  status,
  controls,
  display,
  vfxEvent,
  footer,
}) => {
  return (
    <div
      className={`lg:col-span-5 lg:sticky lg:top-6 wardrobe-hero-card rounded-2xl border ${ACCENT_BORDER[accent]} bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-5 flex flex-col items-center justify-between relative overflow-hidden`}
    >
      {glow && (
        <div
          className="absolute inset-0 pointer-events-none transition-all duration-500"
          style={{ background: glow }}
        />
      )}

      <div className="w-full flex items-center justify-between gap-2 z-20">
        {badge}
        {status}
      </div>

      {controls}

      <div className="relative z-10 my-auto flex items-center justify-center">
        <HeroAuraDisplay {...display} sizeClass="h-72 md:h-80" />
      </div>

      {vfxEvent !== undefined && (
        <HeroCardVfxOverlay event={vfxEvent} className="absolute inset-0 w-full h-full z-[24]" />
      )}

      <div className="w-full rounded-xl bg-slate-900/90 border border-white/10 p-3 text-center z-20 space-y-1">
        {footer}
      </div>
    </div>
  );
};
