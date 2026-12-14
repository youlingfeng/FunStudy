import React, { useEffect, useState } from 'react';
import { BookOpen, Calculator, Crown, Flame, RefreshCw, Trophy, X } from 'lucide-react';
import { getEnglishTotalStages, MATH_TOTAL_STAGES } from '../data/stageProgress';
import { getSkinById } from '../data/skins';
import { apiClient } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import type { LeaderboardEntry, SubjectId } from '../types/game';

interface LeaderboardModalProps {
  initialSubject?: SubjectId;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  initialSubject = 'english',
  onClose,
}) => {
  const [subject, setSubject] = useState<SubjectId>(initialSubject);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async (subj: SubjectId = subject) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getLeaderboard(subj);
      setEntries(res.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : '无法加载全服仙榜');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(subject);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject]);

  const totalStages = subject === 'math' ? MATH_TOTAL_STAGES : getEnglishTotalStages();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl rounded-3xl border border-amber-400/40 bg-gradient-to-b from-slate-900 to-slate-950 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-calligraphy text-2xl text-amber-200 tracking-wider">
                全服词道仙榜
              </h2>
              <p className="text-[11px] text-slate-400">
                按当前学科闯关进度、胜场与最高连击独立排名（登录云端仙籍自动上榜）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => loadData(subject)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="刷新榜单"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Subject Isolated Tabs */}
        <div className="px-6 pt-3.5 pb-1 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSubject('english');
            }}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              subject === 'english'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> 英语词道榜（228关）
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSubject('math');
            }}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              subject === 'math'
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" /> 小学数学榜（30关）
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-2.5">
          {error && (
            <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs text-center">
              {error}
            </div>
          )}

          {!loading && !error && entries.length === 0 && (
            <div className="py-12 text-center text-slate-400 text-sm">
              仙榜虚位以待，快注册账号成为第一位登榜剑仙！
            </div>
          )}

          {entries.map((entry, idx) => {
            const skin = getSkinById(entry.equippedSkinId);
            const cleared =
              subject === 'math'
                ? (entry.mathClearedCount ?? 0)
                : (entry.englishClearedCount ?? 0);
            const currentStage =
              subject === 'math'
                ? (entry.mathUnlockedStage ?? 1)
                : (entry.englishUnlockedStage ?? 1);
            const wins =
              subject === 'math'
                ? (entry.mathWins ?? 0)
                : (entry.englishWins ?? entry.totalWins);
            const matches =
              subject === 'math'
                ? (entry.mathMatches ?? 0)
                : (entry.englishMatches ?? entry.totalMatches);
            const bestCombo =
              subject === 'math'
                ? (entry.mathBestCombo ?? 0)
                : (entry.englishBestCombo ?? entry.bestCombo);
            const winRate = matches > 0 ? Math.round((wins / matches) * 100) : 0;

            const rankStyle =
              idx === 0
                ? 'bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-slate-900 border-amber-400/60'
                : idx === 1
                  ? 'bg-slate-900/90 border-slate-400/50'
                  : idx === 2
                    ? 'bg-slate-900/90 border-orange-400/45'
                    : 'bg-slate-900/70 border-slate-800';

            return (
              <div
                key={entry.username}
                className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${rankStyle}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 text-center font-mono font-black text-lg shrink-0">
                    {idx === 0 ? (
                      <Crown className="w-6 h-6 text-amber-300 mx-auto" />
                    ) : (
                      <span
                        className={
                          idx === 1
                            ? 'text-slate-200'
                            : idx === 2
                              ? 'text-orange-300'
                              : 'text-slate-500'
                        }
                      >
                        #{idx + 1}
                      </span>
                    )}
                  </div>
                  <img
                    src={skin.imageUrl}
                    alt={entry.playerName}
                    className="w-11 h-11 rounded-xl object-contain bg-slate-950/80 border border-white/10 p-0.5 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-serif-sc font-bold text-white truncate">
                        {entry.playerName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                          subject === 'math'
                            ? 'bg-gradient-to-r from-amber-400 to-orange-300 text-slate-950'
                            : 'bg-gradient-to-r from-cyan-400 to-sky-300 text-slate-950'
                        }`}
                      >
                        第 {currentStage}/{totalStages} 关（已通 {cleared}）
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">@{entry.username}</div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs shrink-0">
                  <div className="text-right">
                    <div className="text-emerald-300 font-bold">
                      {wins} 胜 ({winRate}%)
                    </div>
                    <div className="text-amber-300 flex items-center justify-end gap-0.5 text-[11px]">
                      <Flame className="w-3 h-3" /> 最高 {bestCombo} 连击
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
