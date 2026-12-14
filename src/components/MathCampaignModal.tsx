import React, { useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Flag,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { getMathCampaignBoss } from '../data/bosses';
import {
  getMathClearedCount,
  getMathUnlockedGlobalStage,
  globalMathToGradeStage,
  gradeStageToGlobalMath,
  MATH_STAGES_PER_GRADE,
  MATH_TOTAL_STAGES,
} from '../data/stageProgress';
import { MATH_GRADES } from '../engines/mathQuestionEngine';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';
import type { CampaignStageConfig, MathGradeId } from '../types/game';
import { QuestionPreferenceBar } from './QuestionPreferenceBar';

interface MathCampaignModalProps {
  onStartStage: (gradeId: MathGradeId, config: CampaignStageConfig) => void;
  onStartTribulation: () => void;
  onClose: () => void;
}

export const MathCampaignModal: React.FC<MathCampaignModalProps> = ({
  onStartStage,
  onStartTribulation,
  onClose,
}) => {
  const {
    mathCampaign,
    tribulationBySubject,
    setSelectedMathGrade,
    resetMathCheckpoint,
    canAttemptTribulation,
  } = useGameStore(
    useShallow((s) => ({
      mathCampaign: s.mathCampaign,
      tribulationBySubject: s.tribulationBySubject,
      setSelectedMathGrade: s.setSelectedMathGrade,
      resetMathCheckpoint: s.resetMathCheckpoint,
      canAttemptTribulation: s.canAttemptTribulation,
    }))
  );

  const unlockedGlobal = getMathUnlockedGlobalStage(mathCampaign);
  const totalCleared = getMathClearedCount(mathCampaign);
  const frontierInfo = globalMathToGradeStage(unlockedGlobal);
  const [activeGrade, setActiveGrade] = useState<MathGradeId>(frontierInfo.gradeId);

  const mathTrib = tribulationBySubject?.math;
  const pendingTribStage = mathTrib?.pendingStage ?? null;
  const canTribNow = canAttemptTribulation('math');

  const gradeProg = mathCampaign?.[activeGrade] ?? { unlockedStage: 0, clearedStages: [] };
  const clearedSet = new Set(gradeProg.clearedStages || []);

  const currentCp =
    mathCampaign?.[frontierInfo.gradeId]?.checkpoint?.stage === frontierInfo.localStage
      ? mathCampaign[frontierInfo.gradeId].checkpoint
      : null;
  const frontierBoss = getMathCampaignBoss(frontierInfo.gradeId, frontierInfo.localStage);

  const launchStage = (
    gradeId: MathGradeId,
    localStage: number,
    retryMathQuestions?: import('../types/game').BattleQuestion[]
  ) => {
    soundEngine.playSlash(false);
    setSelectedMathGrade(gradeId);
    onStartStage(gradeId, {
      bookId: 'primary',
      unit: localStage,
      globalStage: gradeStageToGlobalMath(gradeId, localStage),
      startIndex: 0,
      maxUnits: MATH_STAGES_PER_GRADE,
      retryMathQuestions: retryMathQuestions?.length ? retryMathQuestions : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 md:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-3xl border border-amber-400/45 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-[0_0_70px_rgba(251,191,36,0.2)] overflow-hidden my-auto">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/10 bg-gradient-to-r from-amber-500/20 via-orange-600/15 to-rose-600/20 flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-calligraphy text-2xl sm:text-3xl text-amber-200 tracking-wider flex items-center gap-2">
              <Calculator className="w-6 h-6 text-amber-300 shrink-0" />
              <span>小学数学单人问道 · 顺延闯关图</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 leading-relaxed">
              第 1–30 关单轨顺延推进（每关 15 题，容错 3 题）· 首通本关后须通过「数学渡劫」方可解锁下一关！
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Shared Question Preference Selector */}
          <QuestionPreferenceBar subjectId="math" compact />

          {/* Pending Tribulation Gate Banner */}
          {pendingTribStage !== null && (
            <div className="rounded-2xl p-3.5 bg-gradient-to-r from-purple-950/90 via-fuchsia-950/80 to-amber-950/75 border border-amber-400/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-100 font-bold">
                <Zap className="w-5 h-5 text-amber-300 shrink-0 animate-pulse" />
                <span>
                  已通关数学第 {pendingTribStage} 关！需完成「小学数学 · 应劫渡劫」方可解锁第{' '}
                  {Math.min(MATH_TOTAL_STAGES, pendingTribStage + 1)} 关！
                </span>
              </div>
              <button
                type="button"
                disabled={!canTribNow}
                onClick={() => {
                  soundEngine.playSlash(true);
                  onStartTribulation();
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-fuchsia-400 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-xs sm:text-sm cursor-pointer shrink-0"
              >
                {canTribNow ? '⚡ 立即开启数学渡劫' : '⏳ 渡劫冷却中'}
              </button>
            </div>
          )}

          {/* 3 Sequential Grade Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {MATH_GRADES.map((g, idx) => {
              const startGlobal = idx * MATH_STAGES_PER_GRADE + 1;
              const endGlobal = startGlobal + MATH_STAGES_PER_GRADE - 1;
              const prog = mathCampaign?.[g.id] ?? { unlockedStage: 0, clearedStages: [] };
              const tierUnlocked = unlockedGlobal >= startGlobal;
              const active = activeGrade === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveGrade(g.id);
                  }}
                  className={`rounded-xl p-2.5 sm:p-3 border text-left transition cursor-pointer ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.18)]'
                      : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r ${g.color} text-slate-950`}
                    >
                      {g.tag}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-emerald-300">
                      {prog.clearedStages.length}/{MATH_STAGES_PER_GRADE} 关
                    </span>
                  </div>
                  <div className="font-serif-sc font-bold text-xs sm:text-sm text-white mt-1.5">
                    {g.name}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                    {!tierUnlocked && <Lock className="w-3 h-3 text-slate-500" />}
                    <span>
                      第 {startGlobal}–{endGlobal} 关{!tierUnlocked ? `（通关第${startGlobal - 1}关解锁）` : ''}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Current Frontier Quick-Launch Banner */}
          <div className="rounded-2xl p-4 bg-gradient-to-r from-amber-950/75 via-slate-900 to-rose-950/65 border border-amber-400/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="relative w-16 h-16 rounded-2xl bg-slate-950/85 border border-amber-400/45 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={frontierBoss.imageUrl}
                  alt={frontierBoss.name}
                  className="w-14 h-14 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
                />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 text-xs font-extrabold">
                    <Flag className="w-3.5 h-3.5" /> 当前进度：第 {unlockedGlobal} / {MATH_TOTAL_STAGES} 关
                  </span>
                  <span className="text-xs text-rose-200 font-bold">
                    守关邪魔：{frontierBoss.name}
                  </span>
                </div>
                {currentCp ? (
                  <div className="text-xs text-amber-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>
                      {currentCp.retryMathQuestions?.length
                        ? `待清剿错题：剩 ${currentCp.retryMathQuestions.length} 题`
                        : `已保存进度：第 ${currentCp.resumeIndex + 1} / ${currentCp.totalQuestions} 题`}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-slate-300">
                    已累计通关 {totalCleared} / {MATH_TOTAL_STAGES} 关 · 每关 15 题，容错 3 题
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {currentCp && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    resetMathCheckpoint(frontierInfo.gradeId);
                    launchStage(frontierInfo.gradeId, frontierInfo.localStage);
                  }}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> 从头重闯
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  launchStage(
                    frontierInfo.gradeId,
                    frontierInfo.localStage,
                    currentCp?.retryMathQuestions
                  )
                }
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 hover:brightness-110 text-slate-950 font-black text-sm shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {currentCp?.retryMathQuestions?.length
                  ? `清剿错题（剩 ${currentCp.retryMathQuestions.length} 题）`
                  : currentCp
                    ? `继续第 ${unlockedGlobal} 关`
                    : `开启第 ${unlockedGlobal} 关`}
              </button>
            </div>
          </div>

          {/* 10 Stages Grid for Selected Grade (Sequential Global Numbers!) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {Array.from({ length: MATH_STAGES_PER_GRADE }, (_, i) => {
              const localStage = i + 1;
              const globalNum = gradeStageToGlobalMath(activeGrade, localStage);
              const isCleared = clearedSet.has(localStage);
              const isUnlocked = globalNum <= unlockedGlobal || isCleared;
              const isCurrent = globalNum === unlockedGlobal;
              const boss = getMathCampaignBoss(activeGrade, localStage);
              return (
                <button
                  key={globalNum}
                  disabled={!isUnlocked}
                  onClick={() => launchStage(activeGrade, localStage)}
                  className={`rounded-xl p-3 border text-left transition flex flex-col justify-between gap-1.5 ${
                    !isUnlocked
                      ? 'bg-slate-950/60 border-slate-800/80 text-slate-500 opacity-55 cursor-not-allowed'
                      : isCleared
                        ? 'bg-emerald-500/12 border-emerald-400/50 hover:bg-emerald-500/20 cursor-pointer'
                        : isCurrent
                          ? 'bg-amber-500/20 border-amber-400 hover:bg-amber-500/30 cursor-pointer shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                          : 'bg-slate-900 border-slate-700 hover:border-amber-400 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-serif-sc font-bold text-sm text-white">
                      第 {globalNum} 关
                    </span>
                    {!isUnlocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                    ) : isCleared ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Swords className="w-3.5 h-3.5 text-amber-300" />
                    )}
                  </div>
                  <div className="text-[10px] text-rose-300/90 font-semibold truncate">
                    BOSS：{boss.name}
                  </div>
                  <div className="text-[10px] font-medium">
                    {!isUnlocked ? (
                      <span className="text-slate-500">通关并渡劫第 {globalNum - 1} 关解锁</span>
                    ) : isCleared ? (
                      <span className="text-emerald-300">✓ 已通关（可重刷）</span>
                    ) : (
                      <span className="text-amber-200">15 题 · 容错 3 题</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
