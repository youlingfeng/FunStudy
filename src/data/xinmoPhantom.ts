import type { SkinDef } from '../types/game';

/** 心魔虚影 · 竖版立绘（透明 WebP） */
export const XINMO_PHANTOM_ART = '/assets/demon/xinmo_shadow_2x3.webp';

export const XINMO_PHANTOM_PALETTE = {
  primary: '#ef4444',
  secondary: '#fecaca',
  glow: 'rgba(239,68,68,0.92)',
  trail: '#7f1d1d',
  vfxType: 'chaos' as const,
};

/**
 * 应劫而升后半程 / 心魔试炼共用的虚影皮。
 * 不是可购买皮肤，只作为战斗内的虚拟外观。
 */
export const XINMO_PHANTOM_SKIN: SkinDef = {
  id: 'skin_xinmo_phantom',
  characterId: 'demon_boss',
  name: '心魔虚影',
  rarity: '天品',
  vfxTier: 5,
  atkBonusPct: 0,
  vfxDesc: '未斩之错词所化，无面无形',
  description: '未斩之错词所化，无面无形，黑袍如墨，龙随雾起。',
  imageUrl: XINMO_PHANTOM_ART,
  price: 0,
  palette: XINMO_PHANTOM_PALETTE,
};

export const XINMO_PHANTOM_NAME = '心魔虚影';
