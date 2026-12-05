import { createRoot } from 'react-dom/client';
import { BattleArena } from './components/BattleArena';
import { useGameStore } from './store/useGameStore';
import type { VocabWord, WrongWordRecord } from './types/game';
import './index.css';

/**
 * 本地调试入口：npm run dev 后打开 /battle-preview.html
 * 用假错词喂满错词剑冢，直接进「心魔试炼战」，用于看真实战斗里的对手表现。
 * ?still=1 冻结 CSS 动画（截图用）。
 */
const seed: Array<[string, string, string, string]> = [
  ['abandon', '/əˈbændən/', 'v.', '放弃；抛弃'],
  ['benefit', '/ˈbenɪfɪt/', 'n.', '益处；好处'],
  ['cautious', '/ˈkɔːʃəs/', 'adj.', '谨慎的'],
  ['dedicate', '/ˈdedɪkeɪt/', 'v.', '奉献；致力于'],
  ['emerge', '/iˈmɜːdʒ/', 'v.', '出现；浮现'],
  ['fragile', '/ˈfrædʒaɪl/', 'adj.', '脆弱的'],
  ['genuine', '/ˈdʒenjuɪn/', 'adj.', '真正的；真诚的'],
  ['hesitate', '/ˈhezɪteɪt/', 'v.', '犹豫'],
  ['insight', '/ˈɪnsaɪt/', 'n.', '洞察力'],
  ['justify', '/ˈdʒʌstɪfaɪ/', 'v.', '证明…正当'],
];

const wrongWords: Record<string, WrongWordRecord> = {};
seed.forEach(([word, phonetic, pos, meaning], i) => {
  const w: VocabWord = {
    id: `seed_${i}`,
    word,
    phonetic,
    pos,
    meaning,
    book: 'primary',
    unit: 1,
  };
  wrongWords[w.id] = { word: w, wrongCount: 1, streakCorrect: 0, lastWrongAt: Date.now() };
});

useGameStore.setState({ wrongWords });

createRoot(document.getElementById('root')!).render(
  <BattleArena
    mode="demon_trial"
    subjectId="english"
    bookId="wrong_words"
    mathGradeId="math_low"
    arenaId="qingyun"
    onExit={() => {}}
    onFinish={() => {}}
  />
);
