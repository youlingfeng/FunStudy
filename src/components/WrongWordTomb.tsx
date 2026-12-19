import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  Flame,
  Swords,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { WRONG_WORD_MASTER_STREAK } from '../data/stageProgress';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';

interface WrongWordTombProps {
  onBack: () => void;
  onStartDemonTrial: () => void;
}

type TombTab = 'active' | 'mastered';
type SubjectFilter = 'all' | 'english' | 'math';

export const WrongWordTomb: React.FC<WrongWordTombProps> = ({ onBack, onStartDemonTrial }) => {
  const { wrongWords, masteredWrongWords, removeWrongWord, removeMasteredWrongWord } = useGameStore(
    useShallow((s) => ({
      wrongWords: s.wrongWords,
      masteredWrongWords: s.masteredWrongWords ?? {},
      removeWrongWord: s.removeWrongWord,
      removeMasteredWrongWord: s.removeMasteredWrongWord,
    }))
  );

  const [tab, setTab] = useState<TombTab>('active');
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all');

  const activeList = useMemo(
    () =>
      Object.values(wrongWords)
        .filter((rec) => {
          const isMath = rec.word.id.startsWith('math_');
          if (subjectFilter === 'english') return !isMath;
          if (subjectFilter === 'math') return isMath;
          return true;
        })
        .sort((a, b) => b.lastWrongAt - a.lastWrongAt),
    [wrongWords, subjectFilter]
  );

  const masteredList = useMemo(
    () =>
      Object.values(masteredWrongWords)
        .filter((rec) => {
          const isMath = rec.word.id.startsWith('math_');
          if (subjectFilter === 'english') return !isMath;
          if (subjectFilter === 'math') return isMath;
          return true;
        })
        .sort((a, b) => (b.masteredAt ?? b.lastWrongAt) - (a.masteredAt ?? a.lastWrongAt)),
    [masteredWrongWords, subjectFilter]
  );

  const totalActiveCount = Object.keys(wrongWords).length;
  const totalMasteredCount = Object.keys(masteredWrongWords).length;
  const displayList = tab === 'active' ? activeList : masteredList;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundEngine.playClick();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/78 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4"
      onClick={() => {
        soundEngine.playClick();
        onBack();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="错词剑冢"
        className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-rose-400/35 bg-[#090f1e]/96 text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800/85 bg-slate-950/80 shrink-0 space-y-2.5">
          {/* Row 1: Title + Close X (Never squeezes title into vertical characters on mobile!) */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="font-calligraphy text-2xl sm:text-3xl text-rose-200 tracking-wider leading-tight">
                错词剑冢 · 三斩归档
              </h1>
              <p className="text-xs text-slate-400 leading-relaxed mt-1">
                对战答错自动收入「待斩错题表」；在渡劫、心魔试炼、单人/副本闯关中连续答对{' '}
                <strong className="text-emerald-300">{WRONG_WORD_MASTER_STREAK} 次</strong>
                自动移入「已斩错题列表」（若日后再错自动拉回待斩）
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={totalActiveCount === 0}
                onClick={onStartDemonTrial}
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 via-purple-500 to-indigo-500 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm shadow-lg transition cursor-pointer whitespace-nowrap"
              >
                <Swords className="w-4 h-4" />
                开启心魔试炼战（{totalActiveCount} 题）
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onBack();
                }}
                aria-label="关闭错词剑冢"
                className="w-8 h-8 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Full-Width Action Button */}
          <button
            type="button"
            disabled={totalActiveCount === 0}
            onClick={onStartDemonTrial}
            className="sm:hidden w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 via-purple-500 to-indigo-500 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs shadow-lg transition cursor-pointer"
          >
            <Swords className="w-4 h-4" />
            开启心魔试炼战（{totalActiveCount} 题）
          </button>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
        {/* Dual Tabs + Subject Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('active');
              }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold border transition cursor-pointer ${
                tab === 'active'
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.2)]'
                  : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Flame className="w-4 h-4" />
              待斩错题表 ({totalActiveCount})
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('mastered');
              }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold border transition cursor-pointer ${
                tab === 'mastered'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                  : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Archive className="w-4 h-4" />
              已斩错题列表 ({totalMasteredCount})
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs">
            {(
              [
                { id: 'all', label: '全部学科' },
                { id: 'english', label: '英语' },
                { id: 'math', label: '小学数学' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSubjectFilter(f.id);
                }}
                className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                  subjectFilter === f.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {displayList.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-12 text-center">
            <BookOpen className="w-12 h-12 text-emerald-400 mx-auto mb-3 opacity-80" />
            <h2 className="font-serif-sc text-xl font-bold text-white">
              {tab === 'active' ? '道心澄明，暂无待斩错题！' : '已斩错题列表暂空'}
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              {tab === 'active'
                ? '闯关或渡劫中答错的题目会自动封印于此，连续答对 3 次后归档至「已斩错题列表」。'
                : '在渡劫、心魔试炼或闯关中将待斩错题连续答对 3 次后，会自动移入这里留档复盘。'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {displayList.map((rec) => {
              const isMath = rec.word.id.startsWith('math_');
              return (
                <div
                  key={rec.word.id}
                  className={`rounded-xl bg-slate-900/85 border p-4 flex items-center justify-between gap-3 transition ${
                    tab === 'mastered'
                      ? 'border-emerald-500/35 hover:border-emerald-400/60'
                      : 'border-slate-800 hover:border-rose-400/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          isMath
                            ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                            : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                        }`}
                      >
                        {isMath ? '数学' : '英语'}
                      </span>
                      <span className="text-lg font-extrabold text-white">{rec.word.word}</span>
                      <span className="text-xs font-mono text-amber-300">{rec.word.phonetic}</span>
                      {!isMath && (
                        <button
                          onClick={() => soundEngine.speakWord(rec.word.word)}
                          className="p-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-300 transition cursor-pointer"
                          title="朗读"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 font-bold">
                        ✓ 正解：{rec.word.pos && rec.word.pos !== 'word' ? `${rec.word.pos} ` : ''}
                        {rec.word.meaning}
                      </span>
                      {rec.lastWrongAnswer && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-200">
                          ✗ 上次误答：<span className="line-through">{rec.lastWrongAnswer}</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-400">
                      <span className="text-rose-300 flex items-center gap-1">
                        <Flame className="w-3 h-3" /> 历史失手 {rec.wrongCount} 次
                      </span>
                      {tab === 'active' ? (
                        <span className="text-emerald-300 font-bold">
                          斩魔进度：{rec.streakCorrect} / {WRONG_WORD_MASTER_STREAK}
                        </span>
                      ) : (
                        <span className="text-emerald-300 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> 已连对 {WRONG_WORD_MASTER_STREAK} 次归档
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      tab === 'active'
                        ? removeWrongWord(rec.word.id)
                        : removeMasteredWrongWord(rec.word.id)
                    }
                    className="p-2 rounded-lg bg-slate-800/80 hover:bg-rose-900/60 text-slate-400 hover:text-rose-200 transition cursor-pointer shrink-0"
                    title={tab === 'active' ? '手动移入已斩列表' : '从归档列表中删除'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
        </main>
      </div>
    </div>
  );
};
