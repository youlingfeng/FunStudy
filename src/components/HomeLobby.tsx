import React, { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  BookOpen,
  Building2,
  Calculator,
  Clock,
  Cloud,
  Coins,
  Crown,
  Flame,
  Globe,
  Keyboard,
  Lock,
  Pencil,
  Shield,
  Shirt,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { getCharacterById } from '../data/characters';
import { getDomainById } from '../data/domains';
import { getPetById } from '../data/pets';
import {
  ARENAS,
  getRealmByIndex,
  MAJOR_REALMS,
  REALM_STAGES,
} from '../data/realms';
import { getSkinById, RARITY_STYLE_MAP } from '../data/skins';
import { VOCAB_BOOKS } from '../data/vocab';
import { getArtifactById, getSpiritWeaponById } from '../data/weapons';
import { MATH_GRADES } from '../engines/mathQuestionEngine';
import { apiClient } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import { loadVocabManifest } from '../engines/vocabLoader';
import { useGameStore } from '../store/useGameStore';
import type { BattleMode, MySectPayload, PvpQuestionCount, QuestionPreference, VocabManifest } from '../types/game';
import { HeroAuraDisplay } from './HeroAuraDisplay';
import { HeroCardVfxOverlay } from './HeroCardVfxOverlay';
import { RealmConduitBar } from './RealmConduitBar';
import { useHeroCardShowcase } from '../hooks/useHeroCardShowcase';
import { isAppPaused, subscribeAppPause } from '../utils/renderActivity';

interface HomeLobbyProps {
  onStartBattle: (mode: BattleMode) => void;
  onOpenOnlinePk: () => void;
  onOpenWardrobe: () => void;
  onOpenWrongWords: () => void;
  onOpenCodex: () => void;
  onOpenAuth: () => void;
  onOpenLeaderboard: () => void;
  onOpenSect: () => void;
  onOpenGacha: () => void;
  onOpenAdmin: () => void;
}

function formatCooldown(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

interface GuestTrialAuthButtonProps {
  authUsername: string | null;
  guestTrialMinutes: number;
  guestTrialStartedAt: number | null;
  onClick: () => void;
}

const GuestTrialAuthButton: React.FC<GuestTrialAuthButtonProps> = React.memo(
  ({ authUsername, guestTrialMinutes, guestTrialStartedAt, onClick }) => {
    const [nowTs, setNowTs] = useState(() => Date.now());

    useEffect(() => {
      if (authUsername || !guestTrialStartedAt || guestTrialMinutes <= 0) return;
      let id: number | null = null;
      const sync = () => {
        if (isAppPaused()) {
          if (id !== null) {
            window.clearInterval(id);
            id = null;
          }
          return;
        }
        setNowTs(Date.now());
        if (id === null) {
          id = window.setInterval(() => setNowTs(Date.now()), 1000);
        }
      };
      const unsub = subscribeAppPause(sync);
      sync();
      return () => {
        unsub();
        if (id !== null) window.clearInterval(id);
      };
    }, [authUsername, guestTrialMinutes, guestTrialStartedAt]);

    const totalMs = Math.max(0, guestTrialMinutes) * 60 * 1000;
    const remMs = authUsername
      ? Number.POSITIVE_INFINITY
      : totalMs <= 0
        ? 0
        : guestTrialStartedAt
          ? Math.max(0, guestTrialStartedAt + totalMs - nowTs)
          : totalMs;
    const locked = !authUsername && remMs <= 0;

    return (
      <button
        onClick={onClick}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
          authUsername
            ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/45 text-emerald-200'
            : locked
              ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/60 text-amber-200'
              : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/45 text-cyan-200'
        }`}
      >
        <Cloud className="w-4 h-4" />
        {authUsername
          ? `${authUsername} · 邀请码`
          : locked
            ? '🔒 试玩结束 · 注册继续'
            : guestTrialStartedAt
              ? `登录 / 注册（试玩剩 ${formatCooldown(remMs)}）`
              : `登录 / 注册（试玩 ${guestTrialMinutes} 分钟）`}
      </button>
    );
  }
);

interface TribulationBreakthroughBarProps {
  isMaxRealm: boolean;
  realm: ReturnType<typeof getRealmByIndex>;
  nextRealm: ReturnType<typeof getRealmByIndex>;
  canAttempt: boolean;
  tribulationFailCount: number;
  tribulationCooldownUntil: number | null;
  pendingWrongCount: number;
  onStartTribulation: () => void;
}

const TribulationBreakthroughBar: React.FC<TribulationBreakthroughBarProps> = React.memo(
  ({
    isMaxRealm,
    realm,
    nextRealm,
    canAttempt,
    tribulationFailCount,
    tribulationCooldownUntil,
    pendingWrongCount,
    onStartTribulation,
  }) => {
    const [nowTs, setNowTs] = useState(() => Date.now());

    useEffect(() => {
      if (!tribulationCooldownUntil || tribulationCooldownUntil <= Date.now()) return;
      let id: number | null = null;
      const sync = () => {
        if (isAppPaused()) {
          if (id !== null) {
            window.clearInterval(id);
            id = null;
          }
          return;
        }
        setNowTs(Date.now());
        if (id === null) {
          id = window.setInterval(() => setNowTs(Date.now()), 1000);
        }
      };
      const unsub = subscribeAppPause(sync);
      sync();
      return () => {
        unsub();
        if (id !== null) window.clearInterval(id);
      };
    }, [tribulationCooldownUntil]);

    const cooldownMs = tribulationCooldownUntil ? Math.max(0, tribulationCooldownUntil - nowTs) : 0;
    const isCooldownActive = cooldownMs > 0;
    const effectiveFailCount = isCooldownActive
      ? 3
      : tribulationCooldownUntil && nowTs >= tribulationCooldownUntil
        ? 0
        : tribulationFailCount;
    const readyTribulation = canAttempt && !isCooldownActive;

    return (
      <div
        className={`rounded-xl p-3 border flex flex-wrap items-center justify-between gap-3 ${
          readyTribulation
            ? 'bg-gradient-to-r from-purple-900/75 via-fuchsia-900/55 to-amber-900/55 border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
            : isCooldownActive
              ? 'bg-gradient-to-r from-rose-950/75 via-slate-900/90 to-slate-900/90 border-rose-500/50'
              : 'bg-gradient-to-r from-slate-900/85 via-purple-950/40 to-slate-900/85 border-purple-500/35'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {isCooldownActive ? (
            <Clock className="w-5 h-5 shrink-0 text-rose-400 animate-pulse" />
          ) : readyTribulation ? (
            <Crown className="w-5 h-5 shrink-0 text-amber-300 animate-bounce" />
          ) : (
            <Lock className="w-5 h-5 shrink-0 text-slate-400" />
          )}
          <div className="min-w-0">
            <div className="font-serif-sc font-bold text-xs sm:text-sm text-white">
              {isMaxRealm
                ? '应劫而升 · 已臻无极天尊圆满之境'
                : isCooldownActive
                  ? `应劫而升 · 天雷反噬静修冷却中（剩余 ${formatCooldown(cooldownMs)}）`
                  : readyTribulation
                    ? `应劫而升已开启！（胜出晋升【${nextRealm.fullName}】· 渡劫后需再通关解锁）`
                    : `应劫而升 · 需先在「单人问道闯关」通过 1 个单元解锁`}
            </div>
            <div className="text-[11px] text-slate-300/90 mt-0.5">
              {isCooldownActive
                ? '连续 3 次应劫失败需静修 1 小时，冷却结束后自动恢复 3 次应劫机会'
                : `规则：至少 ${Math.max(20, realm.tribulationQuestionCount)} 题（优先收录 ${pendingWrongCount} 道闯关错题）· 错 1 题即失败 · 剩余机会 ${Math.max(0, 3 - effectiveFailCount)}/3`}
            </div>
          </div>
        </div>
        <button
          disabled={!readyTribulation}
          onClick={() => {
            if (!readyTribulation) return;
            soundEngine.playThunder(realm.majorIndex + 1);
            onStartTribulation();
          }}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition shadow-lg shrink-0 ${
            readyTribulation
              ? 'bg-gradient-to-r from-amber-300 to-fuchsia-400 text-slate-950 hover:brightness-110 cursor-pointer'
              : isCooldownActive
                ? 'bg-rose-950/90 border border-rose-500/50 text-rose-300 cursor-not-allowed'
                : 'bg-slate-800 border border-slate-700 text-slate-400 cursor-not-allowed'
          }`}
        >
          {isMaxRealm
            ? '已圆满'
            : isCooldownActive
              ? `⏳ 冷却 ${formatCooldown(cooldownMs)}`
              : readyTribulation
                ? '⚡ 立即应劫而升'
                : '🔒 通关单元解锁'}
        </button>
      </div>
    );
  }
);

export const HomeLobby: React.FC<HomeLobbyProps> = ({
  onStartBattle,
  onOpenOnlinePk,
  onOpenWardrobe,
  onOpenWrongWords,
  onOpenCodex,
  onOpenAuth,
  onOpenLeaderboard,
  onOpenSect,
  onOpenGacha,
  onOpenAdmin,
}) => {
  const {
    playerName,
    setPlayerName,
    realmIndex,
    spiritStones,
    gachaTickets,
    totalWins,
    totalMatches,
    bestCombo,
    selectedSubject,
    setSelectedSubject,
    selectedBook,
    setSelectedBook,
    selectedMathGrade,
    setSelectedMathGrade,
    selectedUnit,
    setSelectedUnit,
    questionPreference,
    setQuestionPreference,
    selectedArena,
    setSelectedArena,
    equippedCharacterId,
    equippedSkins,
    equippedWeaponId,
    equippedArtifactId,
    equippedPetId,
    equippedDomainId,
    pvpQuestionCount,
    setPvpQuestionCount,
    wrongWords,
    englishCampaign,
    mathCampaign,
    pendingTribulations,
    tribulationFailCount,
    tribulationCooldownUntil,
    tribulationWrongQueue,
    guestTrialMinutes,
    guestTrialStartedAt,
    authUser,
    authToken,
    muted,
    toggleMute,
    canAttemptTribulation,
    addDevTestStones,
    devSetRealmIndex,
    devUnlockAllStages,
    devSetMathStage,
    devGrantTribulationChances,
    devClearTribulationCooldown,
    devSeedWrongWords,
    devResetProgress,
    devResetGuestLimit,
  } = useGameStore(
    useShallow((s) => ({
      playerName: s.playerName,
      setPlayerName: s.setPlayerName,
      realmIndex: s.realmIndex,
      spiritStones: s.spiritStones,
      gachaTickets: s.gachaTickets,
      totalWins: s.totalWins,
      totalMatches: s.totalMatches,
      bestCombo: s.bestCombo,
      selectedSubject: s.selectedSubject,
      setSelectedSubject: s.setSelectedSubject,
      selectedBook: s.selectedBook,
      setSelectedBook: s.setSelectedBook,
      selectedMathGrade: s.selectedMathGrade,
      setSelectedMathGrade: s.setSelectedMathGrade,
      selectedUnit: s.selectedUnit,
      setSelectedUnit: s.setSelectedUnit,
      questionPreference: s.questionPreference,
      setQuestionPreference: s.setQuestionPreference,
      selectedArena: s.selectedArena,
      setSelectedArena: s.setSelectedArena,
      equippedCharacterId: s.equippedCharacterId,
      equippedSkins: s.equippedSkins,
      equippedWeaponId: s.equippedWeaponId,
      equippedArtifactId: s.equippedArtifactId,
      equippedPetId: s.equippedPetId,
      equippedDomainId: s.equippedDomainId,
      pvpQuestionCount: s.pvpQuestionCount,
      setPvpQuestionCount: s.setPvpQuestionCount,
      wrongWords: s.wrongWords,
      englishCampaign: s.englishCampaign,
      mathCampaign: s.mathCampaign,
      pendingTribulations: s.pendingTribulations,
      tribulationFailCount: s.tribulationFailCount,
      tribulationCooldownUntil: s.tribulationCooldownUntil,
      tribulationWrongQueue: s.tribulationWrongQueue,
      guestTrialMinutes: s.guestTrialMinutes,
      guestTrialStartedAt: s.guestTrialStartedAt,
      authUser: s.authUser,
      authToken: s.authToken,
      muted: s.muted,
      toggleMute: s.toggleMute,
      canAttemptTribulation: s.canAttemptTribulation,
      addDevTestStones: s.addDevTestStones,
      devSetRealmIndex: s.devSetRealmIndex,
      devUnlockAllStages: s.devUnlockAllStages,
      devSetMathStage: s.devSetMathStage,
      devGrantTribulationChances: s.devGrantTribulationChances,
      devClearTribulationCooldown: s.devClearTribulationCooldown,
      devSeedWrongWords: s.devSeedWrongWords,
      devResetProgress: s.devResetProgress,
      devResetGuestLimit: s.devResetGuestLimit,
    }))
  );

  const isLocalDev =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);

  const [showDevPanel, setShowDevPanel] = useState(false);
  const [devToast, setDevToast] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(playerName);
  const [manifest, setManifest] = useState<VocabManifest | null>(null);
  const [mySect, setMySect] = useState<MySectPayload | null>(null);
  const [, setCooldownTick] = useState(0);

  useEffect(() => {
    loadVocabManifest().then((m) => setManifest(m));
  }, []);

  useEffect(() => {
    if (!authToken) return;
    let alive = true;
    apiClient
      .getMySect(authToken)
      .then((res) => {
        if (alive) setMySect(res);
      })
      .catch(() => {
        if (alive) setMySect(null);
      });
    return () => {
      alive = false;
    };
  }, [authToken]);

  // Single one-shot timeout at exact cooldown expiry (no 1-second full-lobby re-renders!)
  useEffect(() => {
    if (!tribulationCooldownUntil) return;
    const remain = tribulationCooldownUntil - Date.now();
    if (remain <= 0) return;
    const id = window.setTimeout(() => setCooldownTick((n) => n + 1), remain + 50);
    return () => window.clearTimeout(id);
  }, [tribulationCooldownUntil]);

  const realm = getRealmByIndex(realmIndex);
  const isMaxRealm = realmIndex >= REALM_STAGES.length - 1;
  const nextRealm = isMaxRealm ? realm : getRealmByIndex(realmIndex + 1);
  const hero = getCharacterById(equippedCharacterId);
  const skin = getSkinById(equippedSkins[hero.id] ?? hero.defaultSkinId);
  const weapon = getSpiritWeaponById(equippedWeaponId);
  const artifact = getArtifactById(equippedArtifactId);
  const pet = getPetById(equippedPetId);
  const activeDomain = getDomainById(equippedDomainId);

  const heroShowcase = useHeroCardShowcase({
    weapon,
    artifact,
    pet,
    autoSchedule: true,
    triggerOnChange: true,
  });
  const activeArena = ARENAS.find((a) => a.id === selectedArena) ?? ARENAS[0];
  const wrongCount = Object.keys(wrongWords).length;
  const isCooldownActive = Boolean(tribulationCooldownUntil && tribulationCooldownUntil > Date.now());
  const canAttemptNow = canAttemptTribulation();
  const readyTribulation = canAttemptNow && !isCooldownActive;
  const totalClearedEnglish =
    (englishCampaign?.primary?.clearedUnits?.length ?? 0) +
    (englishCampaign?.middle?.clearedUnits?.length ?? 0) +
    (englishCampaign?.high?.clearedUnits?.length ?? 0);
  const totalClearedMath =
    (mathCampaign?.math_low?.clearedStages?.length ?? 0) +
    (mathCampaign?.math_mid?.clearedStages?.length ?? 0) +
    (mathCampaign?.math_high?.clearedStages?.length ?? 0);
  const totalClearedStages = totalClearedEnglish + totalClearedMath;
  const realmSubPct = Math.min(100, Math.round((realm.subIndex / realm.subCount) * 100));
  const pendingWrongCount = Math.max(
    tribulationWrongQueue?.length ?? 0,
    Object.keys(wrongWords).length
  );
  const currentBookUnits = manifest?.books?.[selectedBook]?.units ?? 0;

  const saveName = () => {
    setPlayerName(nameDraft);
    setEditingName(false);
  };

  const notifyDev = (msg: string) => {
    setDevToast(msg);
    window.setTimeout(() => {
      setDevToast((cur) => (cur === msg ? null : cur));
    }, 2400);
  };

  const jumpToMajorRealm = (majorIdx: number) => {
    const firstIdx = REALM_STAGES.findIndex((r) => r.majorIndex === majorIdx);
    if (firstIdx >= 0) {
      devSetRealmIndex(firstIdx);
      notifyDev(`已切换境界至【${REALM_STAGES[firstIdx].fullName}】`);
    }
  };

  return (
    <div className="min-h-screen w-full relative bg-[#060913] text-slate-100 overflow-x-hidden flex flex-col">
      <div className="fixed inset-0 pointer-events-none z-0">
        <img
          src={activeArena.imageUrl}
          alt=""
          className="w-full h-full object-cover opacity-22 blur-[2px] scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060913]/85 via-[#060913]/75 to-[#060913]" />
      </div>

      {/* ===== TOP NAVIGATION BAR ===== */}
      <header className="relative z-20 px-4 md:px-8 pt-4 pb-3 bg-slate-950/90 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-600 flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.45)]">
              <Swords className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-calligraphy text-3xl md:text-4xl text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-cyan-200 tracking-wider">
                  词剑问仙
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 border border-cyan-400/40 text-cyan-200">
                  英语 · 数学 双学科 PK
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                国风仙侠学习竞技 PK · 6282 词卷 + 小学 1~6 年级数学 · 好友联机
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs sm:text-sm font-bold">
              <Coins className="w-4 h-4 text-amber-300" />
              <span>{spiritStones}</span>
              <span className="text-xs font-normal text-amber-300/80">灵石</span>
              {isLocalDev && (
                <button
                  onClick={() => {
                    soundEngine.playVictory();
                    addDevTestStones(100000);
                  }}
                  title="仅本地 localhost 开发环境可见，线上生产包自动剔除"
                  className="ml-1 px-1.5 py-0.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-black transition cursor-pointer"
                >
                  +10万测试
                </button>
              )}
            </div>

            <GuestTrialAuthButton
              authUsername={authUser?.username ?? null}
              guestTrialMinutes={guestTrialMinutes}
              guestTrialStartedAt={guestTrialStartedAt}
              onClick={() => {
                soundEngine.playClick();
                onOpenAuth();
              }}
            />

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenGacha();
              }}
              className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-fuchsia-500/20 to-amber-500/20 hover:from-fuchsia-500/30 hover:to-amber-500/30 border border-fuchsia-400/50 text-fuchsia-200 text-xs sm:text-sm font-extrabold transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" /> 天机抽卡
              {gachaTickets > 0 && (
                <span className="px-1.5 rounded-full bg-fuchsia-500 text-white text-[10px] font-black">
                  {gachaTickets}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenSect();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-indigo-400/45 text-indigo-200 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-indigo-300" /> 宗门
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenCodex();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-400/45 text-cyan-200 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-cyan-300" /> 仙门宝典
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenLeaderboard();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-400/40 text-amber-200 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-300" /> 仙榜
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenWardrobe();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-purple-400/40 text-purple-200 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Shirt className="w-4 h-4 text-purple-300" /> 万宝仙阁
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenWrongWords();
              }}
              className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-rose-400/40 text-rose-200 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Skull className="w-4 h-4 text-rose-300" /> 错词
              {wrongCount > 0 && (
                <span className="px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
                  {wrongCount}
                </span>
              )}
            </button>

            {authUser?.role === 'admin' && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onOpenAdmin();
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500/25 to-orange-500/25 hover:from-amber-500/35 hover:to-orange-500/35 border border-amber-400/60 text-amber-200 text-xs sm:text-sm font-extrabold shadow-[0_0_16px_rgba(251,191,36,0.22)] transition cursor-pointer"
              >
                <Shield className="w-4 h-4 text-amber-300" /> 管理后台
              </button>
            )}

            {isLocalDev && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setShowDevPanel((v) => !v);
                }}
                title="仅本地 localhost 开发环境可见，线上生产包自动剔除"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                  showDevPanel
                    ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-[0_0_18px_rgba(52,211,153,0.45)]'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/45 text-emerald-200'
                }`}
              >
                <Wrench className="w-4 h-4" />
                测试台
              </button>
            )}

            <button
              onClick={toggleMute}
              className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-300 transition cursor-pointer"
              title={muted ? '开启声音' : '静音'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* ===== LOCAL-ONLY DEV TESTING CONSOLE (localhost / DEV only, stripped from prod) ===== */}
      {isLocalDev && showDevPanel && (
        <div className="relative z-20 px-4 md:px-8 pt-3">
          <div className="max-w-7xl mx-auto rounded-2xl border border-emerald-400/45 bg-slate-950/95 p-3.5 shadow-[0_0_28px_rgba(16,185,129,0.2)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-500/20">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <Wrench className="w-4 h-4" />
                <span>本地开发测试台（仅 localhost 可见 · 线上构建自动剔除）</span>
                {devToast && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-400/50 text-emerald-200 text-[11px] font-bold">
                    ✓ {devToast}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-400">
                提示：进入单人闯关或「应劫而升」后，顶部也提供「跳至最后1题 / 秒答 / 测失败」按钮
              </span>
            </div>

            {/* Row 1: Realm direct jumping */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400 font-bold mr-1">境界直跳：</span>
              <button
                onClick={() => {
                  const next = Math.max(0, realmIndex - 1);
                  devSetRealmIndex(next);
                  notifyDev(`境界 → ${getRealmByIndex(next).fullName}`);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold cursor-pointer"
              >
                -1重
              </button>
              <button
                onClick={() => {
                  const next = Math.min(REALM_STAGES.length - 1, realmIndex + 1);
                  devSetRealmIndex(next);
                  notifyDev(`境界 → ${getRealmByIndex(next).fullName}`);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-bold cursor-pointer"
              >
                +1重
              </button>
              <button
                onClick={() => {
                  const nextMajor = Math.min(MAJOR_REALMS.length - 1, realm.majorIndex + 1);
                  jumpToMajorRealm(nextMajor);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-bold cursor-pointer"
              >
                +1大境
              </button>
              <select
                value={realm.majorIndex}
                onChange={(e) => jumpToMajorRealm(Number(e.target.value))}
                className="px-2 py-1 rounded-lg bg-slate-900 border border-amber-400/45 text-amber-200 font-bold outline-none cursor-pointer"
                title="直接跳转到指定大境界第 1 重"
              >
                {MAJOR_REALMS.map((m) => (
                  <option key={m.majorIndex} value={m.majorIndex}>
                    {m.name}境（共{m.subCount}重）
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  devSetRealmIndex(REALM_STAGES.length - 1);
                  notifyDev('已升至满境【无极天尊 12重】');
                }}
                className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/50 text-fuchsia-200 font-bold cursor-pointer"
              >
                满境(无极12重)
              </button>
              <span className="text-[11px] font-mono text-cyan-300 ml-1">
                当前 {realm.fullName} ({realmIndex + 1}/{REALM_STAGES.length})
              </span>
            </div>

            {/* Row 2: Stages, BOSS, Tribulation & Wrong-Words */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400 font-bold mr-1">关卡/天劫：</span>
              <button
                onClick={() => {
                  soundEngine.playVictory();
                  devUnlockAllStages();
                  notifyDev('已解锁英/数全部关卡（可任选全 7 只山海经 BOSS）');
                }}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-bold cursor-pointer"
              >
                🔓 全解锁英/数关卡(全BOSS)
              </button>
              <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-cyan-400/35 text-cyan-200 font-bold">
                <span>数学当前关:</span>
                <select
                  value={mathCampaign?.[selectedMathGrade]?.unlockedStage ?? 1}
                  onChange={(e) => {
                    const st = Number(e.target.value);
                    devSetMathStage(selectedMathGrade, st);
                    notifyDev(`数学关卡已设为第 ${st} 关`);
                  }}
                  className="bg-transparent text-amber-300 outline-none cursor-pointer"
                >
                  {Array.from({ length: 20 }, (_, i) => i + 1).map((st) => (
                    <option key={st} value={st} className="bg-slate-900 text-white">
                      第{st}关
                    </option>
                  ))}
                </select>
              </label>
              <button
                onClick={() => {
                  soundEngine.playVictory();
                  devGrantTribulationChances(1);
                  notifyDev('已解锁 1 次「应劫而升」资格并清除冷却');
                }}
                className="px-2.5 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/55 text-purple-200 font-bold cursor-pointer"
              >
                ⚡ 解锁1次应劫资格
              </button>
              <button
                onClick={() => {
                  devResetGuestLimit();
                  notifyDev(`已重置游客试玩倒计时（当前 ${guestTrialMinutes} 分钟）`);
                }}
                className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 font-bold cursor-pointer"
              >
                👤 重置游客试玩时长
              </button>
              <button
                onClick={() => {
                  devClearTribulationCooldown();
                  notifyDev('已清除天劫 1 小时冷却并恢复 3/3 次机会');
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 font-bold cursor-pointer"
              >
                ⏱ 清天劫冷却
              </button>
              <button
                onClick={() => {
                  devSeedWrongWords();
                  notifyDev('已注入 5 道测试错题（错词本 & 应劫优先题库生效）');
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 font-bold cursor-pointer"
              >
                💀 注入5道错题
              </button>
              <button
                onClick={() => {
                  devResetProgress();
                  notifyDev('已重置境界与关卡至炼气1重（保留已购外观/灵石）');
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 font-bold cursor-pointer"
              >
                🔄 重置境界与关卡
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MAIN TWO-COLUMN CONTENT ===== */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT COLUMN (5 cols) */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-2xl bg-slate-950/90 border border-slate-700/70 p-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                {editingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && saveName()}
                      maxLength={12}
                      autoFocus
                      className="px-2.5 py-1 rounded-lg bg-slate-900 border border-cyan-400 text-sm text-white outline-none w-32"
                    />
                    <button
                      onClick={saveName}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      保存
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="font-serif-sc text-lg font-bold text-white">{playerName}</span>
                    <button
                      onClick={() => {
                        setNameDraft(playerName);
                        setEditingName(true);
                      }}
                      className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-cyan-300 cursor-pointer"
                      title="修改道号"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>

              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold bg-gradient-to-r ${realm.badgeGradient} text-slate-950 shadow`}
              >
                {realm.fullName} · {realm.title}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  {isMaxRealm
                    ? '✨ 天道无极 · 修行圆满'
                    : readyTribulation
                      ? `⚡ 已获 ${pendingTribulations} 次应劫资格！可应劫破境`
                      : `当前【${realm.majorName}】境（共 ${realm.subCount} 重 · 通关单元即可应劫升级）`}
                </span>
                <span className="font-mono font-bold text-cyan-300">
                  第 {realm.subIndex}/{realm.subCount} 重 · 总 {realm.index + 1}/{REALM_STAGES.length}
                </span>
              </div>
              <div className="relative h-3 w-full rounded-full bg-slate-900/65 border border-cyan-100/25 shadow-[inset_0_2px_5px_rgba(0,0,0,0.85)] overflow-hidden">
                <div
                  className="relative h-full rounded-full overflow-hidden transition-all duration-500"
                  style={{
                    width: `${realmSubPct}%`,
                    boxShadow: '0 0 10px rgba(251,191,36,0.85)',
                  }}
                >
                  <div
                    className="absolute inset-0"
                    style={{
                      backgroundImage:
                        'linear-gradient(90deg, #b45309 0%, #f59e0b 25%, #fef08a 50%, #fbbf24 75%, #b45309 100%)',
                    }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 w-[200%] anim-liquid-wave opacity-80"
                    style={{
                      backgroundImage:
                        'linear-gradient(90deg, rgba(255,251,235,0) 0%, rgba(254,240,138,0.45) 14%, rgba(255,255,255,0.88) 25%, rgba(253,224,71,0.42) 36%, rgba(255,251,235,0) 50%, rgba(254,240,138,0.45) 64%, rgba(255,255,255,0.88) 75%, rgba(253,224,71,0.42) 86%, rgba(255,251,235,0) 100%)',
                    }}
                  />
                  <div className="absolute inset-x-0 top-[1px] h-[3px] bg-gradient-to-b from-white/65 to-transparent" />
                </div>
                <div className="absolute inset-x-1 top-[1px] h-[2px] rounded-full bg-gradient-to-b from-white/25 to-transparent pointer-events-none" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-slate-800/80 text-center">
              <div>
                <div className="text-[11px] text-slate-400">闯关已通关</div>
                <div className="text-xs font-mono font-bold text-emerald-300 mt-0.5">
                  {totalClearedStages} 关 · 应劫 {pendingTribulations}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">战绩胜场</div>
                <div className="text-xs font-mono font-bold text-amber-300 mt-0.5">
                  {totalWins} 胜 / {totalMatches} 场
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">最高连击</div>
                <div className="text-xs font-mono font-bold text-rose-300 mt-0.5">
                  {bestCombo} 连击
                </div>
              </div>
            </div>
          </div>

          <div className="relative flex-1 min-h-[380px] rounded-2xl border border-slate-700/70 bg-slate-950/88 overflow-hidden flex flex-col items-center justify-between pt-11 pb-4 px-5 shadow-2xl">
            <div
              className="absolute inset-0 transition-all duration-500"
              style={{
                background: activeDomain
                  ? `radial-gradient(circle at 50% 45%, ${activeDomain.cardGlow} 0%, transparent 68%)`
                  : 'radial-gradient(circle at 50% 45%, rgba(148,163,184,0.12) 0%, transparent 62%)',
              }}
            />

            <div className="absolute top-3 left-4 right-4 flex items-center justify-between z-20 gap-2">
              <div className="px-3 py-1 rounded-full bg-slate-950/75 border border-white/15 text-xs font-serif-sc text-cyan-200 truncate">
                {mySect?.sect
                  ? `${mySect.sect.name} · ${mySect.myRole === 'master' ? '门主' : '弟子'}`
                  : '化外散修'}
              </div>
              <button
                onClick={onOpenWardrobe}
                className={`px-2.5 py-1 rounded-full border text-[11px] font-bold transition cursor-pointer shrink-0 ${
                  RARITY_STYLE_MAP[skin.rarity].badge
                }`}
              >
                {hero.name}·{skin.name}
              </button>
            </div>

            <div className="relative z-10 my-auto pt-7 sm:pt-9 pb-1 flex items-center justify-center">
              <HeroAuraDisplay
                skin={skin}
                weapon={weapon}
                showWeapon={Boolean(weapon)}
                artifact={artifact}
                showArtifact={Boolean(artifact)}
                sizeClass="h-60 sm:h-68 md:h-72"
                pet={pet}
                showPet={Boolean(pet)}
                artifactPulseKey={heroShowcase.artifactPulseKey}
                petOrbitKey={heroShowcase.petOrbitKey}
                mountFlyInKey={heroShowcase.mountFlyInKey}
                onArtifactClick={() => heroShowcase.triggerArtifact(true)}
                onPetClick={() => heroShowcase.triggerPet(true)}
                onMountClick={() => heroShowcase.triggerMount(true)}
              />
            </div>

            {/* Full-card WebGL VFX overlay (0 FPS while idle; wakes only during artifact phantom / pet orbit / mount swoop!) */}
            <HeroCardVfxOverlay
              event={heroShowcase.vfxEvent}
              className="absolute inset-0 w-full h-full z-[24]"
            />

            <div className="relative z-20 w-full rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" /> 绝学：{hero.ultimate.name}
                </div>
                <span className="text-[11px] text-slate-400 truncate">{hero.ultimate.subtitle}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1.5 border-t border-white/10 text-[11px]">
                <button
                  onClick={onOpenWardrobe}
                  className="text-cyan-200 hover:text-cyan-100 cursor-pointer"
                >
                  ☁ 御风：
                  {weapon ? (
                    <strong>
                      {weapon.rarity}·{weapon.name}
                    </strong>
                  ) : (
                    <span className="text-slate-400">未御剑（点此挑选）</span>
                  )}
                </button>
                <button
                  onClick={onOpenWardrobe}
                  className="text-amber-200 hover:text-amber-100 cursor-pointer"
                >
                  ✦ 法宝：
                  {artifact ? (
                    <strong>
                      {artifact.rarity}·{artifact.name}
                    </strong>
                  ) : (
                    <span className="text-slate-400">未悬护</span>
                  )}
                </button>
                <button
                  onClick={onOpenWardrobe}
                  className="text-emerald-200 hover:text-emerald-100 cursor-pointer"
                >
                  🐾 灵宠：
                  {pet ? (
                    <strong>
                      {pet.rarity}·{pet.name}
                    </strong>
                  ) : (
                    <span className="text-slate-400">未携带</span>
                  )}
                </button>
                <button
                  onClick={onOpenWardrobe}
                  className="text-purple-200 hover:text-purple-100 cursor-pointer"
                >
                  🌌 领域：
                  {activeDomain ? (
                    <strong style={{ color: activeDomain.color }}>
                      {activeDomain.name}
                    </strong>
                  ) : (
                    <span className="text-slate-400">未开启</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN (7 cols) */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          {/* 1. Subject & Scroll Selector (English + Primary Math) */}
          <div className="rounded-2xl bg-slate-950/90 border border-slate-700/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="font-serif-sc text-base md:text-lg font-bold text-white flex items-center gap-2">
                  {selectedSubject === 'math' ? (
                    <Calculator className="w-5 h-5 text-amber-400" />
                  ) : (
                    <BookOpen className="w-5 h-5 text-cyan-400" />
                  )}
                  第一步 · 选择学科与题卷
                </h2>
                <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-900 border border-slate-700/80">
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedSubject('english');
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      selectedSubject === 'english'
                        ? 'bg-cyan-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    英语单词
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedSubject('math');
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      selectedSubject === 'math'
                        ? 'bg-amber-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    小学数学
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {selectedSubject === 'english' && currentBookUnits > 0 && (
                  <select
                    value={selectedUnit}
                    onChange={(e) => setSelectedUnit(Number(e.target.value))}
                    className="text-xs rounded-lg bg-slate-900 border border-cyan-400/40 px-2.5 py-1.5 text-cyan-200 font-medium outline-none cursor-pointer"
                  >
                    <option value={0}>全卷随机（共 {currentBookUnits} 单元）</option>
                    {Array.from({ length: currentBookUnits }, (_, i) => i + 1).map((u) => (
                      <option key={u} value={u}>
                        第 {u} 单元（50 词精练）
                      </option>
                    ))}
                  </select>
                )}
                {selectedSubject === 'math' && (
                  <span className="text-[11px] text-amber-300/90 font-medium">
                    动态智能出题 · 无限题库
                  </span>
                )}
              </div>
            </div>

            {selectedSubject === 'english' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {VOCAB_BOOKS.map((book) => {
                  const active = selectedBook === book.id;
                  const fullCount = manifest?.books?.[book.id]?.count ?? book.words.length;
                  return (
                    <button
                      key={book.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedBook(book.id);
                      }}
                      className={`relative rounded-xl border-2 p-3 text-left transition cursor-pointer ${
                        active
                          ? 'bg-slate-900/95 border-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.22)]'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-gradient-to-r ${book.color} text-slate-950`}
                        >
                          {book.tag}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-cyan-300">
                          {fullCount} 词
                        </span>
                      </div>
                      <div className="font-serif-sc font-bold text-sm text-white">{book.name}</div>
                      <div className="text-[11px] text-amber-300/90 mt-1 font-medium">
                        {book.difficulty}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {MATH_GRADES.map((grade) => {
                  const active = selectedMathGrade === grade.id;
                  return (
                    <button
                      key={grade.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedMathGrade(grade.id);
                      }}
                      className={`relative rounded-xl border-2 p-3 text-left transition cursor-pointer ${
                        active
                          ? 'bg-slate-900/95 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.24)]'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-gradient-to-r ${grade.color} text-slate-950`}
                        >
                          {grade.tag}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-amber-300">
                          速算卷
                        </span>
                      </div>
                      <div className="font-serif-sc font-bold text-sm text-white">{grade.name}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {grade.topics}
                      </div>
                      <div className="text-[11px] text-amber-300/90 mt-1 font-medium">
                        {grade.difficulty}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Question Preference Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              <span className="text-xs text-slate-300 flex items-center gap-1.5 font-medium">
                <Keyboard className="w-4 h-4 text-amber-300" /> 出题流派：
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: 'execute_spell',
                      label: selectedSubject === 'math' ? '⚔ 心算斩杀（推荐）' : '⚔ 拼写斩杀（推荐）',
                      tip:
                        selectedSubject === 'math'
                          ? '平时为四选一速算；当BOSS血量≤35%、真气满100%或每第4回合时触发心算输入斩杀（1.55x破防暴击、时限+5秒）'
                          : '平时为四选一（英译中/中译英/听音辨词）；当BOSS血量≤35%、真气满100%或每第4回合时触发单词拼写斩杀（1.55x破防暴击、时限+5秒）',
                    },
                    {
                      id: 'choice_only',
                      label: '标准四选一',
                      tip: '全程均为四选一选择题，不会出现拼写/输入斩杀题，节奏最快',
                    },
                    {
                      id: 'pure_spell',
                      label: selectedSubject === 'math' ? '纯心算输入' : '纯拼写历练',
                      tip:
                        selectedSubject === 'math'
                          ? '每回合均为手输得数的心算斩杀题（每题限时+5秒，答对即触发1.55x破防暴击）'
                          : '每回合均为单词拼写斩杀题（每题限时+5秒，答对即触发1.55x破防暴击，强效练拼写）',
                    },
                  ] as Array<{ id: QuestionPreference; label: string; tip: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    title={item.tip}
                    onClick={() => {
                      soundEngine.playClick();
                      setQuestionPreference(item.id);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      questionPreference === item.id
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Arena Selector */}
          <div className="rounded-2xl bg-slate-950/90 border border-slate-700/70 p-4">
            <h2 className="font-serif-sc text-base md:text-lg font-bold text-white flex items-center gap-2 mb-2.5">
              <Sparkles className="w-5 h-5 text-amber-400" /> 第二步 · 选择演武秘境
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ARENAS.map((a) => {
                const active = selectedArena === a.id;
                return (
                  <button
                    key={a.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedArena(a.id);
                    }}
                    className={`group relative h-20 rounded-xl overflow-hidden border-2 text-left transition cursor-pointer ${
                      active
                        ? 'border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.3)]'
                        : 'border-slate-800 hover:border-slate-500'
                    }`}
                  >
                    <img
                      src={a.imageUrl}
                      alt={a.name}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                    <div className="relative z-10 h-full p-2 flex flex-col justify-end">
                      <div className="font-serif-sc font-bold text-sm text-white">{a.name}</div>
                      <div className="text-[10px] text-slate-300 truncate">{a.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Battle Launchers (AI + Online Room PK + Local 2P) */}
          <div className="rounded-2xl bg-slate-950/90 border border-slate-700/70 p-4 flex-1 flex flex-col justify-between gap-3">
            <h2 className="font-serif-sc text-base md:text-lg font-bold text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-rose-400" /> 第三步 · 拔剑论道
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Single Player AI Duel / English Unit Campaign */}
              <button
                onClick={() => {
                  soundEngine.playSlash(false);
                  onStartBattle('ai');
                }}
                className="rounded-2xl p-4 bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-700 hover:brightness-110 text-left shadow-lg transition cursor-pointer flex flex-col justify-between overflow-hidden min-w-0"
              >
                <div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold mb-1.5 whitespace-nowrap">
                    <Swords className="w-3 h-3 shrink-0" />
                    山海经邪魔 BOSS · 升级唯一途径
                  </span>
                  <div className="font-calligraphy text-2xl text-white tracking-wider">
                    单人问道闯关
                  </div>
                  {selectedSubject === 'english' ? (
                    (() => {
                      const prog = englishCampaign?.[selectedBook] ?? {
                        unlockedUnit: 1,
                        clearedUnits: [],
                        checkpoints: {},
                      };
                      const cp = prog.checkpoints[prog.unlockedUnit];
                      return (
                        <p className="text-[11px] text-cyan-100/90 mt-1 leading-relaxed">
                          {cp
                            ? cp.retryWrongWords?.length
                              ? `第 ${prog.unlockedUnit} 关（待清错题剩 ${cp.retryWrongWords.length} 题），清剿后通关解锁应劫！`
                              : `第 ${prog.unlockedUnit} 关（${cp.isManualExit ? '已存进度' : '断点'} ${cp.resumeIndex + 1}/${cp.totalWords}「${cp.failedWord}」），下次继续闯关！`
                            : `迎战山海经邪魔 BOSS！已解锁第 ${prog.unlockedUnit} 关，每通关 1 单元解锁 1 次应劫。`}
                        </p>
                      );
                    })()
                  ) : (
                    (() => {
                      const mProg = mathCampaign?.[selectedMathGrade] ?? {
                        unlockedStage: 1,
                        clearedStages: [],
                      };
                      const mCp =
                        mProg.checkpoint && mProg.checkpoint.stage === mProg.unlockedStage
                          ? mProg.checkpoint
                          : null;
                      return (
                        <p className="text-[11px] text-cyan-100/90 mt-1 leading-relaxed">
                          {mCp
                            ? mCp.retryMathQuestions?.length
                              ? `第 ${mProg.unlockedStage} 关（待清错题剩 ${mCp.retryMathQuestions.length} 题），继续进入自动清剿错题！`
                              : `第 ${mProg.unlockedStage} 关（已存进度 ${mCp.resumeIndex + 1}/${mCp.totalQuestions} 题），下次进入自动继续！`
                            : `当前第 ${mProg.unlockedStage} 关（15题 · 错4题失败），斩杀山海经 BOSS 获灵石并解锁应劫！`}
                        </p>
                      );
                    })()
                  )}
                </div>
                <div className="mt-3 text-xs font-extrabold text-white/95">
                  {selectedSubject === 'english'
                    ? '选择关卡出剑 →'
                    : mathCampaign?.[selectedMathGrade]?.checkpoint?.stage ===
                        (mathCampaign?.[selectedMathGrade]?.unlockedStage ?? 1)
                      ? '继续上次进度 →'
                      : '迎战邪魔 BOSS →'}
                </div>
              </button>

              {/* Online Room Invite PK */}
              <button
                onClick={() => {
                  soundEngine.playSlash(true);
                  onOpenOnlinePk();
                }}
                className="rounded-2xl p-4 bg-gradient-to-br from-amber-500 via-orange-600 to-rose-600 hover:brightness-110 text-left shadow-[0_10px_28px_rgba(249,115,22,0.28)] transition cursor-pointer flex flex-col justify-between overflow-hidden min-w-0"
              >
                <div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/30 text-amber-100 text-[10px] font-bold mb-1.5 whitespace-nowrap">
                    <Globe className="w-3 h-3 shrink-0" /> 联机真人 PK
                  </span>
                  <div className="font-calligraphy text-2xl text-white tracking-wider">
                    好友房间约战
                  </div>
                  <p className="text-[11px] text-amber-50/95 mt-1 leading-relaxed">
                    发房间邀请码或链接邀好友在线 PK，也支持随机匹配！
                  </p>
                </div>
                <div className="mt-3 text-xs font-extrabold text-white">进入联机厅 →</div>
              </button>

              {/* Local 2P Split PK with Question Count Selector (Clean Non-Overflow Layout!) */}
              <div className="rounded-2xl p-4 bg-gradient-to-br from-purple-700/90 via-fuchsia-800/80 to-slate-900 border border-purple-400/40 flex flex-col justify-between overflow-hidden min-w-0">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-purple-100 text-[10px] font-bold mb-1.5 whitespace-nowrap">
                    <Users className="w-3 h-3 shrink-0" /> 极速同屏
                  </span>
                  <div className="font-calligraphy text-2xl text-white tracking-wider">
                    同屏双雄论剑
                  </div>
                  <p className="text-[10px] text-purple-100/85 mt-1 leading-snug">
                    独立随机零等待 · 6连击爆2x大招！左(ASDF) vs 右(JKL;) · 对手随机门派
                  </p>
                  <div className="mt-2">
                    <select
                      value={pvpQuestionCount}
                      onChange={(e) => setPvpQuestionCount(Number(e.target.value) as PvpQuestionCount)}
                      title="选择本局题量（自动分配血量）"
                      className="w-full min-w-0 truncate text-[10px] rounded-lg bg-slate-950/85 border border-amber-300/40 px-2 py-1 text-amber-200 font-bold outline-none cursor-pointer"
                    >
                      <option value={10}>10题(200血)</option>
                      <option value={15}>15题(300血)</option>
                      <option value={20}>20题(400血)</option>
                      <option value={30}>30题(600血)</option>
                    </select>
                  </div>
                </div>
                <button
                  onClick={() => {
                    soundEngine.playSlash(true);
                    onStartBattle('local_pvp');
                  }}
                  className="mt-2.5 w-full py-1.5 rounded-xl bg-white/95 hover:bg-white text-purple-800 font-extrabold text-xs transition cursor-pointer"
                >
                  开启 {pvpQuestionCount} 题极速 PK →
                </button>
              </div>
            </div>

            {/* 应劫而升 (Tribulation Breakthrough Bar — isolated cooldown ticker) */}
            <TribulationBreakthroughBar
              isMaxRealm={isMaxRealm}
              realm={realm}
              nextRealm={nextRealm}
              canAttempt={canAttemptNow}
              tribulationFailCount={tribulationFailCount}
              tribulationCooldownUntil={tribulationCooldownUntil}
              pendingWrongCount={pendingWrongCount}
              onStartTribulation={() => onStartBattle('tribulation')}
            />
          </div>
        </section>
      </main>

      {/* BOTTOM REALM ROADMAP: Transparent Glass Conduit Pipe + Flowing Liquid Gold + Sliding Boundary Window */}
      <footer className="relative z-10 px-4 md:px-8 pb-4 pt-1">
        <div className="max-w-7xl mx-auto rounded-2xl bg-slate-950/80 border border-amber-400/25 px-3.5 py-2 shadow-xl">
          <RealmConduitBar realmIndex={realmIndex} />
        </div>
      </footer>
    </div>
  );
};
