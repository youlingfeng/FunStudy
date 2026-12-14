import type { DemonBossDef, MathGradeId, VocabBookId } from '../types/game';

/**
 * 7 阶《山海经》& 上古混沌四凶 邪魔 BOSS 谱系
 * 随单人问道闯关难度与应劫境界逐级登场，形态由山野妖禽渐进至太古混沌魔尊！
 */
export const DEMON_BOSSES: DemonBossDef[] = [
  {
    id: 'boss_gudiao',
    tier: 1,
    name: '蛊雕',
    title: '山海初阶妖禽',
    source: '《山海经 · 南山经》',
    lore: '鹿吴之山有兽焉，其状如雕而有角，其音如婴儿之音，是食人。',
    difficultyLabel: '一阶 · 山野妖魔',
    imageUrl: '/assets/boss_gudiao.webp',
    palette: {
      primary: '#2dd4bf',
      secondary: '#99f6e4',
      glow: 'rgba(45,212,191,0.78)',
      trail: '#0d9488',
      vfxType: 'wind',
    },
  },
  {
    id: 'boss_zhuyan',
    tier: 2,
    name: '朱厌',
    title: '赤足狂炎魔猿',
    source: '《山海经 · 西山经》',
    lore: '小次之山有兽焉，其状如猿而白首赤足，名曰朱厌，见则大兵。',
    difficultyLabel: '二阶 · 烽火妖王',
    imageUrl: '/assets/boss_zhuyan.webp',
    palette: {
      primary: '#fb923c',
      secondary: '#fef08a',
      glow: 'rgba(251,146,60,0.84)',
      trail: '#ea580c',
      vfxType: 'flame',
    },
  },
  {
    id: 'boss_jiuying',
    tier: 3,
    name: '九婴',
    title: '水火九首凶兽',
    source: '《淮南子 · 本经训》',
    lore: '凶水之中生九婴，能喷水吐火，九首齐鸣则山崩川沸。',
    difficultyLabel: '三阶 · 水火大妖',
    imageUrl: '/assets/boss_jiuying.webp',
    palette: {
      primary: '#38bdf8',
      secondary: '#fb7185',
      glow: 'rgba(56,189,248,0.88)',
      trail: '#e11d48',
      vfxType: 'ice',
    },
  },
  {
    id: 'boss_qiongqi',
    tier: 4,
    name: '穷奇',
    title: '上古四凶 · 雷翼妖虎',
    source: '《山海经 · 海内北经》',
    lore: '状如虎，有翼，乘风驭雷而行，毁信恶忠，凶威撼动九州。',
    difficultyLabel: '四阶 · 上古四凶',
    imageUrl: '/assets/boss_qiongqi.webp',
    palette: {
      primary: '#c084fc',
      secondary: '#f43f5e',
      glow: 'rgba(192,132,252,0.9)',
      trail: '#9333ea',
      vfxType: 'thunder',
    },
  },
  {
    id: 'boss_taotie',
    tier: 5,
    name: '饕餮',
    title: '上古四凶 · 噬天魔兽',
    source: '《山海经 · 北山经》',
    lore: '钩吾之山其状如羊身人面，目在腋下，虎齿人爪，贪噬天地灵机。',
    difficultyLabel: '五阶 · 灭世凶煞',
    imageUrl: '/assets/boss_taotie.webp',
    palette: {
      primary: '#a855f7',
      secondary: '#fbbf24',
      glow: 'rgba(168,85,247,0.92)',
      trail: '#7e22ce',
      vfxType: 'ink',
    },
  },
  {
    id: 'boss_taowu',
    tier: 6,
    name: '梼杌',
    title: '上古四凶 · 荒古赤煞',
    source: '《神异经 · 西荒经》',
    lore: '西方荒中有兽，人面虎足猪口牙，尾长丈八尺，搅乱荒中不可驯服。',
    difficultyLabel: '六阶 · 绝域凶尊',
    imageUrl: '/assets/boss_taowu.webp',
    palette: {
      primary: '#ef4444',
      secondary: '#fbbf24',
      glow: 'rgba(239,68,68,0.94)',
      trail: '#b91c1c',
      vfxType: 'flame',
    },
  },
  {
    id: 'boss_hundun',
    tier: 7,
    name: '混沌魔尊',
    title: '太古混沌恶兽之首',
    source: '《山海经 · 西次三经》',
    lore: '天山之神鸟，六足四翼浑敦无面目，掌太古混沌虚空雷煞，唯至圣词剑可破！',
    difficultyLabel: '七阶 · 太古混沌',
    imageUrl: '/assets/boss_hundun.webp',
    palette: {
      primary: '#fde047',
      secondary: '#c084fc',
      glow: 'rgba(253,224,71,0.96)',
      trail: '#9333ea',
      vfxType: 'chaos',
    },
  },
];

