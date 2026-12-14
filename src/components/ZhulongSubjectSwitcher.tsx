import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../engines/soundEngine';
import type { SubjectId } from '../types/game';
import { prefersReducedMotion } from '../utils/renderActivity';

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

interface BreathBurstState {
  subject: SubjectId;
  seq: number;
}

/**
 * 无边框双学科悬浮灵珠 + 点击触发「神龙吐息 3D 破屏立绘」点亮龙珠
 * - 常驻态：彻底无外框，仅悬浮「英语」「数学」两颗灵珠（未选中为沉寂暗灰霜玉无光态，选中为炽烈火红游龙灵珠）
 * - 点击任意龙珠：瞬间从该龙珠正背后浮现 3D 破屏正面赤金烛龙立绘 + 紫金时空漩涡 + 炽白金红贯珠龙息光柱，
 *   命中龙珠爆出燃焰冲击波并将龙珠点燃为炽烈火红游龙灵珠！
 */
export const ZhulongSubjectSwitcher: React.FC<ZhulongSubjectSwitcherProps> = ({
  selectedSubject,
  onSelectSubject,
}) => {
  const [breathBurst, setBreathBurst] = useState<BreathBurstState | null>(null);
  const clearTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
    };
  }, []);

  const triggerDragonBreath = (subject: SubjectId) => {
    soundEngine.playSlash(true);
    onSelectSubject(subject);

    if (prefersReducedMotion()) return;
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
    }
    setBreathBurst((prev) => ({ subject, seq: (prev?.seq ?? 0) + 1 }));
    clearTimerRef.current = window.setTimeout(() => {
      setBreathBurst(null);
      clearTimerRef.current = null;
    }, 2000);
  };

  return (
    <div
      className="relative z-30 flex items-center justify-center py-1 select-none"
      role="tablist"
      aria-label="修行学科灵珠切换"
    >
      <div className="relative flex items-center justify-center gap-12 sm:gap-16 h-[96px] sm:h-[104px]">
        {SUBJECT_ORBS.map((orb) => {
          const active = selectedSubject === orb.id;
          const isBursting = breathBurst?.subject === orb.id;

          return (
            <div key={orb.id} className="relative flex items-center justify-center">
              {/* === ON-CLICK 3D EMERGING ZHULONG BREATH SPIRIT BEHIND THE CLICKED ORB === */}
              {isBursting && (
                <div
                  key={breathBurst.seq}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 bottom-[-18px] -translate-x-1/2 w-[250px] sm:w-[290px] h-[330px] sm:h-[380px] z-[5] overflow-visible"
                >
                  {/* Swirling Purple-Crimson Void Rift behind Dragon Head (matching reference vortex!) */}
                  <div
                    className="absolute left-1/2 top-[28%] w-[180px] h-[180px] sm:w-[210px] sm:h-[210px] rounded-full anim-zhulong-void-rift"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(168,85,247,0.45) 0%, rgba(139,92,246,0.34) 36%, rgba(220,38,38,0.22) 60%, transparent 76%)',
                      boxShadow: 'inset 0 0 38px rgba(192,132,252,0.55)',
                      filter: 'blur(4px)',
                    }}
                  />

                  {/* 3D Perspective Front-Facing Crimson Zhulong Spirit Rising Behind Orb */}
                  <div className="relative w-full h-full flex items-center justify-center anim-zhulong-3d-emerge">
                    <img
                      src="/assets/lobby/zhulong_breath_spirit.png"
                      alt=""
                      decoding="async"
                      className="w-full h-full object-contain select-none"
                      style={{
                        filter:
                          'drop-shadow(0 0 22px rgba(239,68,68,0.72)) drop-shadow(0 0 40px rgba(168,85,247,0.38))',
                      }}
                    />
                  </div>

                  {/* Piercing Incandescent Golden-Crimson Dragon Breath Pillar (Crown -> Mouth -> Directly Into Orb Center!) */}
                  <div
                    className="absolute left-1/2 top-[-12%] w-[9px] h-[100%] rounded-full anim-zhulong-beam-strike z-20"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(255,252,240,0.98) 28%, rgba(255,255,255,1) 56%, rgba(253,186,116,0.96) 82%, rgba(239,68,68,0.85) 100%)',
                      boxShadow:
                        '0 0 12px rgba(255,255,255,0.95), 0 0 24px rgba(251,146,60,0.95), 0 0 42px rgba(239,68,68,0.85)',
                    }}
                  />
                </div>
              )}

              {/* === BORDERLESS FLOATING SPIRIT ORB BUTTON === */}
              <button
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => triggerDragonBreath(orb.id)}
                className="group relative w-[84px] h-[84px] sm:w-[92px] sm:h-[92px] rounded-full flex items-center justify-center cursor-pointer focus:outline-none z-10"
                title={`点击召唤烛龙点亮【${orb.label === '英语' ? '英语词道' : '小学数学'}】灵珠`}
              >
                {/* Ignition Shockwave Ring Erupting When Dragon Breath Strikes Orb */}
                {isBursting && (
                  <span
                    key={`ring-${breathBurst.seq}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full border-2 border-amber-200/90 anim-orb-ignite-ring"
                    style={{
                      boxShadow:
                        '0 0 24px rgba(251,146,60,0.95), inset 0 0 18px rgba(254,240,138,0.85)',
                    }}
                  />
                )}

                {/* Soft Orb Ambient Glow (Dormant = ZERO outer glow -> Ignited = Blazing Fire-Red!) */}
                <div
                  className={`pointer-events-none absolute -inset-3.5 rounded-full blur-xl transition-all duration-500 ${
                    active
                      ? 'opacity-92 scale-115'
                      : 'opacity-0 group-hover:opacity-35 group-hover:scale-100'
                  }`}
                  style={{
                    background: active
                      ? 'radial-gradient(circle, rgba(249,115,22,0.82) 0%, rgba(220,38,38,0.46) 52%, transparent 74%)'
                      : 'radial-gradient(circle, rgba(203,213,225,0.45) 0%, rgba(148,163,184,0.16) 52%, transparent 74%)',
                  }}
                />

                {/* Dual-Layer Cross-Fading Crystal Orb Sprites (Dimmed Frost-Grey <-> Blazing Fire-Red) */}
                <div
                  className={`relative w-full h-full flex items-center justify-center transition-transform duration-500 ${
                    isBursting
                      ? 'scale-[1.14]'
                      : active
                        ? 'scale-[1.08]'
                        : 'scale-[0.90] group-hover:scale-[0.97] anim-orb-float'
                  }`}
                >
                  {/* Dormant Dimmed Cool Grey-Jade Spirit Orb (黯淡无光沉寂霜玉珠) */}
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

                  {/* Ignited Blazing Fire-Red Dragon Orb */}
                  <img
                    src="/assets/lobby/orb_fire_red.png"
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    className={`absolute inset-0 w-full h-full object-contain select-none transition-all duration-500 ${
                      active ? 'opacity-100 scale-100' : 'opacity-0 scale-110'
                    }`}
                    style={{
                      filter: isBursting
                        ? 'brightness(1.26) drop-shadow(0 0 28px rgba(251,146,60,0.98))'
                        : 'drop-shadow(0 0 20px rgba(249,115,22,0.88))',
                    }}
                  />

                  {/* Rising Subtle Fire Embers on Ignited Orb */}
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

                  {/* Minimalist Calligraphy Label Inside Orb Center (英语 / 数学 ONLY) */}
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
