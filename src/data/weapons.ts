import type { HeroMountPose, WeaponDef, WeaponSocketConfig } from '../types/game';

/**
 * 5 Hand-Held Mythological Spirit Swords (手持神兵)
 * High-res vertical transparent PNG blades that socket directly into unarmed hero portraits' hands!
 */
export const SPIRIT_WEAPONS: WeaponDef[] = [
  {
    id: 'fb_qinglian',
    name: '青莲飞剑',
    category: 'flying_sword',
    visualType: 'lotus_sword',
    originMyth: '蜀山青莲剑脉 · 剑出莲华',
    rarity: '凡品',
    tier: 1,
    attackBonus: 0,
    critBonus: 0,
    price: 80,
    effectName: '青莲御风',
    effectDesc: '纯外观脚底御风飞行器：足踏青莲灵剑御风滑翔，脚下青雾流转，初入仙途必备。',
    effectType: 'sword_beam',
    accentColor: '#38bdf8',
    secondaryColor: '#e0f2fe',
    glowColor: 'rgba(56, 189, 248, 0.82)',
    imageUrl: '/assets/mount_qinglian.png',
    gripPivotY: 0.88,
    nativeSlopeDeg: -12.3,
  },
  {
    id: 'fb_taie',
    name: '太阿寒霜剑',
    category: 'flying_sword',
    visualType: 'frost_sword',
    originMyth: '欧冶子干将合铸 · 威道神锋',
    rarity: '玄品',
    tier: 2,
    attackBonus: 0,
    critBonus: 0,
    price: 160,
    effectName: '霜华御风',
    effectDesc: '纯外观脚底御风飞行器：踏太阿寒霜剑御风而行，剑身凝霜飘落冰晶流云，进攻绽放冰环特效。',
    effectType: 'frost_shard',
    accentColor: '#67e8f9',
    secondaryColor: '#ffffff',
    glowColor: 'rgba(103, 232, 249, 0.88)',
    imageUrl: '/assets/mount_taie.png',
    gripPivotY: 0.85,
    nativeSlopeDeg: -24.3,
  },
  {
    id: 'fb_ziying',
    name: '紫郢九霄飞剑',
    category: 'flying_sword',
    visualType: 'thunder_sword',
    originMyth: '蜀山紫青双剑之首 · 御雷凌霄',
    rarity: '天品',
    tier: 4,
    attackBonus: 0,
    critBonus: 0,
    price: 440,
    effectName: '紫郢凌霄',
    effectDesc: '纯外观脚底御风飞行器：足踏紫郢雷纹仙剑破云疾驰，进攻自九天引落紫霄神雷特效。',
    effectType: 'thunder_strike',
    accentColor: '#c084fc',
    secondaryColor: '#fef08a',
    glowColor: 'rgba(192, 132, 252, 0.95)',
    imageUrl: '/assets/mount_ziying.png',
    gripPivotY: 0.84,
    nativeSlopeDeg: -20.8,
  },
  {
    id: 'fb_zhuxian',
    name: '诛仙星河剑',
    category: 'flying_sword',
    visualType: 'sword_array',
    originMyth: '洪荒第一杀阵 · 星河戮仙',
    rarity: '仙品',
    tier: 5,
    attackBonus: 0,
    critBonus: 0,
    price: 660,
    effectName: '诛仙星河御',
    effectDesc: '纯外观脚底御风飞行器：踏诛仙星河剑阵凌空御风，进攻召唤 5 道星河剑雨齐射特效。',
    effectType: 'star_rain',
    accentColor: '#60a5fa',
    secondaryColor: '#fde047',
    glowColor: 'rgba(96, 165, 250, 0.96)',
    imageUrl: '/assets/mount_zhuxian.png',
    gripPivotY: 0.8,
    nativeSlopeDeg: -20.6,
  },
  {
    id: 'fb_xuanyuan',
    name: '轩辕混沌神剑',
    category: 'flying_sword',
    visualType: 'xuanyuan_sword',
    originMyth: '人文初祖黄帝佩剑 · 圣道之剑',
    rarity: '神品',
    tier: 6,
    attackBonus: 0,
    critBonus: 0,
    price: 960,
    effectName: '轩辕御天行',
    effectDesc: '纯外观脚底御风飞行器：足踏无上轩辕圣剑御风九霄，金色祥云托举，进攻触发开天巨斩特效。',
    effectType: 'chaos_cleave',
    accentColor: '#fde047',
    secondaryColor: '#ffffff',
    glowColor: 'rgba(253, 224, 71, 0.98)',
    imageUrl: '/assets/mount_xuanyuan.png',
    gripPivotY: 0.83,
    nativeSlopeDeg: -19.5,
  },
];

