import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  KeyRound,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { getEnglishTotalStages, MATH_TOTAL_STAGES } from '../data/stageProgress';
import { apiClient } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import type {
  AdminSectCreateCode,
  AdminSectDetailMember,
  AdminSectSummary,
  SectDepartment,
  SectRewardLimits,
} from '../types/game';

interface AdminSectPanelProps {
  authToken: string;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

function formatDateTime(ts: number | null): string {
  if (!ts) return '永久有效';
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export const AdminSectPanel: React.FC<AdminSectPanelProps> = ({ authToken, onToast }) => {
  const [codes, setCodes] = useState<AdminSectCreateCode[]>([]);
  const [sects, setSects] = useState<AdminSectSummary[]>([]);
  const [limits, setLimits] = useState<SectRewardLimits>({
    sectMaxRewardStones: 300,
    sectMaxRewardTickets: 2,
    sectDailyRewardLimit: 3,
  });
  const [loading, setLoading] = useState(true);

  // Create code form
  const [note, setNote] = useState('');
  const [maxUses, setMaxUses] = useState('1');
  const [maxMembers, setMaxMembers] = useState('50');
  const [expiresInDays, setExpiresInDays] = useState('30');
  const [creatingCode, setCreatingCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Limits form
  const [stonesLimitDraft, setStonesLimitDraft] = useState('300');
  const [ticketsLimitDraft, setTicketsLimitDraft] = useState('2');
  const [dailyLimitDraft, setDailyLimitDraft] = useState('3');
  const [savingLimits, setSavingLimits] = useState(false);

  // Sect detail modal
  const [inspectingSect, setInspectingSect] = useState<AdminSectSummary | null>(null);
  const [detailDepts, setDetailDepts] = useState<SectDepartment[]>([]);
  const [detailMembers, setDetailMembers] = useState<AdminSectDetailMember[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [maxMembersDraft, setMaxMembersDraft] = useState('50');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.adminGetSects(authToken);
      setCodes(res.codes);
      setSects(res.sects);
      setLimits(res.settings);
      setStonesLimitDraft(String(res.settings.sectMaxRewardStones));
      setTicketsLimitDraft(String(res.settings.sectMaxRewardTickets));
      setDailyLimitDraft(String(res.settings.sectDailyRewardLimit));
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : '拉取宗门数据失败');
    } finally {
      setLoading(false);
    }
  }, [authToken, onToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedCode(text);
    soundEngine.playClick();
    window.setTimeout(() => setCopiedCode((cur) => (cur === text ? null : cur)), 2000);
  };

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingCode) return;
    setCreatingCode(true);
    try {
      const res = await apiClient.adminCreateSectCode(authToken, {
        note: note.trim(),
        maxUses: Math.max(1, Number(maxUses) || 1),
        maxMembers: Math.max(5, Number(maxMembers) || 50),
        expiresInDays: Math.max(0, Number(expiresInDays) || 0),
      });
      setCodes((prev) => [res.code, ...prev]);
      setNote('');
      soundEngine.playVictory();
      onToast('ok', `已签发开宗邀请码：${res.code.code}`);
    } catch (err) {
      soundEngine.playWrong();
      onToast('err', err instanceof Error ? err.message : '签发失败');
    } finally {
      setCreatingCode(false);
    }
  };

  const handleRevokeCode = async (code: string) => {
    try {
      await apiClient.adminRevokeSectCode(authToken, code);
      setCodes((prev) => prev.map((c) => (c.code === code ? { ...c, status: 'revoked' } : c)));
      soundEngine.playClick();
      onToast('ok', `已作废开宗邀请码 ${code}`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : '作废失败');
    }
  };

  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingLimits) return;
    setSavingLimits(true);
    try {
      const res = await apiClient.adminUpdateSettings(authToken, {
        sectMaxRewardStones: Math.max(0, Math.min(10000, Math.floor(Number(stonesLimitDraft) || 0))),
        sectMaxRewardTickets: Math.max(0, Math.min(20, Math.floor(Number(ticketsLimitDraft) || 0))),
        sectDailyRewardLimit: Math.max(1, Math.min(50, Math.floor(Number(dailyLimitDraft) || 1))),
      });
      setLimits({
        sectMaxRewardStones: res.settings.sectMaxRewardStones,
        sectMaxRewardTickets: res.settings.sectMaxRewardTickets,
        sectDailyRewardLimit: res.settings.sectDailyRewardLimit,
      });
      soundEngine.playVictory();
      onToast('ok', '已更新全服宗门任务防刷奖励上限');
    } catch (err) {
      soundEngine.playWrong();
      onToast('err', err instanceof Error ? err.message : '保存上限失败');
    } finally {
      setSavingLimits(false);
    }
  };

  const openSectDetail = async (sect: AdminSectSummary) => {
    soundEngine.playClick();
    setInspectingSect(sect);
    setMaxMembersDraft(String(sect.maxMembers));
    setLoadingDetail(true);
    try {
      const res = await apiClient.adminGetSectDetail(authToken, sect.id);
      setDetailDepts(res.departments);
      setDetailMembers(res.members);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : '读取宗门详情失败');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleToggleFreeze = async (sect: AdminSectSummary) => {
    const nextStatus = sect.status === 'frozen' ? 'active' : 'frozen';
    try {
      await apiClient.adminUpdateSect(authToken, sect.id, { status: nextStatus });
      setSects((prev) => prev.map((s) => (s.id === sect.id ? { ...s, status: nextStatus } : s)));
      soundEngine.playCorrect(false);
      onToast('ok', nextStatus === 'frozen' ? `已冻结宗门【${sect.name}】` : `已解冻宗门【${sect.name}】`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : '操作失败');
    }
  };

  const handleDeleteSect = async (sect: AdminSectSummary) => {
    if (!window.confirm(`确定要彻底解散宗门【${sect.name}】吗？该宗门的所有部门、任务与成员归属将被清空。`)) {
      return;
    }
    try {
      await apiClient.adminDeleteSect(authToken, sect.id);
      setSects((prev) => prev.filter((s) => s.id !== sect.id));
      if (inspectingSect?.id === sect.id) setInspectingSect(null);
      soundEngine.playClick();
      onToast('ok', `已解散宗门【${sect.name}】`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : '解散失败');
    }
  };

  const handleUpdateSectCapacity = async () => {
    if (!inspectingSect) return;
    const cap = Math.max(5, Math.min(500, Math.floor(Number(maxMembersDraft) || 50)));
    try {
      await apiClient.adminUpdateSect(authToken, inspectingSect.id, { maxMembers: cap });
      setSects((prev) =>
        prev.map((s) => (s.id === inspectingSect.id ? { ...s, maxMembers: cap } : s))
      );
      setInspectingSect({ ...inspectingSect, maxMembers: cap });
      soundEngine.playVictory();
      onToast('ok', `已将【${inspectingSect.name}】人数上限调整为 ${cap} 人`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : '调整人数上限失败');
    }
  };

  const handleTransferMaster = async (member: AdminSectDetailMember) => {
    if (!inspectingSect) return;
    if (!window.confirm(`确定将【${inspectingSect.name}】门主之位转让给【${member.playerName}】吗？`)) {
      return;
    }
    try {
      await apiClient.adminUpdateSect(authToken, inspectingSect.id, {
        transferMasterUserId: member.userId,
      });
      await fetchAll();
      await openSectDetail({
        ...inspectingSect,
        masterUserId: member.userId,
        masterName: member.playerName,
        masterUsername: member.username,
      });
      soundEngine.playVictory();
      onToast('ok', `已将门主转让给【${member.playerName}】`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : '转让失败');
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Anti-abuse Sect Reward Limits */}
      <section className="rounded-2xl border border-amber-500/30 bg-slate-900/75 p-4">
        <form onSubmit={handleSaveLimits} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">宗门任务防刷奖励上限</h2>
                <p className="text-[11px] text-slate-400">
                  限制门主发布单次挑战任务的最高奖励与每名成员每日领奖次数（当前：{limits.sectMaxRewardStones} 灵石 / {limits.sectMaxRewardTickets} 天机签 / 日限 {limits.sectDailyRewardLimit} 次）
                </p>
              </div>
            </div>
            <button
              type="submit"
              disabled={savingLimits}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-110 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {savingLimits ? '保存中…' : '保存上限'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-300 font-medium">单任务灵石上限</span>
              <input
                type="number"
                min={0}
                max={10000}
                value={stonesLimitDraft}
                onChange={(e) => setStonesLimitDraft(e.target.value)}
                className="w-24 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-amber-200 text-sm font-bold text-center outline-none focus:border-amber-400"
              />
            </label>
            <label className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-300 font-medium">单任务天机签上限</span>
              <input
                type="number"
                min={0}
                max={20}
                value={ticketsLimitDraft}
                onChange={(e) => setTicketsLimitDraft(e.target.value)}
                className="w-24 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-fuchsia-200 text-sm font-bold text-center outline-none focus:border-fuchsia-400"
              />
            </label>
            <label className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-300 font-medium">成员每日领奖次数</span>
              <input
                type="number"
                min={1}
                max={50}
                value={dailyLimitDraft}
                onChange={(e) => setDailyLimitDraft(e.target.value)}
                className="w-24 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-cyan-200 text-sm font-bold text-center outline-none focus:border-cyan-400"
              />
            </label>
          </div>
        </form>
      </section>

      {/* 2. Sect Create Code Generator */}
      <section className="rounded-2xl border border-purple-500/30 bg-slate-900/75 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-400/40 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-purple-300" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">签发「开宗邀请码」（开宗令）</h2>
              <p className="text-[11px] text-slate-400">
                普通玩家须凭管理员签发的开宗邀请码方可创建宗门成为门主
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={fetchAll}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> 刷新
          </button>
        </div>

        <form onSubmit={handleGenerateCode} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="备注用途（如：三年级一班-张老师）"
            maxLength={60}
            className="md:col-span-5 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-purple-400 outline-none text-xs sm:text-sm text-white placeholder:text-slate-500"
          />
          <label className="md:col-span-2 flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-400">
            <span>次数</span>
            <input
              type="number"
              min={1}
              max={100}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              className="w-12 bg-transparent text-right font-bold text-white outline-none"
            />
          </label>
          <label className="md:col-span-2 flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-400">
            <span>人数上限</span>
            <input
              type="number"
              min={5}
              max={500}
              value={maxMembers}
              onChange={(e) => setMaxMembers(e.target.value)}
              className="w-12 bg-transparent text-right font-bold text-white outline-none"
            />
          </label>
          <select
            value={expiresInDays}
            onChange={(e) => setExpiresInDays(e.target.value)}
            className="md:col-span-1 px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-200 outline-none cursor-pointer"
          >
            <option value="7">7天</option>
            <option value="30">30天</option>
            <option value="90">90天</option>
            <option value="0">永久</option>
          </select>
          <button
            type="submit"
            disabled={creatingCode}
            className="md:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-gradient-to-r from-purple-400 to-fuchsia-500 hover:brightness-110 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {creatingCode ? '签发中…' : '签发开宗令'}
          </button>
        </form>

        {/* Codes List */}
        {codes.length === 0 ? (
          <div className="text-xs text-slate-500 text-center py-4">
            暂未签发开宗邀请码，请在上方填写备注后点击「签发开宗令」
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px] text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 px-3">邀请码</th>
                  <th className="py-2 px-3">备注</th>
                  <th className="py-2 px-3">核销进度</th>
                  <th className="py-2 px-3">宗门人数上限</th>
                  <th className="py-2 px-3">有效期</th>
                  <th className="py-2 px-3">状态</th>
                  <th className="py-2 px-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {codes.map((c) => {
                  const expired = Boolean(c.expiresAt && Date.now() > c.expiresAt);
                  const exhausted = c.usedCount >= c.maxUses;
                  const active = c.status === 'active' && !expired && !exhausted;
                  return (
                    <tr key={c.code} className="hover:bg-slate-800/35">
                      <td className="py-2.5 px-3 font-mono font-extrabold text-amber-200">
                        {c.code}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{c.note || '—'}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-200">
                        {c.usedCount} / {c.maxUses}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{c.maxMembers} 人</td>
                      <td className="py-2.5 px-3 text-slate-400">{formatDateTime(c.expiresAt)}</td>
                      <td className="py-2.5 px-3">
                        {active ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold">
                            可用
                          </span>
                        ) : c.status === 'revoked' ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 font-bold">
                            已作废
                          </span>
                        ) : exhausted ? (
                          <span className="px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-300 font-bold">
                            已核销
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 font-bold">
                            已过期
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyText(c.code)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                          >
                            {copiedCode === c.code ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-300" /> 已复制
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> 复制
                              </>
                            )}
                          </button>
                          {c.status === 'active' && !exhausted && (
                            <button
                              type="button"
                              onClick={() => handleRevokeCode(c.code)}
                              className="px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 font-bold cursor-pointer"
                            >
                              作废
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. Active Sects Oversight Table */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-cyan-300" />
            <h2 className="text-sm font-bold text-white">全服宗门名录（{sects.length}）</h2>
          </div>
        </div>

        {loading && sects.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">正在加载宗门列表…</div>
        ) : sects.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            暂无已建立的宗门，签发「开宗邀请码」交给门主后即可创建
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px] text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-[11px] text-slate-400">
                  <th className="py-3 px-4">宗门名称 / 宣言</th>
                  <th className="py-3 px-3">门主</th>
                  <th className="py-3 px-3">规模（成员 / 堂口 / 任务）</th>
                  <th className="py-3 px-3">招徒码</th>
                  <th className="py-3 px-3">状态</th>
                  <th className="py-3 px-4 text-right">管理操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/75">
                {sects.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/35">
                    <td className="py-3 px-4">
                      <div className="font-bold text-white">{s.name}</div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[240px]">
                        {s.motto || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-amber-200 text-xs">{s.masterName}</div>
                      <div className="text-[11px] text-slate-500">@{s.masterUsername}</div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-300">
                      <div>
                        成员 <strong className="text-white">{s.memberCount}</strong>/{s.maxMembers} · 堂口{' '}
                        <strong className="text-cyan-300">{s.deptCount}</strong>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        累计发布 {s.taskCount} 次挑战任务
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-cyan-200">{s.joinCode}</td>
                    <td className="py-3 px-3">
                      {s.status === 'frozen' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-500/20 border border-rose-400/50 text-rose-200">
                          <Ban className="w-3 h-3" /> 已冻结
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 border border-emerald-400/40 text-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> 正常
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openSectDetail(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> 详情
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleFreeze(s)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                            s.status === 'frozen'
                              ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/40 text-emerald-200'
                              : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/40 text-amber-200'
                          }`}
                        >
                          {s.status === 'frozen' ? '解冻' : '冻结'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSect(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> 解散
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sect Detail Modal */}
      {inspectingSect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-cyan-400/40 bg-slate-900 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
              <div>
                <h3 className="font-serif-sc text-lg font-bold text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-cyan-300" />
                  {inspectingSect.name}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  招徒码：{inspectingSect.joinCode} · 开宗令：{inspectingSect.createdViaCode || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingSect(null)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Adjust capacity */}
              <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-300">宗门成员人数上限</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={5}
                    max={500}
                    value={maxMembersDraft}
                    onChange={(e) => setMaxMembersDraft(e.target.value)}
                    className="w-20 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-sm font-bold text-white text-center outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleUpdateSectCapacity}
                    className="px-3 py-1 rounded-lg bg-cyan-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    更新上限
                  </button>
                </div>
              </div>

              {loadingDetail ? (
                <div className="text-center text-xs text-slate-400 py-6">加载部门与成员中…</div>
              ) : (
                <>
                  <div>
                    <h4 className="text-xs font-bold text-cyan-300 mb-2">
                      下级堂口 / 部门（{detailDepts.length}）
                    </h4>
                    {detailDepts.length === 0 ? (
                      <div className="text-xs text-slate-500">门主尚未创建下级部门</div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {detailDepts.map((d) => (
                          <div
                            key={d.id}
                            className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 text-xs"
                          >
                            <div className="font-bold text-white flex items-center justify-between">
                              <span>{d.name}</span>
                              <span className="font-mono text-[10px] text-cyan-300">
                                码: {d.joinCode}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{d.levelLabel}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-amber-300 mb-2 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" /> 宗门成员（{detailMembers.length}）
                    </h4>
                    <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60">
                      {detailMembers.map((m) => (
                        <div
                          key={m.userId}
                          className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-bold text-white flex items-center gap-1.5">
                              <span>{m.playerName}</span>
                              <span className="text-slate-500 font-normal">@{m.username}</span>
                              {m.role === 'master' && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                                  <Crown className="w-3 h-3" /> 门主
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              堂口：{m.departmentName} · 英语 {m.englishClearedCount ?? 0}/{getEnglishTotalStages()}关 · 数学 {m.mathClearedCount ?? 0}/{MATH_TOTAL_STAGES}关
                            </div>
                          </div>
                          {m.role !== 'master' && (
                            <button
                              type="button"
                              onClick={() => handleTransferMaster(m)}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[11px] font-bold cursor-pointer"
                            >
                              设为门主
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
