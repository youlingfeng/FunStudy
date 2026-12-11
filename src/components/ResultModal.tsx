import React from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Flame,
  MinusCircle,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../engines/soundEngine';
import type { MatchSummary, WrongQuestionReview } from '../types/game';

interface ResultModalProps {
  summary: MatchSummary;
  onRematch: () => void;
  onHome: () => void;
  onStartTribulation?: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  summary,
  onRematch,
  onHome,
  onStartTribulation,
}) => {
  const isP1Win = summary.winner === 'p1' && !summary.campaignInfo?.needsWrongRetry;
  const totalAns = summary.p1Correct + summary.p1Wrong;
  const accuracy = totalAns > 0 ? Math.round((summary.p1Correct / totalAns) * 100) : 0;
  const tribInfo = summary.tribulationInfo;
  const tribOnCooldown = Boolean(
    tribInfo?.cooldownUntil && tribInfo.cooldownUntil > Date.now()
  );

  const wrongReviews: WrongQuestionReview[] =
    summary.wrongReviewsThisMatch && summary.wrongReviewsThisMatch.length > 0
      ? summary.wrongReviewsThisMatch
      : summary.wrongWordsThisMatch.map((w, idx) => ({
          id: `${w.id}_${idx}`,
          word: w,
          prompt: w.word,
          subPrompt: w.phonetic,
          userAnswer: '答错',
          correctAnswer: w.meaning,
        }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl border border-amber-400/40 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-[0_0_60px_rgba(251,191,36,0.2)] overflow-hidden my-auto">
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
            {summary.sectTaskInfo
              ? summary.sectTaskInfo.passed
                ? '宗门挑战 · 圆满达标！'
                : '宗门挑战 · 暂未达标'
              : tribInfo
                ? tribInfo.passed
                  ? '应劫而升 · 破境飞升！'
                  : '应劫失败 · 天雷破体'
              : summary.campaignInfo
                ? summary.campaignInfo.cleared
                  ? `第 ${summary.campaignInfo.unit} 关 · 斩魔通关！`
                  : summary.campaignInfo.needsWrongRetry
                    ? `第 ${summary.campaignInfo.unit} 关 · 余魔未尽`
                    : `第 ${summary.campaignInfo.unit} 关 · 闯关失手`
                : summary.mode === 'local_pvp'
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

          {summary.sectTaskInfo && (
            <div
              className={`mt-3 inline-flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-extrabold shadow-lg ${
                summary.sectTaskInfo.passed
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-300 text-slate-950'
                  : 'bg-amber-500/25 border border-amber-400/70 text-amber-200'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              {summary.sectTaskInfo.passed
                ? summary.sectTaskInfo.rewardClaimedNow
                  ? `【${summary.sectTaskInfo.title}】正确率 ${summary.sectTaskInfo.accuracy}% 达标！已发放 +${summary.sectTaskInfo.stonesAwarded} 灵石${summary.sectTaskInfo.ticketsAwarded > 0 ? ` · +${summary.sectTaskInfo.ticketsAwarded} 天机签` : ''}！`
                  : summary.sectTaskInfo.alreadyClaimedBefore
                    ? `【${summary.sectTaskInfo.title}】正确率 ${summary.sectTaskInfo.accuracy}% 再次达标（该任务奖励已领取过）`
                    : summary.sectTaskInfo.dailyLimitReached
                      ? `【${summary.sectTaskInfo.title}】已达标（今日宗门领奖次数已达上限 ${summary.sectTaskInfo.dailyLimit ?? 3} 次）`
                      : `【${summary.sectTaskInfo.title}】正确率 ${summary.sectTaskInfo.accuracy}% 达标完成！`
                : `正确率 ${summary.sectTaskInfo.accuracy}%，需达到 ≥ ${summary.sectTaskInfo.passAccuracy}% 方可领取奖励，返回宗门可重新挑战！`}
            </div>
          )}

          {summary.campaignInfo && (
            <div
              className={`mt-3 inline-flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-extrabold shadow-lg ${
                summary.campaignInfo.cleared
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-300 text-slate-950'
                  : 'bg-amber-500/25 border border-amber-400/70 text-amber-200'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              {summary.campaignInfo.cleared
                ? summary.campaignInfo.unlockedTribulation
                  ? `通关成功！斩杀【${summary.campaignInfo.bossName ?? '山海邪魔'}】并解锁 1 次「应劫而升」破境资格！`
                  : summary.campaignInfo.nextUnitUnlocked
                    ? `通关成功！已解锁【第 ${summary.campaignInfo.nextUnitUnlocked} 关】！`
                    : `全卷终关通关，登峰造极！`
                : summary.campaignInfo.needsWrongRetry
                  ? `⚔ 本轮尚余 ${summary.campaignInfo.pendingWrongCount ?? wrongReviews.length} 道错题未斩尽！需重新闯关把错题全部答对才算正式通关！`
                  : summary.campaignInfo.failedWord
                    ? `📍 累计答错 4 题闯关失败！已记录断点至第 ${(summary.campaignInfo.resumeIndex ?? 0) + 1}/${summary.campaignInfo.totalWords} 题「${summary.campaignInfo.failedWord}」，下次继续！`
                    : `累计答错 4 题闯关失败，复盘错题后再次迎战【${summary.campaignInfo.bossName ?? '山海邪魔'}】！`}
            </div>
          )}

          {tribInfo && !tribInfo.passed && (
            <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 rounded-full bg-rose-500/25 border border-rose-400/70 text-rose-100 font-extrabold text-xs sm:text-sm shadow-lg">
              <XCircle className="w-4 h-4 shrink-0 text-rose-300" />
              {tribOnCooldown
                ? '应劫连续失败已达 3 次！天雷反噬，需静修 1 小时后方可再次应劫而升！'
                : `应劫零容错失败（当前失败 ${tribInfo.failCountAfter} / 3 次，连败 3 次将冷却 1 小时）`}
            </div>
          )}

          {summary.brokeThroughTo && (
            <div className="mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-fuchsia-400 text-slate-950 font-extrabold text-sm shadow-lg animate-bounce">
              <Sparkles className="w-4 h-4" />
              应劫成功！恭喜境界晋升至【{summary.brokeThroughTo}】！
            </div>
          )}
        </div>

        {/* Stats Grid */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 text-center">
              <div className="text-xs text-slate-400">答对 / 作答 (正确率)</div>
              <div
                className={`text-base font-extrabold mt-0.5 ${
                  totalAns === 0
                    ? 'text-slate-400'
                    : accuracy >= 80
                      ? 'text-emerald-300'
                      : accuracy >= 50
                        ? 'text-amber-300'
                        : 'text-rose-300'
                }`}
              >
                {totalAns === 0 ? '未作答' : `${summary.p1Correct}/${totalAns} (${accuracy}%)`}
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
                <Award className="w-3.5 h-3.5 text-amber-400" /> 胜场灵石
              </div>
              <div className="text-base font-extrabold text-amber-300 mt-0.5 flex items-center justify-center gap-1">
                <Coins className="w-4 h-4" />
                {summary.stonesGained > 0 ? `+${summary.stonesGained} 灵石` : '0 灵石'}
              </div>
            </div>
          </div>

          {/* Wrong Questions Review Scroll */}
          <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-serif-sc text-sm font-bold text-rose-200">
                本局错题复盘（已自动收录至错题剑冢）
              </h3>
              <span className="text-xs text-slate-400">
                {totalAns === 0 ? '未作答' : `共 ${wrongReviews.length} 题`}
              </span>
            </div>

            {totalAns === 0 ? (
              <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 py-3.5 text-center rounded-xl bg-slate-950/60 border border-slate-800/80">
                <MinusCircle className="w-4 h-4 text-slate-500" />
                本局尚未作答，暂无错题记录
              </div>
            ) : wrongReviews.length === 0 ? (
              <div className="text-xs text-emerald-300 py-3 text-center rounded-xl bg-emerald-950/20 border border-emerald-500/25">
                ✨ 本局作答 {totalAns} 题全对零失误，剑心通明！
              </div>
            ) : (
              <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                {wrongReviews.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-1.5 px-3 py-2.5 rounded-xl bg-slate-950/85 border border-slate-800 hover:border-rose-400/40 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {!item.word.id.startsWith('math_') && (
                          <button
                            onClick={() => soundEngine.speakWord(item.word.word)}
                            className="p-1 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/35 shrink-0 cursor-pointer"
                            title="朗读"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <span className="font-bold text-white text-sm truncate">{item.prompt}</span>
                        {item.subPrompt && (
                          <span className="text-xs font-mono text-amber-300/90 shrink-0">
                            {item.subPrompt}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Side-by-side wrong vs correct answer */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-200 min-w-0">
                        <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span className="text-rose-300/80 shrink-0">
                          {item.isTimeout ? '状态:' : '你的答案:'}
                        </span>
                        <span
                          className={`font-bold truncate ${
                            item.isTimeout ? '' : 'line-through decoration-rose-400/80'
                          }`}
                        >
                          {item.userAnswer}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 min-w-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-emerald-300/80 shrink-0">正确答案:</span>
                        <span className="font-extrabold truncate">{item.correctAnswer}</span>
                      </div>
                    </div>

                    {item.explanation && (
                      <div className="text-[11px] text-amber-200/85 bg-amber-500/10 border border-amber-400/20 rounded-md px-2.5 py-1 leading-snug">
                        💡 {item.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <button
              onClick={onHome}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-sm transition cursor-pointer"
            >
              返回仙殿
            </button>
            {summary.campaignInfo?.cleared &&
              summary.campaignInfo.unlockedTribulation &&
              onStartTribulation && (
                <button
                  onClick={onStartTribulation}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-fuchsia-400 to-purple-500 hover:brightness-110 text-slate-950 font-black text-sm shadow-lg transition cursor-pointer"
                >
                  <Zap className="w-4 h-4" /> 立即应劫而升
                </button>
              )}
            {!(tribInfo && (tribInfo.passed || tribOnCooldown)) && (
              <button
                onClick={onRematch}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 font-extrabold text-sm shadow-lg transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {tribInfo
                  ? `再次应劫而升（剩余 ${Math.max(0, 3 - tribInfo.failCountAfter)} 次）`
                  : summary.campaignInfo
                    ? summary.campaignInfo.cleared && summary.campaignInfo.nextUnitUnlocked
                      ? `挑战第 ${summary.campaignInfo.nextUnitUnlocked} 关`
                      : summary.campaignInfo.needsWrongRetry
                        ? `重闯清剿错题（${summary.campaignInfo.pendingWrongCount ?? wrongReviews.length} 题）`
                        : !summary.campaignInfo.cleared && summary.campaignInfo.failedWord
                          ? `从第 ${(summary.campaignInfo.resumeIndex ?? 0) + 1} 题继续闯关`
                          : '重闯本关'
                    : '再战一局'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
