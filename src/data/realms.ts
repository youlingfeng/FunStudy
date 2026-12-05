import type { ArenaDef, RealmStage } from '../types/game';

export interface MajorRealmConfig {
  majorIndex: number;
  name: string;
  title: string;
  subCount: number;
  tribulationQuestionCount: number;
  tribulationTimeLimitSec: number;
  color: string;
  badgeGradient: string;
  unlockNote?: string;
}

/**
 * 细化修行境界体系（12 大境共 71 重）：
 * 前期炼气/筑基各 2 重，随境界提升逐步增加重数（2 -> 2 -> 3 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8 -> 9 -> 10 -> 12），
 * 由简到难契合小学(14关) -> 初中(39关) -> 高中(74关)单人问道闯关曲线！
 * 境界为纯修行荣誉与等级标志，不附带任何气血/攻击属性加成。
 */
export const MAJOR_REALMS: MajorRealmConfig[] = [
  {
    majorIndex: 0,
    name: '炼气',
    title: '初入仙途',
    subCount: 2,
    tribulationQuestionCount: 20,
    tribulationTimeLimitSec: 12,
    color: '#38bdf8',
    badgeGradient: 'from-sky-500 to-cyan-400',
    unlockNote: '开启单人问道闯关，每通关 1 单元可应劫破境',
  },
  {
    majorIndex: 1,
    name: '筑基',
    title: '灵台初成',
    subCount: 2,
    tribulationQuestionCount: 20,
    tribulationTimeLimitSec: 12,
    color: '#34d399',
    badgeGradient: 'from-emerald-500 to-teal-400',
    unlockNote: '道基稳固，灵识渐开',
  },
  {
    majorIndex: 2,
    name: '金丹',
    title: '大道金丹',
    subCount: 3,
    tribulationQuestionCount: 20,
    tribulationTimeLimitSec: 11,
    color: '#fbbf24',
    badgeGradient: 'from-amber-500 to-yellow-400',
    unlockNote: '金丹凝成，一剑破万魔',
  },
  {
    majorIndex: 3,
    name: '元婴',
    title: '元神化形',
    subCount: 3,
    tribulationQuestionCount: 22,
    tribulationTimeLimitSec: 11,
    color: '#c084fc',
    badgeGradient: 'from-purple-500 to-fuchsia-400',
    unlockNote: '元婴初现，可御九霄雷动',
  },
  {
    majorIndex: 4,
    name: '化神',
    title: '洞察天机',
    subCount: 4,
    tribulationQuestionCount: 22,
    tribulationTimeLimitSec: 10,
    color: '#f472b6',
    badgeGradient: 'from-pink-500 to-rose-400',
    unlockNote: '神识通玄，词道大进',
  },
  {
    majorIndex: 5,
    name: '炼虚',
    title: '返璞归真',
    subCount: 5,
    tribulationQuestionCount: 24,
    tribulationTimeLimitSec: 10,
    color: '#818cf8',
    badgeGradient: 'from-indigo-500 to-violet-400',
    unlockNote: '破妄归真，心剑合一',
  },
  {
    majorIndex: 6,
    name: '合体',
    title: '天人合一',
    subCount: 6,
    tribulationQuestionCount: 25,
    tribulationTimeLimitSec: 10,
    color: '#fb7185',
    badgeGradient: 'from-rose-500 to-orange-400',
    unlockNote: '天地共振，万法随心',
  },
  {
    majorIndex: 7,
    name: '大乘',
    title: '纵横九天',
    subCount: 7,
    tribulationQuestionCount: 26,
    tribulationTimeLimitSec: 9,
    color: '#facc15',
    badgeGradient: 'from-yellow-400 via-amber-400 to-orange-500',
    unlockNote: '大乘圆满，傲视群雄',
  },
  {
    majorIndex: 8,
    name: '渡劫',
    title: '临凡证道',
    subCount: 8,
    tribulationQuestionCount: 28,
    tribulationTimeLimitSec: 9,
    color: '#e879f9',
    badgeGradient: 'from-fuchsia-400 via-purple-500 to-cyan-400',
    unlockNote: '直面混沌天劫，叩问仙门',
  },
  {
    majorIndex: 9,
    name: '真仙',
    title: '飞升仙界',
    subCount: 9,
    tribulationQuestionCount: 28,
    tribulationTimeLimitSec: 9,
    color: '#67e8f9',
    badgeGradient: 'from-cyan-300 via-sky-400 to-indigo-400',
    unlockNote: '褪去凡胎，名列真仙榜',
  },
  {
    majorIndex: 10,
    name: '仙尊',
    title: '统御九霄',
    subCount: 10,
    tribulationQuestionCount: 30,
    tribulationTimeLimitSec: 8,
    color: '#fde047',
    badgeGradient: 'from-amber-300 via-yellow-300 to-rose-400',
    unlockNote: '仙尊临世，震慑太古四凶',
  },
  {
    majorIndex: 11,
    name: '无极天尊',
    title: '天道无极',
    subCount: 12,
    tribulationQuestionCount: 30,
    tribulationTimeLimitSec: 8,
    color: '#fef08a',
    badgeGradient: 'from-amber-200 via-fuchsia-300 to-cyan-300',
    unlockNote: '词剑至圣 · 天道无极圆满',
  },
];

