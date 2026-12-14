import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Edit3,
  KeyRound,
  RefreshCw,
  Save,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { getEnglishTotalStages, MATH_TOTAL_STAGES } from '../data/stageProgress';
import { apiClient } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';
import { AdminGachaPanel } from './AdminGachaPanel';
import { AdminSectPanel } from './AdminSectPanel';
import type {
  AdminUpdateUserPayload,
  AdminUserRecord,
  AdminUsersSummary,
  UserAccountStatus,
  UserRole,
} from '../types/game';

interface AdminConsoleProps {
  onBack: () => void;
}

type StatusFilter = 'all' | 'active' | 'banned' | 'admin';

interface EditDraft {
  playerName: string;
  spiritStones: string;
  gachaTickets: string;
  englishUnlockedStage: string;
  mathUnlockedStage: string;
  pendingTribulations: number;
  clearTribulationCooldown: boolean;
  status: UserAccountStatus;
  role: UserRole;
  newPassword: string;
}

function formatTimestamp(ts: number): string {
  if (!ts) return '—';
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({ onBack }) => {
  const { authToken, authUser, guestTrialMinutes, setGuestTrialMinutes, refreshCloudProfile } =
    useGameStore(
      useShallow((s) => ({
        authToken: s.authToken,
        authUser: s.authUser,
        guestTrialMinutes: s.guestTrialMinutes,
        setGuestTrialMinutes: s.setGuestTrialMinutes,
        refreshCloudProfile: s.refreshCloudProfile,
      }))
    );

  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [summary, setSummary] = useState<AdminUsersSummary>({
    totalUsers: 0,
    activeUsers: 0,
    bannedUsers: 0,
    adminUsers: 0,
    totalSpiritStones: 0,
    activeRooms: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [activeTab, setActiveTab] = useState<'users' | 'sects' | 'gacha'>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const [editingUser, setEditingUser] = useState<AdminUserRecord | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [trialMinutesDraft, setTrialMinutesDraft] = useState<string>(String(guestTrialMinutes));
  const [savingSettings, setSavingSettings] = useState(false);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 3200);
  }, []);

  const fetchUsers = useCallback(async () => {
    if (!authToken) {
      setError('未检测到登录凭证，请重新登录管理员账号');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.adminGetUsers(authToken);
      setUsers(res.users);
      setSummary(res.summary);
      if (typeof res.settings?.guestTrialMinutes === 'number') {
        setGuestTrialMinutes(res.settings.guestTrialMinutes);
        setTrialMinutesDraft(String(res.settings.guestTrialMinutes));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '拉取用户列表失败');
    } finally {
      setLoading(false);
    }
  }, [authToken, setGuestTrialMinutes]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const recomputeSummary = useCallback((nextUsers: AdminUserRecord[]) => {
    setSummary((prev) => ({
      ...prev,
      totalUsers: nextUsers.length,
      activeUsers: nextUsers.filter((u) => u.status === 'active').length,
      bannedUsers: nextUsers.filter((u) => u.status === 'banned').length,
      adminUsers: nextUsers.filter((u) => u.role === 'admin').length,
      totalSpiritStones: nextUsers.reduce((acc, u) => acc + u.spiritStones, 0),
    }));
  }, []);

  const applyUpdatedUser = useCallback(
    async (updated: AdminUserRecord) => {
      setUsers((prev) => {
        const next = prev.map((u) => (u.id === updated.id ? updated : u));
        recomputeSummary(next);
        return next;
      });
      if (authUser && updated.id === authUser.id) {
        await refreshCloudProfile();
      }
    },
    [authUser, recomputeSummary, refreshCloudProfile]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'active' && u.status !== 'active') return false;
      if (filter === 'banned' && u.status !== 'banned') return false;
      if (filter === 'admin' && u.role !== 'admin') return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.playerName.toLowerCase().includes(q) ||
        u.inviteCode.toLowerCase().includes(q) ||
        (u.invitedBy ?? '').toLowerCase().includes(q)
      );
    });
  }, [users, filter, searchQuery]);

  const openEditModal = (u: AdminUserRecord) => {
    soundEngine.playClick();
    setEditingUser(u);
    setEditDraft({
      playerName: u.playerName,
      spiritStones: String(u.spiritStones),
      gachaTickets: String(u.gachaTickets ?? 0),
      englishUnlockedStage: String(u.englishUnlockedStage ?? 1),
      mathUnlockedStage: String(u.mathUnlockedStage ?? 1),
      pendingTribulations: u.pendingTribulations > 0 ? 1 : 0,
      clearTribulationCooldown: false,
      status: u.status,
      role: u.role,
      newPassword: '',
    });
  };

  const closeEditModal = () => {
    if (savingEdit) return;
    setEditingUser(null);
    setEditDraft(null);
  };

  const handleQuickToggleStatus = async (u: AdminUserRecord) => {
    if (!authToken || busyUserId) return;
    const isProtected = u.isCoreAdmin || u.id === authUser?.id;
    if (isProtected) return;
    const nextStatus: UserAccountStatus = u.status === 'banned' ? 'active' : 'banned';
    setBusyUserId(u.id);
    try {
      const res = await apiClient.adminUpdateUser(authToken, u.id, { status: nextStatus });
      await applyUpdatedUser(res.user);
      soundEngine.playCorrect(false);
      showToast(
        'ok',
        nextStatus === 'banned'
          ? `已封禁账号【${u.username}】`
          : `已解封账号【${u.username}】`
      );
    } catch (err) {
      soundEngine.playWrong();
      showToast('err', err instanceof Error ? err.message : '操作失败');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleQuickGrantStones = async (u: AdminUserRecord, delta: number) => {
    if (!authToken || busyUserId) return;
    setBusyUserId(u.id);
    try {
      const res = await apiClient.adminUpdateUser(authToken, u.id, {
        spiritStonesDelta: delta,
      });
      await applyUpdatedUser(res.user);
      soundEngine.playVictory();
      showToast(
        'ok',
        `已为【${u.username}】${delta >= 0 ? '发放' : '扣除'} ${Math.abs(delta).toLocaleString()} 灵石（当前 ${res.user.spiritStones.toLocaleString()}）`
      );
    } catch (err) {
      soundEngine.playWrong();
      showToast('err', err instanceof Error ? err.message : '修改灵石失败');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSaveTrialSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || savingSettings) return;
    const mins = Math.floor(Number(trialMinutesDraft));
    if (!Number.isFinite(mins) || mins < 0 || mins > 1440) {
      showToast('err', '试玩分钟数需为 0 ~ 1440 之间的整数（0 表示关闭试玩）');
      return;
    }
    setSavingSettings(true);
    try {
      const res = await apiClient.adminUpdateSettings(authToken, {
        guestTrialMinutes: mins,
      });
      setGuestTrialMinutes(res.settings.guestTrialMinutes);
      setTrialMinutesDraft(String(res.settings.guestTrialMinutes));
      soundEngine.playVictory();
      showToast(
        'ok',
        res.settings.guestTrialMinutes === 0
          ? '已关闭游客免费试玩（游客须登录/注册后方可游玩）'
          : `已将全服游客免费试玩时长修改为 ${res.settings.guestTrialMinutes} 分钟`
      );
    } catch (err) {
      soundEngine.playWrong();
      showToast('err', err instanceof Error ? err.message : '保存系统设置失败');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !editingUser || !editDraft) return;
    const stonesNum = Math.floor(Number(editDraft.spiritStones));
    if (!Number.isFinite(stonesNum) || stonesNum < 0) {
      showToast('err', '请输入有效的灵石数量（>= 0）');
      return;
    }
    const isProtected = editingUser.isCoreAdmin || editingUser.id === authUser?.id;
    const ticketsNum = Math.max(0, Math.min(99999, Math.floor(Number(editDraft.gachaTickets) || 0)));
    const engStageNum = Math.max(1, Math.min(getEnglishTotalStages(), Math.floor(Number(editDraft.englishUnlockedStage) || 1)));
    const mathStageNum = Math.max(1, Math.min(MATH_TOTAL_STAGES, Math.floor(Number(editDraft.mathUnlockedStage) || 1)));
    const payload: AdminUpdateUserPayload = {
      playerName: editDraft.playerName.trim(),
      spiritStones: stonesNum,
      gachaTickets: ticketsNum,
      englishUnlockedStage: engStageNum,
      mathUnlockedStage: mathStageNum,
      pendingTribulations: editDraft.pendingTribulations,
      clearTribulationCooldown: editDraft.clearTribulationCooldown,
    };
    if (!isProtected) {
      payload.status = editDraft.status;
      payload.role = editDraft.role;
    }
    if (editDraft.newPassword.trim().length > 0) {
      payload.newPassword = editDraft.newPassword.trim();
    }

    setSavingEdit(true);
    try {
      const res = await apiClient.adminUpdateUser(authToken, editingUser.id, payload);
      await applyUpdatedUser(res.user);
      soundEngine.playVictory();
      showToast('ok', `已保存【${res.user.username}】的账号与修为信息`);
      setEditingUser(null);
      setEditDraft(null);
    } catch (err) {
      soundEngine.playWrong();
      showToast('err', err instanceof Error ? err.message : '保存失败');
    } finally {
      setSavingEdit(false);
    }
  };

  if (authUser?.role !== 'admin') {
    return (
      <div className="min-h-screen w-full bg-[#060913] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-rose-500/40 bg-slate-950/95 p-6 text-center space-y-4">
          <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
          <h2 className="font-serif-sc text-xl font-bold text-white">无权进入仙门执事台</h2>
          <p className="text-sm text-slate-400">
            仅仙门管理员账号可访问用户管理后台，请使用管理员账号登录后重试。
          </p>
          <button
            onClick={onBack}
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold transition cursor-pointer"
          >
            返回仙殿
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#060913] text-slate-100 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 px-4 md:px-8 py-4 bg-slate-950/95 border-b border-amber-500/20">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                soundEngine.playClick();
                onBack();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> 返回仙殿
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 flex items-center justify-center shadow-[0_0_20px_rgba(251,191,36,0.35)]">
                <Shield className="w-5 h-5 text-slate-950" />
              </div>
              <div>
                <h1 className="font-serif-sc text-lg sm:text-xl font-bold text-amber-100 flex items-center gap-2">
                  仙门执事台
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 border border-amber-400/45 text-amber-200">
                    管理员：{authUser.username}
                  </span>
                </h1>
                <p className="text-[11px] text-slate-400">
                  道友名册 · 宗门建宗令与监管 · 试玩时长与防刷上限
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('users');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activeTab === 'users'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" /> 道友与试玩
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('sects');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activeTab === 'sects'
                    ? 'bg-purple-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" /> 宗门管理
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('gacha');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activeTab === 'gacha'
                    ? 'bg-fuchsia-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" /> 抽卡配置
              </button>
            </div>

            {activeTab === 'users' && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  fetchUsers();
                }}
                disabled={loading}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 text-xs sm:text-sm font-bold transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                刷新列表
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6 space-y-5">
        {/* Toast feedback */}
        {toast && (
          <div
            className={`px-4 py-3 rounded-2xl border text-sm font-semibold flex items-center justify-between gap-3 ${
              toast.type === 'ok'
                ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-200'
                : 'bg-rose-950/80 border-rose-400/50 text-rose-200'
            }`}
          >
            <span>{toast.text}</span>
            <button
              onClick={() => setToast(null)}
              className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'sects' && authToken ? (
          <AdminSectPanel authToken={authToken} onToast={showToast} />
        ) : activeTab === 'gacha' && authToken ? (
          <AdminGachaPanel authToken={authToken} onToast={showToast} />
        ) : (
          <>
        {/* Summary Metrics */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>总道友数</span>
              <Users className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-2xl font-black text-white mt-1.5">{summary.totalUsers}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              含 {summary.adminUsers} 名仙门管理员
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-950/20 p-4">
            <div className="flex items-center justify-between text-xs text-emerald-300/80">
              <span>正常账号</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-emerald-200 mt-1.5">{summary.activeUsers}</div>
            <div className="text-[11px] text-emerald-300/70 mt-0.5">可正常登录与云同步</div>
          </div>

          <div className="rounded-2xl border border-rose-500/25 bg-rose-950/20 p-4">
            <div className="flex items-center justify-between text-xs text-rose-300/80">
              <span>已封禁账号</span>
              <Ban className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl font-black text-rose-200 mt-1.5">{summary.bannedUsers}</div>
            <div className="text-[11px] text-rose-300/70 mt-0.5">已禁止登录与上榜</div>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-amber-950/20 p-4">
            <div className="flex items-center justify-between text-xs text-amber-300/80">
              <span>全服灵石总量</span>
              <Coins className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-black text-amber-200 mt-1.5">
              {summary.totalSpiritStones.toLocaleString()}
            </div>
            <div className="text-[11px] text-amber-300/70 mt-0.5">
              当前在线演武房 {summary.activeRooms} 间
            </div>
          </div>
        </section>

        {/* System Settings: Guest Trial Duration */}
        <section className="rounded-2xl border border-cyan-500/30 bg-slate-900/75 p-4">
          <form
            onSubmit={handleSaveTrialSettings}
            className="flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-cyan-300" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                  <span>游客免费试玩时长设置</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-cyan-500/20 border border-cyan-400/40 text-cyan-200">
                    当前：{guestTrialMinutes === 0 ? '已关闭试玩' : `${guestTrialMinutes} 分钟`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  未登录游客进入首场对局后开始计时，到期后需注册/登录继续；设为 0 则关闭免费试玩（范围 0~1440 分钟）
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {[0, 3, 5, 10, 15, 30].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTrialMinutesDraft(String(m))}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      Number(trialMinutesDraft) === m
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                        : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-cyan-400/60'
                    }`}
                  >
                    {m === 0 ? '0分(禁)' : `${m}分`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={1440}
                  step={1}
                  required
                  value={trialMinutesDraft}
                  onChange={(e) => setTrialMinutesDraft(e.target.value)}
                  className="w-20 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-sm font-bold text-cyan-200 text-center"
                />
                <span className="text-xs text-slate-400">分钟</span>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 text-xs font-extrabold transition cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingSettings ? '保存中…' : '保存设置'}
              </button>
            </div>
          </form>
        </section>

        {/* Search & Filter Bar */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索用户名、道号、邀请码或邀请人…"
              className="w-full pl-10 pr-9 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400/70 outline-none text-sm text-white placeholder:text-slate-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `全部 (${summary.totalUsers})` },
                { id: 'active', label: `正常 (${summary.activeUsers})` },
                { id: 'banned', label: `已封禁 (${summary.bannedUsers})` },
                { id: 'admin', label: `管理员 (${summary.adminUsers})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  filter === tab.id
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        {/* Error / Loading / Table */}
        {error ? (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-6 text-center space-y-3">
            <div className="text-rose-200 font-semibold">{error}</div>
            <button
              onClick={fetchUsers}
              className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-100 text-xs font-bold cursor-pointer"
            >
              重新加载
            </button>
          </div>
        ) : loading && users.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center text-slate-400 text-sm">
            正在读取仙门道友名册…
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center text-slate-400 text-sm">
            没有符合条件的道友账号
          </div>
        ) : (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/75 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/80 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4 font-bold">账号 / 道号</th>
                    <th className="py-3 px-3 font-bold">状态</th>
                    <th className="py-3 px-3 font-bold">双学科闯关进度</th>
                    <th className="py-3 px-3 font-bold">灵石</th>
                    <th className="py-3 px-3 font-bold">战绩 / 邀请</th>
                    <th className="py-3 px-3 font-bold">最近活跃</th>
                    <th className="py-3 px-4 font-bold text-right">管理操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {filteredUsers.map((u) => {
                    const isProtected = u.isCoreAdmin || u.id === authUser.id;
                    const isBusy = busyUserId === u.id;
                    const cooldownActive = Boolean(
                      u.tribulationCooldownUntil && u.tribulationCooldownUntil > Date.now()
                    );
                    return (
                      <tr
                        key={u.id}
                        className={`transition hover:bg-slate-800/40 ${
                          u.status === 'banned' ? 'bg-rose-950/15' : ''
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-white">{u.username}</span>
                            {u.isCoreAdmin ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 border border-amber-400/50 text-amber-200">
                                <Crown className="w-3 h-3" /> 核心管理员
                              </span>
                            ) : u.role === 'admin' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-500/20 border border-purple-400/50 text-purple-200">
                                <Shield className="w-3 h-3" /> 管理员
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                            <span>道号：{u.playerName}</span>
                            <span>· 邀请码 {u.inviteCode}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          {u.status === 'banned' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/20 border border-rose-400/50 text-rose-200">
                              <Ban className="w-3.5 h-3.5" /> 已封禁
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 border border-emerald-400/40 text-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5" /> 正常
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="font-mono font-semibold text-cyan-200 text-xs">
                            英：第 {u.englishUnlockedStage ?? 1}/{getEnglishTotalStages()} 关（通 {u.englishClearedCount ?? 0}）
                          </div>
                          <div className="font-mono font-semibold text-amber-200 text-xs mt-0.5">
                            数：第 {u.mathUnlockedStage ?? 1}/{MATH_TOTAL_STAGES} 关（通 {u.mathClearedCount ?? 0}）
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                            {u.pendingTribulations > 0 && (
                              <span className="text-amber-300">· 待渡劫</span>
                            )}
                            {cooldownActive && <span className="text-rose-300">· 天劫冷却中</span>}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 font-bold text-amber-200">
                              <Coins className="w-3.5 h-3.5 text-amber-400" />
                              {u.spiritStones.toLocaleString()}
                            </span>
                            <button
                              onClick={() => handleQuickGrantStones(u, 1000)}
                              disabled={isBusy}
                              title="快速发放 +1000 灵石"
                              className="px-1.5 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-400 text-amber-200 hover:text-slate-950 border border-amber-400/40 text-[10px] font-extrabold transition cursor-pointer disabled:opacity-40"
                            >
                              +1000
                            </button>
                          </div>
                          {(u.gachaTickets ?? 0) > 0 && (
                            <div className="text-[11px] text-fuchsia-300 mt-0.5 flex items-center gap-1">
                              <Ticket className="w-3 h-3" /> 天机签 {u.gachaTickets}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-xs text-slate-300">
                          <div>
                            {u.totalWins} 胜 / {u.totalMatches} 场 · 最高 {u.bestCombo} 连击
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            错词 {u.wrongWordsCount} · 邀请 {u.invitedCount} 人
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-xs text-slate-400">
                          <div>{formatTimestamp(u.updatedAt)}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            注册 {formatTimestamp(u.createdAt)}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openEditModal(u)}
                              disabled={isBusy}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-bold transition cursor-pointer disabled:opacity-40"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> 编辑
                            </button>
                            <button
                              onClick={() => handleQuickToggleStatus(u)}
                              disabled={isProtected || isBusy}
                              title={
                                isProtected
                                  ? '核心管理员或当前登录账号不可封禁'
                                  : u.status === 'banned'
                                    ? '恢复账号正常状态'
                                    : '封禁该账号'
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition ${
                                isProtected
                                  ? 'bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed'
                                  : u.status === 'banned'
                                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/45 text-emerald-200 cursor-pointer'
                                    : 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-400/45 text-rose-200 cursor-pointer'
                              }`}
                            >
                              {u.status === 'banned' ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" /> 解封
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3.5 h-3.5" /> 封禁
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </section>
          )}
          </>
        )}
      </main>

      {/* Edit User Modal */}
      {editingUser && editDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-amber-400/40 bg-slate-900 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-300" />
                <div>
                  <h2 className="font-serif-sc text-base sm:text-lg font-bold text-white">
                    编辑道友信息 · {editingUser.username}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    修改将即时写入云端数据库
                    {editingUser.id === authUser.id ? '并同步刷新本地状态' : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={closeEditModal}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 overflow-y-auto">
              {/* 道号 */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  道号显示名称（2~16 字）
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={16}
                  value={editDraft.playerName}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, playerName: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-sm text-white"
                />
              </div>

              {/* 灵石 */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  灵石数量
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={999999999}
                    required
                    value={editDraft.spiritStones}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, spiritStones: e.target.value })
                    }
                    className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-sm text-amber-200 font-bold"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[-1000, 1000, 10000, 100000].map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      onClick={() => {
                        const cur = Math.max(0, Math.floor(Number(editDraft.spiritStones) || 0));
                        const next = Math.max(0, Math.min(999999999, cur + delta));
                        setEditDraft({ ...editDraft, spiritStones: String(next) });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-amber-500/25 border border-slate-700 hover:border-amber-400/50 text-xs font-bold text-amber-200 transition cursor-pointer"
                    >
                      {delta > 0 ? `+${delta.toLocaleString()}` : delta.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              {/* 天机签（抽卡券） */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
                  <Ticket className="w-3.5 h-3.5 text-fuchsia-300" />
                  天机签（抽卡券余额）
                </label>
                <input
                  type="number"
                  min={0}
                  max={99999}
                  value={editDraft.gachaTickets}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, gachaTickets: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-fuchsia-400 outline-none text-sm text-fuchsia-200 font-bold"
                />
              </div>

              {/* 双学科闯关进度 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-cyan-200 mb-1.5">
                    英语当前解锁关（1 ~ {getEnglishTotalStages()}）
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={getEnglishTotalStages()}
                    value={editDraft.englishUnlockedStage}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, englishUnlockedStage: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-sm text-cyan-100 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-amber-200 mb-1.5">
                    小学数学当前解锁关（1 ~ {MATH_TOTAL_STAGES}）
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={MATH_TOTAL_STAGES}
                    value={editDraft.mathUnlockedStage}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, mathUnlockedStage: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-sm text-amber-100 font-mono font-bold"
                  />
                </div>
              </div>

              {/* 应劫设置 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    应劫破境资格
                  </label>
                  <select
                    value={editDraft.pendingTribulations}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        pendingTribulations: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-xs sm:text-sm text-white"
                  >
                    <option value={0}>未开启 (0)</option>
                    <option value={1}>已开启可应劫 (1)</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 w-full cursor-pointer text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={editDraft.clearTribulationCooldown}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          clearTribulationCooldown: e.target.checked,
                        })
                      }
                      className="accent-amber-400 w-4 h-4"
                    />
                    <span>清除天劫失败计数与冷却</span>
                  </label>
                </div>
              </div>

              {/* 账号状态 & 角色权限 */}
              {(() => {
                const isProtected =
                  editingUser.isCoreAdmin || editingUser.id === authUser.id;
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">
                        账号状态
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'active', label: '正常' },
                            { id: 'banned', label: '封禁' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isProtected}
                            onClick={() => setEditDraft({ ...editDraft, status: opt.id })}
                            className={`py-2 rounded-xl text-xs font-bold border transition ${
                              editDraft.status === opt.id
                                ? opt.id === 'banned'
                                  ? 'bg-rose-500 text-white border-rose-400'
                                  : 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-slate-950 text-slate-400 border-slate-700'
                            } ${isProtected ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">
                        账号身份
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'user', label: '普通道友' },
                            { id: 'admin', label: '管理员' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isProtected}
                            onClick={() => setEditDraft({ ...editDraft, role: opt.id })}
                            className={`py-2 rounded-xl text-xs font-bold border transition ${
                              editDraft.role === opt.id
                                ? opt.id === 'admin'
                                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                                  : 'bg-cyan-500 text-slate-950 border-cyan-400'
                                : 'bg-slate-950 text-slate-400 border-slate-700'
                            } ${isProtected ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {isProtected && (
                      <div className="sm:col-span-2 text-[11px] text-amber-300/80">
                        * 核心管理员（游凌枫）及当前登录账号受保护，不可封禁或取消管理员身份
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 重置密码（选填） */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                  重置登录密码（选填，留空则不修改）
                </label>
                <input
                  type="password"
                  minLength={4}
                  maxLength={32}
                  value={editDraft.newPassword}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, newPassword: e.target.value })
                  }
                  placeholder="留空不修改；如需重置请输入 4~32 位新密码"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold transition cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-110 text-slate-950 text-sm font-extrabold transition cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? '保存中…' : '保存修改'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
