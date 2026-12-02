import type { SkinDef } from '../types/game';

export type HairStyleId =
  | 'high_ponytail'
  | 'flowing_phoenix'
  | 'silver_long'
  | 'scholar_bun'
  | 'twin_lotus'
  | 'wild_mane';

export type OutfitSilhouette =
  | 'swordsman'
  | 'phoenix_dress'
  | 'taoist_robe'
  | 'scholar_robe'
  | 'fairy_dress'
  | 'war_armor';

export interface CharacterBaseModel {
  characterId: string;
  gender: 'male' | 'female';
  build: 'slim' | 'standard' | 'broad';
  skinTone: string;
  skinShadow: string;
  hairColor: string;
  hairHighlight: string;
  hairStyle: HairStyleId;
  eyeColor: string;
  browColor: string;
  ornamentColor: string;
  defaultSilhouette: OutfitSilhouette;
}

export interface OutfitVisualModel {
  silhouette: OutfitSilhouette;
  robeMain: string;
  robeDark: string;
  innerRobe: string;
  trimColor: string;
  sashColor: string;
  capeColor: string;
  ribbonColor: string;
  bootColor: string;
  glowColor: string;
  vfxTier: 1 | 2 | 3 | 4 | 5 | 6;
}

export const CHARACTER_BASE_MODELS: Record<string, CharacterBaseModel> = {
  lin_qingfeng: {
    characterId: 'lin_qingfeng',
    gender: 'male',
    build: 'standard',
    skinTone: '#fde7d6',
    skinShadow: '#ebc5ad',
    hairColor: '#1e2436',
    hairHighlight: '#3b4a6b',
    hairStyle: 'high_ponytail',
    eyeColor: '#0284c7',
    browColor: '#1e2436',
    ornamentColor: '#38bdf8',
    defaultSilhouette: 'swordsman',
  },
  su_hongxiu: {
    characterId: 'su_hongxiu',
    gender: 'female',
    build: 'slim',
    skinTone: '#feece0',
    skinShadow: '#ecc6b4',
    hairColor: '#1c1926',
    hairHighlight: '#47364f',
    hairStyle: 'flowing_phoenix',
    eyeColor: '#dc2626',
    browColor: '#251e2c',
    ornamentColor: '#fbbf24',
    defaultSilhouette: 'phoenix_dress',
  },
  mo_chen: {
    characterId: 'mo_chen',
    gender: 'male',
    build: 'standard',
    skinTone: '#f8ebe2',
    skinShadow: '#dfcabd',
    hairColor: '#e2e8f0',
    hairHighlight: '#ffffff',
    hairStyle: 'silver_long',
    eyeColor: '#9333ea',
    browColor: '#94a3b8',
    ornamentColor: '#fbbf24',
    defaultSilhouette: 'taoist_robe',
  },
  gu_changge: {
    characterId: 'gu_changge',
    gender: 'male',
    build: 'standard',
    skinTone: '#fde8d7',
    skinShadow: '#e6c3ab',
    hairColor: '#1b2632',
    hairHighlight: '#365063',
    hairStyle: 'scholar_bun',
    eyeColor: '#059669',
    browColor: '#1b2632',
    ornamentColor: '#34d399',
    defaultSilhouette: 'scholar_robe',
  },
  yun_nishang: {
    characterId: 'yun_nishang',
    gender: 'female',
    build: 'slim',
    skinTone: '#fff0e5',
    skinShadow: '#efc9b8',
    hairColor: '#281f2a',
    hairHighlight: '#574259',
    hairStyle: 'twin_lotus',
    eyeColor: '#10b981',
    browColor: '#281f2a',
    ornamentColor: '#f9a8d4',
    defaultSilhouette: 'fairy_dress',
  },
  tie_zhan: {
    characterId: 'tie_zhan',
    gender: 'male',
    build: 'broad',
    skinTone: '#f2cfb5',
    skinShadow: '#d4a686',
    hairColor: '#1f191a',
    hairHighlight: '#453538',
    hairStyle: 'wild_mane',
    eyeColor: '#d97706',
    browColor: '#1f191a',
    ornamentColor: '#f59e0b',
    defaultSilhouette: 'war_armor',
  },
};

