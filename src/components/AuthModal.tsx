import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Gift,
  LogIn,
  LogOut,
  RefreshCw,
  Share2,
  Shield,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { apiClient } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import { useGameStore } from '../store/useGameStore';

interface AuthModalProps {
  initialInviteCode?: string;
  /** True when opened automatically because an unregistered guest completed 5 free questions */
  guestLimitReached?: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialInviteCode = '',
  guestLimitReached = false,
  onClose,
}) => {
  const {
    authToken,
    authUser,
    guestTrialMinutes,
    exportCloudProfile,
    setAuthSession,
    logoutAuth,
  } = useGameStore(
    useShallow((s) => ({
      authToken: s.authToken,
      authUser: s.authUser,
      guestTrialMinutes: s.guestTrialMinutes,
      exportCloudProfile: s.exportCloudProfile,
      setAuthSession: s.setAuthSession,
      logoutAuth: s.logoutAuth,
    }))
  );

  const [tab, setTab] = useState<'login' | 'register'>(
    initialInviteCode || guestLimitReached ? 'register' : 'login'
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState(initialInviteCode.toUpperCase());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      if (tab === 'register') {
        const res = await apiClient.register({
          username,
          password,
          inviteCode: inviteCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || undefined,
          initialProfile: exportCloudProfile(),
        });
        setAuthSession(res.token, res.user, res.profile);
        soundEngine.playVictory();
        setSuccessMsg(
          res.inviteBonusStones
            ? `注册成功！已绑定本地修为上云，使用邀请码额外获赠 +${res.inviteBonusStones} 灵石！`
            : '注册成功！已自动将本地修为、皮肤与错词本同步至云端。'
        );
      } else {
        const res = await apiClient.login({ username, password });
        setAuthSession(res.token, res.user, res.profile);
        soundEngine.playCorrect(true);
        setSuccessMsg('登录成功！已从云端拉取最新修为与皮肤存档。');
      }
    } catch (err) {
      soundEngine.playWrong();
      setError(err instanceof Error ? err.message : '操作失败，请确认后台服务已启动');
    } finally {
      setLoading(false);
    }
  };

  const handleManualSync = async () => {
    if (!authToken) return;
    setLoading(true);
    setError(null);
    try {
      await apiClient.syncProfile(authToken, exportCloudProfile());
      const fresh = await apiClient.getProfile(authToken);
      setAuthSession(authToken, fresh.user, fresh.profile);
      soundEngine.playCorrect(false);
      setSuccessMsg('云端存档同步完成！');
    } catch (err) {
      setError(err instanceof Error ? err.message : '同步失败');
    } finally {
      setLoading(false);
    }
  };

  const copyInviteLink = () => {
    if (!authUser) return;
    const link = `${window.location.origin}/?invite=${authUser.inviteCode}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    setCopied(true);
    soundEngine.playClick();
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <div className="w-full max-w-md rounded-3xl border border-cyan-400/35 bg-gradient-to-b from-slate-900 to-slate-950 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-cyan-400" />
            <h2 className="font-serif-sc text-lg font-bold text-white">
              {authUser ? '云端仙籍 · 好友邀请码' : '登录 / 注册云端仙籍'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {guestLimitReached && !authUser && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/20 border border-amber-400/60 text-amber-100 text-xs leading-relaxed font-medium">
              ✨{' '}
              <strong>
                {guestTrialMinutes <= 0
                  ? '当前需登录或注册账号后方可进入闯关与 PK！'
                  : `免费试玩时长（${guestTrialMinutes} 分钟）已结束！`}
              </strong>
              请先注册或登录账号即可继续无限畅玩全部关卡、应劫而升与联机 PK，本地已获得的灵石、闯关进度与修为将自动同步保留。
            </div>
          )}
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-medium">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-medium">
              {successMsg}
            </div>
          )}

          {authUser ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">当前云端账号</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-lg font-bold text-white">{authUser.username}</span>
                    {authUser.role === 'admin' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-extrabold">
                        <Shield className="w-3 h-3" /> 管理员
                      </span>
                    )}
                  </div>
                  {authUser.invitedBy && (
                    <div className="text-[11px] text-emerald-300 mt-0.5">
                      受道友【{authUser.invitedBy}】接引入仙门
                    </div>
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold">
                  ✓ 云存档已开启
                </span>
              </div>

              {/* Personal Invite Code Card */}
              <div className="rounded-2xl bg-gradient-to-br from-amber-500/15 via-purple-500/10 to-cyan-500/15 border border-amber-400/40 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                    <Gift className="w-4 h-4 text-amber-300" /> 我的专属拉新邀请码
                  </span>
                  <span className="text-[11px] text-cyan-200 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> 已成功邀请 {authUser.invitedCount} 人
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 bg-slate-950/80 rounded-xl px-4 py-2.5 border border-white/10">
                  <span className="font-mono text-2xl font-black tracking-[0.25em] text-amber-300">
                    {authUser.inviteCode}
                  </span>
                  <button
                    onClick={copyInviteLink}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold transition cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? '已复制链接' : '复制邀请链接'}
                  </button>
                </div>

                <p className="text-[11px] text-slate-300 flex items-center gap-1">
                  <Share2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  好友填写你的邀请码或通过链接注册后，双方各立得 <strong className="text-amber-300">+150 灵石</strong>！
                </p>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  disabled={loading}
                  onClick={handleManualSync}
                  className="flex-1 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> 立即云同步
                </button>
                <button
                  onClick={() => {
                    logoutAuth();
                    setSuccessMsg(null);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-rose-900/60 border border-slate-700 text-slate-300 hover:text-rose-200 text-sm font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" /> 退出登录
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
                <button
                  onClick={() => {
                    setTab('login');
                    setError(null);
                  }}
                  className={`py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    tab === 'login'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LogIn className="w-4 h-4" /> 登录账号
                </button>
                <button
                  onClick={() => {
                    setTab('register');
                    setError(null);
                  }}
                  className={`py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    tab === 'register'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <UserPlus className="w-4 h-4" /> 注册仙籍
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">用户名 / 道号</label>
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="2~16 位中英文或数字"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">密码</label>
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="至少 4 位密码"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 text-sm text-white outline-none"
                  />
                </div>

                {tab === 'register' && (
                  <div>
                    <label className="block text-xs text-amber-300 mb-1">
                      道友邀请码（选填 · 填写立得 +150 灵石）
                    </label>
                    <input
                      value={inviteCode}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      onChange={(e) => setInviteCode(e.target.value)}
                      onBlur={(e) =>
                        setInviteCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8))
                      }
                      placeholder="例如：XJ8K2M（可留空）"
                      maxLength={8}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-amber-500/40 focus:border-amber-300 text-sm font-mono uppercase tracking-widest text-amber-200 outline-none"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 font-extrabold text-sm shadow-lg transition disabled:opacity-50 cursor-pointer"
                >
                  {loading
                    ? '正在连通仙界云端...'
                    : tab === 'register'
                      ? '注册并迁移本地进度上云'
                      : '立即登录并同步存档'}
                </button>

                <p className="text-[11px] text-slate-400 text-center">
                  注册账号后即可登上「全服仙榜」，并在多设备同步境界、灵石、皮肤与错词本。
                </p>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