/**
 * 5 Independent Shoulder-Floating Mythic Artifacts (上古法宝)
 * Equipped simultaneously alongside Hand-Held Spirit Weapons (手握神兵 + 肩悬法宝 + 侧伴灵宠)!
 */
export const MYTHIC_ARTIFACTS: WeaponDef[] = [
  {
    id: 'fb_hulu',
    name: '紫金斩仙葫芦',
    category: 'artifact',
    visualType: 'gourd',
    originMyth: '《封神演义》· 陆压道君至宝',
    rarity: '玄品',
    tier: 2,
    attackBonus: 0,
    critBonus: 0,
    price: 200,
    effectName: '请宝贝转身',
    effectDesc: '纯外观悬护装饰（人物左上角）：进攻时葫芦吐出白金斩仙毫光飞刀追加特效。',
    effectType: 'gourd_dart',
    accentColor: '#a855f7',
    secondaryColor: '#fde047',
    glowColor: 'rgba(168, 85, 247, 0.9)',
    imageUrl: '/assets/artifacts/fb_hulu.png',
  },
  {
    id: 'fb_bajiao',
    name: '芭蕉离火宝扇',
    category: 'artifact',
    visualType: 'fan',
    originMyth: '昆仑太阴太阳交汇所生奇珍',
    rarity: '地品',
    tier: 3,
    attackBonus: 0,
    critBonus: 0,
    price: 300,
    effectName: '离火燎原',
    effectDesc: '纯外观悬护装饰（人物左上角）：进攻时引爆双层南明离火环与凤羽星火特效。',
    effectType: 'flame_nova',
    accentColor: '#fb7185',
    secondaryColor: '#fde047',
    glowColor: 'rgba(251, 113, 133, 0.92)',
    imageUrl: '/assets/artifacts/fb_bajiao.png',
  },
  {
    id: 'fb_linglong',
    name: '玲珑黄金宝塔',
    category: 'artifact',
    visualType: 'pagoda',
    originMyth: '燃灯古佛赐予托塔天王镇魔至宝',
    rarity: '天品',
    tier: 4,
    attackBonus: 0,
    critBonus: 0,
    price: 480,
    effectName: '金塔镇魔',
    effectDesc: '纯外观悬护装饰（人物左上角）：七层黄金宝塔虚影当空绽放梵音金环特效。',
    effectType: 'pagoda_seal',
    accentColor: '#f59e0b',
    secondaryColor: '#fef9c3',
    glowColor: 'rgba(245, 158, 11, 0.95)',
    imageUrl: '/assets/artifacts/fb_linglong.png',
  },
  {
    id: 'fb_fantian',
    name: '昆仑番天大印',
    category: 'artifact',
    visualType: 'seal',
    originMyth: '广成子以半截不周山祭炼无上神印',
    rarity: '仙品',
    tier: 5,
    attackBonus: 0,
    critBonus: 0,
    price: 720,
    effectName: '番天镇岳',
    effectDesc: '纯外观悬护装饰（人物左上角）：神印凌空幻化山岳，绽放碧玉金芒双震波特效。',
    effectType: 'heaven_seal',
    accentColor: '#e9b949',
    secondaryColor: '#fff1c9',
    glowColor: 'rgba(240, 178, 62, 0.92)',
    imageUrl: '/assets/artifacts/fb_fantian.png',
  },
  {
    id: 'fb_donghuang',
    name: '东皇混沌太一钟',
    category: 'artifact',
    visualType: 'bell',
    originMyth: '十大上古神器之首 · 镇压鸿蒙',
    rarity: '神品',
    tier: 6,
    attackBonus: 0,
    critBonus: 0,
    price: 1080,
    effectName: '太一混沌钟鸣',
    effectDesc: '纯外观悬护装饰（人物左上角）：鸿蒙至宝钟鸣九霄，绽放三重混沌音波环特效。',
    effectType: 'chaos_bell',
    accentColor: '#fbbf24',
    secondaryColor: '#fef08a',
    glowColor: 'rgba(251, 191, 36, 1)',
    imageUrl: '/assets/artifacts/fb_donghuang.png',
  },
];

