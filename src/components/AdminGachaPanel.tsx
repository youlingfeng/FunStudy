import React, { useCallback, useEffect, useState } from 'react';
import { Coins, Crown, History, RefreshCw, Save, Sparkles } from 'lucide-react';
import { RARITY_ORDER, RARITY_STYLE_MAP } from '../data/skins';
import { apiClient } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import type { AdminGachaOverview, GachaSettings } from '../types/game';

interface AdminGachaPanelProps {
  authToken: string;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}-${day} ${hh}:${mm}`;
}

export const AdminGachaPanel: React.FC<AdminGachaPanelProps> = ({ authToken, onToast }) => {
  const [data, setData] = useState<AdminGachaOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [draft, setDraft] = useState<GachaSettings>({
    gachaSingleCost: 100,
    gachaTenCost: 900,
    gachaPity10: 10,
    gachaPity50: 50,
    weightMythic: 15,
    weightImmortal: 55,
    weightHeaven: 130,
    weightEarth: 250,
    weightMystic: 300,
    weightMortal: 250,
  });

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.adminGetGacha(authToken);
      setData(res);
      setDraft(res.settings);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : '拉取抽卡配置失败');
    } finally {
      setLoading(false);
    }
  }, [authToken, onToast]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await apiClient.adminUpdateGachaSettings(authToken, draft);
      setDraft(res.settings);
      setData((prev) =>
        prev ? { ...prev, settings: res.settings, probabilities: res.probabilities } : prev
      );
      soundEngine.playVictory();
      onToast('ok', '已更新全服天机抽卡价格、保底与概率权重！');
    } catch (err) {
      soundEngine.playWrong();
      onToast('err', err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const totalWeight =
    draft.weightMythic +
    draft.weightImmortal +
    draft.weightHeaven +
    draft.weightEarth +
    draft.weightMystic +
    draft.weightMortal;
  const pct = (w: number) => ((w / Math.max(1, totalWeight)) * 100).toFixed(1);

  return (
    <div className="space-y-5">
      {/* Stats Row */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>全服累计祈愿次数</span>
            <Sparkles className="w-4 h-4 text-fuchsia-300" />
          </div>
          <div className="text-2xl font-black text-white mt-1.5">
            {(data?.stats.totalDraws ?? 0).toLocaleString()}
          </div>
        </div>
        <div className="rounded-2xl border border-rose-500/30 bg-rose-950/15 p-4">
          <div className="text-xs text-rose-300/80 flex items-center justify-between">
            <span>累计产出神品</span>
            <Crown className="w-4 h-4 text-amber-300" />
          </div>
          <div className="text-2xl font-black text-amber-200 mt-1.5">
            {data?.stats.mythicDraws ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-950/15 p-4">
          <div className="text-xs text-amber-300/80 flex items-center justify-between">
            <span>累计产出仙品</span>
            <Coins className="w-4 h-4 text-amber-300" />
          </div>
          <div className="text-2xl font-black text-amber-100 mt-1.5">
            {data?.stats.immortalDraws ?? 0}
          </div>
        </div>
      </section>

      {/* Configuration Form */}
      <section className="rounded-2xl border border-fuchsia-500/30 bg-slate-900/75 p-5">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-fuchsia-300" />
                天机台价格、保底阈值与品阶概率权重
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                修改后立即对所有玩家生效，权重自动归一化为百分比
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={fetchOverview}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> 刷新
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-400 to-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? '保存中…' : '保存抽卡配置'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 space-y-1">
              <span className="text-[11px] text-slate-400 block">单抽灵石价格</span>
              <input
                type="number"
                min={10}
                max={5000}
                value={draft.gachaSingleCost}
                onChange={(e) => setDraft({ ...draft, gachaSingleCost: Number(e.target.value) })}
                className="w-full px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-amber-200 font-bold text-sm outline-none"
              />
            </label>
            <label className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 space-y-1">
              <span className="text-[11px] text-slate-400 block">十连灵石价格</span>
              <input
                type="number"
                min={50}
                max={50000}
                value={draft.gachaTenCost}
                onChange={(e) => setDraft({ ...draft, gachaTenCost: Number(e.target.value) })}
                className="w-full px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-amber-200 font-bold text-sm outline-none"
              />
            </label>
            <label className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 space-y-1">
              <span className="text-[11px] text-slate-400 block">小保底抽数（必出天品+）</span>
              <input
                type="number"
                min={5}
                max={30}
                value={draft.gachaPity10}
                onChange={(e) => setDraft({ ...draft, gachaPity10: Number(e.target.value) })}
                className="w-full px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-purple-200 font-bold text-sm outline-none"
              />
            </label>
            <label className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 space-y-1">
              <span className="text-[11px] text-slate-400 block">大保底抽数（必出仙/神品）</span>
              <input
                type="number"
                min={15}
                max={200}
                value={draft.gachaPity50}
                onChange={(e) => setDraft({ ...draft, gachaPity50: Number(e.target.value) })}
                className="w-full px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-rose-200 font-bold text-sm outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {(
              [
                { key: 'weightMythic', rarity: '神品' },
                { key: 'weightImmortal', rarity: '仙品' },
                { key: 'weightHeaven', rarity: '天品' },
                { key: 'weightEarth', rarity: '地品' },
                { key: 'weightMystic', rarity: '玄品' },
                { key: 'weightMortal', rarity: '凡品' },
              ] as Array<{ key: keyof GachaSettings; rarity: (typeof RARITY_ORDER)[number] }>
            ).map((row) => (
              <label
                key={row.key}
                className={`rounded-xl border p-2.5 space-y-1.5 ${RARITY_STYLE_MAP[row.rarity].badge}`}
              >
                <div className="flex items-center justify-between text-xs font-black">
                  <span>{row.rarity}</span>
                  <span className="font-mono">{pct(draft[row.key])}%</span>
                </div>
                <input
                  type="number"
                  min={row.key === 'weightMortal' ? 0 : 1}
                  max={800}
                  value={draft[row.key]}
                  onChange={(e) => setDraft({ ...draft, [row.key]: Number(e.target.value) })}
                  className="w-full px-2 py-1 rounded-lg bg-slate-950/80 border border-white/15 text-white font-mono font-bold text-xs text-center outline-none"
                />
              </label>
            ))}
          </div>
        </form>
      </section>

      {/* Recent Global Gacha Logs */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-2 text-sm font-bold text-white">
          <History className="w-4 h-4 text-cyan-300" />
          全服最近 40 条祈愿流水
        </div>
        {!data || data.recentLogs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">暂无抽卡流水</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[640px]">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-slate-400">
                  <th className="py-2.5 px-4">时间</th>
                  <th className="py-2.5 px-3">道友</th>
                  <th className="py-2.5 px-3">品阶</th>
                  <th className="py-2.5 px-3">获得物品</th>
                  <th className="py-2.5 px-4">消耗 / 转化</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {data.recentLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-800/35">
                    <td className="py-2 px-4 text-slate-400">{formatTime(l.createdAt)}</td>
                    <td className="py-2 px-3 font-bold text-white">{l.username}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${RARITY_STYLE_MAP[l.rarity].badge}`}
                      >
                        {l.rarity}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-200 font-semibold">{l.itemName}</td>
                    <td className="py-2 px-4 text-slate-400">
                      {l.costType === 'ticket' ? '天机签' : '灵石'}
                      {l.isDuplicate ? ` · 重复返 +${l.refundStones} 灵石` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
