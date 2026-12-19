import React, { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  BookOpen,
  Building2,
  Cloud,
  Coins,
  Pencil,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { getCharacterById } from '../data/characters';
import { getDomainById } from '../data/domains';
import { getPetById } from '../data/pets';
import { getSkinById, RARITY_STYLE_MAP } from '../data/skins';
import {
  getEnglishClearedCount,
  getEnglishTotalStages,
  getEnglishUnlockedGlobalStage,
  getMathClearedCount,
  getMathUnlockedGlobalStage,
  globalMathToGradeStage,
  globalStageToBookUnit,
  MATH_TOTAL_STAGES,
} from '../data/stageProgress';
import { RETREAT_BOOKS } from '../data/vocab';
import { getArtifactById, getSpiritWeaponById } from '../data/weapons';
import { apiClient } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import { loadVocabManifest } from '../engines/vocabLoader';
import { useHeroCardShowcase } from '../hooks/useHeroCardShowcase';
import { useGameStore } from '../store/useGameStore';
import type { BattleMode, MySectPayload, VocabManifest } from '../types/game';
import { isAppPaused, subscribeAppPause } from '../utils/renderActivity';
import { CelestialPalaceBackdrop } from './CelestialPalaceBackdrop';
import { HeroAuraDisplay } from './HeroAuraDisplay';
import { HeroCardVfxOverlay } from './HeroCardVfxOverlay';
import {
  InlineWardrobePanel,
  type InlineWardrobeTab,
  type WardrobeLivePreview,
} from './InlineWardrobePanel';
import { LobbyScenicPortalGrid } from './LobbyScenicPortalGrid';
import { SpiritGourdVineNav } from './SpiritGourdVineNav';
import { ZhulongSubjectSwitcher } from './ZhulongSubjectSwitcher';

/** Background Celestial Palace highest golden-halo roof crest coordinates (screen UV [0..1, 0..1]) */
const PALACE_GATE_ROOF_UV: [number, number] = [0.74, 0.19];
const PALACE_GATE_ROOF_ORIGIN = { xRatio: 0.74, yRatio: 0.19 };

interface HomeLobbyProps {
  onStartBattle: (mode: BattleMode) => void;
  onOpenLocalPvpSetup: () => void;
  onOpenOnlinePk: () => void;
  onOpenWardrobe?: () => void;
  onOpenWrongWords: () => void;
  onOpenCodex: () => void;
  onOpenAuth: () => void;
  onOpenLeaderboard: () => void;
  onOpenSect: () => void;
  onOpenRetreat: () => void;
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
        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer shrink-0 ${
          authUsername
            ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-300/45 text-emerald-100'
            : locked
              ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-300/65 text-amber-100'
              : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-300/45 text-cyan-100'
        }`}
      >
        <Cloud className="w-3 h-3" />
        {authUsername
          ? '邀请码'
          : locked
            ? '🔒 试玩结束 · 注册'
            : guestTrialStartedAt
              ? `登录/注册（剩 ${formatCooldown(remMs)}）`
              : `登录/注册（试玩 ${guestTrialMinutes} 分）`}
      </button>
    );
  }
);

export const HomeLobby: React.FC<HomeLobbyProps> = ({
  onStartBattle,
  onOpenLocalPvpSetup,
  onOpenOnlinePk,
  onOpenWrongWords,
  onOpenCodex,
  onOpenAuth,
  onOpenLeaderboard,
  onOpenSect,
  onOpenRetreat,
  onOpenGacha,
  onOpenAdmin,
}) => {
  const {
    playerName,
    setPlayerName,
    spiritStones,
    gachaTickets,
    selectedSubject,
    setSelectedSubject,
    equippedCharacterId,
    equippedSkins,
    equippedWeaponId,
    equippedArtifactId,
    equippedPetId,
    equippedDomainId,
    wrongWords,
    masteredWrongWords,
    englishCampaign,
    retreatProgress,
    mathCampaign,
    subjectStats,
    localPvpStats,
    tribulationBySubject,
    guestTrialMinutes,
    guestTrialStartedAt,
    authUser,
    authToken,
    muted,
    toggleMute,
    canAttemptTribulation,
    addDevTestStones,
    devUnlockAllStages,
    devGrantTribulationChances,
    devClearTribulationCooldown,
    devSeedWrongWords,
    devResetProgress,
    devResetGuestLimit,
  } = useGameStore(
    useShallow((s) => ({
      playerName: s.playerName,
      setPlayerName: s.setPlayerName,
      spiritStones: s.spiritStones,
      gachaTickets: s.gachaTickets,
      selectedSubject: s.selectedSubject,
      setSelectedSubject: s.setSelectedSubject,
      equippedCharacterId: s.equippedCharacterId,
      equippedSkins: s.equippedSkins,
      equippedWeaponId: s.equippedWeaponId,
      equippedArtifactId: s.equippedArtifactId,
      equippedPetId: s.equippedPetId,
      equippedDomainId: s.equippedDomainId,
      wrongWords: s.wrongWords,
      masteredWrongWords: s.masteredWrongWords,
      englishCampaign: s.englishCampaign,
      retreatProgress: s.retreatProgress,
      mathCampaign: s.mathCampaign,
      subjectStats: s.subjectStats,
      localPvpStats: s.localPvpStats,
      tribulationBySubject: s.tribulationBySubject,
      guestTrialMinutes: s.guestTrialMinutes,
      guestTrialStartedAt: s.guestTrialStartedAt,
      authUser: s.authUser,
      authToken: s.authToken,
      muted: s.muted,
      toggleMute: s.toggleMute,
      canAttemptTribulation: s.canAttemptTribulation,
      addDevTestStones: s.addDevTestStones,
      devUnlockAllStages: s.devUnlockAllStages,
      devGrantTribulationChances: s.devGrantTribulationChances,
      devClearTribulationCooldown: s.devClearTribulationCooldown,
      devSeedWrongWords: s.devSeedWrongWords,
      devResetProgress: s.devResetProgress,
      devResetGuestLimit: s.devResetGuestLimit,
    }))
  );

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(playerName);
  const [manifest, setManifest] = useState<VocabManifest | null>(null);
  const [showDevPanel, setShowDevPanel] = useState(false);
  const [devToast, setDevToast] = useState<string | null>(null);
  const [mySect, setMySect] = useState<MySectPayload | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [wardrobeTab, setWardrobeTab] = useState<InlineWardrobeTab>('skins');
  const [wardrobePreview, setWardrobePreview] = useState<WardrobeLivePreview | null>(null);
  const heroStageRef = useRef<HTMLDivElement | null>(null);
  const [heroTargetUv, setHeroTargetUv] = useState<[number, number]>([0.36, 0.52]);

  useEffect(() => {
    const syncHeroUv = () => {
      const el = heroStageRef.current;
      if (!el || typeof window === 'undefined') return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = (rect.left + rect.width / 2) / Math.max(1, window.innerWidth);
      const y = (rect.top + rect.height / 2) / Math.max(1, window.innerHeight);
      setHeroTargetUv([
        Number(Math.max(0.12, Math.min(0.88, x)).toFixed(3)),
        Number(Math.max(0.15, Math.min(0.85, y)).toFixed(3)),
      ]);
    };
    const raf = window.requestAnimationFrame(syncHeroUv);
    window.addEventListener('resize', syncHeroUv, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncHeroUv);
    };
  }, [wardrobeOpen]);

  const openInlineWardrobe = (tab: InlineWardrobeTab = 'skins') => {
    soundEngine.playClick();
    setWardrobeTab(tab);
    setWardrobeOpen(true);
  };

  const closeInlineWardrobe = () => {
    setWardrobeOpen(false);
    setWardrobePreview(null);
  };

  const isLocalDev =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);

  useEffect(() => {
    loadVocabManifest().then((m) => setManifest(m));
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!authToken) {
      setMySect(null);
      return;
    }
    apiClient
      .getMySect(authToken)
      .then((res) => {
        if (!cancelled) setMySect(res);
      })
      .catch(() => {
        if (!cancelled) setMySect(null);
      });
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  const hero = getCharacterById(equippedCharacterId);
  const skin = getSkinById(equippedSkins[hero.id] ?? hero.defaultSkinId);
  const weapon = equippedWeaponId ? getSpiritWeaponById(equippedWeaponId) : null;
  const artifact = equippedArtifactId ? getArtifactById(equippedArtifactId) : null;
  const pet = getPetById(equippedPetId);
  const activeDomain = getDomainById(equippedDomainId);

  const displayHero =
    wardrobeOpen && wardrobePreview ? getCharacterById(wardrobePreview.characterId) : hero;
  const displaySkin =
    wardrobeOpen && wardrobePreview ? getSkinById(wardrobePreview.skinId) : skin;
  const displayWeapon =
    wardrobeOpen && wardrobePreview
      ? wardrobePreview.weaponId
        ? getSpiritWeaponById(wardrobePreview.weaponId)
        : null
      : weapon;
  const displayArtifact =
    wardrobeOpen && wardrobePreview
      ? wardrobePreview.artifactId
        ? getArtifactById(wardrobePreview.artifactId)
        : null
      : artifact;
  const displayPet =
    wardrobeOpen && wardrobePreview ? getPetById(wardrobePreview.petId) : pet;
  const displayDomain =
    wardrobeOpen && wardrobePreview ? getDomainById(wardrobePreview.domainId) : activeDomain;

  const heroShowcase = useHeroCardShowcase({
    weapon: displayWeapon,
    artifact: displayArtifact,
    pet: displayPet,
    autoSchedule: true,
    triggerOnChange: true,
  });

  const handleWardrobeTriggerVfx = (kind: 'mount' | 'artifact' | 'pet') => {
    if (kind === 'mount') heroShowcase.triggerMount(false);
    else if (kind === 'artifact') heroShowcase.triggerArtifact(false);
    else if (kind === 'pet') heroShowcase.triggerPet(true);
  };

  // ===== SUBJECT-ISOLATED STATS & SEQUENTIAL STAGE PROGRESS =====
  const englishTotalStages = getEnglishTotalStages(manifest);
  const englishCleared = getEnglishClearedCount(englishCampaign);
  const englishCurrentStage = getEnglishUnlockedGlobalStage(englishCampaign, manifest);
  const englishFrontier = globalStageToBookUnit(englishCurrentStage, manifest);
  const englishFrontierCp =
    englishCampaign?.[englishFrontier.bookId]?.checkpoints?.[englishFrontier.localUnit];

  const mathCleared = getMathClearedCount(mathCampaign);
  const mathCurrentStage = getMathUnlockedGlobalStage(mathCampaign);
  const mathFrontier = globalMathToGradeStage(mathCurrentStage);
  const mathFrontierCp =
    mathCampaign?.[mathFrontier.gradeId]?.checkpoint?.stage === mathFrontier.localStage
      ? mathCampaign[mathFrontier.gradeId].checkpoint
      : null;

  const isEnglish = selectedSubject === 'english';
  const activeTotalStages = isEnglish ? englishTotalStages : MATH_TOTAL_STAGES;
  const activeCurrentStage = isEnglish ? englishCurrentStage : mathCurrentStage;
  const activeClearedStages = isEnglish ? englishCleared : mathCleared;
  const stageProgressPct = Math.min(
    100,
    Math.max(2, Math.round((activeClearedStages / Math.max(1, activeTotalStages)) * 100))
  );

  const curSubjBattleStats = subjectStats?.[selectedSubject] ?? { wins: 0, matches: 0, bestCombo: 0 };
  const curSubjLocalPvp = localPvpStats?.[selectedSubject] ?? { matches: 0, p1Wins: 0, p2Wins: 0 };
  const curTrib = tribulationBySubject?.[selectedSubject] ?? {
    pendingStage: null,
    failCount: 0,
    cooldownUntil: null,
    clearedCount: 0,
  };

  let totalRetreatClearedLayers = 0;
  let totalRetreatCompletedBooks = 0;
  for (const rb of RETREAT_BOOKS) {
    const rp = retreatProgress?.[rb.id];
    const cFull = rp?.full?.clearedUnits?.length ?? 0;
    const cDelta = rp?.delta?.clearedUnits?.length ?? 0;
    totalRetreatClearedLayers += Math.max(cFull, cDelta);
    if (rp?.medalUnlockedAt) totalRetreatCompletedBooks += 1;
  }

  const wrongCount = Object.keys(wrongWords).length;
  const activeSubjectWrongCount = Object.values(wrongWords).filter((r) =>
    isEnglish ? !r.word.id.startsWith('math_') : r.word.id.startsWith('math_')
  ).length;
  const masteredSubjectWrongCount = Object.values(masteredWrongWords ?? {}).filter((r) =>
    isEnglish ? !r.word.id.startsWith('math_') : r.word.id.startsWith('math_')
  ).length;

  const sectTitleText = mySect?.sect
    ? `${mySect.sect.name} · ${mySect.myRole === 'master' ? '门主' : '弟子'}`
    : '化外散修';

  const saveName = () => {
    setPlayerName(nameDraft);
    setEditingName(false);
  };

  const notifyDev = (msg: string) => {
    setDevToast(msg);
    window.setTimeout(() => setDevToast((prev) => (prev === msg ? null : prev)), 2600);
  };

  const handleToggleLeftWardrobeTab = (tabId: InlineWardrobeTab) => {
    soundEngine.playClick();
    if (wardrobeOpen && wardrobeTab === tabId) {
      closeInlineWardrobe();
    } else {
      setWardrobeTab(tabId);
      setWardrobeOpen(true);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen overflow-x-hidden lg:overflow-hidden w-full relative flex flex-col bg-[#07121e] text-slate-100 select-none">
      {/* ===== 2.5D CELESTIAL PALACE DUSK-GOLD BACKDROP ===== */}
      <CelestialPalaceBackdrop
        dimForShowcase={Boolean(displayDomain) || wardrobeOpen}
        domainGlow={displayDomain?.cardGlow ?? null}
      />

      {/* ===== FULL-VIEWPORT FOREGROUND TRAJECTORY LAYER: Gate-Roof Hero Sword-Wind & Pet Big-to-Small Stardust Ribbon ===== */}
      <HeroCardVfxOverlay
        event={heroShowcase.vfxEvent}
        layer="foreground"
        launchOriginUv={PALACE_GATE_ROOF_UV}
        heroTargetUv={heroTargetUv}
        className="fixed inset-0 w-full h-full z-[26]"
      />

      {/* ===== FLOATING TOP HUD BAR (Top-Left Open Frost-Sword Nameplate ALWAYS visible + Top-Right Resources) ===== */}
      <header className="relative z-30 w-full max-w-[1440px] mx-auto px-3 sm:px-6 pt-3 pb-1 flex flex-wrap items-start justify-between gap-3">
        {/* Top-Left: Permanent Open Frost-Sword & Vermilion-Seal Player + Hero Nameplate */}
        <div className="relative w-full sm:w-[470px] max-w-[94vw] min-h-[126px] pt-4 pb-11 px-6 sm:px-8 flex flex-col justify-center gap-1.5">
            {/* Open Floating Vermilion Brush Splash + Horizontal Frost-Dragon Sword Bottom Border ONLY */}
            <img
              src="/assets/lobby/hero_info_frame.png"
              alt=""
              aria-hidden="true"
              decoding="async"
              className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-full object-fill select-none drop-shadow-[0_10px_24px_rgba(3,12,28,0.85)]"
            />

            {/* Row 1: Player Name + Sect Badge (left) | 邀请码 only (top-right corner) */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {editingName ? (
                  <div className="flex items-center gap-1">
                    <input
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && saveName()}
                      maxLength={12}
                      autoFocus
                      className="w-28 bg-slate-900/90 border border-cyan-300/60 rounded-lg px-2 py-0.5 text-sm font-bold text-white outline-none"
                    />
                    <button
                      onClick={saveName}
                      className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      定
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setNameDraft(playerName);
                      setEditingName(true);
                    }}
                    className="flex items-center gap-1 text-base sm:text-lg font-serif-sc font-extrabold text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] hover:text-amber-200 transition cursor-pointer"
                    title="修改道号"
                  >
                    <span className="truncate max-w-[120px]">{playerName}</span>
                    <Pencil className="w-3.5 h-3.5 text-amber-100/90 shrink-0 drop-shadow" />
                  </button>
                )}

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenSect();
                  }}
                  className="px-2 py-0.5 rounded-full bg-slate-950/60 hover:bg-slate-900/80 border border-amber-200/45 text-[11px] font-serif-sc font-bold text-amber-50 shadow-sm transition cursor-pointer shrink-0"
                  title="前往宗门"
                >
                  {sectTitleText}
                </button>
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
            </div>

            {/* Row 2: Open Hero Character & Skin + Ultimate (Floating cleanly over the bold vermilion brush splash!) */}
            <button
              type="button"
              onClick={() => openInlineWardrobe('skins')}
              className="relative z-10 w-full flex items-center justify-between gap-2 py-0.5 hover:brightness-115 transition cursor-pointer text-left"
              title="点击进入门派仙裳换装"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 shadow ${
                    RARITY_STYLE_MAP[displaySkin.rarity].badge
                  }`}
                >
                  {displaySkin.rarity}
                </span>
                <span className="font-calligraphy text-xl sm:text-2xl text-white tracking-wider leading-none truncate drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                  {displayHero.name} · {displaySkin.name}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-amber-200 font-serif-sc font-bold shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                {displayHero.ultimate.name}
              </span>
            </button>
          </div>

        {/* Top-Right: Unified Black Ink-Wash Dry-Brush Frame (Fig 1) + Horizontal Sumi-Ink Brush Tabs (Fig 2) */}
        <div className="relative flex items-center justify-end gap-1.5 sm:gap-2 max-w-full">
          {/* Outer Fig 1 Black Ink-Wash Dry-Brush Rectangular Frame Wrapping All Top-Right Tabs */}
          <div className="relative inline-flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 pl-3 sm:pl-4 pr-7 sm:pr-8 py-2 bg-[#070b12]/62 backdrop-blur-sm">
            <img
              src="/assets/lobby/brush_frame_ink.png"
              alt=""
              aria-hidden="true"
              decoding="async"
              className="pointer-events-none absolute inset-0 w-full h-full object-fill select-none drop-shadow-[0_0_8px_rgba(203,222,240,0.42)]"
            />

            {/* Spirit Stones Ink Brush Tab */}
            <div
              className="relative z-10 inline-flex items-center gap-1.5 px-3 py-1 text-slate-100 font-bold text-xs drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
              style={{
                backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <Coins className="w-3.5 h-3.5 text-amber-200/90 shrink-0" />
              <span className="font-mono text-white">{spiritStones}</span>
              {isLocalDev && (
                <button
                  onClick={() => {
                    soundEngine.playVictory();
                    addDevTestStones(100000);
                  }}
                  className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-200/90 hover:bg-amber-100 text-slate-950 text-[10px] font-black cursor-pointer"
                  title="本地测试加灵石"
                >
                  +10万
                </button>
              )}
            </div>

            {/* Merged Gacha & Tickets Ink Brush Tab (天机抽卡 · 天机签合一) */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenGacha();
              }}
              className="relative z-10 inline-flex items-center gap-1.5 px-3 py-1 text-slate-100 hover:text-amber-100 font-serif-sc font-bold text-xs transition hover:brightness-125 hover:scale-[1.04] cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
              style={{
                backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
              title="前往天机抽卡（当前天机签数）"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-200/90 shrink-0" />
              <span>天机抽卡</span>
              <span className="px-1.5 rounded-full bg-slate-950/85 border border-slate-300/45 font-mono text-[10px] font-black text-amber-200">
                {gachaTickets}
              </span>
            </button>

            {/* Sect Hall Ink Brush Tab */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenSect();
              }}
              className="relative z-10 inline-flex items-center gap-1 px-3 py-1 text-slate-100 hover:text-amber-100 font-serif-sc font-bold text-xs transition hover:brightness-125 hover:scale-[1.04] cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
              style={{
                backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <Building2 className="w-3.5 h-3.5 text-slate-200/90 shrink-0" />
              <span>宗门</span>
            </button>

            {/* Immortal Codex Ink Brush Tab */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenCodex();
              }}
              className="relative z-10 inline-flex items-center gap-1 px-3 py-1 text-slate-100 hover:text-amber-100 font-serif-sc font-bold text-xs transition hover:brightness-125 hover:scale-[1.04] cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
              style={{
                backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <BookOpen className="w-3.5 h-3.5 text-slate-200/90 shrink-0" />
              <span>仙门宝典</span>
            </button>

            {/* Leaderboard Ink Brush Tab */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenLeaderboard();
              }}
              className="relative z-10 inline-flex items-center gap-1 px-3 py-1 text-slate-100 hover:text-amber-100 font-serif-sc font-bold text-xs transition hover:brightness-125 hover:scale-[1.04] cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
              style={{
                backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-200/90 shrink-0" />
              <span>仙榜</span>
            </button>

            {authUser?.role === 'admin' && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onOpenAdmin();
                }}
                className="relative z-10 inline-flex items-center gap-1 px-3 py-1 text-amber-100 font-serif-sc font-extrabold text-xs transition hover:brightness-125 hover:scale-[1.04] cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                style={{
                  backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <Shield className="w-3.5 h-3.5 text-amber-200/90 shrink-0" /> 管理后台
              </button>
            )}

            {isLocalDev && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setShowDevPanel((v) => !v);
                }}
                className={`relative z-10 inline-flex items-center gap-1 px-3 py-1 font-serif-sc font-bold text-xs transition hover:brightness-125 hover:scale-[1.04] cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${
                  showDevPanel ? 'text-amber-200 brightness-125' : 'text-slate-100'
                }`}
                style={{
                  backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <Wrench className="w-3.5 h-3.5 text-slate-200/90 shrink-0" /> 测试台
              </button>
            )}
          </div>

          <button
            onClick={toggleMute}
            className="p-2 rounded-full bg-[#070b12]/80 hover:bg-[#131b28] backdrop-blur-md border border-slate-300/35 text-slate-100 hover:text-amber-100 transition cursor-pointer shrink-0 shadow-[0_0_10px_rgba(203,222,240,0.22)]"
            title={muted ? '开启声音' : '静音'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {/* Local Dev Console Floating Popover (Never shifts the stage!) */}
          {isLocalDev && showDevPanel && (
            <div className="absolute right-0 top-11 z-50 w-[340px] sm:w-[460px] rounded-2xl border border-emerald-400/55 bg-slate-950/95 backdrop-blur-xl p-3.5 shadow-[0_14px_44px_rgba(0,0,0,0.8)] space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-500/20">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <Wrench className="w-3.5 h-3.5" />
                  <span>本地测试台（localhost）</span>
                </div>
                {devToast && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-400/50 text-emerald-200 text-[10px] font-bold truncate max-w-[240px]">
                    ✓ {devToast}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  onClick={() => {
                    soundEngine.playVictory();
                    devUnlockAllStages();
                    notifyDev('已解锁英/数全部顺延关卡');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-bold cursor-pointer"
                >
                  🔓 全解锁关卡
                </button>
                <button
                  onClick={() => {
                    soundEngine.playVictory();
                    devGrantTribulationChances(1);
                    notifyDev(`已解锁【${isEnglish ? '英语' : '小学数学'}】渡劫资格`);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/55 text-purple-200 font-bold cursor-pointer"
                >
                  ⚡ 解锁当前渡劫
                </button>
                <button
                  onClick={() => {
                    devClearTribulationCooldown();
                    notifyDev('已清除双学科渡劫冷却');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 font-bold cursor-pointer"
                >
                  ⏱ 清渡劫冷却
                </button>
                <button
                  onClick={() => {
                    devSeedWrongWords();
                    notifyDev('已注入 5 道测试错题');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 font-bold cursor-pointer"
                >
                  💀 注入5道错题
                </button>
                <button
                  onClick={() => {
                    devResetGuestLimit();
                    notifyDev(`已重置游客试玩时长（${guestTrialMinutes}分）`);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 font-bold cursor-pointer"
                >
                  👤 重置试玩
                </button>
                <button
                  onClick={() => {
                    devResetProgress();
                    notifyDev('已重置英/数关卡进度至第 1 关');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 font-bold cursor-pointer"
                >
                  🔄 重置进度
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ===== MAIN OPEN 3-ZONE STAGE (Permanent Left Seven-Color Gourd Vine + Open Hero + Right Orbs & Dioramas) ===== */}
      <main className="relative z-20 flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-2.5 sm:px-6 py-2 flex flex-col lg:flex-row items-stretch gap-4">
        {/* ZONE 1 (Desktop lg+): Far-Left Ancient Seven-Color Spirit Gourd Vine Navigation (不周山先天灵根 · 七彩葫芦藤) */}
        <aside className="hidden lg:flex flex-col items-center justify-center w-[166px] xl:w-[184px] shrink-0">
          <SpiritGourdVineNav
            activeTab={wardrobeOpen ? wardrobeTab : null}
            onSelectTab={handleToggleLeftWardrobeTab}
          />
        </aside>

        {/* ZONE 2: Frameless Center-Left Hero Stage (On Mobile < lg, Compact Seven-Color Gourd Vine stands right beside the Hero!) */}
        <section className="relative flex-1 min-h-[340px] lg:min-h-0 flex flex-col items-center justify-center">
          {/* Unowned Try-On Floating Badge */}
          {wardrobeOpen && wardrobePreview?.isPreviewingUnowned && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 max-w-[90%] truncate px-3.5 py-1 rounded-full bg-amber-500/25 border border-amber-300/70 text-amber-100 text-xs font-bold backdrop-blur-md shadow-[0_0_20px_rgba(251,191,36,0.35)]">
              ✨ {wardrobePreview.previewLabel ?? '试穿预览中'}
            </div>
          )}

          {/* Mobile Side-by-Side Row: Compact Seven-Color Gourd Vine (left) + Hero Stage (right); Desktop shows Hero centered */}
          <div className="relative w-full flex items-center justify-center">
            <div className="flex lg:hidden items-center justify-center shrink-0 -ml-1 mr-1 z-20">
              <SpiritGourdVineNav
                compact
                activeTab={wardrobeOpen ? wardrobeTab : null}
                onSelectTab={handleToggleLeftWardrobeTab}
              />
            </div>

            {/* Hero Stage (Gate-roof fly-in & big-to-small pet swoop; Artifact Phantom centered directly behind Hero!) */}
            <div
              ref={heroStageRef}
              className={`relative flex-1 lg:flex-initial flex flex-col items-center justify-center transition-transform duration-500 ${
                wardrobeOpen ? 'lg:scale-[1.04]' : ''
              }`}
            >
              {/* Main Hero + Mount + Artifact + Pet + WebGL Domain */}
              <div className="relative z-10 flex items-center justify-center">
                <HeroAuraDisplay
                  skin={displaySkin}
                  weapon={displayWeapon}
                  showWeapon={Boolean(displayWeapon)}
                  artifact={displayArtifact}
                  showArtifact={Boolean(displayArtifact)}
                  domain={displayDomain}
                  sizeClass={
                    wardrobeOpen
                      ? 'h-[260px] sm:h-[340px] lg:h-[49vh] xl:h-[53vh] max-h-[480px]'
                      : 'h-[260px] sm:h-[335px] lg:h-[46vh] xl:h-[50vh] max-h-[460px]'
                  }
                  pet={displayPet}
                  showPet={Boolean(displayPet)}
                  artifactPulseKey={heroShowcase.artifactPulseKey}
                  petOrbitKey={heroShowcase.petOrbitKey}
                  mountFlyInKey={heroShowcase.mountFlyInKey}
                  onArtifactClick={() => heroShowcase.triggerArtifact(true)}
                  onPetClick={() => heroShowcase.triggerPet(true)}
                  onMountClick={() => heroShowcase.triggerMount(true)}
                  flyInOriginViewport={PALACE_GATE_ROOF_ORIGIN}
                  artifactBackdropVfx={
                    <HeroCardVfxOverlay
                      event={heroShowcase.vfxEvent}
                      layer="backdrop"
                      className="w-full h-full"
                    />
                  }
                />
              </div>
            </div>
          </div>

          {/* Directly Under Hero Feet: 4 Loadout Quick-Jump Black Ink-Wash Brush Tabs (Fig 1 Ink Frame + Fig 2 Ink Stamps!) */}
          <div className="relative z-20 mt-4 sm:mt-5 inline-flex flex-wrap lg:flex-nowrap items-center justify-center gap-1.5 pl-3 sm:pl-4 pr-7 sm:pr-8 py-1.5 max-w-full whitespace-nowrap bg-[#070b12]/60 backdrop-blur-sm">
            <img
              src="/assets/lobby/brush_frame_ink.png"
              alt=""
              aria-hidden="true"
              decoding="async"
              className="pointer-events-none absolute inset-0 w-full h-full object-fill select-none drop-shadow-[0_0_8px_rgba(203,222,240,0.4)]"
            />
            <button
              type="button"
              onClick={() => openInlineWardrobe('weapons')}
              className={`relative z-10 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-slate-100 transition cursor-pointer drop-shadow-[0_2px_5px_rgba(0,0,0,0.9)] ${
                wardrobeOpen && wardrobeTab === 'weapons'
                  ? 'brightness-135 scale-[1.05] text-amber-100'
                  : 'hover:brightness-125 hover:scale-[1.03]'
              }`}
              style={{
                backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <span className="text-slate-300">☁ 御风</span>
              <strong className="text-white max-w-[84px] truncate">
                {displayWeapon ? displayWeapon.name : '未御剑'}
              </strong>
            </button>
            <button
              type="button"
              onClick={() => openInlineWardrobe('artifacts')}
              className={`relative z-10 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-slate-100 transition cursor-pointer drop-shadow-[0_2px_5px_rgba(0,0,0,0.9)] ${
                wardrobeOpen && wardrobeTab === 'artifacts'
                  ? 'brightness-135 scale-[1.05] text-amber-100'
                  : 'hover:brightness-125 hover:scale-[1.03]'
              }`}
              style={{
                backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <span className="text-amber-200/90">✦ 法宝</span>
              <strong className="text-white max-w-[84px] truncate">
                {displayArtifact ? displayArtifact.name : '未悬护'}
              </strong>
            </button>
            <button
              type="button"
              onClick={() => openInlineWardrobe('pets')}
              className={`relative z-10 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-slate-100 transition cursor-pointer drop-shadow-[0_2px_5px_rgba(0,0,0,0.9)] ${
                wardrobeOpen && wardrobeTab === 'pets'
                  ? 'brightness-135 scale-[1.05] text-amber-100'
                  : 'hover:brightness-125 hover:scale-[1.03]'
              }`}
              style={{
                backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <span className="text-slate-300">🐾 灵宠</span>
              <strong className="text-white max-w-[72px] truncate">
                {displayPet ? displayPet.name : '未携带'}
              </strong>
            </button>
            <button
              type="button"
              onClick={() => openInlineWardrobe('domains')}
              className={`relative z-10 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-slate-100 transition cursor-pointer drop-shadow-[0_2px_5px_rgba(0,0,0,0.9)] ${
                wardrobeOpen && wardrobeTab === 'domains'
                  ? 'brightness-135 scale-[1.05] text-amber-100'
                  : 'hover:brightness-125 hover:scale-[1.03]'
              }`}
              style={{
                backgroundImage: "url('/assets/lobby/brush_stamp_ink.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <span className="text-slate-300">🌌 领域</span>
              <strong className="text-white max-w-[84px] truncate">
                {displayDomain ? displayDomain.name : '未开启'}
              </strong>
            </button>
          </div>

          {/* Directly Under Hero Loadout Bar: Compact Stats Micro-Bar in Matching Fig 1 Black Ink-Wash Frame! */}
          {!wardrobeOpen && (
            <div className="relative z-20 mt-2 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pl-4 pr-9 sm:pr-10 py-1.5 bg-[#070b12]/62 backdrop-blur-sm text-[11px] text-slate-200 shadow-lg">
              <img
                src="/assets/lobby/brush_frame_ink.png"
                alt=""
                aria-hidden="true"
                decoding="async"
                className="pointer-events-none absolute inset-0 w-full h-full object-fill select-none opacity-95 drop-shadow-[0_0_7px_rgba(203,222,240,0.38)]"
              />
              <span className="relative z-10">
                战绩{' '}
                <strong className="font-mono text-amber-200">
                  {curSubjBattleStats.wins}胜/{curSubjBattleStats.matches}场
                </strong>
                <span className="text-rose-200 font-mono ml-1.5">
                  {curSubjBattleStats.bestCombo}连击
                </span>
              </span>
              <span className="relative z-10 text-red-400/60">|</span>
              <span className="relative z-10">
                同屏 <strong className="font-mono text-amber-200">{curSubjLocalPvp.matches}局</strong>
                <span className="text-slate-300 font-mono ml-1">
                  ({curSubjLocalPvp.p1Wins}:{curSubjLocalPvp.p2Wins})
                </span>
              </span>
              <span className="relative z-10 text-red-400/60">|</span>
              {isEnglish ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenRetreat();
                  }}
                  className="relative z-10 hover:text-amber-200 transition cursor-pointer"
                >
                  副本{' '}
                  <strong className="font-mono text-emerald-300">
                    已通 {totalRetreatClearedLayers} 层
                  </strong>
                  <span className="text-amber-200/90 font-mono ml-1">
                    ({totalRetreatCompletedBooks}/{RETREAT_BOOKS.length}卷)
                  </span>
                </button>
              ) : (
                <span className="relative z-10">
                  错题{' '}
                  <strong className="font-mono text-emerald-300">已斩 {masteredSubjectWrongCount}</strong>
                  <span className="text-rose-200 font-mono ml-1.5">
                    待斩 {activeSubjectWrongCount}
                  </span>
                </span>
              )}
            </div>
          )}
        </section>

        {/* ZONE 3: Right Interactive Zone (Dragon Orbs + Borderless Scenic Dioramas OR Inline Wardrobe) */}
        <section className="w-full lg:w-[46%] xl:w-[44%] shrink-0 flex flex-col justify-center gap-2 min-h-0">

          {wardrobeOpen ? (
            <div className="relative flex-1 min-h-[460px] lg:min-h-0 h-full">
              <div className="lg:absolute lg:inset-0 flex flex-col">
                <InlineWardrobePanel
                  activeTab={wardrobeTab}
                  onTabChange={setWardrobeTab}
                  onPreviewChange={setWardrobePreview}
                  onTriggerVfx={handleWardrobeTriggerVfx}
                  onClose={closeInlineWardrobe}
                  hideDesktopTabs
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1 py-0.5 lg:pr-1">
              {/* 0. Minimalist Floating Dual Dragon Spirit Orbs Switcher (英语 / 数学) */}
              <ZhulongSubjectSwitcher
                selectedSubject={selectedSubject}
                onSelectSubject={setSelectedSubject}
              />

              {/* 1-3. Borderless Transparent Floating Xianxia Scenic Diorama Portals */}
              <LobbyScenicPortalGrid
                selectedSubject={selectedSubject}
                activeCurrentStage={activeCurrentStage}
                activeTotalStages={activeTotalStages}
                activeClearedStages={activeClearedStages}
                stageProgressPct={stageProgressPct}
                campaignSubtitle={
                  isEnglish
                    ? englishFrontierCp
                      ? englishFrontierCp.retryWrongWords?.length
                        ? `第 ${englishCurrentStage} 关待清错题剩 ${englishFrontierCp.retryWrongWords.length} 题，清剿后开启渡劫`
                        : `已存进度 ${englishFrontierCp.resumeIndex + 1}/${englishFrontierCp.totalWords}「${englishFrontierCp.failedWord}」，点击续战`
                      : '小学 1–35 → 初中 36–98 → 高中 99–228 单轨顺延闯关'
                    : mathFrontierCp
                      ? mathFrontierCp.retryMathQuestions?.length
                        ? `第 ${mathCurrentStage} 关待清错题剩 ${mathFrontierCp.retryMathQuestions.length} 题`
                        : `已存进度 ${mathFrontierCp.resumeIndex + 1}/${mathFrontierCp.totalQuestions} 题，点击续战`
                      : '低段 1–10 → 中段 11–20 → 高段 21–30 顺延进阶'
                }
                tribulationPendingStage={curTrib.pendingStage}
                canAttemptTribulation={canAttemptTribulation(selectedSubject)}
                tribulationFailCount={curTrib.failCount}
                tribulationCooldownUntil={curTrib.cooldownUntil}
                pendingSubjectWrongCount={activeSubjectWrongCount}
                totalWrongCount={wrongCount}
                totalRetreatClearedLayers={totalRetreatClearedLayers}
                totalRetreatCompletedBooks={totalRetreatCompletedBooks}
                localPvpMatches={curSubjLocalPvp.matches}
                onStartCampaign={() => onStartBattle('ai')}
                onStartTribulation={() => onStartBattle('tribulation')}
                onOpenRetreat={onOpenRetreat}
                onOpenWrongWords={onOpenWrongWords}
                onOpenOnlinePk={onOpenOnlinePk}
                onOpenLocalPvpSetup={onOpenLocalPvpSetup}
              />
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
