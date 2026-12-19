import React, { lazy, Suspense, useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { HomeLobby } from './components/HomeLobby';
import { getCharacterById } from './data/characters';
import { getSkinById, getSkinsForCharacter, SKINS } from './data/skins';
import {
  bookUnitToGlobalStage,
  globalMathToGradeStage,
  globalStageToBookUnit,
  pickRandomArenaId,
} from './data/stageProgress';
import { useGameStore } from './store/useGameStore';
import type {
  ArenaId,
  BattleMode,
  CampaignStageConfig,
  CoreBookId,
  MatchSummary,
  MathGradeId,
  RetreatStageConfig,
  SectTaskStartPayload,
  SubjectId,
  VocabBookId,
} from './types/game';
import type { LocalPvpLaunchConfig } from './components/LocalPvpSetupModal';
import { initRenderActivity, setBackdropOccluded } from './utils/renderActivity';

const AdminConsole = lazy(() =>
  import('./components/AdminConsole').then((m) => ({ default: m.AdminConsole }))
);
const AuthModal = lazy(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const BattleArena = lazy(() => import('./components/BattleArena').then((m) => ({ default: m.BattleArena })));
const BreakthroughCelebration = lazy(() =>
  import('./components/BreakthroughCelebration').then((m) => ({ default: m.BreakthroughCelebration }))
);
const EnglishCampaignModal = lazy(() =>
  import('./components/EnglishCampaignModal').then((m) => ({ default: m.EnglishCampaignModal }))
);
const GachaAltar = lazy(() =>
  import('./components/GachaAltar').then((m) => ({ default: m.GachaAltar }))
);
const ImmortalCodex = lazy(() =>
  import('./components/ImmortalCodex').then((m) => ({ default: m.ImmortalCodex }))
);
const LeaderboardModal = lazy(() =>
  import('./components/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal }))
);
const LocalPvpArena = lazy(() =>
  import('./components/LocalPvpArena').then((m) => ({ default: m.LocalPvpArena }))
);
const LocalPvpSetupModal = lazy(() =>
  import('./components/LocalPvpSetupModal').then((m) => ({ default: m.LocalPvpSetupModal }))
);
const MathCampaignModal = lazy(() =>
  import('./components/MathCampaignModal').then((m) => ({ default: m.MathCampaignModal }))
);
const OnlinePvpArena = lazy(() =>
  import('./components/OnlinePvpArena').then((m) => ({ default: m.OnlinePvpArena }))
);
const PvpResultModal = lazy(() =>
  import('./components/PvpResultModal').then((m) => ({ default: m.PvpResultModal }))
);
const ResultModal = lazy(() => import('./components/ResultModal').then((m) => ({ default: m.ResultModal })));
const RetreatHallModal = lazy(() =>
  import('./components/RetreatHallModal').then((m) => ({ default: m.RetreatHallModal }))
);
const SectHall = lazy(() => import('./components/SectHall').then((m) => ({ default: m.SectHall })));
const SkinWardrobe = lazy(() =>
  import('./components/SkinWardrobe').then((m) => ({ default: m.SkinWardrobe }))
);
const WrongWordTomb = lazy(() =>
  import('./components/WrongWordTomb').then((m) => ({ default: m.WrongWordTomb }))
);

function preloadBreakthroughArt(heroImageUrl?: string) {
  const stele = new Image();
  stele.src = '/assets/breakthrough/dao_stele.png';
  if (heroImageUrl) {
    const hero = new Image();
    hero.src = heroImageUrl;
  }
}

const ScreenFallback: React.FC = () => (
  <div className="min-h-screen w-full bg-[#060913] flex items-center justify-center text-cyan-200/80 text-sm font-serif-sc tracking-widest">
    仙境展开中…
  </div>
);

type Screen =
  | 'home'
  | 'battle'
  | 'local_pvp'
  | 'wardrobe'
  | 'codex'
  | 'sect'
  | 'gacha'
  | 'admin';

export const App: React.FC = () => {
  const {
    selectedSubject,
    selectedBook,
    selectedMathGrade,
    pvpQuestionCount,
    equippedCharacterId,
    equippedSkins,
  } = useGameStore(
    useShallow((s) => ({
      selectedSubject: s.selectedSubject,
      selectedBook: s.selectedBook,
      selectedMathGrade: s.selectedMathGrade,
      pvpQuestionCount: s.pvpQuestionCount,
      equippedCharacterId: s.equippedCharacterId,
      equippedSkins: s.equippedSkins,
    }))
  );
  const [screen, setScreen] = useState<Screen>('home');
  const [activeBattleMode, setActiveBattleMode] = useState<BattleMode>('ai');
  const [activeBattleSubject, setActiveBattleSubject] = useState<SubjectId>(selectedSubject);
  const [activeBookId, setActiveBookId] = useState<VocabBookId>(selectedBook);
  const [activeMathGradeId, setActiveMathGradeId] = useState<MathGradeId>(selectedMathGrade);
  const [activeArenaId, setActiveArenaId] = useState<ArenaId>(() => pickRandomArenaId());
  const [battleKey, setBattleKey] = useState(0);
  const [matchSummary, setMatchSummary] = useState<MatchSummary | null>(null);
  const [showBreakthrough, setShowBreakthrough] = useState(false);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authGateReason, setAuthGateReason] = useState<'guest_limit' | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [showMathCampaignModal, setShowMathCampaignModal] = useState(false);
  const [showRetreatModal, setShowRetreatModal] = useState(false);
  const [showLocalPvpSetup, setShowLocalPvpSetup] = useState(false);
  const [showWrongWordsModal, setShowWrongWordsModal] = useState(false);
  const [showOnlinePkModal, setShowOnlinePkModal] = useState(false);
  const [activeCampaignConfig, setActiveCampaignConfig] = useState<CampaignStageConfig | null>(null);
  const [activeRetreatConfig, setActiveRetreatConfig] = useState<RetreatStageConfig | null>(null);
  const [activeLocalPvpConfig, setActiveLocalPvpConfig] = useState<LocalPvpLaunchConfig | null>(null);
  const [activeSectTask, setActiveSectTask] = useState<SectTaskStartPayload | null>(null);
  const [urlInviteCode, setUrlInviteCode] = useState('');
  const [urlRoomCode, setUrlRoomCode] = useState('');

  useEffect(() => {
    initRenderActivity();
    useGameStore.getState().fetchAppConfig().catch(() => {});
    if (useGameStore.getState().authToken) {
      useGameStore.getState().refreshCloudProfile().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const hasOverlayModal =
      showAuthModal ||
      showLeaderboard ||
      showCampaignModal ||
      showMathCampaignModal ||
      showRetreatModal ||
      showLocalPvpSetup ||
      showWrongWordsModal ||
      showOnlinePkModal ||
      Boolean(matchSummary);
    setBackdropOccluded(hasOverlayModal);
    return () => setBackdropOccluded(false);
  }, [
    showAuthModal,
    showLeaderboard,
    showCampaignModal,
    showMathCampaignModal,
    showRetreatModal,
    showLocalPvpSetup,
    showWrongWordsModal,
    showOnlinePkModal,
    matchSummary,
  ]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const invite = params.get('invite');
    const room = params.get('room');
    if (invite) {
      setUrlInviteCode(invite.toUpperCase());
      setShowAuthModal(true);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (room) {
      setUrlRoomCode(room.toUpperCase());
      setShowOnlinePkModal(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const requireGuestAuthIfLocked = (): boolean => {
    if (useGameStore.getState().isGuestLocked()) {
      setAuthGateReason('guest_limit');
      setShowAuthModal(true);
      return true;
    }
    return false;
  };

  const handleGuestLimitReached = () => {
    setMatchSummary(null);
    setShowBreakthrough(false);
    setActiveCampaignConfig(null);
    setActiveRetreatConfig(null);
    setScreen('home');
    setAuthGateReason('guest_limit');
    setShowAuthModal(true);
  };

  const launchBattle = (
    mode: BattleMode,
    bookOverride?: VocabBookId,
    campaignOverride?: CampaignStageConfig | null,
    subjectOverride?: SubjectId,
    mathGradeOverride?: MathGradeId
  ) => {
    if (requireGuestAuthIfLocked()) return;
    const subj: SubjectId =
      subjectOverride ??
      (campaignOverride?.retryMathQuestions?.length
        ? 'math'
        : mode === 'demon_trial' || bookOverride === 'wrong_words' || campaignOverride
          ? 'english'
          : selectedSubject);

    if (mode === 'tribulation' && !useGameStore.getState().canAttemptTribulation(subj)) {
      return;
    }
    setActiveBattleMode(mode);
    setActiveBattleSubject(subj);
    setActiveBookId(
      bookOverride ??
        (campaignOverride ? campaignOverride.bookId : mode === 'demon_trial' ? 'wrong_words' : selectedBook)
    );
    setActiveMathGradeId(mathGradeOverride ?? selectedMathGrade);
    setActiveArenaId(pickRandomArenaId());
    setActiveCampaignConfig(campaignOverride ?? null);
    setActiveRetreatConfig(null);
    setActiveSectTask(null);
    setMatchSummary(null);
    setShowBreakthrough(false);
    setShowCampaignModal(false);
    setShowMathCampaignModal(false);
    setShowRetreatModal(false);
    setShowLocalPvpSetup(false);
    setShowWrongWordsModal(false);
    setShowOnlinePkModal(false);
    setBattleKey((k) => k + 1);
    setScreen(mode === 'local_pvp' ? 'local_pvp' : 'battle');
  };

  const launchRetreatBattle = (cfg: RetreatStageConfig) => {
    if (requireGuestAuthIfLocked()) return;
    setActiveBattleMode('retreat');
    setActiveBattleSubject('english');
    setActiveBookId(cfg.bookId);
    setActiveArenaId(pickRandomArenaId());
    setActiveCampaignConfig(null);
    setActiveRetreatConfig(cfg);
    setActiveSectTask(null);
    setMatchSummary(null);
    setShowBreakthrough(false);
    setShowCampaignModal(false);
    setShowMathCampaignModal(false);
    setShowRetreatModal(false);
    setShowLocalPvpSetup(false);
    setShowWrongWordsModal(false);
    setShowOnlinePkModal(false);
    setBattleKey((k) => k + 1);
    setScreen('battle');
  };

  const launchLocalPvpBattle = (cfg: LocalPvpLaunchConfig) => {
    if (requireGuestAuthIfLocked()) return;
    setActiveLocalPvpConfig(cfg);
    setActiveBattleMode('local_pvp');
    setActiveBattleSubject(cfg.subjectId);
    setActiveBookId(cfg.bookId);
    setActiveMathGradeId(cfg.mathGradeId);
    setActiveArenaId(pickRandomArenaId());
    setShowLocalPvpSetup(false);
    setMatchSummary(null);
    setBattleKey((k) => k + 1);
    setScreen('local_pvp');
  };

  const launchSectTaskBattle = (payload: SectTaskStartPayload) => {
    setActiveBattleMode('sect_task');
    setActiveBattleSubject(payload.subjectId);
    setActiveBookId(payload.bookId);
    setActiveMathGradeId(payload.mathGradeId);
    setActiveArenaId(pickRandomArenaId());
    setActiveCampaignConfig(null);
    setActiveRetreatConfig(null);
    setActiveSectTask(payload);
    setMatchSummary(null);
    setShowBreakthrough(false);
    setBattleKey((k) => k + 1);
    setScreen('battle');
  };

  const handleBattleFinish = (summary: MatchSummary) => {
    setMatchSummary(summary);
    if (summary.breakthroughInfo) {
      setShowBreakthrough(true);
    }
  };

  const activeHero = getCharacterById(equippedCharacterId);
  const activeSkin =
    getSkinById(equippedSkins[equippedCharacterId] ?? '') ??
    getSkinsForCharacter(equippedCharacterId)[0] ??
    SKINS[0];

  useEffect(() => {
    if (screen === 'battle' && activeBattleMode === 'tribulation') {
      preloadBreakthroughArt(activeSkin.imageUrl);
    }
  }, [screen, activeBattleMode, activeSkin.imageUrl]);

  return (
    <>
      {screen === 'home' && (
        <HomeLobby
          onStartBattle={(mode) => {
            if (requireGuestAuthIfLocked()) return;
            if (mode === 'ai') {
              if (selectedSubject === 'english') {
                setShowCampaignModal(true);
              } else {
                setShowMathCampaignModal(true);
              }
            } else {
              launchBattle(mode, undefined, null, selectedSubject);
            }
          }}
          onOpenLocalPvpSetup={() => {
            if (requireGuestAuthIfLocked()) return;
            setShowLocalPvpSetup(true);
          }}
          onOpenOnlinePk={() => {
            if (requireGuestAuthIfLocked()) return;
            useGameStore.getState().ensureGuestTrialStarted();
            setUrlRoomCode('');
            setMatchSummary(null);
            setBattleKey((k) => k + 1);
            setShowOnlinePkModal(true);
          }}
          onOpenWardrobe={() => setScreen('wardrobe')}
          onOpenWrongWords={() => setShowWrongWordsModal(true)}
          onOpenCodex={() => setScreen('codex')}
          onOpenAuth={() => {
            setAuthGateReason(null);
            setShowAuthModal(true);
          }}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onOpenSect={() => setScreen('sect')}
          onOpenRetreat={() => {
            if (requireGuestAuthIfLocked()) return;
            setShowRetreatModal(true);
          }}
          onOpenGacha={() => setScreen('gacha')}
          onOpenAdmin={() => setScreen('admin')}
        />
      )}

      <Suspense fallback={<ScreenFallback />}>
        {screen === 'wardrobe' && <SkinWardrobe onBack={() => setScreen('home')} />}

        {screen === 'admin' && <AdminConsole onBack={() => setScreen('home')} />}

        {screen === 'sect' && (
          <SectHall
            onBack={() => setScreen('home')}
            onOpenAuth={() => {
              setAuthGateReason(null);
              setShowAuthModal(true);
            }}
            onOpenGacha={() => setScreen('gacha')}
            onStartSectTask={launchSectTaskBattle}
          />
        )}

        {screen === 'gacha' && (
          <GachaAltar
            onBack={() => setScreen('home')}
            onOpenAuth={() => {
              setAuthGateReason(null);
              setShowAuthModal(true);
            }}
          />
        )}

        {screen === 'codex' && (
          <ImmortalCodex
            onBack={() => setScreen('home')}
            onStartEnglishUnit={(bookId, unit, maxUnits) => {
              const st = useGameStore.getState();
              if (bookId === 'primary' || bookId === 'middle' || bookId === 'high') {
                st.setSelectedSubject('english');
                st.setSelectedBook(bookId);
                st.setSelectedUnit(unit);
                const cp = st.englishCampaign[bookId]?.checkpoints?.[unit];
                const retryWrongWords = cp?.retryWrongWords?.length ? cp.retryWrongWords : undefined;
                launchBattle(
                  'ai',
                  bookId,
                  {
                    bookId,
                    unit,
                    globalStage: bookUnitToGlobalStage(bookId, unit),
                    startIndex: retryWrongWords ? 0 : (cp?.resumeIndex ?? 0),
                    maxUnits,
                    retryWrongWords,
                  },
                  'english'
                );
              } else {
                const cp = st.retreatProgress?.[bookId]?.full?.checkpoints?.[unit];
                launchRetreatBattle({
                  bookId,
                  scope: 'full',
                  unit,
                  startIndex: cp?.resumeIndex ?? 0,
                  maxUnits,
                });
              }
            }}
            onStartMathGrade={(gradeId) => {
              const st = useGameStore.getState();
              st.setSelectedSubject('math');
              st.setSelectedMathGrade(gradeId);
              setShowMathCampaignModal(true);
              setScreen('home');
            }}
          />
        )}

        {screen === 'battle' && (
          <BattleArena
            key={battleKey}
            mode={activeBattleMode}
            subjectId={
              activeBattleMode === 'sect_task' && activeSectTask
                ? activeSectTask.subjectId
                : activeBattleMode === 'retreat'
                  ? 'english'
                  : activeBattleSubject
            }
            bookId={activeBattleMode === 'sect_task' && activeSectTask ? activeSectTask.bookId : activeBookId}
            mathGradeId={
              activeBattleMode === 'sect_task' && activeSectTask
                ? activeSectTask.mathGradeId
                : activeMathGradeId
            }
            arenaId={activeArenaId}
            campaignConfig={activeCampaignConfig}
            retreatConfig={activeRetreatConfig}
            sectTaskConfig={activeSectTask}
            onExit={() => {
              const wasSectTask = activeBattleMode === 'sect_task';
              const wasRetreat = activeBattleMode === 'retreat';
              setMatchSummary(null);
              setShowBreakthrough(false);
              setActiveCampaignConfig(null);
              setActiveRetreatConfig(null);
              setActiveSectTask(null);
              setScreen(wasSectTask ? 'sect' : 'home');
              if (wasRetreat) setShowRetreatModal(true);
            }}
            onFinish={handleBattleFinish}
            onGuestLimitReached={handleGuestLimitReached}
          />
        )}

        {screen === 'local_pvp' && (
          <LocalPvpArena
            key={battleKey}
            subjectId={activeLocalPvpConfig?.subjectId ?? selectedSubject}
            bookId={(activeLocalPvpConfig?.bookId ?? selectedBook) as CoreBookId}
            unitOverride={activeLocalPvpConfig?.unit ?? 0}
            mathGradeId={activeLocalPvpConfig?.mathGradeId ?? selectedMathGrade}
            arenaId={activeArenaId}
            questionCount={activeLocalPvpConfig?.questionCount ?? pvpQuestionCount}
            onExit={() => {
              setMatchSummary(null);
              setScreen('home');
            }}
            onFinish={handleBattleFinish}
            onGuestLimitReached={handleGuestLimitReached}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {showAuthModal && (
          <AuthModal
            initialInviteCode={urlInviteCode}
            guestLimitReached={authGateReason === 'guest_limit'}
            onClose={() => {
              setShowAuthModal(false);
              setAuthGateReason(null);
              setUrlInviteCode('');
            }}
          />
        )}

        {showLeaderboard && (
          <LeaderboardModal
            initialSubject={selectedSubject}
            onClose={() => setShowLeaderboard(false)}
          />
        )}

        {showCampaignModal && (
          <EnglishCampaignModal
            onStartStage={(cfg) => launchBattle('ai', cfg.bookId, cfg, 'english')}
            onStartTribulation={() => launchBattle('tribulation', selectedBook, null, 'english')}
            onClose={() => setShowCampaignModal(false)}
          />
        )}

        {showMathCampaignModal && (
          <MathCampaignModal
            onStartStage={(gradeId, cfg) => launchBattle('ai', 'primary', cfg, 'math', gradeId)}
            onStartTribulation={() => launchBattle('tribulation', 'primary', null, 'math', selectedMathGrade)}
            onClose={() => setShowMathCampaignModal(false)}
          />
        )}

        {showRetreatModal && (
          <RetreatHallModal
            initialBook={activeRetreatConfig?.bookId ?? 'cet4'}
            initialScope={activeRetreatConfig?.scope ?? 'delta'}
            onStartRetreat={(cfg) => launchRetreatBattle(cfg)}
            onClose={() => setShowRetreatModal(false)}
          />
        )}

        {showLocalPvpSetup && (
          <LocalPvpSetupModal
            subjectId={selectedSubject}
            onStart={(cfg) => launchLocalPvpBattle(cfg)}
            onClose={() => setShowLocalPvpSetup(false)}
          />
        )}

        {showWrongWordsModal && (
          <WrongWordTomb
            onBack={() => setShowWrongWordsModal(false)}
            onStartDemonTrial={() => {
              setShowWrongWordsModal(false);
              launchBattle('demon_trial', 'wrong_words', null, 'english');
            }}
          />
        )}

        {showOnlinePkModal && (
          <OnlinePvpArena
            key={battleKey}
            initialRoomCode={urlRoomCode}
            initialSubject={selectedSubject}
            onExit={() => {
              setMatchSummary(null);
              setUrlRoomCode('');
              setShowOnlinePkModal(false);
              setScreen('home');
            }}
            onFinish={handleBattleFinish}
          />
        )}

        {/* Tribulation Stage Breakthrough Celebration */}
        {matchSummary?.breakthroughInfo && showBreakthrough && (
          <BreakthroughCelebration
            info={matchSummary.breakthroughInfo}
            characterId={activeHero.id}
            heroImageUrl={activeSkin.imageUrl}
            primaryColor={activeSkin.palette.primary}
            glowColor={activeSkin.palette.glow}
            onContinue={() => {
              setShowBreakthrough(false);
              setMatchSummary(null);
              setActiveCampaignConfig(null);
              setScreen('home');
            }}
          />
        )}

        {/* Local 2P Split Winner/Loser Celebration Modal */}
        {matchSummary && matchSummary.localPvpDetails && (
          <PvpResultModal
            summary={matchSummary}
            onRematch={() => {
              if (activeLocalPvpConfig) {
                launchLocalPvpBattle(activeLocalPvpConfig);
              } else {
                setMatchSummary(null);
                setScreen('home');
                setShowLocalPvpSetup(true);
              }
            }}
            onHome={() => {
              setMatchSummary(null);
              setScreen('home');
            }}
          />
        )}

        {/* Standard / Tribulation / Retreat / Online Post-Match Modal */}
        {matchSummary && !matchSummary.localPvpDetails && !showBreakthrough && (
          <ResultModal
            summary={matchSummary}
            onStartTribulation={(() => {
              const tribSubj: SubjectId =
                matchSummary.campaignInfo?.subjectId ??
                matchSummary.tribulationInfo?.subjectId ??
                activeBattleSubject;
              return useGameStore.getState().canAttemptTribulation(tribSubj)
                ? () => launchBattle('tribulation', selectedBook, null, tribSubj, activeMathGradeId)
                : undefined;
            })()}
            onRematch={() => {
              if (requireGuestAuthIfLocked()) {
                setMatchSummary(null);
                setScreen('home');
                return;
              }
              if (matchSummary.retreatInfo) {
                const ri = matchSummary.retreatInfo;
                if (ri.passed && ri.nextUnitUnlocked) {
                  launchRetreatBattle({
                    bookId: ri.bookId,
                    scope: ri.scope,
                    unit: ri.nextUnitUnlocked,
                    startIndex: 0,
                    maxUnits: ri.maxUnits,
                  });
                } else if (ri.passed) {
                  setMatchSummary(null);
                  setScreen('home');
                  setShowRetreatModal(true);
                } else {
                  launchRetreatBattle({
                    bookId: ri.bookId,
                    scope: ri.scope,
                    unit: ri.unit,
                    startIndex: 0,
                    maxUnits: ri.maxUnits,
                  });
                }
              } else if (matchSummary.mode === 'sect_task') {
                setMatchSummary(null);
                setActiveSectTask(null);
                setScreen('sect');
              } else if (matchSummary.mode === 'online_pvp') {
                setMatchSummary(null);
                setBattleKey((k) => k + 1);
                setShowOnlinePkModal(true);
                setScreen('home');
              } else if (matchSummary.campaignInfo) {
                const ci = matchSummary.campaignInfo;
                if (ci.needsWrongRetry && ci.subjectId === 'math' && ci.retryMathQuestions?.length) {
                  launchBattle(
                    'ai',
                    'primary',
                    {
                      bookId: 'primary',
                      unit: ci.unit,
                      globalStage: ci.globalStage,
                      startIndex: 0,
                      maxUnits: ci.maxUnits,
                      retryMathQuestions: ci.retryMathQuestions,
                    },
                    'math',
                    ci.mathGradeId ?? activeMathGradeId
                  );
                } else if (ci.needsWrongRetry && ci.retryWrongWords?.length) {
                  launchBattle(
                    'ai',
                    ci.bookId,
                    {
                      bookId: ci.bookId,
                      unit: ci.unit,
                      globalStage: ci.globalStage,
                      startIndex: 0,
                      maxUnits: ci.maxUnits,
                      retryWrongWords: ci.retryWrongWords,
                    },
                    'english'
                  );
                } else if (ci.subjectId === 'math') {
                  if (ci.cleared && ci.unlockedTribulation) {
                    launchBattle('tribulation', 'primary', null, 'math', ci.mathGradeId ?? activeMathGradeId);
                  } else {
                    const nextG = ci.globalStage ? globalMathToGradeStage(ci.globalStage) : null;
                    launchBattle(
                      'ai',
                      'primary',
                      {
                        bookId: 'primary',
                        unit: nextG?.localStage ?? ci.unit,
                        globalStage: ci.globalStage,
                        startIndex: 0,
                        maxUnits: ci.maxUnits,
                      },
                      'math',
                      nextG?.gradeId ?? ci.mathGradeId ?? activeMathGradeId
                    );
                  }
                } else {
                  if (ci.cleared && ci.unlockedTribulation) {
                    launchBattle('tribulation', ci.bookId, null, 'english');
                  } else if (!ci.cleared) {
                    launchBattle(
                      'ai',
                      ci.bookId,
                      {
                        bookId: ci.bookId,
                        unit: ci.unit,
                        globalStage: ci.globalStage,
                        startIndex: ci.resumeIndex ?? 0,
                        maxUnits: ci.maxUnits,
                      },
                      'english'
                    );
                  } else {
                    const t = ci.globalStage ? globalStageToBookUnit(ci.globalStage) : null;
                    launchBattle(
                      'ai',
                      t?.bookId ?? ci.bookId,
                      {
                        bookId: t?.bookId ?? ci.bookId,
                        unit: t?.localUnit ?? ci.unit,
                        globalStage: ci.globalStage,
                        startIndex: 0,
                        maxUnits: t?.maxUnits ?? ci.maxUnits,
                      },
                      'english'
                    );
                  }
                }
              } else {
                launchBattle(activeBattleMode, activeBookId, null, activeBattleSubject, activeMathGradeId);
              }
            }}
            onHome={() => {
              const wasSect = matchSummary.mode === 'sect_task';
              setMatchSummary(null);
              setActiveCampaignConfig(null);
              setActiveRetreatConfig(null);
              setActiveSectTask(null);
              setShowOnlinePkModal(false);
              setScreen(wasSect ? 'sect' : 'home');
            }}
          />
        )}
      </Suspense>
    </>
  );
};

export default App;
