import React, { useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { BattleArena } from './components/BattleArena';
import { BreakthroughCelebration } from './components/BreakthroughCelebration';
import { HomeLobby } from './components/HomeLobby';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LocalPvpArena } from './components/LocalPvpArena';
import { OnlinePvpArena } from './components/OnlinePvpArena';
import { PvpResultModal } from './components/PvpResultModal';
import { ResultModal } from './components/ResultModal';
import { SkinWardrobe } from './components/SkinWardrobe';
import { WrongWordTomb } from './components/WrongWordTomb';
import { getCharacterById } from './data/characters';
import { getSkinById } from './data/skins';
import { useGameStore } from './store/useGameStore';
import type { BattleMode, MatchSummary, VocabBookId } from './types/game';

type Screen = 'home' | 'battle' | 'local_pvp' | 'online_pk' | 'wardrobe' | 'wrong_words';

export const App: React.FC = () => {
  const {
    selectedSubject,
    selectedBook,
    selectedMathGrade,
    selectedArena,
    pvpQuestionCount,
    equippedCharacterId,
    equippedSkins,
  } = useGameStore();
  const [screen, setScreen] = useState<Screen>('home');
  const [activeBattleMode, setActiveBattleMode] = useState<BattleMode>('ai');
  const [activeBookId, setActiveBookId] = useState<VocabBookId>(selectedBook);
  const [battleKey, setBattleKey] = useState(0);
  const [matchSummary, setMatchSummary] = useState<MatchSummary | null>(null);
  const [showBreakthrough, setShowBreakthrough] = useState(false);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [urlInviteCode, setUrlInviteCode] = useState('');
  const [urlRoomCode, setUrlRoomCode] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const invite = params.get('invite');
    const room = params.get('room');
    if (invite) {
      setUrlInviteCode(invite.toUpperCase());
      setShowAuthModal(true);
    } else if (room) {
      setUrlRoomCode(room.toUpperCase());
      setScreen('online_pk');
    }
  }, []);

  const launchBattle = (mode: BattleMode, bookOverride?: VocabBookId) => {
    setActiveBattleMode(mode);
    setActiveBookId(bookOverride ?? (mode === 'demon_trial' ? 'wrong_words' : selectedBook));
    setMatchSummary(null);
    setShowBreakthrough(false);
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
  const activeSkin = getSkinById(equippedSkins[activeHero.id] ?? activeHero.defaultSkinId);

  return (
    <>
      {screen === 'home' && (
        <HomeLobby
          onStartBattle={(mode) => launchBattle(mode)}
          onOpenOnlinePk={() => {
            setUrlRoomCode('');
            setMatchSummary(null);
            setScreen('online_pk');
          }}
          onOpenWardrobe={() => setScreen('wardrobe')}
          onOpenWrongWords={() => setScreen('wrong_words')}
          onOpenAuth={() => setShowAuthModal(true)}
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
          subjectId={activeBookId === 'wrong_words' ? 'english' : selectedSubject}
          bookId={activeBookId}
          mathGradeId={selectedMathGrade}
          arenaId={selectedArena}
          onExit={() => {
            setMatchSummary(null);
            setShowBreakthrough(false);
            setScreen('home');
          }}
          onFinish={handleBattleFinish}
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
          onClose={() => {
            setShowAuthModal(false);
            setUrlInviteCode('');
          }}
        />
      )}

      {showLeaderboard && <LeaderboardModal onClose={() => setShowLeaderboard(false)} />}

      {/* Tribulation Breakthrough / Cultivation Surge Cinematic */}
      {matchSummary?.breakthroughInfo && showBreakthrough && (
        <BreakthroughCelebration
          info={matchSummary.breakthroughInfo}
          heroImageUrl={activeSkin.imageUrl}
          onContinue={() => setShowBreakthrough(false)}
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
          onRematch={() => {
            if (matchSummary.mode === 'online_pvp') {
              setMatchSummary(null);
              setBattleKey((k) => k + 1);
              setScreen('online_pk');
            } else {
              launchBattle(activeBattleMode, activeBookId);
            }
          }}
          onHome={() => {
            setMatchSummary(null);
            setScreen('home');
          }}
        />
      )}
    </>
  );
};

export default App;
