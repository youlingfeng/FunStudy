import React from 'react';
import { Award, Coins, Flame, RotateCcw, Sparkles, Trophy, Volume2, Zap } from 'lucide-react';
import { soundEngine } from '../engines/soundEngine';
import type { MatchSummary } from '../types/game';

interface ResultModalProps {
  summary: MatchSummary;
  onRematch: () => void;
  onHome: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({ summary, onRematch, onHome }) => {
  const isP1Win = summary.winner === 'p1';
  const totalAns = summary.p1Correct + summary.p1Wrong;
  const accuracy = totalAns > 0 ? Math.round((summary.p1Correct / totalAns) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl rounded-3xl border border-amber-400/40 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-[0_0_60px_rgba(251,191,36,0.2)] overflow-hidden">
        {/* Top Banner */}
        <div
          className={`px-6 py-6 text-center relative overflow-hidden ${
            isP1Win
              ? 'bg-gradient-to-r from-amber-500/25 via-yellow-400/20 to-cyan-500/25'
              : 'bg-gradient-to-r from-rose-900/40 via-slate-900 to-purple-900/40'
          }`}
        >
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-slate-950/70 border border-amber-300/40 mb-2 shadow-lg">
            <Trophy className={`w-8 h-8 ${isP1Win ? 'text-amber-300' : 'text-slate-400'}`} />
          </div>
          <h2
            className={`font-calligraphy text-4xl md:text-5xl tracking-wider ${
              isP1Win ? 'text-amber-200' : 'text-rose-200'
            }`}
          >
            {summary.mode === 'local_pvp'
              ? isP1Win
                ? '1P 剑压群雄 · 胜！'
                : '2P 技高一筹 · 胜！'
              : isP1Win
                ? '大获全胜 · 词剑破敌'
                : '惜败收剑 · 勤修再战'}
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            对手：{summary.opponentName}（{summary.opponentRealm}） · 共历 {summary.totalRounds} 回合
          </p>

          {summary.brokeThroughTo && (
            <div className="mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-fuchsia-400 text-slate-950 font-extrabold text-sm shadow-lg animate-bounce">
              <Sparkles className="w-4 h-4" />
              渡劫成功！恭喜晋升至【{summary.brokeThroughTo}】！
            </div>
          )}
        </div>

        {/* Stats Grid */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 text-center">
              <div className="text-xs text-slate-400">答对 / 正确率</div>
              <div className="text-lg font-extrabold text-emerald-300 mt-0.5">
                {summary.p1Correct} 题 ({accuracy}%)
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 text-center">
              <div className="text-xs text-slate-400 flex items-center justify-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> 最高连击
              </div>
              <div className="text-lg font-extrabold text-amber-300 mt-0.5">
                {summary.p1MaxCombo} 连击
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 text-center">
              <div className="text-xs text-slate-400 flex items-center justify-center gap-1">
                <Zap className="w-3.5 h-3.5 text-cyan-400" /> 最快出剑
              </div>
              <div className="text-lg font-extrabold text-cyan-300 mt-0.5">
                {summary.p1FastestMs ? `${(summary.p1FastestMs / 1000).toFixed(2)}s` : '--'}
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 text-center">
              <div className="text-xs text-slate-400 flex items-center justify-center gap-1">
                <Award className="w-3.5 h-3.5 text-purple-400" /> 仙道收益
              </div>
              <div className="text-sm font-bold text-white mt-1 flex items-center justify-center gap-2">
                <span className="text-cyan-300">+{summary.expGained} 修为</span>
                <span className="text-amber-300 flex items-center gap-0.5">
                  <Coins className="w-3.5 h-3.5" />+{summary.stonesGained}
                </span>
              </div>
            </div>
          </div>

          {/* Wrong Words Review Scroll */}
          <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-serif-sc text-sm font-bold text-rose-200">
                本局错词复盘（已自动收录至错词剑冢）
              </h3>
              <span className="text-xs text-slate-400">
                共 {summary.wrongWordsThisMatch.length} 词
              </span>
            </div>

            {summary.wrongWordsThisMatch.length === 0 ? (
              <div className="text-xs text-emerald-300 py-3 text-center">
                ✨ 本局无一错词，剑心通明！
              </div>
            ) : (
              <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                {summary.wrongWordsThisMatch.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        onClick={() => soundEngine.speakWord(w.word)}
                        className="p-1 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/35 cursor-pointer"
                        title="朗读"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-bold text-white text-sm">{w.word}</span>
                      <span className="text-xs font-mono text-slate-400">{w.phonetic}</span>
                    </div>
                    <span className="text-xs text-slate-200 shrink-0">
                      {w.pos} {w.meaning}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              onClick={onHome}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-sm transition cursor-pointer"
            >
              返回仙殿
            </button>
            <button
              onClick={onRematch}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 font-extrabold text-sm shadow-lg transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> 再战一局
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
