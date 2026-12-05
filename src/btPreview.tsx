import { createRoot } from 'react-dom/client';
import { BreakthroughCelebration } from './components/BreakthroughCelebration';
import type { BreakthroughInfo } from './types/game';
import './index.css';

/**
 * 本地调试入口：npm run dev 后打开
 *   /bt-preview.html?c=lin_qingfeng&major=1
 * c = lin_qingfeng | su_hongxiu | mo_chen | gu_changge | yun_nishang | tie_zhan
 * major=1 大境界（法天象地），major=0 小境界（端坐法座）
 */
const params = new URLSearchParams(location.search);
const characterId = params.get('c') ?? 'lin_qingfeng';
const major = params.get('major') !== '0';

// 与真实推关数据一致：fullName 带重数，realmStep 为 1 基总重数
// 金丹三重(index 6) → 元婴一重(index 7) 为大境界；元婴一重 → 二重 为小境界
const info: BreakthroughInfo = {
  oldRealmName: major ? '金丹三重' : '元婴一重',
  newRealmName: major ? '元婴一重' : '元婴二重',
  oldRealmGradient: major ? 'from-amber-500 to-yellow-400' : 'from-purple-500 to-fuchsia-400',
  newRealmGradient: 'from-purple-500 to-fuchsia-400',
  oldRealmTitle: major ? '大道金丹' : '元神化形',
  newRealmTitle: '元神化形',
  isMajorAscend: major,
  realmStep: major ? 8 : 9,
  totalRealmSteps: 71,
  tribulationQuestionsCleared: 20,
  oldMaxHp: 900,
  newMaxHp: 900,
  oldAttack: 90,
  newAttack: 90,
  bonusStones: 128,
  expGained: 0,
  unlockNote: major ? '元婴初现，可御九霄雷动' : undefined,
};

createRoot(document.getElementById('root')!).render(
  <BreakthroughCelebration
    info={info}
    characterId={characterId}
    onContinue={() => {
      if (!location.search.includes('stay=1')) location.reload();
    }}
  />
);
