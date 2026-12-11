import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Coins, Crown, Sparkles, Swords, Zap } from 'lucide-react';
import { getCharacterById } from '../data/characters';
import { getSkinsForCharacter, SKINS } from '../data/skins';
import { getRealmByIndex } from '../data/realms';
import { soundEngine } from '../engines/soundEngine';
import type { BreakthroughInfo } from '../types/game';
import { TribulationAscensionCanvas } from './TribulationAscensionCanvas';

interface BreakthroughCelebrationProps {
  info: BreakthroughInfo;
  characterId: string;
  heroImageUrl?: string;
  primaryColor?: string;
  glowColor?: string;
  onContinue: () => void;
}

const BarStat: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  tone: string;
  className?: string;
}> = ({ icon, label, value, tone, className = '' }) => (
  <div className={`min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-2 py-1.5 md:px-3.5 md:py-2 ${className}`}>
    <div className="flex min-w-0 items-center gap-1 text-[10px] text-slate-400 md:text-[11px]">
      {icon}
      <span className="truncate">{label}</span>
    </div>
    <div className={`mt-0.5 whitespace-nowrap font-mono text-xs font-black md:text-sm ${tone}`}>{value}</div>
  </div>
);

export const BreakthroughCelebration: React.FC<BreakthroughCelebrationProps> = ({
  info,
  characterId,
  heroImageUrl,
  primaryColor,
  glowColor,
  onContinue,
}) => {
  // ⚠️ oldRealmName/newRealmName 是 fullName（如「元婴·三重」），小境界升重时两者也不相等，
  // 不能用字符串比较判断大小境界，必须按 majorIndex 判断。
  const stageIndex = (info.realmStep ?? 0) - 1;
  const newStage = stageIndex >= 0 ? getRealmByIndex(stageIndex) : undefined;
  const prevStage = stageIndex > 0 ? getRealmByIndex(stageIndex - 1) : undefined;
  const isMajorAscend =
    info.isMajorAscend ??
    (prevStage && newStage
      ? prevStage.majorIndex !== newStage.majorIndex
      : info.oldRealmName !== info.newRealmName);
  const majorRealmName = newStage?.majorName ?? info.newRealmName;
  const subRealmName = newStage?.subName ?? '';
  const hero = useMemo(() => getCharacterById(characterId), [characterId]);
  const fallbackSkin = useMemo(
    () => getSkinsForCharacter(characterId)[0] ?? SKINS[0],
    [characterId]
  );
  const resolvedHeroImg = heroImageUrl || fallbackSkin.imageUrl;
  const resolvedPrimary = primaryColor || fallbackSkin.palette.primary;
  const resolvedGlow = glowColor || fallbackSkin.palette.glow;

  /** false = 第一幕（天道神石符文明灭 -> 膨胀开裂迸发金光 -> 人物法天象地显圣），true = 第二幕（数据条淡入） */
  const [showDetail, setShowDetail] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(5);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const stonesValueRef = useRef<HTMLSpanElement | null>(null);

  // 破境后不再进战报：数据条停留几秒自动回主页
  const continueRef = useRef(onContinue);
  continueRef.current = onContinue;

  useEffect(() => {
    if (!showDetail) return;
    setSecondsLeft(5);
    const tick = window.setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    const done = window.setTimeout(() => continueRef.current(), 5200);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(done);
    };
  }, [showDetail]);

  // 第一幕：2.55 秒演完天道神石明灭开裂迸发金光 + 背景人物法天象地显圣，再淡入底部数据条
  useEffect(() => {
    soundEngine.playBreakthrough();
    const timer = window.setTimeout(() => setShowDetail(true), 2550);
    return () => window.clearTimeout(timer);
  }, [resolvedHeroImg]);

  // 第二幕：数据条出现后再跑数字（直接更新 DOM ref，0 次 React 重渲染）
  useEffect(() => {
    if (!showDetail) return;
    const start = performance.now();
    const dur = 1100;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${Math.round(8 + 92 * eased)}%`;
      }
      if (stonesValueRef.current) {
        stonesValueRef.current.textContent = `+${Math.round(info.bonusStones * eased)} 灵石`;
      }
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [showDetail, info.bonusStones]);

  // 键盘：空格/回车推进，Esc 直接收尾
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onContinue();
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!showDetail) setShowDetail(true);
        else onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showDetail, onContinue]);

  return (
    <div
      className="fixed inset-0 z-[60] select-none overflow-hidden bg-[#05070f]"
      onClick={() => {
        if (!showDetail) setShowDetail(true);
        else onContinue();
      }}
    >
      {/* ===== 1. 全屏 WebGL 动态演出：天道神石明灭开裂迸发金光 + 人物法天象地 ===== */}
      <TribulationAscensionCanvas
        heroImageUrl={resolvedHeroImg}
        primaryColor={resolvedPrimary}
        glowColor={resolvedGlow}
        fastForward={showDetail}
        className="absolute inset-0 h-full w-full"
      />

      {/* ===== 2. 光学层：左侧文案压暗 + 底部数据条压暗 + 缓慢呼吸的金光 ===== */}
      <div className="pointer-events-none absolute inset-0">
        {/* 横屏：左侧压暗保证字可读 */}
        <div
          className="absolute inset-0 hidden md:block"
          style={{
            background:
              'linear-gradient(90deg, rgba(3,6,17,0.9) 0%, rgba(3,6,17,0.62) 24%, rgba(3,6,17,0.14) 52%, rgba(3,6,17,0) 76%)',
          }}
        />
        {/* 竖屏：从中段就开始压暗，让境界名压在人身下段也能读清 */}
        <div
          className="absolute inset-0 md:hidden"
          style={{
            background:
              'linear-gradient(0deg, rgba(3,6,17,0.96) 0%, rgba(3,6,17,0.9) 22%, rgba(3,6,17,0.55) 42%, rgba(3,6,17,0.14) 62%, rgba(3,6,17,0) 80%)',
          }}
        />
        {/* 全局上下压边，避免边缘发飘 */}
        <div className="absolute inset-x-0 top-0 h-[22vh] bg-gradient-to-b from-slate-950/70 to-transparent" />
        <div className="absolute inset-0 bt-glow bg-[radial-gradient(ellipse_at_68%_42%,rgba(251,191,36,0.16),transparent_58%)]" />
        <div className="absolute inset-0 shadow-[inset_0_0_160px_40px_rgba(2,6,23,0.78)]" />
      </div>

      {/* ===== 3. 右上角：跳过（小境界刷得勤，必须能一键跳过） ===== */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onContinue();
        }}
        className="absolute right-4 top-4 z-30 rounded-full border border-white/15 bg-slate-950/45 px-3.5 py-1.5 text-[11px] font-bold tracking-widest text-slate-300 backdrop-blur-md transition hover:border-amber-300/40 hover:text-amber-200 md:right-7 md:top-6 md:text-xs cursor-pointer"
      >
        跳过
      </button>

      {/* ===== 4. 第一幕文案：境界名立骨 ===== */}
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-end px-[7vw] pb-[28vh] md:justify-center md:px-[6.5vw] md:pb-0">
        {/* 竖屏：标题区再加一层柔光压暗，避免金字压在亮袍上糊掉 */}
        <div className="absolute inset-x-0 bottom-0 h-[52vh] bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent md:hidden" />

        <div className="bt-rise relative flex items-center gap-3" style={{ animationDelay: '1250ms' }}>
          <span className="h-px w-9 bg-amber-300/70" />
          <span className="text-[10px] font-bold tracking-[0.42em] text-amber-200/90 md:text-xs">
            {isMajorAscend ? '神石崩裂 · 法天象地' : `神石开悟 · 法天象地${subRealmName ? ` · ${subRealmName}` : ''}`}
          </span>
        </div>

        <h2
          className="bt-rise relative mt-3 bg-gradient-to-b from-amber-50 via-yellow-200 to-amber-500 bg-clip-text font-calligraphy text-[15vw] leading-[0.9] text-transparent drop-shadow-[0_12px_45px_rgba(251,191,36,0.32)] md:mt-5 md:text-[8vw]"
          style={{ animationDelay: '1420ms' }}
        >
          {majorRealmName}
        </h2>

        <div className="bt-rise relative mt-4 flex items-center gap-3 md:mt-5 md:gap-4" style={{ animationDelay: '1620ms' }}>
          <span className="text-xl font-black tracking-wide text-slate-100 md:text-3xl">{hero?.name}</span>
          <span className="h-4 w-px bg-white/25" />
          <span className="text-[11px] text-amber-100/85 md:text-sm">
            {info.newRealmTitle ? `道号 · ${info.newRealmTitle}` : hero?.title}
          </span>
        </div>

        {!showDetail && (
          <div className="bt-rise relative mt-9 text-[10px] tracking-[0.4em] text-amber-200/70 md:text-[11px]" style={{ animationDelay: '350ms' }}>
            天道神石启封 · 渡劫破境中
          </div>
        )}
      </div>

      {/* ===== 5. 第二幕：底部半透明数据条 ===== */}
      <div
        className={`absolute inset-x-0 bottom-0 z-30 transition-all duration-700 ease-out ${
          showDetail ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'
        }`}
      >
        <div className="mx-auto w-full max-w-[1680px] px-3 pb-3 md:px-[3vw] md:pb-[2.2vh]">
          <div className="rounded-2xl border border-amber-200/25 bg-slate-950/60 px-3.5 py-3 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl md:rounded-[26px] md:px-6 md:py-4">
            <div className="flex flex-col gap-2.5 md:grid md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center md:gap-6">
              {/* 境界跃迁 + 进度 */}
              <div className="min-w-0">
                <div className="hidden items-center gap-2.5 md:flex">
                  {isMajorAscend && (
                    <>
                      <span
                        className={`rounded-full bg-gradient-to-r ${info.oldRealmGradient} px-2.5 py-1 text-[11px] font-bold text-slate-950 opacity-80 md:text-xs`}
                      >
                        {info.oldRealmName}
                      </span>
                      <ArrowRight className="h-4 w-4 text-amber-300" />
                    </>
                  )}
                  <span
                    className={`rounded-full bg-gradient-to-r ${info.newRealmGradient} px-3 py-1 text-xs font-black text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.55)] md:text-sm`}
                  >
                    {majorRealmName}
                  </span>
                  {!isMajorAscend && subRealmName && (
                    <span className="rounded-full border border-amber-200/30 px-2.5 py-0.5 text-[11px] font-bold text-amber-100/90 md:text-xs">
                      {subRealmName}
                    </span>
                  )}
                  <span className="ml-1 hidden text-xs font-bold text-amber-200/80 md:inline">
                    {isMajorAscend ? '大境界突破' : '小境界精进'}
                  </span>
                </div>

                <div className="mt-2 flex min-w-0 items-center gap-2.5">
                  <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full border border-white/10 bg-slate-900/90 md:max-w-[280px]">
                    <div
                      ref={progressBarRef}
                      className="h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 shadow-[0_0_12px_rgba(253,224,71,0.8)]"
                      style={{ width: '8%' }}
                    />
                  </div>
                  <span className="whitespace-nowrap font-mono text-[11px] text-purple-200/90 md:text-xs">
                    第 {info.realmStep ?? 1} / {info.totalRealmSteps ?? 71} 重
                  </span>
                </div>
              </div>

              {/* 三项数据（手机端只留两项，重数已在进度行里） */}
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-2.5">
                <BarStat
                  icon={<Swords className="h-3.5 w-3.5 text-cyan-400" />}
                  label="应劫全对"
                  value={`${info.tribulationQuestionsCleared ?? 20} 题`}
                  tone="text-cyan-300"
                />
                <BarStat
                  icon={<Coins className="h-3.5 w-3.5 text-amber-400" />}
                  label="破境赏赐"
                  value={<span ref={stonesValueRef}>+0 灵石</span>}
                  tone="text-amber-300"
                />
                <BarStat
                  className="hidden md:block"
                  icon={<Crown className="h-3.5 w-3.5 text-purple-400" />}
                  label="修行总重数"
                  value={`${info.realmStep ?? 1}/${info.totalRealmSteps ?? 71}`}
                  tone="text-purple-200"
                />
              </div>

              {/* 返回提示：不再进战报，几秒后自动回主页 */}
              <div className="hidden flex-col items-end gap-0.5 md:flex">
                <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-bold text-amber-200/90">
                  {secondsLeft}s 后返回主页
                  <ArrowRight className="h-3.5 w-3.5 text-amber-300" />
                </span>
                <span className="text-[10px] text-slate-400">点击任意处立即返回</span>
              </div>
              <div className="text-center text-[10px] text-slate-400 md:hidden">
                {secondsLeft}s 后返回主页 · 点击立即返回
              </div>
            </div>

            {info.unlockNote && (
              <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/10 pt-2.5 text-[11px] text-amber-200/90 md:text-xs">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="truncate">新境界感悟：{info.unlockNote}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 顶部中央的破境印记 */}
      <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 md:top-6">
        <div className="flex items-center gap-2 rounded-full border border-amber-200/25 bg-slate-950/35 px-3.5 py-1 backdrop-blur-md">
          <Zap className="h-3.5 w-3.5 text-amber-300" />
          <span className="text-[10px] font-bold tracking-[0.35em] text-amber-100/85 md:text-[11px]">应劫而升</span>
        </div>
      </div>
    </div>
  );
};
