import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Filter,
  Flag,
  Flame,
  Layers,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { getEnglishCampaignBoss } from '../data/bosses';
import { getRetreatBookMeta, RETREAT_BOOKS } from '../data/vocab';
import { soundEngine } from '../engines/soundEngine';
import { loadVocabManifest } from '../engines/vocabLoader';
import { RETREAT_PASS_ACCURACY, useGameStore } from '../store/useGameStore';
import type {
  RetreatBookId,
  RetreatScopeMode,
  RetreatStageConfig,
  VocabManifest,
} from '../types/game';
import { QuestionPreferenceBar } from './QuestionPreferenceBar';

interface RetreatHallModalProps {
  initialBook?: RetreatBookId;
  initialScope?: RetreatScopeMode;
  onStartRetreat: (config: RetreatStageConfig) => void;
  onClose: () => void;
}

export const RetreatHallModal: React.FC<RetreatHallModalProps> = ({
  initialBook = 'cet4',
  initialScope = 'delta',
  onStartRetreat,
  onClose,
}) => {
  const { retreatProgress, resetRetreatCheckpoint } = useGameStore(
    useShallow((s) => ({
      retreatProgress: s.retreatProgress,
      resetRetreatCheckpoint: s.resetRetreatCheckpoint,
    }))
  );

  const [activeBook, setActiveBook] = useState<RetreatBookId>(initialBook);
  const [activeScope, setActiveScope] = useState<RetreatScopeMode>(initialScope);
  const [manifest, setManifest] = useState<VocabManifest | null>(null);

  useEffect(() => {
    loadVocabManifest().then((m) => {
      if (m) setManifest(m);
    });
  }, []);

  const meta = getRetreatBookMeta(activeBook);
  const manifestBook = manifest?.books?.[activeBook];
  const fullCount = manifestBook?.count ?? meta.defaultUnits * 50;
  const fullUnits = manifestBook?.units ?? meta.defaultUnits;
  const deltaCount = manifestBook?.deltaCount ?? meta.defaultDeltaUnits * 50;
  const deltaUnits = manifestBook?.deltaUnits ?? meta.defaultDeltaUnits;
  const excludedCount = Math.max(0, fullCount - deltaCount);

  const maxUnits = activeScope === 'delta' ? deltaUnits : fullUnits;
  const totalWords = activeScope === 'delta' ? deltaCount : fullCount;

  const bookProg = retreatProgress?.[activeBook] ?? {
    full: { unlockedUnit: 1, clearedUnits: [], checkpoints: {} },
    delta: { unlockedUnit: 1, clearedUnits: [], checkpoints: {} },
    medalUnlockedAt: null,
  };
  const scopeProg = bookProg[activeScope] ?? {
    unlockedUnit: 1,
    clearedUnits: [],
    checkpoints: {},
  };

  const currentStage = Math.min(maxUnits, Math.max(1, scopeProg.unlockedUnit || 1));
  const currentCheckpoint = scopeProg.checkpoints?.[currentStage];
  const clearedSet = new Set(scopeProg.clearedUnits || []);
  const currentBoss = getEnglishCampaignBoss(activeBook, currentStage, maxUnits);
  const isMedalUnlocked = Boolean(bookProg.medalUnlockedAt);

  const unlockedMedalsCount = RETREAT_BOOKS.filter(
    (b) => Boolean(retreatProgress?.[b.id]?.medalUnlockedAt)
  ).length;

  const launchLayer = (unit: number, startIndex: number) => {
    soundEngine.playSlash(true);
    onStartRetreat({
      bookId: activeBook,
      scope: activeScope,
      unit,
      startIndex,
      maxUnits,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 backdrop-blur-md p-3 md:p-6 overflow-y-auto">
      <div className="w-full max-w-5xl rounded-3xl border border-amber-400/45 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-[0_0_80px_rgba(251,191,36,0.2)] overflow-hidden my-auto">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/10 bg-gradient-to-r from-amber-500/20 via-purple-600/15 to-cyan-600/20 flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-calligraphy text-2xl sm:text-3xl text-amber-200 tracking-wider flex items-center gap-2">
                <Flame className="w-6 h-6 text-amber-300 shrink-0" />
                <span>副本闯关 · 高阶词道秘境</span>
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 text-xs font-extrabold">
                已领悟勋章 {unlockedMedalsCount} / {RETREAT_BOOKS.length}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-300 mt-1 leading-relaxed">
              每 50 词为一副本层（支持中途存断点）· 正确率 ≥ {RETREAT_PASS_ACCURACY}% 即副本通关获大量灵石 ·
              任一模式整卷通关赠大成灵石与天机签（不影响主线闯关进度）
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer shrink-0"
            title="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Shared Question Preference Selector */}
          <QuestionPreferenceBar subjectId="english" compact />

          {/* 5 Retreat Secret Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {RETREAT_BOOKS.map((book) => {
              const prog = retreatProgress?.[book.id];
              const medalGot = Boolean(prog?.medalUnlockedAt);
              const active = activeBook === book.id;
              const uFull = manifest?.books?.[book.id]?.units ?? book.defaultUnits;
              const uDelta = manifest?.books?.[book.id]?.deltaUnits ?? book.defaultDeltaUnits;
              const clearedFull = prog?.full?.clearedUnits?.length ?? 0;
              const clearedDelta = prog?.delta?.clearedUnits?.length ?? 0;
              return (
                <button
                  key={book.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveBook(book.id);
                  }}
                  className={`rounded-xl p-2.5 border text-left transition cursor-pointer relative overflow-hidden ${
                    active
                      ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.2)]'
                      : 'bg-slate-900/85 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r ${book.color} text-slate-950`}
                    >
                      {book.tag}
                    </span>
                    {medalGot ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-amber-300">
                        <Award className="w-3 h-3" /> 已领悟
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-400">
                        {activeScope === 'delta'
                          ? `${clearedDelta}/${uDelta}`
                          : `${clearedFull}/${uFull}`}
                      </span>
                    )}
                  </div>
                  <div className="font-serif-sc font-bold text-xs sm:text-sm text-white mt-1.5 truncate">
                    {book.medalTitle}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                    净增 {uDelta} 关 · 全量 {uFull} 关
                  </div>
                </button>
              );
            })}
          </div>

          {/* Scope Toggle (仅新增 vs 全量) + Medal Reward Info */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Scope Switcher */}
            <div className="lg:col-span-7 rounded-2xl p-3.5 bg-slate-900/90 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-cyan-400" />
                  选择本次副本词池模式（按 COCA 词频由高频到低频）
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveScope('delta');
                  }}
                  className={`rounded-xl p-2.5 border text-left transition cursor-pointer ${
                    activeScope === 'delta'
                      ? 'bg-cyan-500/20 border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.18)]'
                      : 'bg-slate-950/75 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-cyan-200 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> 仅刷新增词汇
                    </span>
                    <span className="text-[11px] font-mono text-cyan-300 font-bold">
                      {deltaCount} 词 · {deltaUnits} 关
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                    {meta.deltaDesc}（已剔除 {excludedCount} 个重合词，直攻净增难点）
                  </p>
                </button>

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveScope('full');
                  }}
                  className={`rounded-xl p-2.5 border text-left transition cursor-pointer ${
                    activeScope === 'full'
                      ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.18)]'
                      : 'bg-slate-950/75 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-amber-200 flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5" /> 全量考纲副本
                    </span>
                    <span className="text-[11px] font-mono text-amber-300 font-bold">
                      {fullCount} 词 · {fullUnits} 关
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                    完整覆盖【{meta.name}】全部核心大纲词汇，适合系统刷透不留死角
                  </p>
                </button>
              </div>
            </div>

            {/* Enlightenment Medal Preview */}
            <div
              className={`lg:col-span-5 rounded-2xl p-3.5 border flex flex-col justify-between ${
                isMedalUnlocked
                  ? 'bg-gradient-to-br from-amber-500/18 via-slate-900 to-purple-950/40 border-amber-400/60'
                  : 'bg-slate-900/90 border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    整卷副本通关 · 专属领悟勋章
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-black bg-gradient-to-r ${meta.medalGradient} text-slate-950 shadow`}
                    >
                      ✦ {meta.medalTitle}
                    </span>
                    {isMedalUnlocked && (
                      <span className="text-[11px] text-emerald-300 font-bold flex items-center gap-0.5">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 已展示在首页
                      </span>
                    )}
                  </div>
                </div>
                <Award
                  className={`w-6 h-6 shrink-0 ${
                    isMedalUnlocked ? 'text-amber-300' : 'text-slate-600'
                  }`}
                />
              </div>
              <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">{meta.medalLore}</p>
              <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-200 font-bold">
                <span className="flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  单层首通 +{meta.unitClearStones} 灵石
                </span>
                <span>
                  大成赠 +{meta.completionStones} 灵石 &amp; +{meta.completionTickets} 天机签
                </span>
              </div>
            </div>
          </div>

          {/* Quick-Launch Current Retreat Layer Banner */}
          <div className="rounded-2xl p-4 bg-gradient-to-r from-amber-950/60 via-slate-900 to-purple-950/60 border border-amber-400/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="relative w-16 h-16 rounded-2xl bg-slate-950/85 border border-amber-400/45 flex items-center justify-center shrink-0 overflow-hidden">
                <div
                  className="absolute inset-1 rounded-full blur-md opacity-45"
                  style={{ backgroundColor: currentBoss.palette.primary }}
                />
                <img
                  src={currentBoss.imageUrl}
                  alt={currentBoss.name}
                  className="relative z-10 w-14 h-14 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
                />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 text-xs font-extrabold">
                    <Flag className="w-3.5 h-3.5" />
                    {activeScope === 'delta' ? '仅新增' : '全量'} · 第 {currentStage} 副本层
                  </span>
                  <span className="text-xs text-slate-300 font-mono">
                    {totalWords} 词 · 共 {maxUnits} 层 · 达标线 ≥ {RETREAT_PASS_ACCURACY}%
                  </span>
                </div>
                {currentCheckpoint ? (
                  <div className="text-xs text-amber-200 flex flex-wrap items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>
                      已保存副本断点：第{' '}
                      <strong className="font-mono text-white">
                        {currentCheckpoint.resumeIndex + 1} / {currentCheckpoint.totalWords}
                      </strong>{' '}
                      题（已对 {currentCheckpoint.correctSoFar} / 错 {currentCheckpoint.wrongSoFar}）
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-slate-300">
                    深入副本斩破守关邪魔【{currentBoss.name}】，每层 50 词，满 ≥95% 额外再获 +30 灵石！
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {currentCheckpoint && (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    resetRetreatCheckpoint(activeBook, activeScope, currentStage);
                    launchLayer(currentStage, 0);
                  }}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> 从头重闯
                </button>
              )}
              <button
                onClick={() => launchLayer(currentStage, currentCheckpoint?.resumeIndex ?? 0)}
                className="flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 hover:brightness-110 text-slate-950 font-black text-sm shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {currentCheckpoint
                  ? `从第 ${currentCheckpoint.resumeIndex + 1} 题继续闯关`
                  : `开启第 ${currentStage} 副本层`}
              </button>
            </div>
          </div>

          {/* All Retreat Unit Layers Grid */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mb-2">
              <span className="flex items-center gap-1.5 font-medium text-slate-300">
                <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                选择副本层（{meta.name} · {activeScope === 'delta' ? '仅新增词汇' : '全量考纲'}）
              </span>
              <span>
                已通关 {scopeProg.clearedUnits.length} / {maxUnits} 层
              </span>
            </div>

            <div className="max-h-[260px] overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 pr-1">
              {Array.from({ length: maxUnits }, (_, i) => {
                const unitNum = i + 1;
                const isCleared = clearedSet.has(unitNum);
                const isUnlocked = unitNum <= currentStage;
                const cp = scopeProg.checkpoints?.[unitNum];
                const isCurrent = unitNum === currentStage;
                return (
                  <button
                    key={unitNum}
                    disabled={!isUnlocked}
                    onClick={() => isUnlocked && launchLayer(unitNum, cp?.resumeIndex ?? 0)}
                    className={`rounded-xl p-2.5 border text-left transition ${
                      isCleared
                        ? 'bg-emerald-500/12 border-emerald-400/45 hover:border-emerald-300 cursor-pointer'
                        : isCurrent
                          ? 'bg-amber-500/18 border-amber-400 hover:brightness-110 cursor-pointer shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                          : isUnlocked
                            ? 'bg-slate-900/90 border-slate-700 hover:border-amber-400/60 cursor-pointer'
                            : 'bg-slate-950/60 border-slate-800/70 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono font-extrabold text-xs text-white">
                        第 {unitNum} 层
                      </span>
                      {isCleared ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : !isUnlocked ? (
                        <Lock className="w-3.5 h-3.5 text-slate-500" />
                      ) : cp ? (
                        <span className="text-[10px] font-bold text-amber-300">
                          {cp.resumeIndex + 1}/{cp.totalWords}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-amber-300">可挑战</span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1 truncate">
                      {isCleared
                        ? '副本通关 · 可重温'
                        : cp
                          ? `断点：${cp.lastWord || '继续'}`
                          : isUnlocked
                            ? '50 词 · ≥85% 过关'
                            : '通关前层解锁'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
