/** 仙道领域：原生 WebGL GLSL 着色器实时演算，全境界全门派通用，装备后统管人物背景、卡片底光与立绘护体神光。 */
export type DomainVfxKind = 'fire' | 'water' | 'thunder' | 'bagua' | 'spacetime' | 'shura';

export interface DomainDef {
  id: string;
  name: string;
  /** 元素 / 意境分类标签（不再绑定境界） */
  elementLabel: string;
  /** 古典诗意短句 */
  poem: string;
  description: string;
  price: number;
  color: string;
  secondaryColor: string;
  /** 人物卡片径向底光配色（开启领域时覆盖默认底光） */
  cardGlow: string;
  /** 人物立绘边缘护体神光 */
  rimGlow: string;
  vfxKind: DomainVfxKind;
  /** 可选 WebGL 贴图纹理（如红莲底座、盘旋水龙） */
  textureUrl?: string;
  /** Legacy compatibility field (all domains are open to all realms now) */
  majorIndex: number;
}

export const DOMAINS: DomainDef[] = [
  {
    id: 'domain_fire',
    name: '红莲业火界',
    elementLabel: '火之领域',
    poem: '业火红莲开九幽 · 烈焰飘荡焚长空',
    description: '盛放红莲底座灼灼生辉，丝缕金红真火自莲心翻卷飘荡冲天，漫天火星在热浪中摇曳飞舞。',
    price: 5000,
    color: '#f97316',
    secondaryColor: '#fde047',
    cardGlow: 'rgba(249, 115, 22, 0.36)',
    rimGlow: 'drop-shadow(0 0 12px rgba(249, 115, 22, 0.64)) drop-shadow(0 0 22px rgba(253, 224, 71, 0.36))',
    vfxKind: 'fire',
    textureUrl: '/assets/domain_fire_lotus.jpg',
    majorIndex: 0,
  },
  {
    id: 'domain_water',
    name: '沧溟龙吟界',
    elementLabel: '水之领域',
    poem: '沧溟水龙盘九曲 · 碧波潮涌洗尘心',
    description: '水墨青白灵水苍龙环绕周身缓游盘旋，龙鳞随深海焦散水波泛起流光，灵水光珠袅袅上浮。',
    price: 5000,
    color: '#0ea5e9',
    secondaryColor: '#67e8f9',
    cardGlow: 'rgba(14, 165, 233, 0.35)',
    rimGlow: 'drop-shadow(0 0 12px rgba(56, 189, 248, 0.62)) drop-shadow(0 0 22px rgba(103, 232, 249, 0.36))',
    vfxKind: 'water',
    textureUrl: '/assets/domain_water_dragon.jpg',
    majorIndex: 0,
  },
  {
    id: 'domain_thunder',
    name: '紫霄神雷界',
    elementLabel: '雷电领域',
    poem: '劫云翻滚压九霄 · 紫电游走裂长空',
    description: '层叠紫黑劫云翻滚旋转，雷雨光帘垂落，数道分形紫白雷电在云间游走劈落。',
    price: 5000,
    color: '#a855f7',
    secondaryColor: '#e0f2fe',
    cardGlow: 'rgba(168, 85, 247, 0.36)',
    rimGlow: 'drop-shadow(0 0 13px rgba(168, 85, 247, 0.72)) drop-shadow(0 0 24px rgba(125, 211, 252, 0.42))',
    vfxKind: 'thunder',
    majorIndex: 0,
  },
  {
    id: 'domain_bagua',
    name: '先天八卦界',
    elementLabel: '八卦领域',
    poem: '双龙盘绕演太极 · 金光八卦顺序明',
    description: '两条柔和淡金灵龙虚影盘旋环绕金色太极阵，四周乾兑离震巽坎艮坤八组金纹按序逐一点亮明灭。',
    price: 5000,
    color: '#fbbf24',
    secondaryColor: '#fef08a',
    cardGlow: 'rgba(251, 191, 36, 0.38)',
    rimGlow: 'drop-shadow(0 0 13px rgba(251, 191, 36, 0.72)) drop-shadow(0 0 24px rgba(245, 158, 11, 0.42))',
    vfxKind: 'bagua',
    textureUrl: '/assets/domain_water_dragon.jpg',
    majorIndex: 0,
  },
  {
    id: 'domain_spacetime',
    name: '太虚星穹界',
    elementLabel: '时空领域',
    poem: '须弥星海旋古今 · 浩瀚星涡映太虚',
    description: '3D 倾角深蓝星系漩涡动态旋转，璀璨星河旋臂与万千星尘随引力奔涌入心。',
    price: 5000,
    color: '#3b82f6',
    secondaryColor: '#7dd3fc',
    cardGlow: 'rgba(59, 130, 246, 0.36)',
    rimGlow: 'drop-shadow(0 0 14px rgba(59, 130, 246, 0.72)) drop-shadow(0 0 26px rgba(125, 211, 252, 0.45))',
    vfxKind: 'spacetime',
    majorIndex: 0,
  },
  {
    id: 'domain_shura',
    name: '血海修罗界',
    elementLabel: '修罗领域',
    poem: '红月盈亏照无间 · 血浪翻涌踏修罗',
    description: '背后猩红魔月在满月与暗蚀间动态变换，周边翻涌流淌的殷红血浪与血沫环绕周身。',
    price: 5000,
    color: '#ef4444',
    secondaryColor: '#fda4af',
    cardGlow: 'rgba(220, 38, 38, 0.40)',
    rimGlow: 'drop-shadow(0 0 14px rgba(239, 68, 68, 0.76)) drop-shadow(0 0 26px rgba(185, 28, 28, 0.52))',
    vfxKind: 'shura',
    majorIndex: 0,
  },
];

const LEGACY_DOMAIN_MAP: Record<string, string> = {
  domain_qinglan: 'domain_water',
  domain_biyu: 'domain_water',
  domain_jindan: 'domain_fire',
  domain_ziji: 'domain_spacetime',
  domain_hongmeng: 'domain_bagua',
};

export function normalizeDomainId(id: string): string {
  return LEGACY_DOMAIN_MAP[id] ?? id;
}

export function getDomainById(id: string | null | undefined): DomainDef | null {
  if (!id) return null;
  const resolved = normalizeDomainId(id);
  return DOMAINS.find((d) => d.id === resolved) ?? null;
}

/** 仙道领域现已取消境界限制，全境界均可直接消耗灵石购入开启。 */
export function canPurchaseDomain(_domain: DomainDef, _currentMajorIndex?: number): boolean {
  return true;
}
