import React, { useEffect, useRef, useState } from 'react';

export const DEMON_TRIAL_ART = '/assets/demon/xinmo_shadow_16x9.webp';

interface DemonTrialIntroProps {
  onDone: () => void;
  /** 预览用：不自动结束 */
  auto?: boolean;
}

const HOLD_MS = 2400;
const OUT_MS = 500;

/**
 * 心魔试炼 · 入场过场
 * 全屏铺满（不是卡片），纯画面 + 标题先立住，随后整层淡出交还战斗。
 * 期间战斗不开始计时：BattleArena 用 introDone 把首回合推迟到本层结束。
 */
export const DemonTrialIntro: React.FC<DemonTrialIntroProps> = ({ onDone, auto = true }) => {
  const [leaving, setLeaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const doneRef = useRef(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // 缓存命中时 load 事件可能早于 React 挂载，补一次 complete 检查 + 超时兜底
  useEffect(() => {
    if (imgRef.current?.complete) setLoaded(true);
    const t = window.setTimeout(() => setLoaded(true), 700);
    return () => window.clearTimeout(t);
  }, []);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    window.setTimeout(onDone, OUT_MS);
  };

  useEffect(() => {
    if (!auto) return;
    const t = window.setTimeout(finish, HOLD_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[90] overflow-hidden bg-black ${leaving ? 'dt-leave' : ''}`}
      onClick={finish}
      role="presentation"
    >
      {/* 底：暗红血雾场，替掉原图的雷云背景 */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 46%, #24060a 0%, #120409 46%, #040105 100%)',
        }}
      />

      {/* 血月背光：黑衫虚影必须有亮底才看得出剪影 */}
      <div
        className="dt-moon absolute rounded-full"
        style={{
          left: '50%',
          top: '40%',
          width: '52vmin',
          height: '52vmin',
          background:
            'radial-gradient(circle, rgba(214,38,48,0.95) 0%, rgba(160,22,32,0.9) 42%, rgba(104,12,22,0.55) 64%, rgba(60,6,14,0.18) 82%, transparent 100%)',
          filter: 'blur(6px)',
        }}
      />
      <div
        className="dt-moon-glow absolute rounded-full"
        style={{
          left: '50%',
          top: '40%',
          width: '96vmin',
          height: '96vmin',
          background:
            'radial-gradient(circle, rgba(190,24,36,0.38) 0%, rgba(120,10,22,0.22) 46%, transparent 72%)',
          filter: 'blur(28px)',
        }}
      />

      <div
        className="absolute -inset-32 dt-mist-a"
        style={{
          background:
            'radial-gradient(circle at 28% 62%, rgba(130,18,26,0.34), transparent 58%)',
        }}
      />
      <div
        className="absolute -inset-32 dt-mist-b"
        style={{
          background:
            'radial-gradient(circle at 72% 38%, rgba(88,10,22,0.30), transparent 60%)',
        }}
      />

      {/* 心魔虚影本体（透明 PNG/WebP） */}
      <img
        ref={imgRef}
        src={DEMON_TRIAL_ART}
        alt=""
        draggable={false}
        onLoad={() => setLoaded(true)}
        className={`dt-art absolute inset-0 h-full w-full dt-kenburns transition-opacity duration-700 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          filter:
            'drop-shadow(0 0 18px rgba(255,60,60,0.55)) drop-shadow(0 0 60px rgba(190,16,26,0.45))',
        }}
      />

      {/* 红电脉冲：整层屏叠加亮 */}
      <div
        className="dt-flash absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(255,54,70,0.50) 0%, rgba(150,10,26,0.22) 42%, transparent 68%)',
          mixBlendMode: 'screen',
        }}
      />

      {/* 暗角 */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 46%, transparent 34%, rgba(0,0,0,0.70) 80%, #000 100%)',
        }}
      />
      {/* 底部压暗，保证题字可读 */}
      <div
        className="absolute inset-x-0 bottom-0 h-[42%] pointer-events-none"
        style={{ background: 'linear-gradient(to top, #000 4%, rgba(0,0,0,0.78) 34%, transparent 100%)' }}
      />

      {/* 文案 */}
      <div className="absolute inset-x-0 bottom-[13%] flex flex-col items-center px-6 text-center">
        <div className="dt-sub text-[10px] md:text-[11px] tracking-[0.6em] text-red-300/70">
          错词未斩 · 心魔不散
        </div>
        <h1
          className="dt-title font-serif-sc mt-3 text-[40px] md:text-6xl font-black tracking-[0.18em] text-red-50"
          style={{
            textShadow:
              '0 0 14px rgba(239,68,68,0.9), 0 0 42px rgba(153,27,27,0.95), 0 4px 24px rgba(0,0,0,0.9)',
          }}
        >
          心魔试炼
        </h1>
        <div className="dt-line mt-4 h-px w-44 bg-gradient-to-r from-transparent via-red-500/90 to-transparent" />
        <p className="dt-sub mt-3 text-[11px] md:text-sm tracking-[0.28em] text-red-100/55">
          道心一起，虚影随生
        </p>
      </div>

      <div className="dt-sub absolute inset-x-0 bottom-5 text-center text-[10px] tracking-[0.3em] text-white/35">
        点击任意处 · 立即入劫
      </div>
    </div>
  );
};
