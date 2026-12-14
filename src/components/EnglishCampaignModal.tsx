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
  Zap,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { getEnglishCampaignBoss } from '../data/bosses';
import {
  bookUnitToGlobalStage,
  getEnglishBookOffset,
  getEnglishBookRangeLabel,
  getEnglishClearedCount,
  getEnglishTotalStages,
  getEnglishUnlockedGlobalStage,
  globalStageToBookUnit,
} from '../data/stageProgress';
import { VOCAB_BOOKS } from '../data/vocab';
import { soundEngine } from '../engines/soundEngine';
import { loadVocabManifest } from '../engines/vocabLoader';
import { useGameStore } from '../store/useGameStore';
import type { CampaignStageConfig, K12BookId, VocabManifest } from '../types/game';
import { QuestionPreferenceBar } from './QuestionPreferenceBar';

interface EnglishCampaignModalProps {
  initialBook?: K12BookId;
  onStartStage: (config: CampaignStageConfig) => void;
  onStartTribulation?: () => void;
  onClose: () => void;
}

export const EnglishCampaignModal: React.FC<EnglishCampaignModalProps> = ({
  initialBook,
  onStartStage,
  onStartTribulation,
  onClose,
}) => {
  const {
    englishCampaign,
    tribulationBySubject,
    setSelectedBook,
    resetCampaignCheckpoint,
    canAttemptTribulation,
  } = useGameStore(
    useShallow((s) => ({
      englishCampaign: s.englishCampaign,
      tribulationBySubject: s.tribulationBySubject,
      setSelectedBook: s.setSelectedBook,
      resetCampaignCheckpoint: s.resetCampaignCheckpoint,
      canAttemptTribulation: s.canAttemptTribulation,
    }))
  );

  const [manifest, setManifest] = useState<VocabManifest | null>(null);

  useEffect(() => {
    loadVocabManifest().then((m) => {
      if (m) setManifest(m);
    });
  }, []);

  const totalEnglishStages = getEnglishTotalStages(manifest);
  const unlockedGlobal = getEnglishUnlockedGlobalStage(englishCampaign, manifest);
  const totalClearedAll = getEnglishClearedCount(englishCampaign);
  const frontierTarget = globalStageToBookUnit(unlockedGlobal, manifest);

  const [activeBook, setActiveBook] = useState<K12BookId>(initialBook ?? frontierTarget.bookId);

  const engTrib = tribulationBySubject?.english;
  const pendingTribStage = engTrib?.pendingStage ?? null;
  const canTribNow = canAttemptTribulation('english');

  const bookRange = getEnglishBookRangeLabel(activeBook, manifest);
  const bookOffset = getEnglishBookOffset(activeBook, manifest);
  const maxUnits = bookRange.count;
  const totalWordsInBook = manifest?.books[activeBook]?.count ?? maxUnits * 50;
  const bookSections = manifest?.books[activeBook]?.sections ?? [
    {
      title:
        activeBook === 'primary'
          ? '人教版小学 1–6 年级'
          : activeBook === 'middle'
            ? '人教版初中 7–9 年级'
            : '人教版高中 1–11 册',
      short: activeBook === 'primary' ? '人教小学' : activeBook === 'middle' ? '人教初中' : '人教高中',
      kind: 'textbook' as const,
      startUnit: 1,
      endUnit: maxUnits,
      count: totalWordsInBook,
    },
  ];

  const bookProgress = englishCampaign?.[activeBook] ?? {
    unlockedUnit: 0,
    clearedUnits: [],
    checkpoints: {},
  };
  const clearedSet = new Set(bookProgress.clearedUnits || []);

  // Frontier quick-launch metadata (always points to the player's true linear frontier!)
  const frontierBookProg = englishCampaign?.[frontierTarget.bookId] ?? {
    unlockedUnit: 1,
    clearedUnits: [],
    checkpoints: {},
  };
  const frontierCheckpoint = frontierBookProg.checkpoints?.[frontierTarget.localUnit];
  const frontierBoss = getEnglishCampaignBoss(
    frontierTarget.bookId,
    frontierTarget.localUnit,
    frontierTarget.maxUnits
  );
  const frontierSections = manifest?.books?.[frontierTarget.bookId]?.sections ?? [];
  const frontierSection = frontierSections.find(
    (s) => frontierTarget.localUnit >= s.startUnit && frontierTarget.localUnit <= s.endUnit
  );

  const handleBookSwitch = (bookId: K12BookId) => {
    soundEngine.playClick();
    setActiveBook(bookId);
    setSelectedBook(bookId);
  };

  const launchUnit = (
    targetBook: K12BookId,
    localUnit: number,
    targetMaxUnits: number,
    startIndex: number,
    retryWrongWords?: import('../types/game').VocabWord[]
  ) => {
    soundEngine.playSlash(false);
    setSelectedBook(targetBook);
    onStartStage({
      bookId: targetBook,
      unit: localUnit,
      globalStage: bookUnitToGlobalStage(targetBook, localUnit, manifest),
      startIndex,
      maxUnits: targetMaxUnits,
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
              <span>英语单人问道 · 顺延闯关图（共 {totalEnglishStages} 关）</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 leading-relaxed">
              小学 1–35 关 → 初中 36–98 关 → 高中 99–228 关单轨顺延推进 · 首通本关后须通过「英语渡劫」方可解锁下一关！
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

        <div className="p-4 sm:p-5 space-y-3.5">
          {/* Shared Question Preference Selector */}
          <QuestionPreferenceBar subjectId="english" compact />

          {/* Pending Tribulation Gate Banner */}
          {pendingTribStage !== null && (
            <div className="rounded-2xl p-3 bg-gradient-to-r from-purple-950/90 via-fuchsia-950/80 to-amber-950/75 border border-amber-400/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-100 font-bold">
                <Zap className="w-4 h-4 text-amber-300 shrink-0 animate-pulse" />
                <span>
                  已通关英语第 {pendingTribStage} 关！需通过「英语 · 应劫渡劫」方可解锁第{' '}
                  {Math.min(totalEnglishStages, pendingTribStage + 1)} 关！
                </span>
              </div>
              {onStartTribulation && (
                <button
                  type="button"
                  disabled={!canTribNow}
                  onClick={() => {
                    soundEngine.playSlash(true);
                    onStartTribulation();
                  }}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-fuchsia-400 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-xs cursor-pointer shrink-0"
                >
                  {canTribNow ? '⚡ 立即开启英语渡劫' : '⏳ 渡劫冷却中'}
                </button>
              )}
            </div>
          )}

          {/* Book Tabs (Sequential Global Stage Ranges!) */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
            {VOCAB_BOOKS.map((book) => {
              const bId = book.id as K12BookId;
              const prog = englishCampaign?.[bId] ?? {
                unlockedUnit: 0,
                clearedUnits: [],
                checkpoints: {},
              };
              const range = getEnglishBookRangeLabel(bId, manifest);
              const tierUnlocked = unlockedGlobal >= range.start;
              const active = activeBook === bId;
              return (
                <button
                  key={book.id}
                  onClick={() => handleBookSwitch(bId)}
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
                      {prog.clearedUnits.length}/{range.count} 关
                    </span>
                  </div>
                  <div className="font-serif-sc font-bold text-xs sm:text-sm text-white mt-1.5 leading-tight">
                    {book.name}
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-slate-400 mt-0.5 leading-tight flex items-center gap-1">
                    {!tierUnlocked && <Lock className="w-2.5 h-2.5 text-slate-500 shrink-0" />}
                    <span className="truncate">
                      第 {range.start}–{range.end} 关{!tierUnlocked ? ` · 需通第${range.start - 1}关` : ''}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Primary Quick-Launch Banner for Player's Linear Frontier Stage */}
          <div className="rounded-2xl p-3.5 sm:p-4 bg-gradient-to-r from-cyan-950/80 via-slate-900 to-indigo-950/80 border border-cyan-400/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3.5 w-full min-w-0 sm:w-auto sm:flex-1">
              <div className="relative w-16 h-16 rounded-2xl bg-slate-950/85 border border-rose-400/45 flex items-center justify-center shrink-0 overflow-hidden">
                <div
                  className="absolute inset-1 rounded-full blur-md opacity-45"
                  style={{ backgroundColor: frontierBoss.palette.primary }}
                />
                <img
                  src={frontierBoss.imageUrl}
                  alt={frontierBoss.name}
                  className="relative z-10 w-14 h-14 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
                />
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-300/50 text-cyan-200 text-xs font-extrabold">
                    <Flag className="w-3.5 h-3.5" /> 当前第 {unlockedGlobal} / {totalEnglishStages} 关
                  </span>
                  {frontierSection && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${
                        frontierSection.kind === 'nce'
                          ? 'bg-fuchsia-500/20 border-fuchsia-400/55 text-fuchsia-200'
                          : frontierSection.kind === 'exam'
                            ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                            : 'bg-sky-500/20 border-sky-400/45 text-sky-200'
                      }`}
                    >
                      {frontierSection.short}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[11px] font-bold">
                    守关邪魔：{frontierBoss.name}
                  </span>
                </div>

                {frontierCheckpoint ? (
                  <div className="text-xs text-amber-200 flex flex-wrap items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>
                      {frontierCheckpoint.retryWrongWords?.length
                        ? `待清剿错题：剩 ${frontierCheckpoint.retryWrongWords.length} 题（`
                        : frontierCheckpoint.isManualExit
                          ? '已保存中途退出进度：第 '
                          : '已保存错题断点：第 '}
                      {!frontierCheckpoint.retryWrongWords?.length && (
                        <>
                          <strong className="font-mono text-white">
                            {frontierCheckpoint.resumeIndex + 1} / {frontierCheckpoint.totalWords}
                          </strong>{' '}
                          题
                        </>
                      )}
                      「<strong className="text-amber-300">{frontierCheckpoint.failedWord}</strong>」
                      {frontierCheckpoint.retryWrongWords?.length
                        ? ` 等）`
                        : `（${frontierCheckpoint.failedMeaning}）`}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-slate-300">
                    累计已通关 {totalClearedAll} / {totalEnglishStages} 关 · 容错 3 题（错第 4 题记录断点）
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              {frontierCheckpoint && (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    resetCampaignCheckpoint(frontierTarget.bookId, frontierTarget.localUnit);
                    launchUnit(frontierTarget.bookId, frontierTarget.localUnit, frontierTarget.maxUnits, 0);
                  }}
                  className="flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> 从头重闯
                </button>
              )}
              <button
                onClick={() =>
                  launchUnit(
                    frontierTarget.bookId,
                    frontierTarget.localUnit,
                    frontierTarget.maxUnits,
                    frontierCheckpoint?.retryWrongWords?.length
                      ? 0
                      : (frontierCheckpoint?.resumeIndex ?? 0),
                    frontierCheckpoint?.retryWrongWords
                  )
                }
                className="flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 hover:brightness-110 text-slate-950 font-black text-sm shadow-lg cursor-pointer flex-1 sm:flex-none"
              >
                <Play className="w-4 h-4 fill-current" />
                {frontierCheckpoint?.retryWrongWords?.length
                  ? `清剿错题（剩 ${frontierCheckpoint.retryWrongWords.length} 题）`
                  : frontierCheckpoint
                    ? `继续第 ${unlockedGlobal} 关`
                    : `开启第 ${unlockedGlobal} 关`}
              </button>
            </div>
          </div>

          {/* All Unit Stages Grid Grouped by Section with Sequential Global Numbers */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mb-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="flex items-center gap-1.5 font-medium text-slate-300 mr-1">
                  <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                  章节速达：
                </span>
                {bookSections.map((sec) => {
                  const gStart = bookOffset + sec.startUnit;
                  const gEnd = bookOffset + sec.endUnit;
                  return (
                    <button
                      key={`${activeBook}_${sec.startUnit}`}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        document
                          .getElementById(`campaign-sec-${activeBook}-${sec.startUnit}`)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                        sec.kind === 'nce'
                          ? 'bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border-fuchsia-400/60 text-fuchsia-200'
                          : sec.kind === 'exam'
                            ? 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/55 text-amber-200'
                            : 'bg-cyan-500/15 hover:bg-cyan-500/30 border-cyan-400/45 text-cyan-200'
                      }`}
                    >
                      {sec.kind === 'nce' ? '🌟 ' : sec.kind === 'exam' ? '🎯 ' : '📘 '}
                      {sec.short}（第{gStart}-{gEnd}关）
                    </button>
                  );
                })}
              </div>
              <span>
                本卷已通 {bookProgress.clearedUnits.length} / {maxUnits} 关（第 {bookRange.start}–{bookRange.end} 关）
              </span>
            </div>

            <div className="max-h-[280px] overflow-y-auto space-y-4 pr-1">
              {bookSections.map((sec) => {
                const unitCount = sec.endUnit - sec.startUnit + 1;
                const gStart = bookOffset + sec.startUnit;
                const gEnd = bookOffset + sec.endUnit;
                const clearedInSec = bookProgress.clearedUnits.filter(
                  (u) => u >= sec.startUnit && u <= sec.endUnit
                ).length;
                return (
                  <div
                    key={`${activeBook}_grp_${sec.startUnit}`}
                    id={`campaign-sec-${activeBook}-${sec.startUnit}`}
                    className="space-y-2"
                  >
                    <div
                      className={`sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl border backdrop-blur-md ${
                        sec.kind === 'nce'
                          ? 'bg-fuchsia-950/90 border-fuchsia-400/50 text-fuchsia-100'
                          : sec.kind === 'exam'
                            ? 'bg-amber-950/90 border-amber-400/45 text-amber-100'
                            : 'bg-slate-900/95 border-cyan-400/35 text-cyan-100'
                      }`}
                    >
                      <span className="text-xs font-serif-sc font-bold flex items-center gap-1.5">
                        <span>{sec.kind === 'nce' ? '🌟' : sec.kind === 'exam' ? '🎯' : '📘'}</span>
                        <span>{sec.title}</span>
                        <span className="text-[11px] font-mono opacity-80">
                          · 第 {gStart}–{gEnd} 关（{sec.count} 词）
                        </span>
                      </span>
                      <span className="text-[11px] font-mono font-bold text-emerald-300">
                        {clearedInSec}/{unitCount} 关
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                      {Array.from({ length: unitCount }, (_, idx) => {
                        const localUnit = sec.startUnit + idx;
                        const globalNum = bookOffset + localUnit;
                        const isCleared = clearedSet.has(localUnit);
                        const isUnlocked = globalNum <= unlockedGlobal || isCleared;
                        const cp = bookProgress.checkpoints?.[localUnit];
                        const isCurrent = globalNum === unlockedGlobal;
                        const stageBoss = getEnglishCampaignBoss(activeBook, localUnit, maxUnits);

                        return (
                          <button
                            key={globalNum}
                            disabled={!isUnlocked}
                            onClick={() =>
                              launchUnit(
                                activeBook,
                                localUnit,
                                maxUnits,
                                cp?.retryWrongWords?.length ? 0 : (cp?.resumeIndex ?? 0),
                                cp?.retryWrongWords
                              )
                            }
                            className={`relative rounded-xl p-3 border text-left transition flex flex-col justify-between gap-1.5 ${
                              !isUnlocked
                                ? sec.kind === 'nce'
                                  ? 'bg-fuchsia-950/20 border-fuchsia-500/25 text-slate-400 opacity-65 cursor-not-allowed'
                                  : 'bg-slate-950/60 border-slate-800/80 text-slate-500 opacity-60 cursor-not-allowed'
                                : cp
                                  ? 'bg-amber-500/15 border-amber-400/70 hover:bg-amber-500/25 cursor-pointer shadow-[0_0_16px_rgba(251,191,36,0.18)]'
                                  : isCleared
                                    ? 'bg-emerald-500/12 border-emerald-400/50 hover:bg-emerald-500/20 cursor-pointer'
                                    : isCurrent
                                      ? 'bg-cyan-500/20 border-cyan-400 hover:bg-cyan-500/30 cursor-pointer shadow-[0_0_18px_rgba(34,211,238,0.22)]'
                                      : sec.kind === 'nce'
                                        ? 'bg-fuchsia-950/35 border-fuchsia-400/50 hover:border-fuchsia-300 cursor-pointer'
                                        : 'bg-slate-900 border-slate-700 hover:border-cyan-400 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-serif-sc font-bold text-sm text-white flex items-center gap-1">
                                第 {globalNum} 关
                                {sec.kind === 'nce' && (
                                  <span className="px-1.5 py-0.2 rounded bg-fuchsia-500/30 border border-fuchsia-400/50 text-[9px] text-fuchsia-200 font-bold">
                                    {sec.short}
                                  </span>
                                )}
                              </span>
                              {!isUnlocked ? (
                                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              ) : isCleared ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : (
                                <Swords className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                              )}
                            </div>

                            <div className="text-[10px] text-rose-300/90 font-semibold truncate">
                              BOSS：{stageBoss.name} · T{stageBoss.tier}
                            </div>

                            <div className="text-[10px] font-medium">
                              {!isUnlocked ? (
                                <span className="text-slate-500">通关并渡劫第 {globalNum - 1} 关解锁</span>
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
                                <span className="text-cyan-200">
                                  {sec.short} · 第 {idx + 1} 单元
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
