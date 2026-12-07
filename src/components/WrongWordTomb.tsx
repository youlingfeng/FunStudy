import React from 'react';
import { ArrowLeft, BookOpen, Flame, Swords, Trash2, Volume2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';

interface WrongWordTombProps {
  onBack: () => void;
  onStartDemonTrial: () => void;
}

export const WrongWordTomb: React.FC<WrongWordTombProps> = ({ onBack, onStartDemonTrial }) => {
  const { wrongWords, removeWrongWord } = useGameStore(
    useShallow((s) => ({
      wrongWords: s.wrongWords,
      removeWrongWord: s.removeWrongWord,
    }))
  );
  const list = Object.values(wrongWords).sort((a, b) => b.lastWrongAt - a.lastWrongAt);

  return (
    <div className="min-h-screen w-full bg-[#070b16] text-slate-100 flex flex-col">
      <header className="px-4 md:px-8 py-4 border-b border-slate-800/80 bg-slate-950/75 backdrop-blur-md">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-sm font-medium transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> 返回仙殿
            </button>
            <div>
              <h1 className="font-calligraphy text-2xl md:text-3xl text-rose-200 tracking-wider">
                错词剑冢 · 斩除心魔
              </h1>
              <p className="text-xs text-slate-400">
                对战中答错的单词会自动封印于此；在「心魔试炼战」中连续答对 2 次即可彻底斩除
              </p>
            </div>
          </div>

          <button
            disabled={list.length === 0}
            onClick={onStartDemonTrial}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 via-purple-500 to-indigo-500 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm shadow-lg transition cursor-pointer"
          >
            <Swords className="w-4 h-4" />
            开启心魔试炼战（{list.length} 词）
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 md:px-8 py-6">
        {list.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-12 text-center">
            <BookOpen className="w-12 h-12 text-emerald-400 mx-auto mb-3 opacity-80" />
            <h2 className="font-serif-sc text-xl font-bold text-white">道心澄明，暂无错词心魔！</h2>
            <p className="text-sm text-slate-400 mt-2">
              快去演武场挑战更高难度的词卷，所有错题都会自动收录到这里供你针对性复习。
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {list.map((rec) => (
              <div
                key={rec.word.id}
                className="rounded-xl bg-slate-900/85 border border-slate-800 hover:border-rose-400/40 p-4 flex items-center justify-between gap-3 transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-extrabold text-white">{rec.word.word}</span>
                    <span className="text-xs font-mono text-amber-300">{rec.word.phonetic}</span>
                    {!rec.word.id.startsWith('math_') && (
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
                      ✓ 正解：{rec.word.pos ? `${rec.word.pos} ` : ''}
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
                      <Flame className="w-3 h-3" /> 失手 {rec.wrongCount} 次
                    </span>
                    <span className="text-emerald-300">
                      斩魔进度：{rec.streakCorrect} / 2
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => removeWrongWord(rec.word.id)}
                  className="p-2 rounded-lg bg-slate-800/80 hover:bg-rose-900/60 text-slate-400 hover:text-rose-200 transition cursor-pointer shrink-0"
                  title="已掌握，手动移除"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
