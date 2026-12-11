import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Flag,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { getEnglishCampaignBoss } from '../data/bosses';
import { VOCAB_BOOKS } from '../data/vocab';
import { soundEngine } from '../engines/soundEngine';
import { loadVocabManifest } from '../engines/vocabLoader';
import { useGameStore } from '../store/useGameStore';
import type { CampaignStageConfig, VocabBookId, VocabManifest } from '../types/game';

type CoreBookId = Exclude<VocabBookId, 'wrong_words'>;

interface EnglishCampaignModalProps {
  initialBook: CoreBookId;
  onStartStage: (config: CampaignStageConfig) => void;
  onClose: () => void;
}

const DEFAULT_UNITS: Record<CoreBookId, number> = {
  primary: 14,
  middle: 39,
  high: 74,
};

export const EnglishCampaignModal: React.FC<EnglishCampaignModalProps> = ({
  initialBook,
  onStartStage,
  onClose,
}) => {
  const { englishCampaign, setSelectedBook, resetCampaignCheckpoint } = useGameStore(
    useShallow((s) => ({
      englishCampaign: s.englishCampaign,
      setSelectedBook: s.setSelectedBook,
      resetCampaignCheckpoint: s.resetCampaignCheckpoint,
    }))
  );
  const [activeBook, setActiveBook] = useState<CoreBookId>(initialBook);
  const [manifest, setManifest] = useState<VocabManifest | null>(null);

  useEffect(() => {
    loadVocabManifest().then((m) => {
      if (m) setManifest(m);
    });
  }, []);

  const maxUnits = manifest?.books[activeBook]?.units ?? DEFAULT_UNITS[activeBook];
  const totalWordsInBook = manifest?.books[activeBook]?.count ?? maxUnits * 50;
  const bookProgress = englishCampaign?.[activeBook] ?? {
    unlockedUnit: 1,
    clearedUnits: [],
    checkpoints: {},
  };

  const currentStage = Math.min(maxUnits, Math.max(1, bookProgress.unlockedUnit));
  const currentCheckpoint = bookProgress.checkpoints[currentStage];
  const currentBoss = getEnglishCampaignBoss(activeBook, currentStage, maxUnits);
  const clearedSet = new Set(bookProgress.clearedUnits);

  const handleBookSwitch = (bookId: CoreBookId) => {
    soundEngine.playClick();
    setActiveBook(bookId);
    setSelectedBook(bookId);
  };

  const launchUnit = (unit: number, startIndex: number, retryWrongWords?: import('../types/game').VocabWord[]) => {
    soundEngine.playSlash(false);
    setSelectedBook(activeBook);
    onStartStage({
      bookId: activeBook,
      unit,
      startIndex,
      maxUnits,
      retryWrongWords: retryWrongWords && retryWrongWords.length > 0 ? retryWrongWords : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 md:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-3xl border border-cyan-400/40 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-[0_0_70px_rgba(34,211,238,0.22)] overflow-hidden my-auto">
        {/* Header */}
        <div className="px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 border-b border-white/10 bg-gradient-to-r from-cyan-500/20 via-blue-600/15 to-indigo-600/20 flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-calligraphy text-xl sm:text-3xl leading-tight text-cyan-200 tracking-wider flex items-center gap-2">
              <Swords className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-300 shrink-0" />
              <span>
                英语单人问道 · <br className="sm:hidden" />单元闯关图
              </span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 leading-relaxed">
              一单元为一关，迎战《山海经》邪魔 BOSS · 允许容错 3 题（答错第 4 题闯关失败并记录断点）· 通关解锁「应劫而升」！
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
          {/* Book Tabs (Low -> High) */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
            {VOCAB_BOOKS.map((book) => {
              const prog = englishCampaign?.[book.id] ?? {
                unlockedUnit: 1,
                clearedUnits: [],
                checkpoints: {},
              };
              const uCount = manifest?.books[book.id]?.units ?? DEFAULT_UNITS[book.id];
              const active = activeBook === book.id;
              return (
                <button
                  key={book.id}
                  onClick={() => handleBookSwitch(book.id)}
                  className={`rounded-xl p-2.5 sm:p-3 border text-left transition cursor-pointer ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.18)]'
                      : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold whitespace-nowrap bg-gradient-to-r ${book.color} text-slate-950`}
                    >
                      {book.tag}
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-mono text-emerald-300 font-bold whitespace-nowrap">
                      {prog.clearedUnits.length}/{uCount} 关
                    </span>
                  </div>
                  <div className="font-serif-sc font-bold text-xs sm:text-sm text-white mt-1.5 leading-tight">
                    {book.name}
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-slate-400 mt-0.5 leading-tight">
                    当前解锁至第 {Math.min(uCount, prog.unlockedUnit)} 关
                  </div>
                </button>
              );
            })}
          </div>

          {/* Primary Quick-Launch Banner for Current Stage / Shanhaijing BOSS Preview / Breakpoint Resume */}
          <div className="rounded-2xl p-4 bg-gradient-to-r from-cyan-950/80 via-slate-900 to-indigo-950/80 border border-cyan-400/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3.5 w-full min-w-0 sm:w-auto sm:flex-1">
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-950/85 border border-rose-400/45 flex items-center justify-center shrink-0 overflow-hidden">
                <div
                  className="absolute inset-1 rounded-full blur-md opacity-45"
                  style={{ backgroundColor: currentBoss.palette.primary }}
                />
                <img
                  src={currentBoss.imageUrl}
                  alt={currentBoss.name}
                  className="relative z-10 w-14 h-14 sm:w-18 sm:h-18 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
                />
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-300/50 text-cyan-200 text-xs font-extrabold">
                    <Flag className="w-3.5 h-3.5" /> 第 {currentStage} 关
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[11px] font-bold">
                    守关邪魔：{currentBoss.name}（{currentBoss.difficultyLabel}）
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    {totalWordsInBook} 词 · 共 {maxUnits} 关
                  </span>
                </div>

                {currentCheckpoint ? (
                  <div className="text-xs text-amber-200 flex flex-wrap items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>
                      {currentCheckpoint.retryWrongWords?.length
                        ? `待清剿错题：剩 ${currentCheckpoint.retryWrongWords.length} 题（`
                        : currentCheckpoint.isManualExit
                          ? '已保存中途退出进度：第 '
                          : '已保存错题断点：第 '}
                      {!currentCheckpoint.retryWrongWords?.length && (
                        <>
                          <strong className="font-mono text-white">
                            {currentCheckpoint.resumeIndex + 1} / {currentCheckpoint.totalWords}
                          </strong>{' '}
                          题
                        </>
                      )}
                      「<strong className="text-amber-300">{currentCheckpoint.failedWord}</strong>」
                      {currentCheckpoint.retryWrongWords?.length
                        ? ` 等）`
                        : `（${currentCheckpoint.failedMeaning}）`}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-slate-300">
                    {currentBoss.source} · {currentBoss.lore}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              {currentCheckpoint && (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    resetCampaignCheckpoint(activeBook, currentStage);
                    launchUnit(currentStage, 0);
                  }}
                  className="flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer shrink-0"
                  title="放弃断点，从本关第 1 题重新挑战"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> 从头重闯
                </button>
              )}
              <button
                onClick={() =>
                  launchUnit(
                    currentStage,
                    currentCheckpoint?.retryWrongWords?.length ? 0 : (currentCheckpoint?.resumeIndex ?? 0),
                    currentCheckpoint?.retryWrongWords
                  )
                }
                className="flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 hover:brightness-110 text-slate-950 font-black text-sm shadow-lg cursor-pointer flex-1 sm:flex-none"
              >
                <Play className="w-4 h-4 fill-current" />
                {currentCheckpoint?.retryWrongWords?.length
                  ? `清剿错题通关（剩 ${currentCheckpoint.retryWrongWords.length} 题）`
                  : currentCheckpoint
                    ? `从第 ${currentCheckpoint.resumeIndex + 1} 题继续闯关`
                    : `开启第 ${currentStage} 关`}
              </button>
            </div>
          </div>

          {/* All Unit Stages Grid (Low -> High) */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-slate-400 mb-2">
              <span className="flex items-center gap-1.5 font-medium text-slate-300">
                <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                选择关卡（从第 1 关至第 {maxUnits} 关由低到高）
              </span>
              <span>已通关 {bookProgress.clearedUnits.length} / {maxUnits} 关</span>
            </div>

            <div className="max-h-[310px] overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 pr-1">
              {Array.from({ length: maxUnits }, (_, i) => {
                const unitNum = i + 1;
                const isCleared = clearedSet.has(unitNum);
                const isUnlocked = unitNum <= bookProgress.unlockedUnit || isCleared;
                const cp = bookProgress.checkpoints[unitNum];
                const isCurrent = unitNum === currentStage;
                const stageBoss = getEnglishCampaignBoss(activeBook, unitNum, maxUnits);

                return (
                  <button
                    key={unitNum}
                    disabled={!isUnlocked}
                    onClick={() =>
                      launchUnit(
                        unitNum,
                        cp?.retryWrongWords?.length ? 0 : (cp?.resumeIndex ?? 0),
                        cp?.retryWrongWords
                      )
                    }
                    className={`relative rounded-xl p-3 border text-left transition flex flex-col justify-between gap-1.5 ${
                      !isUnlocked
                        ? 'bg-slate-950/60 border-slate-800/80 text-slate-500 opacity-60 cursor-not-allowed'
                        : cp
                          ? 'bg-amber-500/15 border-amber-400/70 hover:bg-amber-500/25 cursor-pointer shadow-[0_0_16px_rgba(251,191,36,0.18)]'
                          : isCleared
                            ? 'bg-emerald-500/12 border-emerald-400/50 hover:bg-emerald-500/20 cursor-pointer'
                            : isCurrent
                              ? 'bg-cyan-500/20 border-cyan-400 hover:bg-cyan-500/30 cursor-pointer shadow-[0_0_18px_rgba(34,211,238,0.22)]'
                              : 'bg-slate-900 border-slate-700 hover:border-cyan-400 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-serif-sc font-bold text-sm text-white">
                        第 {unitNum} 关
                      </span>
                      {!isUnlocked ? (
                        <Lock className="w-3.5 h-3.5 text-slate-500" />
                      ) : isCleared ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Swords className="w-3.5 h-3.5 text-cyan-300" />
                      )}
                    </div>

                    <div className="text-[10px] text-rose-300/90 font-semibold truncate">
                      BOSS：{stageBoss.name} · T{stageBoss.tier}
                    </div>

                    <div className="text-[10px] font-medium">
                      {!isUnlocked ? (
                        <span className="text-slate-500">通关第 {unitNum - 1} 关解锁</span>
                      ) : cp ? (
                        <span className="text-amber-300 font-bold block truncate">
                          {cp.retryWrongWords?.length
                            ? `⚔ 错题剩 ${cp.retryWrongWords.length} 题`
                            : cp.isManualExit
                              ? `⏸ 进度 ${cp.resumeIndex + 1}/${cp.totalWords} · ${cp.failedWord}`
                              : `📍 断点 ${cp.resumeIndex + 1}/${cp.totalWords} · ${cp.failedWord}`}
                        </span>
                      ) : isCleared ? (
                        <span className="text-emerald-300">✓ 已通关（可重刷）</span>
                      ) : (
                        <span className="text-cyan-200">Unit {unitNum} · 错4题失败</span>
                      )}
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
