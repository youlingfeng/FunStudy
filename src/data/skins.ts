import type { ItemRarity, SkinDef, SkinPalette } from '../types/game';

export const RARITY_ORDER: ItemRarity[] = ['凡品', '玄品', '地品', '天品', '仙品', '神品'];

export const RARITY_STYLE_MAP: Record<
  ItemRarity,
  {
    badge: string;
    border: string;
    ringColor: string;
    auraDesc: string;
  }
> = {
  凡品: {
    badge: 'bg-slate-600/30 text-slate-200 border-slate-400/40',
    border: 'border-slate-600/70',
    ringColor: '#94a3b8',
    auraDesc: '清雅基础出招剑气',
  },
  玄品: {
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
    border: 'border-emerald-400/60',
    ringColor: '#34d399',
    auraDesc: '出招剑气拖尾增强',
  },
  地品: {
    badge: 'bg-sky-500/20 text-sky-300 border-sky-400/50',
    border: 'border-sky-400/60',
    ringColor: '#38bdf8',
    auraDesc: '战斗双重交叉斩痕',
  },
  天品: {
    badge: 'bg-purple-500/25 text-purple-200 border-purple-400/60',
    border: 'border-purple-400/70',
    ringColor: '#c084fc',
    auraDesc: '命中强力气浪冲击波（纯视觉特效）',
  },
  仙品: {
    badge: 'bg-amber-500/25 text-amber-200 border-amber-400/70',
    border: 'border-amber-400/80',
    ringColor: '#fbbf24',
    auraDesc: '三重破空斩痕特效（纯视觉特效）',
  },
  神品: {
    badge: 'bg-gradient-to-r from-rose-500/35 via-amber-400/35 to-fuchsia-500/35 text-amber-100 border-amber-300',
    border: 'border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.35)]',
    ringColor: '#fde047',
    auraDesc: '全屏星雷落斩神品特效（纯视觉特效）',
  },
};

interface SkinBlueprint {
  suffix: string;
  name: string;
  rarity: ItemRarity;
  vfxTier: 1 | 2 | 3 | 4 | 5 | 6;
  price: number;
  imageUrl: string;
  imageFilter?: string;
  description: string;
  palette: SkinPalette;
}

const TIER_ATK_BONUS: Record<1 | 2 | 3 | 4 | 5 | 6, number> = {
  1: 0,
  2: 0,
  3: 0,
  4: 0,
  5: 0,
  6: 0,
};

const TIER_VFX_DESC: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: '凡品仙裳：专属立绘造型 + 基础出招剑气（护体背景由「仙道领域」统一控制）',
  2: '玄品仙裳：专属立绘造型 + 出招剑气拖尾升级（护体背景由「仙道领域」统一控制）',
  3: '地品仙裳：专属立绘造型 + 战斗双道交叉斩痕（护体背景由「仙道领域」统一控制）',
  4: '天品仙裳：专属立绘造型 + 战斗强力气浪冲击波（护体背景由「仙道领域」统一控制）',
  5: '仙品仙裳：专属立绘造型 + 战斗三重破空斩痕（护体背景由「仙道领域」统一控制）',
  6: '神品仙裳：专属立绘造型 + 战斗九霄落雷全屏拖尾（护体背景由「仙道领域」统一控制）',
};

function makeHeroSkins(characterId: string, prefix: string, list: SkinBlueprint[]): SkinDef[] {
  return list.map((b) => ({
    id: `${prefix}_${b.suffix}`,
    characterId,
    name: b.name,
    rarity: b.rarity,
    vfxTier: b.vfxTier,
    atkBonusPct: TIER_ATK_BONUS[b.vfxTier],
    vfxDesc: TIER_VFX_DESC[b.vfxTier],
    description: b.description,
    imageUrl: b.imageUrl,
    imageFilter: b.imageFilter,
    price: b.price,
    palette: b.palette,
  }));
}

