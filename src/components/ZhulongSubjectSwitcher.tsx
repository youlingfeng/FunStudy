import React from 'react';
import { soundEngine } from '../engines/soundEngine';
import type { SubjectId } from '../types/game';

interface ZhulongSubjectSwitcherProps {
  selectedSubject: SubjectId;
  onSelectSubject: (subject: SubjectId) => void;
}

const ORB_SPARKS = [
  { left: '20%', bottom: '18%', size: 3, dx: '-12px', dur: '2.1s', delay: '0s' },
  { left: '40%', bottom: '10%', size: 4, dx: '-5px', dur: '2.5s', delay: '-0.7s' },
  { left: '60%', bottom: '14%', size: 3, dx: '7px', dur: '2.0s', delay: '-1.3s' },
  { left: '78%', bottom: '22%', size: 3, dx: '14px', dur: '2.4s', delay: '-0.4s' },
  { left: '50%', bottom: '26%', size: 4, dx: '2px', dur: '2.3s', delay: '-1.8s' },
];

const SUBJECT_ORBS: Array<{ id: SubjectId; label: string }> = [
  { id: 'english', label: '英语' },
  { id: 'math', label: '数学' },
];

/**
 * 无边框双学科悬浮灵珠切换（英语 / 数学）
 * - 极简平滑点亮：未选中为沉寂暗灰霜玉珠，点击后平滑渐变为炽烈火红游龙灵珠（无飞龙、无吐息、无冲击光环）
 */
export const ZhulongSubjectSwitcher: React.FC<ZhulongSubjectSwitcherProps> = ({
  selectedSubject,
  onSelectSubject,
}) => {
  return (
    <div
      className="relative z-30 flex items-center justify-center py-1 select-none"
      role="tablist"
      aria-label="修行学科灵珠切换"
    >
      <div className="relative flex items-center justify-center gap-12 sm:gap-16 h-[96px] sm:h-[104px]">
        {SUBJECT_ORBS.map((orb) => {
          const active = selectedSubject === orb.id;

          return (
            <div key={orb.id} className="relative flex items-center justify-center">
              <button
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  soundEngine.playClick();
                  onSelectSubject(orb.id);
                }}
                className="group relative w-[84px] h-[84px] sm:w-[92px] sm:h-[92px] rounded-full flex items-center justify-center cursor-pointer focus:outline-none z-10"
                title={`切换至【${orb.label === '英语' ? '英语词道' : '小学数学'}】`}
              >
                {/* Soft Orb Ambient Glow (Dormant = ZERO outer glow -> Active = Fire-Red) */}
                <div
                  className={`pointer-events-none absolute -inset-3.5 rounded-full blur-xl transition-all duration-500 ${
                    active
                      ? 'opacity-90 scale-112'
                      : 'opacity-0 group-hover:opacity-35 group-hover:scale-100'
                  }`}
                  style={{
                    background: active
                      ? 'radial-gradient(circle, rgba(249,115,22,0.80) 0%, rgba(220,38,38,0.44) 52%, transparent 74%)'
                      : 'radial-gradient(circle, rgba(203,213,225,0.45) 0%, rgba(148,163,184,0.16) 52%, transparent 74%)',
                  }}
                />

                {/* Smooth Cross-Fading Crystal Orb Sprites (Dimmed Frost-Grey <-> Blazing Fire-Red) */}
                <div
                  className={`relative w-full h-full flex items-center justify-center transition-transform duration-500 ${
                    active
                      ? 'scale-[1.08]'
                      : 'scale-[0.90] group-hover:scale-[0.97] anim-orb-float'
                  }`}
                >
                  {/* Dormant Dimmed Cool Grey-Jade Spirit Orb */}
                  <img
                    src="/assets/lobby/orb_ice_blue.png"
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    className={`absolute inset-0 w-full h-full object-contain select-none transition-all duration-500 ${
                      active ? 'opacity-0 scale-90' : 'opacity-68 group-hover:opacity-90'
                    }`}
                    style={{
                      filter:
                        'grayscale(0.92) brightness(0.50) contrast(0.96) drop-shadow(0 4px 10px rgba(2,6,23,0.75))',
                    }}
                  />

                  {/* Active Blazing Fire-Red Dragon Orb */}
                  <img
                    src="/assets/lobby/orb_fire_red.png"
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    className={`absolute inset-0 w-full h-full object-contain select-none transition-all duration-500 ${
                      active ? 'opacity-100 scale-100' : 'opacity-0 scale-110'
                    }`}
                    style={{
                      filter: 'drop-shadow(0 0 20px rgba(249,115,22,0.88))',
                    }}
                  />

                  {/* Rising Subtle Fire Embers on Active Orb */}
                  {active && (
                    <div className="pointer-events-none absolute -inset-3 overflow-visible">
                      {ORB_SPARKS.map((s, idx) => (
                        <span
                          key={idx}
                          className="absolute rounded-full anim-orb-spark"
                          style={{
                            left: s.left,
                            bottom: s.bottom,
                            width: `${s.size}px`,
                            height: `${s.size}px`,
                            background: 'radial-gradient(circle, #fef08a 0%, #f97316 55%, #dc2626 100%)',
                            boxShadow: '0 0 8px rgba(251,146,60,0.95)',
                            ['--spark-dx' as string]: s.dx,
                            ['--spark-dur' as string]: s.dur,
                            ['--spark-delay' as string]: s.delay,
                          }}
                        />
                      ))}
                    </div>
                  )}

                  {/* Minimalist Calligraphy Label Inside Orb Center */}
                  <span
                    className={`relative z-10 font-calligraphy tracking-[0.14em] pl-[0.14em] leading-none transition-all duration-400 ${
                      active
                        ? 'text-3xl text-amber-50 scale-105'
                        : 'text-2xl text-slate-300/75 group-hover:text-slate-100'
                    }`}
                    style={{
                      textShadow: active
                        ? '0 2px 4px rgba(69,10,10,0.98), 0 0 14px rgba(253,224,71,0.92), 0 0 26px rgba(239,68,68,0.88)'
                        : '0 2px 4px rgba(2,6,23,0.92)',
                    }}
                  >
                    {orb.label}
                  </span>
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