export function getCharacterBaseModel(characterId: string): CharacterBaseModel {
  return CHARACTER_BASE_MODELS[characterId] ?? CHARACTER_BASE_MODELS.lin_qingfeng;
}

// Per-skin custom fabric palettes so all 36 outfits are visually distinct!
const OUTFIT_COLOR_OVERRIDES: Record<
  string,
  Partial<Omit<OutfitVisualModel, 'vfxTier'>>
> = {
  // Lin Qingfeng
  lin_t1: { robeMain: '#0f766e', robeDark: '#115e59', innerRobe: '#f1f5f9', trimColor: '#7dd3fc', sashColor: '#0ea5e9', capeColor: '#134e4a', ribbonColor: '#38bdf8', bootColor: '#1e293b' },
  lin_t2: { robeMain: '#047857', robeDark: '#065f46', innerRobe: '#ecfdf5', trimColor: '#6ee7b7', sashColor: '#10b981', capeColor: '#064e3b', ribbonColor: '#34d399', bootColor: '#142923' },
  lin_t3: { robeMain: '#18181b', robeDark: '#09090b', innerRobe: '#f8fafc', trimColor: '#facc15', sashColor: '#eab308', capeColor: '#27272a', ribbonColor: '#fde047', bootColor: '#0f172a' },
  lin_t4: { robeMain: '#0369a1', robeDark: '#0c4a6e', innerRobe: '#f0f9ff', trimColor: '#67e8f9', sashColor: '#38bdf8', capeColor: '#164e63', ribbonColor: '#a5f3fc', bootColor: '#0f2942' },
  lin_t5: { robeMain: '#4c1d95', robeDark: '#2e1065', innerRobe: '#f5f3ff', trimColor: '#fde047', sashColor: '#a855f7', capeColor: '#3b0764', ribbonColor: '#c084fc', bootColor: '#1e1b4b' },
  lin_t6: { silhouette: 'war_armor', robeMain: '#1e1b4b', robeDark: '#0f172a', innerRobe: '#fef9c3', trimColor: '#fde047', sashColor: '#f59e0b', capeColor: '#78350f', ribbonColor: '#fde047', bootColor: '#1c1917' },

  // Su Hongxiu
  su_t1: { robeMain: '#9f1239', robeDark: '#881337', innerRobe: '#fff1f2', trimColor: '#fbbf24', sashColor: '#e11d48', capeColor: '#4c0519', ribbonColor: '#fb7185', bootColor: '#271319' },
  su_t2: { robeMain: '#be185d', robeDark: '#831843', innerRobe: '#fdf2f8', trimColor: '#fbcfe8', sashColor: '#ec4899', capeColor: '#500724', ribbonColor: '#f472b6', bootColor: '#311022' },
  su_t3: { robeMain: '#c2410c', robeDark: '#7c2d12', innerRobe: '#fff7ed', trimColor: '#fde047', sashColor: '#f97316', capeColor: '#431407', ribbonColor: '#fb923c', bootColor: '#29150b' },
  su_t4: { silhouette: 'fairy_dress', robeMain: '#0e7490', robeDark: '#155e75', innerRobe: '#ecfeff', trimColor: '#a5f3fc', sashColor: '#06b6d4', capeColor: '#083344', ribbonColor: '#67e8f9', bootColor: '#0d2c3a' },
  su_t5: { silhouette: 'fairy_dress', robeMain: '#6b21a8', robeDark: '#581c87', innerRobe: '#faf5ff', trimColor: '#f9a8d4', sashColor: '#a855f7', capeColor: '#3b0764', ribbonColor: '#d8b4fe', bootColor: '#240f36' },
  su_t6: { robeMain: '#b91c1c', robeDark: '#7f1d1d', innerRobe: '#fef3c7', trimColor: '#fde047', sashColor: '#f59e0b', capeColor: '#991b1b', ribbonColor: '#fde047', bootColor: '#3b0d0c' },

  // Mo Chen
  mo_t1: { robeMain: '#1e1b4b', robeDark: '#0f172a', innerRobe: '#e2e8f0', trimColor: '#fcd34d', sashColor: '#7c3aed', capeColor: '#1e1b4b', ribbonColor: '#a78bfa', bootColor: '#0f172a' },
  mo_t2: { robeMain: '#115e59', robeDark: '#042f2e', innerRobe: '#f0fdfa', trimColor: '#5eead4', sashColor: '#14b8a6', capeColor: '#134e4a', ribbonColor: '#2dd4bf', bootColor: '#0d2626' },
  mo_t3: { robeMain: '#7f1d1d', robeDark: '#450a0a', innerRobe: '#fef2f2', trimColor: '#fde68a', sashColor: '#dc2626', capeColor: '#450a0a', ribbonColor: '#f87171', bootColor: '#1f0c0c' },
  mo_t4: { robeMain: '#581c87', robeDark: '#3b0764', innerRobe: '#f5f3ff', trimColor: '#f0abfc', sashColor: '#9333ea', capeColor: '#2e1065', ribbonColor: '#c084fc', bootColor: '#1b0933' },
  mo_t5: { robeMain: '#1d4ed8', robeDark: '#1e3a8a', innerRobe: '#ffffff', trimColor: '#fde047', sashColor: '#3b82f6', capeColor: '#172554', ribbonColor: '#93c5fd', bootColor: '#172554' },
  mo_t6: { robeMain: '#312e81', robeDark: '#0f172a', innerRobe: '#fefce8', trimColor: '#fde047', sashColor: '#eab308', capeColor: '#4c1d95', ribbonColor: '#fde047', bootColor: '#0f172a' },

  // Gu Changge
  gu_t1: { robeMain: '#0f766e', robeDark: '#134e4a', innerRobe: '#f0fdf4', trimColor: '#6ee7b7', sashColor: '#10b981', capeColor: '#064e3b', ribbonColor: '#34d399', bootColor: '#162c25' },
  gu_t2: { robeMain: '#0284c7', robeDark: '#075985', innerRobe: '#f0f9ff', trimColor: '#bae6fd', sashColor: '#0ea5e9', capeColor: '#0c4a6e', ribbonColor: '#38bdf8', bootColor: '#0f2537' },
  gu_t3: { robeMain: '#9a3412', robeDark: '#7c2d12', innerRobe: '#fff7ed', trimColor: '#fdba74', sashColor: '#ea580c', capeColor: '#431407', ribbonColor: '#fb923c', bootColor: '#26140c' },
  gu_t4: { robeMain: '#6d28d9', robeDark: '#4c1d95', innerRobe: '#f5f3ff', trimColor: '#e9d5ff', sashColor: '#8b5cf6', capeColor: '#2e1065', ribbonColor: '#c084fc', bootColor: '#1e1338' },
  gu_t5: { robeMain: '#18181b', robeDark: '#09090b', innerRobe: '#fafafa', trimColor: '#facc15', sashColor: '#ca8a04', capeColor: '#27272a', ribbonColor: '#fde047', bootColor: '#111827' },
  gu_t6: { robeMain: '#1e3a8a', robeDark: '#0f172a', innerRobe: '#fef9c3', trimColor: '#fde047', sashColor: '#38bdf8', capeColor: '#172554', ribbonColor: '#fde047', bootColor: '#0f172a' },

  // Yun Nishang
  yun_t1: { robeMain: '#15803d', robeDark: '#166534', innerRobe: '#fdf2f8', trimColor: '#f9a8d4', sashColor: '#22c55e', capeColor: '#14532d', ribbonColor: '#86efac', bootColor: '#1f3628' },
  yun_t2: { robeMain: '#db2777', robeDark: '#9d174d', innerRobe: '#fff1f2', trimColor: '#fbcfe8', sashColor: '#f472b6', capeColor: '#831843', ribbonColor: '#f9a8d4', bootColor: '#3a1426' },
  yun_t3: { robeMain: '#0891b2', robeDark: '#155e75', innerRobe: '#ecfeff', trimColor: '#a5f3fc', sashColor: '#06b6d4', capeColor: '#164e63', ribbonColor: '#67e8f9', bootColor: '#122f38' },
  yun_t4: { robeMain: '#7e22ce', robeDark: '#581c87', innerRobe: '#faf5ff', trimColor: '#f0abfc', sashColor: '#a855f7', capeColor: '#3b0764', ribbonColor: '#d8b4fe', bootColor: '#26113b' },
  yun_t5: { robeMain: '#0284c7', robeDark: '#0369a1', innerRobe: '#ffffff', trimColor: '#a7f3d0', sashColor: '#38bdf8', capeColor: '#0c4a6e', ribbonColor: '#67e8f9', bootColor: '#0e293b' },
  yun_t6: { robeMain: '#047857', robeDark: '#064e3b', innerRobe: '#fef9c3', trimColor: '#fde047', sashColor: '#f59e0b', capeColor: '#065f46', ribbonColor: '#fde047', bootColor: '#193326' },

  // Tie Zhan
  tie_t1: { robeMain: '#451a03', robeDark: '#290f02', innerRobe: '#7f1d1d', trimColor: '#f59e0b', sashColor: '#b45309', capeColor: '#7f1d1d', ribbonColor: '#fbbf24', bootColor: '#1c1917' },
  tie_t2: { robeMain: '#1e3a5f', robeDark: '#0f233c', innerRobe: '#e0f2fe', trimColor: '#38bdf8', sashColor: '#0284c7', capeColor: '#0c4a6e', ribbonColor: '#7dd3fc', bootColor: '#0f172a' },
  tie_t3: { robeMain: '#7f1d1d', robeDark: '#450a0a', innerRobe: '#1c1917', trimColor: '#fb923c', sashColor: '#dc2626', capeColor: '#991b1b', ribbonColor: '#fde047', bootColor: '#1c1917' },
  tie_t4: { robeMain: '#065f46', robeDark: '#022c22', innerRobe: '#ecfdf5', trimColor: '#34d399', sashColor: '#10b981', capeColor: '#064e3b', ribbonColor: '#6ee7b7', bootColor: '#0f261f' },
  tie_t5: { robeMain: '#3b0764', robeDark: '#1e1b4b', innerRobe: '#fef3c7', trimColor: '#fde047', sashColor: '#9333ea', capeColor: '#581c87', ribbonColor: '#c084fc', bootColor: '#1e1b4b' },
  tie_t6: { robeMain: '#78350f', robeDark: '#451a03', innerRobe: '#fef9c3', trimColor: '#fde047', sashColor: '#f59e0b', capeColor: '#b45309', ribbonColor: '#fde047', bootColor: '#1c1917' },
};

export function getOutfitVisualModel(skin: SkinDef): OutfitVisualModel {
  const baseChar = getCharacterBaseModel(skin.characterId);
  const custom = OUTFIT_COLOR_OVERRIDES[skin.id] ?? {};
  return {
    silhouette: custom.silhouette ?? baseChar.defaultSilhouette,
    robeMain: custom.robeMain ?? skin.palette.trail,
    robeDark: custom.robeDark ?? '#0f172a',
    innerRobe: custom.innerRobe ?? '#f8fafc',
    trimColor: custom.trimColor ?? skin.palette.primary,
    sashColor: custom.sashColor ?? skin.palette.primary,
    capeColor: custom.capeColor ?? '#1e293b',
    ribbonColor: custom.ribbonColor ?? skin.palette.secondary,
    bootColor: custom.bootColor ?? '#1e293b',
    glowColor: skin.palette.glow,
    vfxTier: skin.vfxTier,
  };
}