/** Combined catalog for backwards compatibility */
export const WEAPONS: WeaponDef[] = [...SPIRIT_WEAPONS, ...MYTHIC_ARTIFACTS];

/**
 * Exact pixel-calibrated Hand Weapon Socket Anchors for unarmed hero sprites.
 * Keyed by hero imageUrl so all skins sharing an unarmed base automatically inherit exact grip coordinates!
 */
export const HERO_WEAPON_SOCKETS: Record<string, WeaponSocketConfig> = {
  // ===== 林清风 (青云灵剑宗) =====
  // 只有「青衫踏雪」是空手立绘；其余 5 套本命剑已画进图里（t2 起带剑光），不能挂握点，否则双剑叠加。
  '/assets/hero_lin_t1.png': {
    gripX: 37.2,
    gripY: 52.0,
    angle: 96,
    heightPct: 66,
    fistMask: 'ellipse(4.6% 3.0% at 37.2% 52.2%)',
  },
  // ===== 苏红袖 (焚天红莲阁) =====
  // 只有「红袖霓裳」是空手立绘；t2~t6 的本命剑已画进图里（带剑光），同样不能挂握点。
  '/assets/hero_su_t1.png': {
    gripX: 21.8,
    gripY: 43.8,
    angle: 118,
    heightPct: 66,
    fistMask: 'ellipse(4.3% 2.7% at 21.8% 44.0%)',
  },
};

export function getHeroWeaponSocket(imageUrl: string): WeaponSocketConfig | null {
  return HERO_WEAPON_SOCKETS[imageUrl] ?? null;
}

/**
 * Visually calibrated two-foot stance bindings for all 36 hero skins.
 * Aligns every underfoot flying sword mount's direction (flipX) & slope (footAngleDeg)
 * directly to each hero portrait's left/right boot heights so both feet stand naturally on the blade!
 */