export function getBossByTier(tier: number): DemonBossDef {
  const idx = Math.max(0, Math.min(DEMON_BOSSES.length - 1, tier - 1));
  return DEMON_BOSSES[idx];
}

/**
 * Resolve escalating Shanhaijing BOSS for an English Campaign stage (low -> high difficulty).
 */
export function getEnglishCampaignBoss(
  bookId: Exclude<VocabBookId, 'wrong_words'>,
  unit: number,
  maxUnits: number
): DemonBossDef {
  const ratio = maxUnits > 1 ? (unit - 1) / (maxUnits - 1) : 0;
  if (bookId === 'primary') {
    if (ratio < 0.32) return getBossByTier(1); // 蛊雕
    if (ratio < 0.68) return getBossByTier(2); // 朱厌
    return getBossByTier(3); // 九婴
  }
  if (bookId === 'middle') {
    if (ratio < 0.28) return getBossByTier(3); // 九婴
    if (ratio < 0.66) return getBossByTier(4); // 穷奇
    return getBossByTier(5); // 饕餮
  }
  if (bookId === 'cet4' || bookId === 'cet6') {
    if (ratio < 0.35) return getBossByTier(5); // 饕餮
    if (ratio < 0.72) return getBossByTier(6); // 梼杌
    return getBossByTier(7); // 混沌魔尊
  }
  if (bookId === 'kaoyan' || bookId === 'ielts' || bookId === 'toefl') {
    return ratio < 0.45 ? getBossByTier(6) : getBossByTier(7);
  }
  // High school book: T5 -> T6 -> T7
  if (ratio < 0.3) return getBossByTier(5); // 饕餮
  if (ratio < 0.72) return getBossByTier(6); // 梼杌
  return getBossByTier(7); // 混沌魔尊
}

/**
 * Resolve escalating Shanhaijing BOSS for Primary Math Campaign stages.
 */
export function getMathCampaignBoss(mathGradeId: MathGradeId, stage = 1): DemonBossDef {
  if (mathGradeId === 'math_low') {
    return stage <= 5 ? getBossByTier(1) : getBossByTier(2);
  }
  if (mathGradeId === 'math_mid') {
    return stage <= 5 ? getBossByTier(3) : getBossByTier(4);
  }
  if (stage <= 3) return getBossByTier(5);
  if (stage <= 7) return getBossByTier(6);
  return getBossByTier(7);
}

/**
 * Resolve Tribulation (应劫而升) Chaos Demon BOSS based on player's current realm majorIndex (0..11).
 */
export function getTribulationBoss(realmMajorIndex: number): DemonBossDef {
  if (realmMajorIndex <= 0) return getBossByTier(2); // 炼气应劫 -> 朱厌
  if (realmMajorIndex === 1) return getBossByTier(3); // 筑基应劫 -> 九婴
  if (realmMajorIndex <= 3) return getBossByTier(4); // 金丹/元婴 -> 穷奇
  if (realmMajorIndex <= 5) return getBossByTier(5); // 化神/炼虚 -> 饕餮
  if (realmMajorIndex <= 7) return getBossByTier(6); // 合体/大乘 -> 梼杌
  return getBossByTier(7); // 渡劫/真仙/仙尊/无极 -> 混沌魔尊
}
