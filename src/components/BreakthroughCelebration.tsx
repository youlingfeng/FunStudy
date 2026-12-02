import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Coins, Crown, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import { soundEngine } from '../engines/soundEngine';
import type { BreakthroughInfo } from '../types/game';

interface BreakthroughCelebrationProps {
  info: BreakthroughInfo;
  heroImageUrl: string;
  onContinue: () => void;
}

const DAO_GLYPHS = [
  '道', '玄', '乾', '坤', '太', '初', '鸿', '蒙',
  '无', '极', '灵', '霄', '破', '境', '飞', '升',
  '坎', '离', '震', '巽', '艮', '兑', '敕', '令',
  '悟', '剑', '心', '罡', '元', '神', '归', '一',
];

interface OrbitRune {
  char: string;
  orbitIdx: number;
  angle: number;
  speed: number;
  rx: number;
  ry: number;
  tilt: number;
  yOffset: number;
  baseSize: number;
}

interface FloatingGlyph {
  char: string;
  x: number;
  y: number;
  vy: number;
  alpha: number;
  size: number;
  life: number;
  maxLife: number;
}

/**
 * Real-time Canvas renderer for 3D-perspective orbiting arcane Xianxia scriptures
 * (back-pass rendered BEHIND the seated hero, front-pass rendered IN FRONT of the golden shield dome!)
 */