export const HERO_MOUNT_POSES: Record<string, HeroMountPose> = {
  // ===== 林清风 (青云灵剑宗) =====
  '/assets/hero_lin_t1.png': { footAngleDeg: -9, flipX: false },
  '/assets/hero_lin_t2.png': { footAngleDeg: 9, flipX: true, offsetY: -3 },
  '/assets/hero_lin_t3.png': { footAngleDeg: 10, flipX: true },
  '/assets/hero_lin_t4.png': { footAngleDeg: -12, flipX: false },
  '/assets/hero_lin_t5.png': { footAngleDeg: -12, flipX: false },
  '/assets/hero_lin_t6.png': { footAngleDeg: 11, flipX: true },

  // ===== 苏红袖 (焚天红莲阁) =====
  '/assets/hero_su_t1.png': { footAngleDeg: -6, flipX: false },
  '/assets/hero_su_t2.png': { footAngleDeg: -8, flipX: false, offsetY: -6 },
  '/assets/hero_su_t3.png': { footAngleDeg: -5, flipX: false },
  '/assets/hero_su_t4.png': { footAngleDeg: -6, flipX: false },
  '/assets/hero_su_t5.png': { footAngleDeg: -10, flipX: false },
  '/assets/hero_su_t6.png': { footAngleDeg: -12, flipX: false },

  // ===== 墨渊 (幽冥镇魔司) =====
  '/assets/hero_mo_default.png': { footAngleDeg: -10, flipX: false },
  '/assets/hero_mo_t2.png': { footAngleDeg: 12, flipX: true },
  '/assets/hero_mo_t3.png': { footAngleDeg: 11, flipX: true },
  '/assets/hero_mo_t4.png': { footAngleDeg: 8, flipX: true },
  '/assets/hero_mo_celestial.png': { footAngleDeg: -10, flipX: false },
  '/assets/hero_mo_t6.png': { footAngleDeg: -5, flipX: false },

  // ===== 顾长生 (书山墨海阁) =====
  '/assets/hero_gu_default.png': { footAngleDeg: -12, flipX: false },
  '/assets/hero_gu_t2.png': { footAngleDeg: -4, flipX: false },
  '/assets/hero_gu_t3.png': { footAngleDeg: 13, flipX: true },
  '/assets/hero_gu_t4.png': { footAngleDeg: 12, flipX: true },
  '/assets/hero_gu_ink.png': { footAngleDeg: 8, flipX: true },
  '/assets/hero_gu_t6.png': { footAngleDeg: -11, flipX: false },

  // ===== 云汐 (百花药王谷) =====
  '/assets/hero_yun_default.png': { footAngleDeg: 14, flipX: true },
  '/assets/hero_yun_t2.png': { footAngleDeg: -14, flipX: false },
  '/assets/hero_yun_t3.png': { footAngleDeg: -10, flipX: false },
  '/assets/hero_yun_t4.png': { footAngleDeg: -8, flipX: false },
  '/assets/hero_yun_t5.png': { footAngleDeg: 12, flipX: true },
  '/assets/hero_yun_t6.png': { footAngleDeg: -12, flipX: false },

  // ===== 铁玄 (神机天工门) =====
  '/assets/hero_tie_default.png': { footAngleDeg: -10, flipX: false },
  '/assets/hero_tie_t2.png': { footAngleDeg: 12, flipX: true },
  '/assets/hero_tie_t3.png': { footAngleDeg: -12, flipX: false },
  '/assets/hero_tie_t4.png': { footAngleDeg: 7, flipX: true },
  '/assets/hero_tie_thunder.png': { footAngleDeg: -7, flipX: false },
  '/assets/hero_tie_t6.png': { footAngleDeg: 11, flipX: true },
};

const DEFAULT_HERO_MOUNT_POSE: HeroMountPose = { footAngleDeg: -10, flipX: false };

export function getHeroMountPose(imageUrl: string): HeroMountPose {
  return HERO_MOUNT_POSES[imageUrl] ?? DEFAULT_HERO_MOUNT_POSE;
}

// Graceful legacy ID mapping for existing saved profiles
const LEGACY_WEAPON_ID_MAP: Record<string, string> = {
  wp_qingfeng: 'fb_qinglian',
  wp_hanshuang: 'fb_taie',
  wp_chiyan: 'fb_bajiao',
  wp_zixiao: 'fb_ziying',
  wp_xinghe: 'fb_zhuxian',
  wp_xuanyuan: 'fb_xuanyuan',
};

export function normalizeTreasureId(id: string): string {
  return LEGACY_WEAPON_ID_MAP[id] ?? id;
}

export function getSpiritWeaponById(id: string | null | undefined): WeaponDef | null {
  if (!id) return null;
  const resolvedId = normalizeTreasureId(id);
  return SPIRIT_WEAPONS.find((w) => w.id === resolvedId) ?? null;
}

export function getArtifactById(id: string | null | undefined): WeaponDef | null {
  if (!id) return null;
  const resolvedId = normalizeTreasureId(id);
  return MYTHIC_ARTIFACTS.find((a) => a.id === resolvedId) ?? null;
}

export function getWeaponById(id: string | null | undefined): WeaponDef | null {
  if (!id) return null;
  const resolvedId = normalizeTreasureId(id);
  return WEAPONS.find((w) => w.id === resolvedId) ?? null;
}
