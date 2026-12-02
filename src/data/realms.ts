import type { ArenaDef, RealmStage } from '../types/game';

interface MajorRealmConfig {
  name: string;
  title: string;
  baseHp: number;
  baseAtk: number;
  baseReqExp: number;
  critWindowMs: number;
  color: string;
  badgeGradient: string;
  unlockNote?: string;
}

const MAJOR_REALMS: MajorRealmConfig[] = [
  {
    name: '炼气',
    title: '初入仙途',
    baseHp: 110,
    baseAtk: 18,
    baseReqExp: 100,
    critWindowMs: 2600,
    color: '#38bdf8',
    badgeGradient: 'from-sky-500 to-cyan-400',
    unlockNote: '开启中小学全词书演武',
  },
  {
    name: '筑基',
    title: '灵台初成',
    baseHp: 145,
    baseAtk: 23,
    baseReqExp: 160,
    critWindowMs: 2900,
    color: '#34d399',
    badgeGradient: 'from-emerald-500 to-teal-400',
    unlockNote: '解锁「赤霞竹海」演武场 & 疾风会心窗口延长',
  },
  {
    name: '金丹',
    title: '大道金丹',
    baseHp: 190,
    baseAtk: 29,
    baseReqExp: 240,
    critWindowMs: 3100,
    color: '#fbbf24',
    badgeGradient: 'from-amber-500 to-yellow-400',
    unlockNote: '解锁地品皮肤兑换权限',
  },
  {
    name: '元婴',
    title: '元神化形',
    baseHp: 245,
    baseAtk: 36,
    baseReqExp: 340,
    critWindowMs: 3250,
    color: '#c084fc',
    badgeGradient: 'from-purple-500 to-fuchsia-400',
    unlockNote: '解锁「紫霄雷峰」天劫演武场',
  },
  {
    name: '化神',
    title: '洞察天机',
    baseHp: 310,
    baseAtk: 44,
    baseReqExp: 460,
    critWindowMs: 3400,
    color: '#f472b6',
    badgeGradient: 'from-pink-500 to-rose-400',
    unlockNote: '解锁天品限定剑尊皮肤权限',
  },
  {
    name: '炼虚',
    title: '返璞归真',
    baseHp: 385,
    baseAtk: 53,
    baseReqExp: 600,
    critWindowMs: 3500,
    color: '#818cf8',
    badgeGradient: 'from-indigo-500 to-violet-400',
  },
  {
    name: '合体',
    title: '天人合一',
    baseHp: 470,
    baseAtk: 63,
    baseReqExp: 760,
    critWindowMs: 3600,
    color: '#fb7185',
    badgeGradient: 'from-rose-500 to-orange-400',
  },
  {
    name: '大乘',
    title: '纵横九天',
    baseHp: 565,
    baseAtk: 74,
    baseReqExp: 950,
    critWindowMs: 3750,
    color: '#facc15',
    badgeGradient: 'from-yellow-400 via-amber-400 to-orange-500',
  },
  {
    name: '渡劫',
    title: '词道飞升',
    baseHp: 680,
    baseAtk: 88,
    baseReqExp: 1200,
    critWindowMs: 4000,
    color: '#e879f9',
    badgeGradient: 'from-fuchsia-400 via-purple-500 to-cyan-400',
    unlockNote: '词道大成 · 九霄仙尊之境',
  },
];

const SUB_STAGES: Array<'初期' | '中期' | '后期'> = ['初期', '中期', '后期'];

export const REALM_STAGES: RealmStage[] = MAJOR_REALMS.flatMap((major, majorIdx) =>
  SUB_STAGES.map((subName, subIdx) => {
    const index = majorIdx * 3 + subIdx;
    const hpStep = Math.round(major.baseHp * (1 + subIdx * 0.1));
    const atkStep = Math.round(major.baseAtk * (1 + subIdx * 0.08));
    const reqExp = Math.round(major.baseReqExp * (1 + subIdx * 0.25));
    return {
      index,
      majorIndex: majorIdx,
      majorName: major.name,
      subName,
      fullName: `${major.name}${subName}`,
      title: major.title,
      requiredExp: reqExp,
      maxHp: hpStep,
      baseAttack: atkStep,
      critWindowMs: major.critWindowMs,
      color: major.color,
      badgeGradient: major.badgeGradient,
      unlockNote: subIdx === 0 ? major.unlockNote : undefined,
    };
  })
);

export function getRealmByIndex(index: number): RealmStage {
  const clamped = Math.max(0, Math.min(REALM_STAGES.length - 1, index));
  return REALM_STAGES[clamped];
}

/** Whether advancing from current stage requires a Tribulation Boss battle (后期 -> next major 初期) */
export function isMajorBreakthroughStage(realmIndex: number): boolean {
  return realmIndex < REALM_STAGES.length - 1 && realmIndex % 3 === 2;
}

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
    subtitle: '九霄劫云 · 破境渡劫圣坛',
    imageUrl: '/assets/arena_thunder.jpg',
    particleColor: '#c084fc',
    particleShape: 'spark',
    requiredRealmMajor: 0,
  },
];
