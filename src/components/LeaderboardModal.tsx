import React, { useEffect, useState } from 'react';
import { Crown, Flame, RefreshCw, Trophy, X } from 'lucide-react';
import { getRealmByIndex } from '../data/realms';
import { getSkinById } from '../data/skins';
import { apiClient } from '../engines/apiClient';
import type { LeaderboardEntry } from '../types/game';

interface LeaderboardModalProps {
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ onClose }) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getLeaderboard();
      setEntries(res.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : '无法加载全服仙榜');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl rounded-3xl border border-amber-400/40 bg-gradient-to-b from-slate-900 to-slate-950 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-calligraphy text-2xl text-amber-200 tracking-wider">
                全服词道仙榜
              </h2>
              <p className="text-[11px] text-slate-400">
                按境界、胜场与最高连击排名（注册登录云端仙籍自动上榜）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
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
            const realm = getRealmByIndex(entry.realmIndex);
            const skin = getSkinById(entry.equippedSkinId);
            const winRate =
              entry.totalMatches > 0
                ? Math.round((entry.totalWins / entry.totalMatches) * 100)
                : 0;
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
                    <div className="flex items-center gap-2">
                      <span className="font-serif-sc font-bold text-white truncate">
                        {entry.playerName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold bg-gradient-to-r ${realm.badgeGradient} text-slate-950 shrink-0`}
                      >
                        {realm.fullName}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">@{entry.username}</div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs shrink-0">
                  <div className="text-right">
                    <div className="text-emerald-300 font-bold">
                      {entry.totalWins} 胜 ({winRate}%)
                    </div>
                    <div className="text-amber-300 flex items-center justify-end gap-0.5 text-[11px]">
                      <Flame className="w-3 h-3" /> 最高 {entry.bestCombo} 连击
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
