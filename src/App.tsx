import React, { lazy, Suspense, useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { HomeLobby } from './components/HomeLobby';
import { getCharacterById } from './data/characters';
import { useGameStore } from './store/useGameStore';
import type { BattleMode, CampaignStageConfig, MatchSummary, VocabBookId } from './types/game';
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
const ImmortalCodex = lazy(() =>
  import('./components/ImmortalCodex').then((m) => ({ default: m.ImmortalCodex }))
);
const LeaderboardModal = lazy(() =>
  import('./components/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal }))
);
const LocalPvpArena = lazy(() =>
  import('./components/LocalPvpArena').then((m) => ({ default: m.LocalPvpArena }))
);
const OnlinePvpArena = lazy(() =>
  import('./components/OnlinePvpArena').then((m) => ({ default: m.OnlinePvpArena }))
);
const PvpResultModal = lazy(() =>
  import('./components/PvpResultModal').then((m) => ({ default: m.PvpResultModal }))
);
const ResultModal = lazy(() => import('./components/ResultModal').then((m) => ({ default: m.ResultModal })));
const SkinWardrobe = lazy(() =>
  import('./components/SkinWardrobe').then((m) => ({ default: m.SkinWardrobe }))
);
const WrongWordTomb = lazy(() =>
  import('./components/WrongWordTomb').then((m) => ({ default: m.WrongWordTomb }))
);

const CHAR_BT_CODE: Record<string, string> = {
  lin_qingfeng: 'lin',
  su_hongxiu: 'su',
  mo_chen: 'mo',
  gu_changge: 'gu',
  yun_nishang: 'yun',
  tie_zhan: 'tie',
};

function preloadBreakthroughArt(characterId: string) {
  const code = CHAR_BT_CODE[characterId] ?? 'lin';
  (['major', 'minor'] as const).forEach((kind) => {
    const img = new Image();
    img.src = `/assets/breakthrough/bt_${code}_${kind}.webp`;
  });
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
  | 'online_pk'
  | 'wardrobe'
  | 'wrong_words'
  | 'codex'
  | 'admin';

export const App: React.FC = () => {
  const {
    selectedSubject,
    selectedBook,
    selectedMathGrade,
    selectedArena,
    pvpQuestionCount,
    equippedCharacterId,
  } = useGameStore(
    useShallow((s) => ({
      selectedSubject: s.selectedSubject,
      selectedBook: s.selectedBook,
      selectedMathGrade: s.selectedMathGrade,
      selectedArena: s.selectedArena,
      pvpQuestionCount: s.pvpQuestionCount,
      equippedCharacterId: s.equippedCharacterId,
    }))
  );
  const [screen, setScreen] = useState<Screen>('home');
  const [activeBattleMode, setActiveBattleMode] = useState<BattleMode>('ai');
  const [activeBookId, setActiveBookId] = useState<VocabBookId>(selectedBook);
  const [battleKey, setBattleKey] = useState(0);
  const [matchSummary, setMatchSummary] = useState<MatchSummary | null>(null);
  const [showBreakthrough, setShowBreakthrough] = useState(false);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authGateReason, setAuthGateReason] = useState<'guest_limit' | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [activeCampaignConfig, setActiveCampaignConfig] = useState<CampaignStageConfig | null>(null);
  const [urlInviteCode, setUrlInviteCode] = useState('');
  const [urlRoomCode, setUrlRoomCode] = useState('');

  useEffect(() => {
    initRenderActivity();
    if (useGameStore.getState().authToken) {
      useGameStore.getState().refreshCloudProfile().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const hasOverlayModal =
      showAuthModal || showLeaderboard || showCampaignModal || Boolean(matchSummary);
    setBackdropOccluded(hasOverlayModal);
    return () => setBackdropOccluded(false);
  }, [showAuthModal, showLeaderboard, showCampaignModal, matchSummary]);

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
      setScreen('online_pk');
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
    setScreen('home');
    setAuthGateReason('guest_limit');
    setShowAuthModal(true);
  };

  const launchBattle = (
    mode: BattleMode,
    bookOverride?: VocabBookId,
    campaignOverride?: CampaignStageConfig | null
  ) => {
    if (requireGuestAuthIfLocked()) return;
    if (mode === 'tribulation' && !useGameStore.getState().canAttemptTribulation()) {
      return;
    }
    setActiveBattleMode(mode);
    setActiveBookId(
      bookOverride ??
        (campaignOverride ? campaignOverride.bookId : mode === 'demon_trial' ? 'wrong_words' : selectedBook)
    );
    setActiveCampaignConfig(campaignOverride ?? null);
    setMatchSummary(null);
    setShowBreakthrough(false);
    setShowCampaignModal(false);
    setBattleKey((k) => k + 1);
    setScreen(mode === 'local_pvp' ? 'local_pvp' : 'battle');
  };

  const handleBattleFinish = (summary: MatchSummary) => {
    setMatchSummary(summary);
    if (summary.breakthroughInfo) {
      setShowBreakthrough(true);
    }
  };

  const activeHero = getCharacterById(equippedCharacterId);

  // 仅进入应劫破境战时提前把当前角色破境插画载入内存，首屏零多余流量
  useEffect(() => {
    if (screen === 'battle' && activeBattleMode === 'tribulation') {
      preloadBreakthroughArt(activeHero.id);
    }
  }, [screen, activeBattleMode, activeHero.id]);

  return (
    <>
      {screen === 'home' && (
        <HomeLobby
          onStartBattle={(mode) => {
            if (requireGuestAuthIfLocked()) return;
            if (mode === 'ai' && selectedSubject === 'english') {
              setShowCampaignModal(true);
            } else {
              launchBattle(mode);
            }
          }}
          onOpenOnlinePk={() => {
            if (requireGuestAuthIfLocked()) return;
            setUrlRoomCode('');
            setMatchSummary(null);
            setScreen('online_pk');
          }}
          onOpenWardrobe={() => setScreen('wardrobe')}
          onOpenWrongWords={() => setScreen('wrong_words')}
          onOpenCodex={() => setScreen('codex')}
          onOpenAuth={() => {
            setAuthGateReason(null);
            setShowAuthModal(true);
          }}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onOpenAdmin={() => setScreen('admin')}
        />
      )}

      <Suspense fallback={<ScreenFallback />}>
        {screen === 'wardrobe' && <SkinWardrobe onBack={() => setScreen('home')} />}

        {screen === 'admin' && <AdminConsole onBack={() => setScreen('home')} />}

        {screen === 'wrong_words' && (
          <WrongWordTomb
            onBack={() => setScreen('home')}
            onStartDemonTrial={() => launchBattle('demon_trial', 'wrong_words')}
          />
        )}

        {screen === 'codex' && (
          <ImmortalCodex
            onBack={() => setScreen('home')}
            onStartEnglishUnit={(bookId, unit, maxUnits) => {
              const st = useGameStore.getState();
              st.setSelectedSubject('english');
              st.setSelectedBook(bookId);
              st.setSelectedUnit(unit);
              const cp = st.englishCampaign[bookId]?.checkpoints?.[unit];
              const retryWrongWords = cp?.retryWrongWords?.length ? cp.retryWrongWords : undefined;
              launchBattle('ai', bookId, {
                bookId,
                unit,
                startIndex: retryWrongWords ? 0 : (cp?.resumeIndex ?? 0),
                maxUnits,
                retryWrongWords,
              });
            }}
            onStartMathGrade={(gradeId) => {
              const st = useGameStore.getState();
              st.setSelectedSubject('math');
              st.setSelectedMathGrade(gradeId);
              launchBattle('ai');
            }}
          />
        )}

        {screen === 'battle' && (
          <BattleArena
            key={battleKey}
            mode={activeBattleMode}
            subjectId={
              activeCampaignConfig?.retryMathQuestions?.length
                ? 'math'
                : activeBookId === 'wrong_words' || activeCampaignConfig
                  ? 'english'
                  : selectedSubject
            }
            bookId={activeBookId}
            mathGradeId={selectedMathGrade}
            arenaId={selectedArena}
            campaignConfig={activeCampaignConfig}
            onExit={() => {
              setMatchSummary(null);
              setShowBreakthrough(false);
              setActiveCampaignConfig(null);
              setScreen('home');
            }}
            onFinish={handleBattleFinish}
            onGuestLimitReached={handleGuestLimitReached}
          />
        )}

        {screen === 'local_pvp' && (
          <LocalPvpArena
            key={battleKey}
            subjectId={selectedSubject}
            bookId={selectedBook}
            mathGradeId={selectedMathGrade}
            arenaId={selectedArena}
            questionCount={pvpQuestionCount}
            onExit={() => {
              setMatchSummary(null);
              setScreen('home');
            }}
            onFinish={handleBattleFinish}
            onGuestLimitReached={handleGuestLimitReached}
          />
        )}

        {screen === 'online_pk' && (
          <OnlinePvpArena
            key={battleKey}
            initialRoomCode={urlRoomCode}
            onExit={() => {
              setMatchSummary(null);
              setUrlRoomCode('');
              setScreen('home');
            }}
            onFinish={handleBattleFinish}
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

        {showLeaderboard && <LeaderboardModal onClose={() => setShowLeaderboard(false)} />}

        {showCampaignModal && (
          <EnglishCampaignModal
            initialBook={selectedBook}
            onStartStage={(cfg) => launchBattle('ai', cfg.bookId, cfg)}
            onClose={() => setShowCampaignModal(false)}
          />
        )}

        {/* Tribulation Breakthrough / Cultivation Surge Cinematic */}
        {matchSummary?.breakthroughInfo && showBreakthrough && (
          <BreakthroughCelebration
            info={matchSummary.breakthroughInfo}
            characterId={activeHero.id}
            onContinue={() => {
              // 破境后不再进战报弹窗，直接回主页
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
            onRematch={() => launchBattle('local_pvp')}
            onHome={() => {
              setMatchSummary(null);
              setScreen('home');
            }}
          />
        )}

        {/* Standard / Tribulation / Online Post-Match Modal */}
        {matchSummary && !matchSummary.localPvpDetails && !showBreakthrough && (
          <ResultModal
            summary={matchSummary}
            onStartTribulation={
              useGameStore.getState().canAttemptTribulation()
                ? () => launchBattle('tribulation', selectedBook, null)
                : undefined
            }
            onRematch={() => {
              if (requireGuestAuthIfLocked()) {
                setMatchSummary(null);
                setScreen('home');
                return;
              }
              if (matchSummary.mode === 'online_pvp') {
                setMatchSummary(null);
                setBattleKey((k) => k + 1);
                setScreen('online_pk');
              } else if (matchSummary.campaignInfo) {
                const ci = matchSummary.campaignInfo;
                if (ci.needsWrongRetry && ci.subjectId === 'math' && ci.retryMathQuestions?.length) {
                  launchBattle('ai', 'primary', {
                    bookId: 'primary',
                    unit: ci.unit,
                    startIndex: 0,
                    maxUnits: ci.maxUnits,
                    retryMathQuestions: ci.retryMathQuestions,
                  });
                } else if (ci.needsWrongRetry && ci.retryWrongWords?.length) {
                  launchBattle('ai', ci.bookId, {
                    bookId: ci.bookId,
                    unit: ci.unit,
                    startIndex: 0,
                    maxUnits: ci.maxUnits,
                    retryWrongWords: ci.retryWrongWords,
                  });
                } else if (ci.subjectId !== 'math') {
                  if (ci.cleared && ci.nextUnitUnlocked) {
                    launchBattle('ai', ci.bookId, {
                      bookId: ci.bookId,
                      unit: ci.nextUnitUnlocked,
                      startIndex: 0,
                      maxUnits: ci.maxUnits,
                    });
                  } else if (!ci.cleared) {
                    launchBattle('ai', ci.bookId, {
                      bookId: ci.bookId,
                      unit: ci.unit,
                      startIndex: ci.resumeIndex ?? 0,
                      maxUnits: ci.maxUnits,
                    });
                  } else {
                    launchBattle('ai', ci.bookId, {
                      bookId: ci.bookId,
                      unit: ci.unit,
                      startIndex: 0,
                      maxUnits: ci.maxUnits,
                    });
                  }
                } else {
                  launchBattle(activeBattleMode, activeBookId);
                }
              } else {
                launchBattle(activeBattleMode, activeBookId);
              }
            }}
            onHome={() => {
              setMatchSummary(null);
              setActiveCampaignConfig(null);
              setScreen('home');
            }}
          />
        )}
      </Suspense>
    </>
  );
};

export default App;
