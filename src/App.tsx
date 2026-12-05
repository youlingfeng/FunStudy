import React, { useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { BattleArena } from './components/BattleArena';
import { BreakthroughCelebration, preloadBreakthroughArt } from './components/BreakthroughCelebration';
import { EnglishCampaignModal } from './components/EnglishCampaignModal';
import { HomeLobby } from './components/HomeLobby';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LocalPvpArena } from './components/LocalPvpArena';
import { OnlinePvpArena } from './components/OnlinePvpArena';
import { PvpResultModal } from './components/PvpResultModal';
import { ResultModal } from './components/ResultModal';
import { SkinWardrobe } from './components/SkinWardrobe';
import { WrongWordTomb } from './components/WrongWordTomb';
import { getCharacterById } from './data/characters';
import { useGameStore } from './store/useGameStore';
import type { BattleMode, CampaignStageConfig, MatchSummary, VocabBookId } from './types/game';
import { initRenderActivity, setBackdropOccluded } from './utils/renderActivity';

type Screen = 'home' | 'battle' | 'local_pvp' | 'online_pk' | 'wardrobe' | 'wrong_words';

export const App: React.FC = () => {
  const {
    selectedSubject,
    selectedBook,
    selectedMathGrade,
    selectedArena,
    pvpQuestionCount,
    equippedCharacterId,
  } = useGameStore();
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

  // 提前把当前角色的大小境界破境图载入内存，避免破境瞬间出现空白帧
  useEffect(() => {
    preloadBreakthroughArt(activeHero.id);
  }, [activeHero.id]);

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
          onOpenAuth={() => {
            setAuthGateReason(null);
            setShowAuthModal(true);
          }}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
        />
      )}

      {screen === 'wardrobe' && <SkinWardrobe onBack={() => setScreen('home')} />}

      {screen === 'wrong_words' && (
        <WrongWordTomb
          onBack={() => setScreen('home')}
          onStartDemonTrial={() => launchBattle('demon_trial', 'wrong_words')}
        />
      )}

      {screen === 'battle' && (
        <BattleArena
          key={battleKey}
          mode={activeBattleMode}
          subjectId={activeBookId === 'wrong_words' || activeCampaignConfig ? 'english' : selectedSubject}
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
            } else if (matchSummary.campaignInfo && matchSummary.campaignInfo.subjectId !== 'math') {
              const ci = matchSummary.campaignInfo;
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
          }}
          onHome={() => {
            setMatchSummary(null);
            setActiveCampaignConfig(null);
            setScreen('home');
          }}
        />
      )}
    </>
  );
};

export default App;
