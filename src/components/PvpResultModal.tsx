import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  MinusCircle,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Swords,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import { getSkinById } from '../data/skins';
import { soundEngine } from '../engines/soundEngine';
import type { MatchSummary, PvpFighterResultStats, WrongQuestionReview } from '../types/game';

interface PvpResultModalProps {
  summary: MatchSummary;
  onRematch: () => void;
  onHome: () => void;
}

const SPARKLES = [
  { left: '12%', delay: '0s', size: 8 },
  { left: '28%', delay: '0.4s', size: 6 },
  { left: '48%', delay: '0.8s', size: 9 },
  { left: '68%', delay: '0.2s', size: 7 },
  { left: '84%', delay: '0.6s', size: 8 },
];

export const PvpResultModal: React.FC<PvpResultModalProps> = ({
  summary,
  onRematch,
  onHome,
}) => {
  const details = summary.localPvpDetails;
  const [wrongTab, setWrongTab] = useState<'p1' | 'p2'>('p1');

  if (!details) return null;

  const p1Won = summary.winner === 'p1';
  const renderFighterCard = (stats: PvpFighterResultStats, isWinner: boolean, label: '1P' | '2P') => {
    const skin = getSkinById(stats.skinId);
    const total = stats.correct + stats.wrong;
    const acc = total > 0 ? Math.round((stats.correct / total) * 100) : 0;

    return (
      <div
        className={`relative rounded-2xl border-2 p-5 overflow-hidden flex flex-col gap-4 ${
          isWinner
            ? 'anim-victory-pop bg-gradient-to-b from-amber-500/20 via-slate-900/95 to-slate-950 border-amber-400 shadow-[0_0_45px_rgba(251,191,36,0.3)]'
            : 'anim-defeat-sink bg-gradient-to-b from-[#2b0910]/70 via-slate-950/95 to-slate-950 border-red-500/50 shadow-[0_0_32px_rgba(220,38,38,0.22)]'
        }`}
      >
        {/* Winner Golden Rising Celebration Sparkles */}
        {isWinner && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(251,191,36,0.28),transparent_65%)] animate-pulse" />
            {SPARKLES.map((s, idx) => (
              <span
                key={idx}
                className="absolute bottom-2 rounded-full bg-amber-300 anim-mote-rise"
                style={{
                  left: s.left,
                  width: `${s.size}px`,
                  height: `${s.size}px`,
                  animationDelay: s.delay,
                  boxShadow: '0 0 12px #fde047',
                }}
              />
            ))}
          </div>
        )}

        {/* Header Banner */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-black ${
                label === '1P' ? 'bg-cyan-400 text-slate-950' : 'bg-rose-400 text-slate-950'
              }`}
            >
              {label}
            </span>
            <span className="font-serif-sc font-bold text-lg text-white">{stats.displayName}</span>
          </div>

          {isWinner ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-amber-300 to-yellow-400 text-slate-950 text-xs font-black shadow-lg animate-bounce">
              <Crown className="w-3.5 h-3.5" /> 胜者 · 剑压群雄
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-red-900/90 via-rose-950/90 to-red-950/90 border border-red-400/70 text-rose-100 text-xs font-serif-sc font-extrabold shadow-[0_0_16px_rgba(239,68,68,0.45)]">
              <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              <span className="font-calligraphy text-sm text-red-200">败</span>
              <span>· 惜败收剑</span>
            </span>
          )}
        </div>

        {/* Hero Visual */}
        <div className="relative z-10 flex items-center justify-center h-36">
          <img
            src={skin.imageUrl}
            alt={stats.displayName}
            style={{
              filter: isWinner
                ? `${skin.imageFilter || ''} drop-shadow(0 0 18px rgba(251,191,36,0.7))`
                : 'grayscale(0.75) brightness(0.72)',
            }}
            className={`h-36 w-auto object-contain ${isWinner ? 'anim-idle-left' : 'opacity-75'}`}
          />
        </div>

        {/* Detailed Score Breakdown */}
        <div className="relative z-10 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
            <div className="text-[10px] text-slate-400">答对 / 作答 (正确率)</div>
            <div
              className={`text-sm font-extrabold mt-0.5 ${
                total === 0
                  ? 'text-slate-400'
                  : acc >= 80
                    ? 'text-emerald-300'
                    : acc >= 50
                      ? 'text-amber-300'
                      : 'text-rose-300'
              }`}
            >
              {total === 0 ? '未作答' : `${stats.correct}/${total} 题 (${acc}%)`}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
            <div className="text-[10px] text-slate-400">最高连击</div>
            <div className="text-sm font-extrabold text-amber-300 mt-0.5 flex items-center justify-center gap-0.5">
              <Flame className="w-3.5 h-3.5" /> {stats.maxCombo} 连
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
            <div className="text-[10px] text-slate-400">6连绝学爆发</div>
            <div className="text-sm font-extrabold text-purple-300 mt-0.5 flex items-center justify-center gap-0.5">
              <Zap className="w-3.5 h-3.5" /> {stats.ultTriggers} 次
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
            <div className="text-[10px] text-slate-400">总造成伤害</div>
            <div className="text-sm font-extrabold text-rose-300 mt-0.5 flex items-center justify-center gap-0.5">
              <Swords className="w-3.5 h-3.5" /> {stats.totalDamage}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
            <div className="text-[10px] text-slate-400">平均用时</div>
            <div className="text-sm font-extrabold text-cyan-300 mt-0.5 flex items-center justify-center gap-0.5">
              <Clock className="w-3 h-3" />{' '}
              {stats.avgAnswerMs ? `${(stats.avgAnswerMs / 1000).toFixed(2)}s` : '--'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
            <div className="text-[10px] text-slate-400">剩余血量</div>
            <div
              className={`text-sm font-mono font-extrabold mt-0.5 ${
                stats.remainingHp > 0 ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              {stats.remainingHp} / {stats.maxHp}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const p1Total = details.p1.correct + details.p1.wrong;
  const p2Total = details.p2.correct + details.p2.wrong;

  const toFallbackReviews = (stats: PvpFighterResultStats): WrongQuestionReview[] =>
    stats.wrongReviews && stats.wrongReviews.length > 0
      ? stats.wrongReviews
      : stats.wrongWords.map((w, idx) => ({
          id: `${w.id}_${idx}`,
          word: w,
          prompt: w.word,
          subPrompt: w.phonetic,
          userAnswer: '答错',
          correctAnswer: w.meaning,
        }));

  const p1WrongList = toFallbackReviews(details.p1);
  const p2WrongList = toFallbackReviews(details.p2);
  const activeWrongList = wrongTab === 'p1' ? p1WrongList : p2WrongList;
  const activeTotal = wrongTab === 'p1' ? p1Total : p2Total;
  const activeLabel = wrongTab === 'p1' ? '1P' : '2P';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 backdrop-blur-md p-3 md:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-3xl border border-amber-400/45 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-[0_0_70px_rgba(251,191,36,0.22)] overflow-hidden my-auto">
        {/* Top Title */}
        <div className="px-6 py-4 border-b border-white/10 bg-gradient-to-r from-cyan-500/15 via-amber-500/20 to-rose-500/15 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-calligraphy text-3xl md:text-4xl text-amber-200 tracking-wider flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-amber-300" />
              {p1Won ? `${details.p1.displayName} 斩获桂冠！` : `${details.p2.displayName} 技压群雄！`}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              同屏极速 PK（{details.questionCount} 题血量制 · 耗时 {details.durationSec} 秒）
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={onHome}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs sm:text-sm cursor-pointer"
            >
              返回仙殿
            </button>
            <button
              onClick={onRematch}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> 再战一局
            </button>
          </div>
        </div>

        {/* Winner vs Loser Split Cards */}
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {renderFighterCard(details.p1, p1Won, '1P')}
            {renderFighterCard(details.p2, !p1Won, '2P')}
          </div>

          {/* Wrong Questions Review Tabs for 1P & 2P */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setWrongTab('p1')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    wrongTab === 'p1'
                      ? 'bg-cyan-500/25 border border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  1P 错题复盘（{p1Total === 0 ? '未作答' : `${p1WrongList.length} 题`}）
                </button>
                <button
                  onClick={() => setWrongTab('p2')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    wrongTab === 'p2'
                      ? 'bg-rose-500/25 border border-rose-400 text-rose-200'
                      : 'bg-slate-950 border border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  2P 错题复盘（{p2Total === 0 ? '未作答' : `${p2WrongList.length} 题`}）
                </button>
              </div>
              <span className="text-[11px] text-slate-400">1P 错题已自动收录至错题剑冢</span>
            </div>

            {activeTotal === 0 ? (
              <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 py-4 text-center rounded-xl bg-slate-950/60 border border-slate-800/80">
                <MinusCircle className="w-4 h-4 text-slate-500" />
                {activeLabel} 本局尚未作答，暂无答题与错题记录
              </div>
            ) : activeWrongList.length === 0 ? (
              <div className="text-xs text-emerald-300 py-3.5 text-center rounded-xl bg-emerald-950/20 border border-emerald-500/25">
                ✨ {activeLabel} 本局作答 {activeTotal} 题全对零失误，剑心通明！
              </div>
            ) : (
              <div className="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1">
                {activeWrongList.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-1.5 px-3 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-rose-400/40 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {!item.word.id.startsWith('math_') && (
                          <button
                            onClick={() => soundEngine.speakWord(item.word.word)}
                            className="p-1 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/35 shrink-0 cursor-pointer"
                            title="朗读"
                          >
                            <Volume2 className="w-3 h-3" />
                          </button>
                        )}
                        <span className="font-bold text-white text-xs sm:text-sm truncate">
                          {item.prompt}
                        </span>
                      </div>
                      {item.subPrompt && (
                        <span className="text-[10px] font-mono text-amber-300/90 shrink-0">
                          {item.subPrompt}
                        </span>
                      )}
                    </div>

                    {/* Wrong Answer vs Correct Answer Comparison */}
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-200 min-w-0">
                        <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span className="text-rose-300/80 shrink-0">误选:</span>
                        <span className="font-bold line-through decoration-rose-400/80 truncate">
                          {item.userAnswer}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 min-w-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-emerald-300/80 shrink-0">正解:</span>
                        <span className="font-extrabold text-emerald-200 truncate">
                          {item.correctAnswer}
                        </span>
                      </div>
                    </div>

                    {item.explanation && (
                      <div className="text-[10px] text-amber-200/85 bg-amber-500/10 border border-amber-400/20 rounded-md px-2 py-1 leading-snug">
                        💡 {item.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