export const SKINS: SkinDef[] = [
  // ===== 1. 青云灵剑宗 · 林清风 (6套) =====
  ...makeHeroSkins('lin_qingfeng', 'lin', [
    {
      suffix: 't1',
      name: '青衫踏雪',
      rarity: '凡品',
      vfxTier: 1,
      price: 0,
      imageUrl: '/assets/hero_lin_t1.webp',
      description: '青云宗亲传弟子常服，流云青纹随剑风飘逸（支持手持神兵实时替换）。',
      palette: { primary: '#38bdf8', secondary: '#e0f2fe', glow: 'rgba(56,189,248,0.75)', trail: '#0ea5e9', vfxType: 'sword' },
    },
    {
      suffix: 't2',
      name: '翠竹剑影',
      rarity: '玄品',
      vfxTier: 2,
      price: 100,
      imageUrl: '/assets/hero_lin_t2.webp',
      description: '青竹染翠长衫，墨竹绣纹配灵动侧身剑诀（独立造型 · 本命剑已绘入立绘 · 自带剑光）。',
      palette: { primary: '#34d399', secondary: '#d1fae5', glow: 'rgba(52,211,153,0.85)', trail: '#10b981', vfxType: 'wind' },
    },
    {
      suffix: 't3',
      name: '墨染星河',
      rarity: '地品',
      vfxTier: 3,
      price: 180,
      imageUrl: '/assets/hero_lin_t3.webp',
      description: '水墨点金大袖仙袍，出剑时星辉与墨痕交织成卷（本命剑已绘入立绘 · 自带剑光）。',
      palette: { primary: '#facc15', secondary: '#e2e8f0', glow: 'rgba(250,204,21,0.88)', trail: '#94a3b8', vfxType: 'ink' },
    },
    {
      suffix: 't4',
      name: '霜天剑魄',
      rarity: '天品',
      vfxTier: 4,
      price: 280,
      imageUrl: '/assets/hero_lin_t4.webp',
      description: '极北冰玉织就的剑尊礼衣，剑意所至霜华凝空（本命剑已绘入立绘 · 自带剑光）。',
      palette: { primary: '#67e8f9', secondary: '#ffffff', glow: 'rgba(103,232,249,0.9)', trail: '#06b6d4', vfxType: 'ice' },
    },
    {
      suffix: 't5',
      name: '紫霄剑尊',
      rarity: '仙品',
      vfxTier: 5,
      price: 420,
      imageUrl: '/assets/hero_lin_t5.webp',
      description: '雷劫淬体而成的紫金剑甲，剑出惊雷动九霄（本命剑已绘入立绘 · 自带剑光）。',
      palette: { primary: '#c084fc', secondary: '#fde047', glow: 'rgba(192,132,252,0.92)', trail: '#9333ea', vfxType: 'thunder' },
    },
    {
      suffix: 't6',
      name: '九霄太初神剑',
      rarity: '神品',
      vfxTier: 6,
      price: 680,
      imageUrl: '/assets/hero_lin_t6.webp',
      description: '飞升神界凝聚的太初神衣，举手投足引动九天金雷星河（本命剑已绘入立绘 · 自带剑光）。',
      palette: { primary: '#fde047', secondary: '#ffffff', glow: 'rgba(253,224,71,0.96)', trail: '#f59e0b', vfxType: 'chaos' },
    },
  ]),

  // ===== 2. 焚天红莲阁 · 苏红袖 (6套) =====
  ...makeHeroSkins('su_hongxiu', 'su', [
    {
      suffix: 't1',
      name: '红袖霓裳',
      rarity: '凡品',
      vfxTier: 1,
      price: 0,
      imageUrl: '/assets/hero_su_t1.webp',
      description: '焚天阁炽焰锦衣，金凤绣纹映照漫天剑火（支持手持神兵实时替换）。',
      palette: { primary: '#fb7185', secondary: '#fbbf24', glow: 'rgba(251,113,133,0.82)', trail: '#f43f5e', vfxType: 'flame' },
    },
    {
      suffix: 't2',
      name: '绯樱流霞',
      rarity: '玄品',
      vfxTier: 2,
      price: 100,
      imageUrl: '/assets/hero_su_t2.webp',
      description: '绯红落樱织锦战裙，霞光流韵灵动飘逸（本命剑已绘入立绘 · 自带剑光）。',
      palette: { primary: '#f472b6', secondary: '#fbcfe8', glow: 'rgba(244,114,182,0.85)', trail: '#ec4899', vfxType: 'flame' },
    },
    {
      suffix: 't3',
      name: '业火金莲',
      rarity: '地品',
      vfxTier: 3,
      price: 180,
      imageUrl: '/assets/hero_su_t3.webp',
      description: '熔岩金纹战袍，赤焰金莲映照修罗剑气（本命剑已绘入立绘 · 自带剑光）。',
      palette: { primary: '#fb923c', secondary: '#fef08a', glow: 'rgba(251,146,60,0.9)', trail: '#ea580c', vfxType: 'flame' },
    },
    {
      suffix: 't4',
      name: '冰魄瑶姬',
      rarity: '天品',
      vfxTier: 4,
      price: 280,
      imageUrl: '/assets/hero_su_t4.webp',
      description: '寒月冰蚕丝织就的雪域仙裳，挥剑间霜华凝空（本命剑已绘入立绘 · 自带剑光）。',
      palette: { primary: '#67e8f9', secondary: '#ffffff', glow: 'rgba(103,232,249,0.92)', trail: '#06b6d4', vfxType: 'ice' },
    },
    {
      suffix: 't5',
      name: '幽月灵狐',
      rarity: '仙品',
      vfxTier: 5,
      price: 420,
      imageUrl: '/assets/hero_su_t5.webp',
      description: '青丘月华幻化的紫晶仙袍，星月流光耀目生辉（本命剑已绘入立绘 · 自带剑光）。',
      palette: { primary: '#d8b4fe', secondary: '#f9a8d4', glow: 'rgba(216,180,254,0.92)', trail: '#a855f7', vfxType: 'thunder' },
    },
    {
      suffix: 't6',
      name: '九天凤皇神衣',
      rarity: '神品',
      vfxTier: 6,
      price: 680,
      imageUrl: '/assets/hero_su_t6.webp',
      description: '浴火重生的真凤神装，双环神辉映照九天焚尽八荒（本命剑已绘入立绘 · 自带剑光）。',
      palette: { primary: '#f59e0b', secondary: '#fef08a', glow: 'rgba(245,158,11,0.96)', trail: '#ef4444', vfxType: 'chaos' },
    },
  ]),

  // ===== 3. 天机玄道门 · 墨尘 (6套) =====
  ...makeHeroSkins('mo_chen', 'mo', [
    {
      suffix: 't1',
      name: '玄衣星官',
      rarity: '凡品',
      vfxTier: 1,
      price: 0,
      imageUrl: '/assets/hero_mo_default.webp',
      description: '天机门掌律玄金道袍，身周星符流转、神雷随行。',
      palette: { primary: '#a78bfa', secondary: '#fcd34d', glow: 'rgba(167,139,250,0.82)', trail: '#7c3aed', vfxType: 'thunder' },
    },
    {
      suffix: 't2',
      name: '青冥道君',
      rarity: '玄品',
      vfxTier: 2,
      price: 100,
      imageUrl: '/assets/hero_mo_t2.webp',
      description: '青玉符箓道衣，引动清风雷鸣镇守玄门。',
      palette: { primary: '#2dd4bf', secondary: '#ccfbf1', glow: 'rgba(45,212,191,0.85)', trail: '#0d9488', vfxType: 'wind' },
    },
    {
      suffix: 't3',
      name: '赤霄符尊',
      rarity: '地品',
      vfxTier: 3,
      price: 180,
      imageUrl: '/assets/hero_mo_t3.webp',
      description: '赤金焚雷法袍，符印落下赤电奔涌。',
      palette: { primary: '#f87171', secondary: '#fde68a', glow: 'rgba(248,113,113,0.88)', trail: '#dc2626', vfxType: 'flame' },
    },
    {
      suffix: 't4',
      name: '紫薇星使',
      rarity: '天品',
      vfxTier: 4,
      price: 280,
      imageUrl: '/assets/hero_mo_t4.webp',
      description: '紫微帝星垂光凝衣，御使星辰法阵镇压群雄。',
      palette: { primary: '#c084fc', secondary: '#f5d0fe', glow: 'rgba(192,132,252,0.92)', trail: '#9333ea', vfxType: 'thunder' },
    },
    {
      suffix: 't5',
      name: '太微天尊',
      rarity: '仙品',
      vfxTier: 5,
      price: 420,
      imageUrl: '/assets/hero_mo_celestial.webp',
      description: '白金仙袍悬星光轮，一念之间万法归宗。',
      palette: { primary: '#60a5fa', secondary: '#fef08a', glow: 'rgba(96,165,250,0.92)', trail: '#2563eb', vfxType: 'sword' },
    },
    {
      suffix: 't6',
      name: '鸿蒙道祖神袍',
      rarity: '神品',
      vfxTier: 6,
      price: 680,
      imageUrl: '/assets/hero_mo_t6.webp',
      description: '掌执混沌天机之无上神装，神雷落星涤荡乾坤。',
      palette: { primary: '#fbbf24', secondary: '#e0e7ff', glow: 'rgba(251,191,36,0.96)', trail: '#a855f7', vfxType: 'chaos' },
    },
  ]),

  // ===== 4. 太虚逍遥宫 · 顾长歌 (6套) =====
  ...makeHeroSkins('gu_changge', 'gu', [
    {
      suffix: 't1',
      name: '青玉折扇',
      rarity: '凡品',
      vfxTier: 1,
      price: 0,
      imageUrl: '/assets/hero_gu_default.webp',
      description: '太虚逍遥宫玉青长衫，清风拂袖自在红尘。',
      palette: { primary: '#34d399', secondary: '#ecfdf5', glow: 'rgba(52,211,153,0.8)', trail: '#10b981', vfxType: 'wind' },
    },
    {
      suffix: 't2',
      name: '碧海流云',
      rarity: '玄品',
      vfxTier: 2,
      price: 100,
      imageUrl: '/assets/hero_gu_t2.webp',
      description: '海蓝流云缎袍，扇风起处碧浪翻涌。',
      palette: { primary: '#38bdf8', secondary: '#e0f2fe', glow: 'rgba(56,189,248,0.85)', trail: '#0284c7', vfxType: 'sword' },
    },
    {
      suffix: 't3',
      name: '墨卷仙君',
      rarity: '地品',
      vfxTier: 3,
      price: 180,
      imageUrl: '/assets/hero_gu_ink.webp',
      description: '玄墨星纹长袍，负剑而立，墨痕如星图流转。',
      palette: { primary: '#facc15', secondary: '#f8fafc', glow: 'rgba(250,204,21,0.92)', trail: '#64748b', vfxType: 'ink' },
    },
    {
      suffix: 't4',
      name: '紫藤梦蝶',
      rarity: '天品',
      vfxTier: 4,
      price: 280,
      imageUrl: '/assets/hero_gu_t4.webp',
      description: '紫霞织云仙衫，风雅之间幻蝶纷飞破阵。',
      palette: { primary: '#c084fc', secondary: '#f3e8ff', glow: 'rgba(192,132,252,0.9)', trail: '#9333ea', vfxType: 'wind' },
    },
    {
      suffix: 't5',
      name: '秋枫词客',
      rarity: '仙品',
      vfxTier: 5,
      price: 420,
      imageUrl: '/assets/hero_gu_t3.webp',
      description: '丹枫赤金儒袍，提笔挥洒如泼墨山河。',
      palette: { primary: '#fb923c', secondary: '#ffedd5', glow: 'rgba(251,146,60,0.88)', trail: '#ea580c', vfxType: 'ink' },
    },
    {
      suffix: 't6',
      name: '星河逍遥神君',
      rarity: '神品',
      vfxTier: 6,
      price: 680,
      imageUrl: '/assets/hero_gu_t6.webp',
      description: '羽化登仙的星河神君礼服，一扇挥出万千星辉。',
      palette: { primary: '#fde047', secondary: '#67e8f9', glow: 'rgba(253,224,71,0.96)', trail: '#38bdf8', vfxType: 'chaos' },
    },
  ]),

  // ===== 5. 百草灵药谷 · 云霓裳 (6套) =====
  ...makeHeroSkins('yun_nishang', 'yun', [
    {
      suffix: 't1',
      name: '青囊花语',
      rarity: '凡品',
      vfxTier: 1,
      price: 0,
      imageUrl: '/assets/hero_yun_default.webp',
      description: '灵药谷嫩绿粉莲仙裙，灵蝶轻舞生机盎然。',
      palette: { primary: '#4ade80', secondary: '#f9a8d4', glow: 'rgba(74,222,128,0.82)', trail: '#16a34a', vfxType: 'nature' },
    },
    {
      suffix: 't2',
      name: '桃夭春露',
      rarity: '玄品',
      vfxTier: 2,
      price: 100,
      imageUrl: '/assets/hero_yun_t2.webp',
      description: '十里桃花映春衣，轻摇灵灯落英缤纷。',
      palette: { primary: '#f472b6', secondary: '#fce7f3', glow: 'rgba(244,114,182,0.86)', trail: '#db2777', vfxType: 'nature' },
    },
    {
      suffix: 't3',
      name: '碧莲仙露',
      rarity: '地品',
      vfxTier: 3,
      price: 180,
      imageUrl: '/assets/hero_yun_t3.webp',
      description: '清池碧莲华服，灵气所过润泽无声。',
      palette: { primary: '#22d3ee', secondary: '#cffafe', glow: 'rgba(34,211,238,0.88)', trail: '#0891b2', vfxType: 'ice' },
    },
    {
      suffix: 't4',
      name: '紫萝蝶仙',
      rarity: '天品',
      vfxTier: 4,
      price: 280,
      imageUrl: '/assets/hero_yun_t4.webp',
      description: '幽谷紫藤灵衣，引动幻蝶星辉守护周身。',
      palette: { primary: '#c084fc', secondary: '#f5d0fe', glow: 'rgba(192,132,252,0.9)', trail: '#9333ea', vfxType: 'nature' },
    },
    {
      suffix: 't5',
      name: '雪莲圣女',
      rarity: '仙品',
      vfxTier: 5,
      price: 420,
      imageUrl: '/assets/hero_yun_t5.webp',
      description: '天山冰莲凝华而成的圣女礼装，圣光环绕百邪不侵。',
      palette: { primary: '#67e8f9', secondary: '#a7f3d0', glow: 'rgba(103,232,249,0.92)', trail: '#14b8a6', vfxType: 'ice' },
    },
    {
      suffix: 't6',
      name: '瑶池百花神女',
      rarity: '神品',
      vfxTier: 6,
      price: 680,
      imageUrl: '/assets/hero_yun_t6.webp',
      description: '掌管瑶池仙葩之无上神装，金莲圣辉普照三界。',
      palette: { primary: '#fde047', secondary: '#86efac', glow: 'rgba(253,224,71,0.96)', trail: '#22c55e', vfxType: 'chaos' },
    },
  ]),

  // ===== 6. 镇岳霸刀门 · 铁战 (6套) =====
  ...makeHeroSkins('tie_zhan', 'tie', [
    {
      suffix: 't1',
      name: '苍狼战袍',
      rarity: '凡品',
      vfxTier: 1,
      price: 0,
      imageUrl: '/assets/hero_tie_t2.webp',
      description: '寒铁苍狼战甲，刀风呼啸如北境狂沙。',
      palette: { primary: '#38bdf8', secondary: '#e0f2fe', glow: 'rgba(56,189,248,0.86)', trail: '#0284c7', vfxType: 'sword' },
    },
    {
      suffix: 't2',
      name: '玄铜霸甲',
      rarity: '玄品',
      vfxTier: 2,
      price: 100,
      imageUrl: '/assets/hero_tie_default.webp',
      description: '镇岳门玄铜重甲，龙纹霸刀沉雄刚猛。',
      palette: { primary: '#f59e0b', secondary: '#fef3c7', glow: 'rgba(245,158,11,0.82)', trail: '#d97706', vfxType: 'flame' },
    },
    {
      suffix: 't3',
      name: '焚岳狂刀',
      rarity: '地品',
      vfxTier: 3,
      price: 180,
      imageUrl: '/assets/hero_tie_t3.webp',
      description: '赤炎熔铁战甲，刀罡落地炽火冲天。',
      palette: { primary: '#ef4444', secondary: '#fde047', glow: 'rgba(239,68,68,0.9)', trail: '#b91c1c', vfxType: 'flame' },
    },
    {
      suffix: 't4',
      name: '青龙镇海',
      rarity: '天品',
      vfxTier: 4,
      price: 280,
      imageUrl: '/assets/hero_tie_t4.webp',
      description: '青龙玉鳞战凯，一刀断浪气吞山河。',
      palette: { primary: '#34d399', secondary: '#a7f3d0', glow: 'rgba(52,211,153,0.9)', trail: '#059669', vfxType: 'wind' },
    },
    {
      suffix: 't5',
      name: '天罡战神',
      rarity: '仙品',
      vfxTier: 5,
      price: 420,
      imageUrl: '/assets/hero_tie_thunder.webp',
      description: '紫金天罡神龙战甲，周身神雷狂舞威震仙域。',
      palette: { primary: '#c084fc', secondary: '#fde047', glow: 'rgba(192,132,252,0.94)', trail: '#7c3aed', vfxType: 'thunder' },
    },
    {
      suffix: 't6',
      name: '混沌盘古神尊',
      rarity: '神品',
      vfxTier: 6,
      price: 680,
      imageUrl: '/assets/hero_tie_t6.webp',
      description: '开天辟地之神品帝甲，刀出金雷裂空万法臣服。',
      palette: { primary: '#fde047', secondary: '#fb923c', glow: 'rgba(253,224,71,0.98)', trail: '#f59e0b', vfxType: 'chaos' },
    },
  ]),

  // ===== 7. 仙域 · 月神 (6套) =====
  ...makeHeroSkins('yue_shen', 'yue', [
    {
      suffix: 't1',
      name: '赤霄焚缨',
      rarity: '凡品',
      vfxTier: 1,
      price: 0,
      imageUrl: '/assets/hero_yue_t1.webp',
      description: '绯红战衣鎏金纹，烈焰长剑映月容。',
      palette: { primary: '#ef4444', secondary: '#fde047', glow: 'rgba(239,68,68,0.92)', trail: '#b91c1c', vfxType: 'flame' },
    },
    {
      suffix: 't2',
      name: '碧篁灵火',
      rarity: '玄品',
      vfxTier: 2,
      price: 100,
      imageUrl: '/assets/hero_yue_t2.webp',
      description: '碧罗轻裳绕青灵，竹杖燃翠照幽篁。',
      palette: { primary: '#34d399', secondary: '#d1fae5', glow: 'rgba(52,211,153,0.9)', trail: '#059669', vfxType: 'nature' },
    },
    {
      suffix: 't3',
      name: '霜河玄冰',
      rarity: '地品',
      vfxTier: 3,
      price: 180,
      imageUrl: '/assets/hero_yue_t3.webp',
      description: '素蓝纱衣曳清光，玄冰长枪破霜天。',
      palette: { primary: '#38bdf8', secondary: '#e0f2fe', glow: 'rgba(56,189,248,0.85)', trail: '#0284c7', vfxType: 'ice' },
    },
    {
      suffix: 't4',
      name: '紫绡玉扇',
      rarity: '天品',
      vfxTier: 4,
      price: 280,
      imageUrl: '/assets/hero_yue_t4.webp',
      description: '紫绡广袖执玉扇，扇底清风摇月影。',
      palette: { primary: '#c084fc', secondary: '#fde047', glow: 'rgba(192,132,252,0.88)', trail: '#7c3aed', vfxType: 'wind' },
    },
    {
      suffix: 't5',
      name: '紫电双轮',
      rarity: '仙品',
      vfxTier: 5,
      price: 420,
      imageUrl: '/assets/hero_yue_t5.webp',
      description: '紫黑长裾曳星河，双环紫电转乾坤。',
      palette: { primary: '#a855f7', secondary: '#d8b4fe', glow: 'rgba(168,85,247,0.9)', trail: '#7e22ce', vfxType: 'thunder' },
    },
    {
      suffix: 't6',
      name: '金莲玉露',
      rarity: '神品',
      vfxTier: 6,
      price: 680,
      imageUrl: '/assets/hero_yue_t6.webp',
      description: '白金仙裳缀珠光，金莲法杖度清辉。',
      palette: { primary: '#fbbf24', secondary: '#fef9c3', glow: 'rgba(251,191,36,0.95)', trail: '#d97706', vfxType: 'nature' },
    },
  ]),
];

// Backwards-compatible ID mapping for existing saved games
const LEGACY_SKIN_ALIAS: Record<string, string> = {
  lin_default: 'lin_t1',
  lin_ink: 'lin_t3',
  lin_zixiao: 'lin_t5',
  su_default: 'su_t1',
  su_bingpo: 'su_t4',
  mo_default: 'mo_t1',
};

export function normalizeSkinId(id: string): string {
  return LEGACY_SKIN_ALIAS[id] ?? id;
}

export function getSkinById(id: string): SkinDef {
  const normalized = normalizeSkinId(id);
  return SKINS.find((s) => s.id === normalized) ?? SKINS[0];
}

export function getSkinsForCharacter(characterId: string): SkinDef[] {
  return SKINS.filter((s) => s.characterId === characterId);
}
