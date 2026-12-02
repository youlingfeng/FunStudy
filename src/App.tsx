import React, { useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { BattleArena } from './components/BattleArena';
import { HomeLobby } from './components/HomeLobby';
import { LeaderboardModal } from './components/LeaderboardModal';
import { OnlinePvpArena } from './components/OnlinePvpArena';
import { ResultModal } from './components/ResultModal';
import { SkinWardrobe } from './components/SkinWardrobe';
import { WrongWordTomb } from './components/WrongWordTomb';
import { useGameStore } from './store/useGameStore';
import type { BattleMode, MatchSummary, VocabBookId } from './types/game';

type Screen = 'home' | 'battle' | 'online_pk' | 'wardrobe' | 'wrong_words';

export const App: React.FC = () => {
  const { selectedBook, selectedArena } = useGameStore();
  const [screen, setScreen] = useState<Screen>('home');
  const [activeBattleMode, setActiveBattleMode] = useState<BattleMode>('ai');
  const [activeBookId, setActiveBookId] = useState<VocabBookId>(selectedBook);
  const [battleKey, setBattleKey] = useState(0);
  const [matchSummary, setMatchSummary] = useState<MatchSummary | null>(null);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [urlInviteCode, setUrlInviteCode] = useState('');
  const [urlRoomCode, setUrlRoomCode] = useState('');

  // Support direct invite links: /?invite=XXXXXX or /?room=XXXXXX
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
    setBattleKey((k) => k + 1);
    setScreen('battle');
  };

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
          bookId={activeBookId}
          arenaId={selectedArena}
          onExit={() => {
            setMatchSummary(null);
            setScreen('home');
          }}
          onFinish={(summary) => setMatchSummary(summary)}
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
          onFinish={(summary) => setMatchSummary(summary)}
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

      {matchSummary && (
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
