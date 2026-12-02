import type { WeaponDef } from '../types/game';

/**
 * 10 Mythological Chinese Flying Swords & Legendary Artifacts (5 飞剑 + 5 法宝)
 * Spanning all 6 rarities (凡品 -> 玄品 -> 地品 -> 天品 -> 仙品 -> 神品),
 * each with its own unique SVG artifact model and bespoke Canvas battle VFX.
 */
export const WEAPONS: WeaponDef[] = [
  // ===== 1. 凡品 · 飞剑 =====
  {
    id: 'fb_qinglian',
    name: '青莲飞剑',
    category: 'flying_sword',
    visualType: 'lotus_sword',
    originMyth: '蜀山青莲剑脉 · 剑出莲华',
    rarity: '凡品',
    tier: 1,
    attackBonus: 3,
    critBonus: 0,
    price: 80,
    effectName: '青莲剑芒',
    effectDesc: '凝聚清朗青莲剑气直射对手，初入仙途御剑必备（攻击 +3）。',
    effectType: 'sword_beam',
    accentColor: '#38bdf8',
    secondaryColor: '#e0f2fe',
    glowColor: 'rgba(56, 189, 248, 0.82)',
  },

  // ===== 2. 玄品 · 飞剑 =====
  {
    id: 'fb_taie',
    name: '太阿寒霜剑',
    category: 'flying_sword',
    visualType: 'frost_sword',
    originMyth: '欧冶子干将合铸 · 威道神锋',
    rarity: '玄品',
    tier: 2,
    attackBonus: 6,
    critBonus: 0.02,
    price: 160,
    effectName: '霜华冰刺',
    effectDesc: '太阿剑气携千里玄霜，命中绽放冰环并溅射寒晶剑刺（攻击 +6，会心 +2%）。',
    effectType: 'frost_shard',
    accentColor: '#67e8f9',
    secondaryColor: '#ffffff',
    glowColor: 'rgba(103, 232, 249, 0.88)',
  },

  // ===== 3. 玄品 · 法宝 =====
  {
    id: 'fb_hulu',
    name: '紫金斩仙葫芦',
    category: 'artifact',
    visualType: 'gourd',
    originMyth: '《封神演义》· 陆压道君至宝',
    rarity: '玄品',
    tier: 2,
    attackBonus: 7,
    critBonus: 0.03,
    price: 200,
    effectName: '请宝贝转身',
    effectDesc: '葫芦口射出一道白金斩仙毫光飞刀，疾如闪电贯穿对手（攻击 +7，会心 +3%）。',
    effectType: 'gourd_dart',
    accentColor: '#a855f7',
    secondaryColor: '#fde047',
    glowColor: 'rgba(168, 85, 247, 0.9)',
  },

  // ===== 4. 地品 · 法宝 =====
  {
    id: 'fb_bajiao',
    name: '芭蕉离火宝扇',
    category: 'artifact',
    visualType: 'fan',
    originMyth: '昆仑太阴太阳交汇所生奇珍',
    rarity: '地品',
    tier: 3,
    attackBonus: 11,
    critBonus: 0.04,
    price: 300,
    effectName: '离火燎原',
    effectDesc: '一扇卷起八万里南明离火！命中引爆双层赤焰火环与凤羽星火（攻击 +11，会心 +4%）。',
    effectType: 'flame_nova',
    accentColor: '#fb7185',
    secondaryColor: '#fde047',
    glowColor: 'rgba(251, 113, 133, 0.92)',
  },

  // ===== 5. 天品 · 飞剑 =====
  {
    id: 'fb_ziying',
    name: '紫郢九霄飞剑',
    category: 'flying_sword',
    visualType: 'thunder_sword',
    originMyth: '蜀山紫青双剑之首 · 御雷凌霄',
    rarity: '天品',
    tier: 4,
    attackBonus: 15,
    critBonus: 0.06,
    price: 440,
    effectName: '紫郢天罚',
    effectDesc: '雷纹仙芒护体！每次御剑进攻必自九天引落紫霄神雷劈击对手（攻击 +15，会心 +6%）。',
    effectType: 'thunder_strike',
    accentColor: '#c084fc',
    secondaryColor: '#fef08a',
    glowColor: 'rgba(192, 132, 252, 0.95)',
  },

  // ===== 6. 天品 · 法宝 =====
  {
    id: 'fb_linglong',
    name: '玲珑黄金宝塔',
    category: 'artifact',
    visualType: 'pagoda',
    originMyth: '燃灯古佛赐予托塔天王镇魔至宝',
    rarity: '天品',
    tier: 4,
    attackBonus: 16,
    critBonus: 0.07,
    price: 480,
    effectName: '金塔镇魔',
    effectDesc: '七层黄金宝塔虚影当空镇压！绽放梵音金环并震落护法金芒（攻击 +16，会心 +7%）。',
    effectType: 'pagoda_seal',
    accentColor: '#f59e0b',
    secondaryColor: '#fef9c3',
    glowColor: 'rgba(245, 158, 11, 0.95)',
  },

  // ===== 7. 仙品 · 飞剑 =====
  {
    id: 'fb_zhuxian',
    name: '诛仙星河剑阵',
    category: 'flying_sword',
    visualType: 'sword_array',
    originMyth: '洪荒第一杀阵 · 诛戮陷绝四剑',
    rarity: '仙品',
    tier: 5,
    attackBonus: 21,
    critBonus: 0.09,
    price: 660,
    effectName: '诛仙星河雨',
    effectDesc: '四柄仙剑结阵悬空！每次攻击召唤 5 道星河剑雨自天际齐射（攻击 +21，会心 +9%）。',
    effectType: 'star_rain',
    accentColor: '#60a5fa',
    secondaryColor: '#fde047',
    glowColor: 'rgba(96, 165, 250, 0.96)',
  },

  // ===== 8. 仙品 · 法宝 =====
  {
    id: 'fb_fantian',
    name: '昆仑番天大印',
    category: 'artifact',
    visualType: 'seal',
    originMyth: '广成子以半截不周山祭炼无上神印',
    rarity: '仙品',
    tier: 5,
    attackBonus: 23,
    critBonus: 0.1,
    price: 720,
    effectName: '番天镇岳',
    effectDesc: '神印凌空幻化山岳轰然砸落！触发碧玉金芒双震波与崩山星火（攻击 +23，会心 +10%）。',
    effectType: 'heaven_seal',
    accentColor: '#10b981',
    secondaryColor: '#fde047',
    glowColor: 'rgba(16, 185, 129, 0.95)',
  },

  // ===== 9. 神品 · 飞剑 =====
  {
    id: 'fb_xuanyuan',
    name: '轩辕混沌神剑',
    category: 'flying_sword',
    visualType: 'xuanyuan_sword',
    originMyth: '人文初祖黄帝佩剑 · 圣道之剑',
    rarity: '神品',
    tier: 6,
    attackBonus: 29,
    critBonus: 0.14,
    price: 960,
    effectName: '轩辕开天斩',
    effectDesc: '无上圣道飞剑！触发金色开天巨斩 + 双神雷柱 + 耀世金环震荡（攻击 +29，会心 +14%）。',
    effectType: 'chaos_cleave',
    accentColor: '#fde047',
    secondaryColor: '#ffffff',
    glowColor: 'rgba(253, 224, 71, 0.98)',
  },

  // ===== 10. 神品 · 法宝 =====
  {
    id: 'fb_donghuang',
    name: '东皇混沌太一钟',
    category: 'artifact',
    visualType: 'bell',
    originMyth: '十大上古神器之首 · 镇压鸿蒙',
    rarity: '神品',
    tier: 6,
    attackBonus: 31,
    critBonus: 0.15,
    price: 1080,
    effectName: '太一混沌钟鸣',
    effectDesc: '鸿蒙至宝钟鸣九霄！释放三重金色混沌音波环 + 双天罚神雷 + 星芒爆发（攻击 +31，会心 +15%）。',
    effectType: 'chaos_bell',
    accentColor: '#fbbf24',
    secondaryColor: '#fef08a',
    glowColor: 'rgba(251, 191, 36, 1)',
  },
];

// Graceful legacy ID mapping for existing saved profiles
const LEGACY_WEAPON_ID_MAP: Record<string, string> = {
  wp_qingfeng: 'fb_qinglian',
  wp_hanshuang: 'fb_taie',
  wp_chiyan: 'fb_bajiao',
  wp_zixiao: 'fb_ziying',
  wp_xinghe: 'fb_zhuxian',
  wp_xuanyuan: 'fb_xuanyuan',
};

export function getWeaponById(id: string | null | undefined): WeaponDef | null {
  if (!id) return null;
  const resolvedId = LEGACY_WEAPON_ID_MAP[id] ?? id;
  return WEAPONS.find((w) => w.id === resolvedId) ?? null;
}