const CN_LAYER_NUMS = [
  '一重',
  '二重',
  '三重',
  '四重',
  '五重',
  '六重',
  '七重',
  '八重',
  '九重',
  '十重',
  '十一重',
  '十二重',
];

/** Standardized fair combat baseline (NO realm/gear/pet ATK or HP bonuses!) */
export const FAIR_BASE_HP = 200;
export const FAIR_BASE_ATTACK = 20;
export const FAIR_CRIT_WINDOW_MS = 2800;

let runningIndex = 0;
export const REALM_STAGES: RealmStage[] = MAJOR_REALMS.flatMap((major) =>
  Array.from({ length: major.subCount }, (_, subZeroIdx) => {
    const index = runningIndex++;
    const subIndex = subZeroIdx + 1;
    const subName = CN_LAYER_NUMS[subZeroIdx] ?? `${subIndex}重`;
    return {
      index,
      majorIndex: major.majorIndex,
      majorName: major.name,
      subIndex,
      subCount: major.subCount,
      subName,
      fullName: `${major.name}${subName}`,
      title: major.title,
      requiredExp: 0,
      maxHp: FAIR_BASE_HP,
      baseAttack: FAIR_BASE_ATTACK,
      critWindowMs: FAIR_CRIT_WINDOW_MS,
      tribulationQuestionCount: major.tribulationQuestionCount,
      tribulationTimeLimitSec: major.tribulationTimeLimitSec,
      color: major.color,
      badgeGradient: major.badgeGradient,
      unlockNote: subZeroIdx === 0 ? major.unlockNote : undefined,
    };
  })
);

export function getRealmByIndex(index: number): RealmStage {
  const clamped = Math.max(0, Math.min(REALM_STAGES.length - 1, index));
  return REALM_STAGES[clamped];
}

export function getFirstStageOfMajor(majorIndex: number): RealmStage {
  return (
    REALM_STAGES.find((r) => r.majorIndex === majorIndex) ?? REALM_STAGES[REALM_STAGES.length - 1]
  );
}

/** Whether advancing from current stage crosses into the next Major Realm */
export function isMajorBreakthroughStage(realmIndex: number): boolean {
  if (realmIndex >= REALM_STAGES.length - 1) return false;
  const cur = getRealmByIndex(realmIndex);
  const next = getRealmByIndex(realmIndex + 1);
  return cur.majorIndex !== next.majorIndex;
}

/**
 * 心魔试炼演武秘境（无相心渊）。
 * 既作为 mode === 'demon_trial' 时的默认强制场景，也已开放进 ARENAS 供玩家在大厅自选演武。
 */
export const XINMO_ARENA: ArenaDef = {
  id: 'xinmo',
  name: '无相心渊',
  subtitle: '错词为引 · 心魔现形之所',
  imageUrl: '/assets/arena_xinmo.webp',
  particleColor: '#ef4444',
  particleShape: 'spark',
  requiredRealmMajor: 0,
};

export const ARENAS: ArenaDef[] = [
  {
    id: 'qingyun',
    name: '青云剑台',
    subtitle: '云海悬峰 · 灵剑问道之所',
    imageUrl: '/assets/arena_qingyun.jpg',
    particleColor: '#7dd3fc',
    particleShape: 'petal',
    requiredRealmMajor: 0,
  },
  {
    id: 'bamboo',
    name: '赤霞竹海',
    subtitle: '残阳枫落 · 侠客论剑庭院',
    imageUrl: '/assets/arena_bamboo.jpg',
    particleColor: '#fb7185',
    particleShape: 'leaf',
    requiredRealmMajor: 0,
  },
  {
    id: 'thunder',
    name: '紫霄雷峰',
    subtitle: '九霄劫云 · 应劫破境圣坛',
    imageUrl: '/assets/arena_thunder.jpg',
    particleColor: '#c084fc',
    particleShape: 'spark',
    requiredRealmMajor: 0,
  },
  XINMO_ARENA,
];