const ArcaneScriptureCanvas: React.FC<{ layer: 'back' | 'front'; timeRef: React.MutableRefObject<number> }> = ({
  layer,
  timeRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 520;
    const H = 310;
    canvas.width = W;
    canvas.height = H;

    // 3 tilted 3D-like elliptical rings of ancient Daoist scripture around the meditating cultivator
    const orbitsConfig = [
      { count: 14, rx: 165, ry: 44, tilt: -0.22, yOffset: 10, speed: 0.55, size: 17 },
      { count: 12, rx: 145, ry: 40, tilt: 0.24, yOffset: -10, speed: -0.68, size: 16 },
      { count: 16, rx: 192, ry: 52, tilt: 0.03, yOffset: 38, speed: 0.42, size: 15 },
    ];

    const runes: OrbitRune[] = [];
    orbitsConfig.forEach((cfg, oIdx) => {
      for (let i = 0; i < cfg.count; i++) {
        runes.push({
          char: DAO_GLYPHS[(oIdx * 11 + i) % DAO_GLYPHS.length],
          orbitIdx: oIdx,
          angle: (i / cfg.count) * Math.PI * 2,
          speed: cfg.speed,
          rx: cfg.rx,
          ry: cfg.ry,
          tilt: cfg.tilt,
          yOffset: cfg.yOffset,
          baseSize: cfg.size,
        });
      }
    });

    const risingGlyphs: FloatingGlyph[] = [];
    let raf = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (layer === 'back') {
        timeRef.current += dt;
      }
      const t = timeRef.current;

      ctx.clearRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H / 2 + 6;

      // Subtle glowing elliptical track lines on back layer
      if (layer === 'back') {
        orbitsConfig.forEach((cfg) => {
          ctx.save();
          ctx.translate(cx, cy + cfg.yOffset);
          ctx.rotate(cfg.tilt);
          ctx.beginPath();
          ctx.ellipse(0, 0, cfg.rx, cfg.ry, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.22)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([6, 8]);
          ctx.stroke();
          ctx.restore();
        });
      }

      // Render orbiting Daoist characters split cleanly by depth (sin(a) < 0 => behind, >= 0 => in front!)
      for (const r of runes) {
        const a = r.angle + t * r.speed;
        const depth = Math.sin(a); // -1 (far back) .. +1 (near front)
        const isFront = depth >= 0;
        if ((layer === 'front') !== isFront) continue;

        const lx = Math.cos(a) * r.rx;
        const ly = Math.sin(a) * r.ry;
        const rx = lx * Math.cos(r.tilt) - ly * Math.sin(r.tilt);
        const ry = lx * Math.sin(r.tilt) + ly * Math.cos(r.tilt);

        const scale = 0.72 + (depth + 1) * 0.26;
        const alpha = isFront ? 0.65 + depth * 0.35 : 0.24 + (depth + 1) * 0.25;
        const px = cx + rx;
        const py = cy + r.yOffset + ry;

        ctx.save();
        ctx.translate(px, py);
        ctx.font = `900 ${Math.round(r.baseSize * scale)}px "Ma Shan Zheng", "Noto Serif SC", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = alpha;
        ctx.shadowColor = isFront ? '#fbbf24' : '#f59e0b';
        ctx.shadowBlur = isFront ? 16 : 8;
        ctx.fillStyle = isFront ? '#fef9c3' : '#fcd34d';
        ctx.fillText(r.char, 0, 0);
        ctx.restore();
      }

      // Rising ephemeral golden scripture sparks on front layer
      if (layer === 'front') {
        if (risingGlyphs.length < 10 && Math.random() < dt * 4.5) {
          risingGlyphs.push({
            char: DAO_GLYPHS[Math.floor(Math.random() * DAO_GLYPHS.length)],
            x: cx + (Math.random() - 0.5) * 320,
            y: H - 20,
            vy: -(24 + Math.random() * 32),
            alpha: 0.8,
            size: 13 + Math.random() * 7,
            life: 0,
            maxLife: 2.6 + Math.random() * 1.4,
          });
        }
        for (let i = risingGlyphs.length - 1; i >= 0; i--) {
          const g = risingGlyphs[i];
          g.life += dt;
          if (g.life >= g.maxLife) {
            risingGlyphs.splice(i, 1);
            continue;
          }
          g.y += g.vy * dt;
          const fade = Math.sin((g.life / g.maxLife) * Math.PI);
          ctx.save();
          ctx.font = `700 ${Math.round(g.size)}px "Ma Shan Zheng", "Noto Serif SC", serif`;
          ctx.textAlign = 'center';
          ctx.globalAlpha = fade * 0.72;
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#fde047';
          ctx.fillText(g.char, g.x, g.y);
          ctx.restore();
        }
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [layer, timeRef]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
};

export const BreakthroughCelebration: React.FC<BreakthroughCelebrationProps> = ({
  info,
  heroImageUrl,
  onContinue,
}) => {
  const [hpVal, setHpVal] = useState(info.oldMaxHp);
  const [atkVal, setAtkVal] = useState(info.oldAttack);
  const [expPct, setExpPct] = useState(8);
  const sharedTimeRef = useRef<number>(0);

  useEffect(() => {
    soundEngine.playBreakthrough();
    const start = performance.now();
    const dur = 1350;
    let raf = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setHpVal(Math.round(info.oldMaxHp + (info.newMaxHp - info.oldMaxHp) * eased));
      setAtkVal(Math.round(info.oldAttack + (info.newAttack - info.oldAttack) * eased));
      setExpPct(Math.round(8 + 92 * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [info]);

  const isMajorAscend = info.oldRealmName !== info.newRealmName;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#040610]/94 backdrop-blur-lg p-3 md:p-5 overflow-y-auto">
      {/* Overhead Golden Heavenly Pillar & Celestial Formation */}
      <div className="fixed inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
        <div
          className="w-[520px] h-[120vh] anim-ascension-beam blur-2xl"
          style={{
            background:
              'linear-gradient(180deg, rgba(253,224,71,0.58) 0%, rgba(245,158,11,0.28) 45%, rgba(192,132,252,0.12) 100%)',
          }}
        />
        <svg
          viewBox="0 0 380 380"
          className="absolute w-[560px] h-[560px] opacity-40 anim-spin-slow"
        >
          <circle
            cx="190"
            cy="190"
            r="166"
            fill="none"
            stroke="#fde047"
            strokeWidth="2.4"
            strokeDasharray="16 10"
          />
          <circle
            cx="190"
            cy="190"
            r="132"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="1.6"
            strokeDasharray="8 10"
          />
          <polygon
            points="190,22 232,144 356,190 232,236 190,358 148,236 24,190 148,144"
            fill="none"
            stroke="#fef08a"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      {/* Main Ascension Sanctuary Card */}
      <div className="relative z-10 w-full max-w-2xl rounded-3xl border-2 border-amber-300/80 bg-gradient-to-b from-amber-950/35 via-slate-950/95 to-slate-950 p-5 md:p-7 text-center shadow-[0_0_90px_rgba(251,191,36,0.42)] anim-victory-pop space-y-4 my-auto">
        <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 text-xs font-extrabold tracking-widest">
          <Crown className="w-4 h-4 text-amber-300" />
          {isMajorAscend ? '九霄雷劫已过 · 金光护体破境飞升！' : '天雷淬体圆满 · 盘膝悟道修为暴涨！'}
        </div>

        <h2 className="font-calligraphy text-5xl md:text-6xl text-transparent bg-clip-text bg-gradient-to-r from-amber-100 via-yellow-300 to-amber-400 drop-shadow-[0_4px_20px_rgba(251,191,36,0.65)]">
          {isMajorAscend ? '破境飞升' : '金光悟道'}
        </h2>

        {/* ============================================================
            CENTERPIECE: 金光护体 · 盘膝而坐 · 周身玄奥文字流转不息
           ============================================================ */}
        <div className="relative w-full max-w-[520px] h-[275px] md:h-[300px] mx-auto flex items-center justify-center overflow-visible">
          {/* 1. BACK ORBITING DAOIST SCRIPTURES (passes behind seated cultivator!) */}
          <ArcaneScriptureCanvas layer="back" timeRef={sharedTimeRef} />

          {/* 2. RADIANT GOLDEN PROTECTIVE AURA & BEHIND-HEAD HALO */}
          <div className="relative z-10 flex flex-col items-center justify-center anim-idle-left">
            {/* Golden Sacred Halo behind head (仙光轮) */}
            <svg
              viewBox="0 0 220 220"
              className="absolute -top-6 w-44 h-44 pointer-events-none opacity-85"
              style={{ filter: 'drop-shadow(0 0 14px rgba(253,224,71,0.9))' }}
            >
              <g className="origin-center anim-spin-slow">
                <circle
                  cx="110"
                  cy="110"
                  r="74"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="2.4"
                  strokeDasharray="10 6"
                />
                <circle
                  cx="110"
                  cy="110"
                  r="58"
                  fill="none"
                  stroke="#fef08a"
                  strokeWidth="1.5"
                />
              </g>
              <g className="origin-center anim-spin-reverse">
                <polygon
                  points="110,36 126,88 180,110 126,132 110,184 94,132 40,110 94,88"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="1.4"
                  opacity="0.8"
                />
              </g>
            </svg>

            {/* Golden Protective Bell / Body-Shield Dome (金光护体罩) */}
            <div
              className="absolute -inset-x-14 -top-7 -bottom-4 rounded-[50%_50%_46%_46%] border-2 border-amber-300/85 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 42%, rgba(254,240,138,0.20) 0%, rgba(251,191,36,0.12) 56%, rgba(245,158,11,0.34) 100%)',
                boxShadow:
                  '0 0 46px rgba(251,191,36,0.58), inset 0 0 34px rgba(254,249,195,0.48)',
              }}
            >
              {/* Inner secondary golden energy rim */}
              <div
                className="absolute inset-2 rounded-[50%_50%_46%_46%] border border-amber-100/45 animate-pulse"
                style={{
                  boxShadow: 'inset 0 12px 24px rgba(254,249,195,0.25)',
                }}
              />
            </div>

            {/* Hero Upper Portrait seamlessly transitioning into Lotus-Seated Golden Meditation Posture */}
            <div className="relative z-10 flex flex-col items-center">
              <div
                className="relative w-40 h-32 md:w-44 md:h-36 overflow-hidden flex items-start justify-center"
                style={{
                  maskImage:
                    'radial-gradient(ellipse 58% 68% at 50% 42%, black 52%, transparent 94%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 58% 68% at 50% 42%, black 52%, transparent 94%)',
                }}
              >
                <img
                  src={heroImageUrl}
                  alt="盘膝悟道修士"
                  className="w-40 md:w-44 h-auto object-cover object-top"
                  style={{
                    filter:
                      'brightness(1.12) saturate(1.06) drop-shadow(0 0 16px rgba(253,224,71,0.92))',
                  }}
                />
              </div>

              {/* Cross-Legged Seated Robe + Sleeves & Mudra + Nine-Petal Golden Lotus Throne (盘膝而坐金莲座) */}
              <svg
                viewBox="0 0 280 126"
                className="-mt-11 w-60 md:w-68 h-auto relative z-20 overflow-visible"
                style={{ filter: 'drop-shadow(0 0 16px rgba(251,191,36,0.88))' }}
              >
                <defs>
                  <radialGradient id="waistMistGrad" cx="50%" cy="35%" r="55%">
                    <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.92" />
                    <stop offset="55%" stopColor="#fbbf24" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="lotusRobeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.96" />
                    <stop offset="45%" stopColor="#fbbf24" stopOpacity="0.96" />
                    <stop offset="100%" stopColor="#b45309" stopOpacity="0.96" />
                  </linearGradient>
                  <linearGradient id="lotusSleeveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.92" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.92" />
                  </linearGradient>
                  <linearGradient id="lotusPetalGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#fef9c3" />
                    <stop offset="52%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                </defs>

                {/* Soft luminous golden mist seamlessly blending torso into seated posture */}
                <ellipse cx="140" cy="24" rx="68" ry="22" fill="url(#waistMistGrad)" />

                {/* Flowing golden celestial sash & sleeves converging gently toward Dantian */}
                <path
                  d="M94,16 Q72,34 62,56 Q88,64 114,50 Q106,34 114,20 Z"
                  fill="url(#lotusSleeveGrad)"
                  stroke="#fef9c3"
                  strokeWidth="1.5"
                />
                <path
                  d="M186,16 Q208,34 218,56 Q192,64 166,50 Q174,34 166,20 Z"
                  fill="url(#lotusSleeveGrad)"
                  stroke="#fef9c3"
                  strokeWidth="1.5"
                />

                {/* Cross-legged folded knees (双盘膝) draped in flowing immortal robe */}
                {/* Left folded knee */}
                <path
                  d="M140,44 Q98,42 64,54 Q46,62 56,74 Q74,84 128,78 Q140,76 144,64 Z"
                  fill="url(#lotusRobeGrad)"
                  stroke="#fef9c3"
                  strokeWidth="1.8"
                />
                {/* Right folded knee */}
                <path
                  d="M140,44 Q182,42 216,54 Q234,62 224,74 Q206,84 152,78 Q140,76 136,64 Z"
                  fill="url(#lotusRobeGrad)"
                  stroke="#fef9c3"
                  strokeWidth="1.8"
                />
                {/* Crossed lotus inner fold & resting feet contours */}
                <path
                  d="M72,66 Q106,54 140,66 Q174,54 208,66"
                  fill="none"
                  stroke="#fffbeb"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity="0.92"
                />
                <path
                  d="M94,74 Q140,66 186,74"
                  fill="none"
                  stroke="#fef08a"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  opacity="0.82"
                />

                {/* Golden waist sash ribbon */}
                <path
                  d="M104,26 Q140,36 176,26"
                  fill="none"
                  stroke="#fef9c3"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  opacity="0.95"
                />

                {/* Hands joined in Dantian Zen Meditation Mudra (双手合掌结定印于丹田) */}
                <path
                  d="M114,48 Q127,42 140,48 Q153,42 166,48 Q154,58 140,56 Q126,58 114,48 Z"
                  fill="#fef3c7"
                  stroke="#d97706"
                  strokeWidth="1.6"
                />
                {/* Primordial Golden Core glowing above meditation palms (金丹灵珠) */}
                <circle cx="140" cy="40" r="9.5" fill="#ffffff" opacity="0.92" className="animate-pulse" />
                <circle cx="140" cy="40" r="15" fill="none" stroke="#fde047" strokeWidth="1.8" className="animate-ping" />

                {/* Nine-Petal Golden Lotus Throne beneath cross-legged knees (九品金莲座) */}
                <g transform="translate(0, 14)">
                  {/* Outer back lotus petals */}
                  <path d="M24,68 Q62,42 100,70 Q62,84 24,68 Z" fill="url(#lotusPetalGrad)" opacity="0.82" stroke="#fef9c3" strokeWidth="1.2" />
                  <path d="M256,68 Q218,42 180,70 Q218,84 256,68 Z" fill="url(#lotusPetalGrad)" opacity="0.82" stroke="#fef9c3" strokeWidth="1.2" />
                  {/* Mid lotus petals */}
                  <path d="M48,78 Q92,48 130,80 Q90,98 48,78 Z" fill="url(#lotusPetalGrad)" stroke="#fef9c3" strokeWidth="1.4" />
                  <path d="M232,78 Q188,48 150,80 Q190,98 232,78 Z" fill="url(#lotusPetalGrad)" stroke="#fef9c3" strokeWidth="1.4" />
                  {/* Center sovereign golden petal */}
                  <path d="M98,80 Q140,48 182,80 Q140,108 98,80 Z" fill="#fef9c3" stroke="#f59e0b" strokeWidth="1.8" />
                  {/* Radiant sacred lotus base halo */}
                  <ellipse cx="140" cy="94" rx="102" ry="13" fill="none" stroke="#fde047" strokeWidth="2.2" strokeDasharray="10 6" opacity="0.88" />
                </g>
              </svg>
            </div>
          </div>

          {/* 3. FRONT ORBITING DAOIST SCRIPTURES (sweeps IN FRONT of the golden shield!) */}
          <div className="absolute inset-0 z-30 pointer-events-none">
            <ArcaneScriptureCanvas layer="front" timeRef={sharedTimeRef} />
          </div>
        </div>

        {/* Realm Transformation Badge */}
        <div className="flex items-center justify-center gap-3">
          <span
            className={`px-3.5 py-1.5 rounded-full text-sm font-extrabold bg-gradient-to-r ${info.oldRealmGradient} text-slate-950 opacity-75`}
          >
            {info.oldRealmName}
          </span>
          <ArrowRight className="w-5 h-5 text-amber-300 animate-pulse" />
          <span
            className={`px-4 py-1.5 rounded-full text-base font-black bg-gradient-to-r ${info.newRealmGradient} text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.7)] scale-105`}
          >
            {info.newRealmName}
          </span>
        </div>

        {/* Animated Cultivation Surge & Stat Count-Up */}
        <div className="space-y-1.5 text-left bg-slate-900/90 border border-amber-400/35 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-amber-200 flex items-center gap-1">
              <Zap className="w-4 h-4 text-amber-300" /> 灵脉贯通 · 玄文护体 · 修为暴涨
            </span>
            <span className="text-cyan-300 font-mono">+{info.expGained} 修为</span>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-950 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 transition-all duration-150 shadow-[0_0_12px_rgba(253,224,71,0.8)]"
              style={{ width: `${expPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-3">
            <div className="rounded-xl bg-slate-950/90 border border-white/10 p-2.5 text-center">
              <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                <Shield className="w-3.5 h-3.5 text-emerald-400" /> 气血上限
              </div>
              <div className="font-mono font-black text-lg text-emerald-300 mt-0.5">
                {hpVal}
                {info.newMaxHp > info.oldMaxHp && (
                  <span className="text-xs ml-1 text-emerald-200">
                    +{info.newMaxHp - info.oldMaxHp}↑
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/90 border border-white/10 p-2.5 text-center">
              <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                <Swords className="w-3.5 h-3.5 text-cyan-400" /> 基础攻击
              </div>
              <div className="font-mono font-black text-lg text-cyan-300 mt-0.5">
                {atkVal}
                {info.newAttack > info.oldAttack && (
                  <span className="text-xs ml-1 text-cyan-200">
                    +{info.newAttack - info.oldAttack}↑
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/90 border border-white/10 p-2.5 text-center">
              <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                <Coins className="w-3.5 h-3.5 text-amber-400" /> 天劫赏赐
              </div>
              <div className="font-mono font-black text-lg text-amber-300 mt-0.5">
                +{info.bonusStones}
              </div>
            </div>
          </div>

          {info.unlockNote && (
            <div className="mt-2 pt-2 border-t border-white/10 text-center text-xs text-amber-200 flex items-center justify-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              新境界解锁：{info.unlockNote}
            </div>
          )}
        </div>

        <button
          onClick={onContinue}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 hover:brightness-110 text-slate-950 font-black text-base shadow-[0_10px_30px_rgba(251,191,36,0.45)] transition cursor-pointer"
        >
          稳固境界 · 查看详细战报
        </button>
      </div>
    </div>
  );
};
