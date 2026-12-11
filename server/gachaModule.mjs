import crypto from 'node:crypto';

export const RARITY_RANK = {
  凡品: 1,
  玄品: 2,
  地品: 3,
  天品: 4,
  仙品: 5,
  神品: 6,
};

const DEFAULT_GACHA_SETTINGS = {
  gachaSingleCost: 100,
  gachaTenCost: 900,
  gachaPity10: 10,
  gachaPity50: 50,
  weightMythic: 15, // 1.5%
  weightImmortal: 55, // 5.5%
  weightHeaven: 130, // 13.0%
  weightEarth: 250, // 25.0%
  weightMystic: 300, // 30.0%
  weightMortal: 250, // 25.0%
};

const REFUND_BY_RARITY = {
  凡品: 40,
  玄品: 65,
  地品: 110,
  天品: 180,
  仙品: 300,
  神品: 480,
};

/**
 * Authoritative Gacha Item Catalog (100% synced with frontend src/data/*)
 * Pure cosmetic + spirit stones only (zero combat stat bonuses!)
 */
export const GACHA_CATALOG = [
  // ===== 神品 (Tier 6) =====
  { id: 'lin_t6', itemType: 'skin', characterId: 'lin_qingfeng', name: '九霄太初神剑', subLabel: '林清风 · 仙裳', rarity: '神品', imageUrl: '/assets/hero_lin_t6.webp', refundStones: 480 },
  { id: 'su_t6', itemType: 'skin', characterId: 'su_hongxiu', name: '九天凤皇神衣', subLabel: '苏红袖 · 仙裳', rarity: '神品', imageUrl: '/assets/hero_su_t6.webp', refundStones: 480 },
  { id: 'mo_t6', itemType: 'skin', characterId: 'mo_chen', name: '鸿蒙道祖神袍', subLabel: '墨尘 · 仙裳', rarity: '神品', imageUrl: '/assets/hero_mo_t6.webp', refundStones: 480 },
  { id: 'gu_t6', itemType: 'skin', characterId: 'gu_changge', name: '星河逍遥神君', subLabel: '顾长歌 · 仙裳', rarity: '神品', imageUrl: '/assets/hero_gu_t6.webp', refundStones: 480 },
  { id: 'yun_t6', itemType: 'skin', characterId: 'yun_nishang', name: '瑶池百花神女', subLabel: '云霓裳 · 仙裳', rarity: '神品', imageUrl: '/assets/hero_yun_t6.webp', refundStones: 480 },
  { id: 'tie_t6', itemType: 'skin', characterId: 'tie_zhan', name: '混沌盘古神尊', subLabel: '铁战 · 仙裳', rarity: '神品', imageUrl: '/assets/hero_tie_t6.webp', refundStones: 480 },
  { id: 'fb_shenlong', itemType: 'weapon', name: '九霄金龙座', subLabel: '神兽御风飞行器', rarity: '神品', imageUrl: '/assets/mount_golden_dragon.webp', refundStones: 560 },
  { id: 'fb_fenghuang', itemType: 'weapon', name: '九天赤炎神凰', subLabel: '神兽御风飞行器', rarity: '神品', imageUrl: '/assets/mount_flame_phoenix.webp', refundStones: 560 },
  { id: 'fb_xuanyuan', itemType: 'weapon', name: '轩辕混沌神剑', subLabel: '圣道御风飞剑', rarity: '神品', imageUrl: '/assets/mount_xuanyuan.webp', refundStones: 480 },
  { id: 'fb_donghuang', itemType: 'artifact', name: '东皇混沌太一钟', subLabel: '上古法宝', rarity: '神品', imageUrl: '/assets/artifacts/fb_donghuang.webp', refundStones: 480 },
  { id: 'pet_kun', itemType: 'pet', name: '鸿蒙 · 混沌神鲲', subLabel: '伴随灵宠', rarity: '神品', imageUrl: '/assets/pet_kun.webp', refundStones: 480 },
  { id: 'domain_fire', itemType: 'domain', name: '红莲业火界', subLabel: '仙道领域 · WebGL', rarity: '神品', imageUrl: '/assets/domain_fire_lotus.jpg', refundStones: 1200 },
  { id: 'domain_water', itemType: 'domain', name: '沧溟龙吟界', subLabel: '仙道领域 · WebGL', rarity: '神品', imageUrl: '/assets/domain_water_dragon.jpg', refundStones: 1200 },
  { id: 'domain_thunder', itemType: 'domain', name: '紫霄神雷界', subLabel: '仙道领域 · WebGL', rarity: '神品', imageUrl: '/assets/arena_thunder.webp', refundStones: 1200 },
  { id: 'domain_bagua', itemType: 'domain', name: '先天八卦界', subLabel: '仙道领域 · WebGL', rarity: '神品', imageUrl: '/assets/domain_water_dragon.jpg', refundStones: 1200 },
  { id: 'domain_spacetime', itemType: 'domain', name: '太虚星穹界', subLabel: '仙道领域 · WebGL', rarity: '神品', imageUrl: '/assets/arena_qingyun.webp', refundStones: 1200 },
  { id: 'domain_shura', itemType: 'domain', name: '血海修罗界', subLabel: '仙道领域 · WebGL', rarity: '神品', imageUrl: '/assets/arena_xinmo.webp', refundStones: 1200 },

  // ===== 仙品 (Tier 5) =====
  { id: 'lin_t5', itemType: 'skin', characterId: 'lin_qingfeng', name: '紫霄剑尊', subLabel: '林清风 · 仙裳', rarity: '仙品', imageUrl: '/assets/hero_lin_t5.webp', refundStones: 300 },
  { id: 'su_t5', itemType: 'skin', characterId: 'su_hongxiu', name: '幽月灵狐', subLabel: '苏红袖 · 仙裳', rarity: '仙品', imageUrl: '/assets/hero_su_t5.webp', refundStones: 300 },
  { id: 'mo_t5', itemType: 'skin', characterId: 'mo_chen', name: '太微天尊', subLabel: '墨尘 · 仙裳', rarity: '仙品', imageUrl: '/assets/hero_mo_celestial.webp', refundStones: 300 },
  { id: 'gu_t5', itemType: 'skin', characterId: 'gu_changge', name: '秋枫词客', subLabel: '顾长歌 · 仙裳', rarity: '仙品', imageUrl: '/assets/hero_gu_t3.webp', refundStones: 300 },
  { id: 'yun_t5', itemType: 'skin', characterId: 'yun_nishang', name: '雪莲圣女', subLabel: '云霓裳 · 仙裳', rarity: '仙品', imageUrl: '/assets/hero_yun_t5.webp', refundStones: 300 },
  { id: 'tie_t5', itemType: 'skin', characterId: 'tie_zhan', name: '天罡战神', subLabel: '铁战 · 仙裳', rarity: '仙品', imageUrl: '/assets/hero_tie_thunder.webp', refundStones: 300 },
  { id: 'fb_zhuxian', itemType: 'weapon', name: '诛仙星河剑', subLabel: '御风飞行器', rarity: '仙品', imageUrl: '/assets/mount_zhuxian.webp', refundStones: 300 },
  { id: 'fb_fantian', itemType: 'artifact', name: '昆仑番天大印', subLabel: '上古法宝', rarity: '仙品', imageUrl: '/assets/artifacts/fb_fantian.webp', refundStones: 300 },
  { id: 'pet_dragon', itemType: 'pet', name: '霄龙 · 紫电雷龙', subLabel: '伴随灵宠', rarity: '仙品', imageUrl: '/assets/pet_dragon.webp', refundStones: 300 },

  // ===== 天品 (Tier 4) =====
  { id: 'lin_t4', itemType: 'skin', characterId: 'lin_qingfeng', name: '霜天剑魄', subLabel: '林清风 · 仙裳', rarity: '天品', imageUrl: '/assets/hero_lin_t4.webp', refundStones: 180 },
  { id: 'su_t4', itemType: 'skin', characterId: 'su_hongxiu', name: '冰魄瑶姬', subLabel: '苏红袖 · 仙裳', rarity: '天品', imageUrl: '/assets/hero_su_t4.webp', refundStones: 180 },
  { id: 'mo_t4', itemType: 'skin', characterId: 'mo_chen', name: '紫薇星使', subLabel: '墨尘 · 仙裳', rarity: '天品', imageUrl: '/assets/hero_mo_t4.webp', refundStones: 180 },
  { id: 'gu_t4', itemType: 'skin', characterId: 'gu_changge', name: '紫藤梦蝶', subLabel: '顾长歌 · 仙裳', rarity: '天品', imageUrl: '/assets/hero_gu_t4.webp', refundStones: 180 },
  { id: 'yun_t4', itemType: 'skin', characterId: 'yun_nishang', name: '紫萝蝶仙', subLabel: '云霓裳 · 仙裳', rarity: '天品', imageUrl: '/assets/hero_yun_t4.webp', refundStones: 180 },
  { id: 'tie_t4', itemType: 'skin', characterId: 'tie_zhan', name: '青龙镇海', subLabel: '铁战 · 仙裳', rarity: '天品', imageUrl: '/assets/hero_tie_t4.webp', refundStones: 180 },
  { id: 'fb_ziying', itemType: 'weapon', name: '紫郢九霄飞剑', subLabel: '御风飞行器', rarity: '天品', imageUrl: '/assets/mount_ziying.webp', refundStones: 180 },
  { id: 'fb_linglong', itemType: 'artifact', name: '玲珑黄金宝塔', subLabel: '上古法宝', rarity: '天品', imageUrl: '/assets/artifacts/fb_linglong.webp', refundStones: 180 },
  { id: 'pet_qilin', itemType: 'pet', name: '炎崽 · 赤焰麒麟', subLabel: '伴随灵宠', rarity: '天品', imageUrl: '/assets/pet_qilin.webp', refundStones: 180 },

  // ===== 地品 (Tier 3) =====
  { id: 'lin_t3', itemType: 'skin', characterId: 'lin_qingfeng', name: '墨染星河', subLabel: '林清风 · 仙裳', rarity: '地品', imageUrl: '/assets/hero_lin_t3.webp', refundStones: 110 },
  { id: 'su_t3', itemType: 'skin', characterId: 'su_hongxiu', name: '业火金莲', subLabel: '苏红袖 · 仙裳', rarity: '地品', imageUrl: '/assets/hero_su_t3.webp', refundStones: 110 },
  { id: 'mo_t3', itemType: 'skin', characterId: 'mo_chen', name: '赤霄符尊', subLabel: '墨尘 · 仙裳', rarity: '地品', imageUrl: '/assets/hero_mo_t3.webp', refundStones: 110 },
  { id: 'gu_t3', itemType: 'skin', characterId: 'gu_changge', name: '墨卷仙君', subLabel: '顾长歌 · 仙裳', rarity: '地品', imageUrl: '/assets/hero_gu_ink.webp', refundStones: 110 },
  { id: 'yun_t3', itemType: 'skin', characterId: 'yun_nishang', name: '碧莲仙露', subLabel: '云霓裳 · 仙裳', rarity: '地品', imageUrl: '/assets/hero_yun_t3.webp', refundStones: 110 },
  { id: 'tie_t3', itemType: 'skin', characterId: 'tie_zhan', name: '焚岳狂刀', subLabel: '铁战 · 仙裳', rarity: '地品', imageUrl: '/assets/hero_tie_t3.webp', refundStones: 110 },
  { id: 'fb_bajiao', itemType: 'artifact', name: '芭蕉离火宝扇', subLabel: '上古法宝', rarity: '地品', imageUrl: '/assets/artifacts/fb_bajiao.webp', refundStones: 110 },
  { id: 'pet_rabbit', itemType: 'pet', name: '霜团 · 玄冰玉兔', subLabel: '伴随灵宠', rarity: '地品', imageUrl: '/assets/pet_rabbit.webp', refundStones: 110 },
  { id: 'stones_di', itemType: 'stones', name: '上品灵石宝匣 (+160)', subLabel: '灵石赏赐', rarity: '地品', stonesAmount: 160, imageUrl: '', refundStones: 160 },

  // ===== 玄品 (Tier 2) =====
  { id: 'lin_t2', itemType: 'skin', characterId: 'lin_qingfeng', name: '翠竹剑影', subLabel: '林清风 · 仙裳', rarity: '玄品', imageUrl: '/assets/hero_lin_t2.webp', refundStones: 65 },
  { id: 'su_t2', itemType: 'skin', characterId: 'su_hongxiu', name: '绯樱流霞', subLabel: '苏红袖 · 仙裳', rarity: '玄品', imageUrl: '/assets/hero_su_t2.webp', refundStones: 65 },
  { id: 'mo_t2', itemType: 'skin', characterId: 'mo_chen', name: '青冥道君', subLabel: '墨尘 · 仙裳', rarity: '玄品', imageUrl: '/assets/hero_mo_t2.webp', refundStones: 65 },
  { id: 'gu_t2', itemType: 'skin', characterId: 'gu_changge', name: '碧海流云', subLabel: '顾长歌 · 仙裳', rarity: '玄品', imageUrl: '/assets/hero_gu_t2.webp', refundStones: 65 },
  { id: 'yun_t2', itemType: 'skin', characterId: 'yun_nishang', name: '桃夭春露', subLabel: '云霓裳 · 仙裳', rarity: '玄品', imageUrl: '/assets/hero_yun_t2.webp', refundStones: 65 },
  { id: 'tie_t2', itemType: 'skin', characterId: 'tie_zhan', name: '玄铜霸甲', subLabel: '铁战 · 仙裳', rarity: '玄品', imageUrl: '/assets/hero_tie_default.webp', refundStones: 65 },
  { id: 'fb_taie', itemType: 'weapon', name: '太阿寒霜剑', subLabel: '御风飞行器', rarity: '玄品', imageUrl: '/assets/mount_taie.webp', refundStones: 65 },
  { id: 'fb_hulu', itemType: 'artifact', name: '紫金斩仙葫芦', subLabel: '上古法宝', rarity: '玄品', imageUrl: '/assets/artifacts/fb_hulu.webp', refundStones: 65 },
  { id: 'pet_bird', itemType: 'pet', name: '翠羽 · 青鸾雏凤', subLabel: '伴随灵宠', rarity: '玄品', imageUrl: '/assets/pet_bird.webp', refundStones: 65 },
  { id: 'stones_xuan', itemType: 'stones', name: '中品灵石锦囊 (+95)', subLabel: '灵石赏赐', rarity: '玄品', stonesAmount: 95, imageUrl: '', refundStones: 95 },

  // ===== 凡品 (Tier 1) =====
  { id: 'fb_qinglian', itemType: 'weapon', name: '青莲飞剑', subLabel: '御风飞行器', rarity: '凡品', imageUrl: '/assets/mount_qinglian.webp', refundStones: 40 },
  { id: 'pet_fox', itemType: 'pet', name: '小白 · 灵狐幼崽', subLabel: '伴随灵宠', rarity: '凡品', imageUrl: '/assets/pet_fox.webp', refundStones: 40 },
  { id: 'stones_fan_mid', itemType: 'stones', name: '灵石小袋 (+70)', subLabel: '灵石赏赐', rarity: '凡品', stonesAmount: 70, imageUrl: '', refundStones: 70 },
  { id: 'stones_fan_small', itemType: 'stones', name: '微光灵石 (+50)', subLabel: '灵石赏赐', rarity: '凡品', stonesAmount: 50, imageUrl: '', refundStones: 50 },
];

const ITEMS_BY_RARITY = {
  神品: GACHA_CATALOG.filter((i) => i.rarity === '神品'),
  仙品: GACHA_CATALOG.filter((i) => i.rarity === '仙品'),
  天品: GACHA_CATALOG.filter((i) => i.rarity === '天品'),
  地品: GACHA_CATALOG.filter((i) => i.rarity === '地品'),
  玄品: GACHA_CATALOG.filter((i) => i.rarity === '玄品'),
  凡品: GACHA_CATALOG.filter((i) => i.rarity === '凡品'),
};

function isItemOwned(profile, item) {
  if (item.itemType === 'stones') return false;
  if (item.itemType === 'skin') {
    return Array.isArray(profile.ownedSkins) && profile.ownedSkins.includes(item.id);
  }
  if (item.itemType === 'weapon') {
    return Array.isArray(profile.ownedWeapons) && profile.ownedWeapons.includes(item.id);
  }
  if (item.itemType === 'artifact') {
    return Array.isArray(profile.ownedArtifacts) && profile.ownedArtifacts.includes(item.id);
  }
  if (item.itemType === 'pet') {
    return Array.isArray(profile.ownedPets) && profile.ownedPets.includes(item.id);
  }
  if (item.itemType === 'domain') {
    return Array.isArray(profile.ownedDomains) && profile.ownedDomains.includes(item.id);
  }
  return false;
}

function grantItemToProfile(profile, item) {
  if (item.itemType === 'stones') {
    const amt = Number(item.stonesAmount) || 50;
    profile.spiritStones = (Number(profile.spiritStones) || 0) + amt;
    return { isDuplicate: false, refundStones: 0, stonesGranted: amt };
  }
  if (isItemOwned(profile, item)) {
    const refund = Number(item.refundStones) || REFUND_BY_RARITY[item.rarity] || 50;
    profile.spiritStones = (Number(profile.spiritStones) || 0) + refund;
    return { isDuplicate: true, refundStones: refund, stonesGranted: 0 };
  }

  if (item.itemType === 'skin') {
    profile.ownedSkins = Array.from(new Set([...(profile.ownedSkins || []), item.id]));
    if (item.characterId) {
      profile.ownedCharacters = Array.from(
        new Set([...(profile.ownedCharacters || ['lin_qingfeng', 'su_hongxiu']), item.characterId])
      );
    }
  } else if (item.itemType === 'weapon') {
    profile.ownedWeapons = Array.from(new Set([...(profile.ownedWeapons || []), item.id]));
  } else if (item.itemType === 'artifact') {
    profile.ownedArtifacts = Array.from(new Set([...(profile.ownedArtifacts || []), item.id]));
  } else if (item.itemType === 'pet') {
    profile.ownedPets = Array.from(new Set([...(profile.ownedPets || []), item.id]));
  } else if (item.itemType === 'domain') {
    profile.ownedDomains = Array.from(new Set([...(profile.ownedDomains || []), item.id]));
  }
  return { isDuplicate: false, refundStones: 0, stonesGranted: 0 };
}

function randomPick(arr) {
  return arr[crypto.randomInt(0, arr.length)];
}

export function initGachaModule({
  db,
  sendJson,
  readBody,
  getAuthUserFromReq,
  requireAdmin,
  defaultProfile,
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS gacha_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      cost_type TEXT NOT NULL,
      rarity TEXT NOT NULL,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_name TEXT NOT NULL,
      is_duplicate INTEGER NOT NULL DEFAULT 0,
      refund_stones INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
  `);

  function getIntSetting(key, fallback, min, max) {
    const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key);
    if (!row) return fallback;
    const n = Number(row.value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
  }

  function setIntSetting(key, value, min, max) {
    const safe = Math.max(min, Math.min(max, Math.floor(Number(value))));
    db.prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    ).run(key, String(safe), Date.now());
    return safe;
  }

  function getGachaSettings() {
    return {
      gachaSingleCost: getIntSetting('gacha_single_cost', DEFAULT_GACHA_SETTINGS.gachaSingleCost, 10, 5000),
      gachaTenCost: getIntSetting('gacha_ten_cost', DEFAULT_GACHA_SETTINGS.gachaTenCost, 50, 50000),
      gachaPity10: getIntSetting('gacha_pity_10', DEFAULT_GACHA_SETTINGS.gachaPity10, 5, 30),
      gachaPity50: getIntSetting('gacha_pity_50', DEFAULT_GACHA_SETTINGS.gachaPity50, 15, 200),
      weightMythic: getIntSetting('gacha_w_mythic', DEFAULT_GACHA_SETTINGS.weightMythic, 1, 500),
      weightImmortal: getIntSetting('gacha_w_immortal', DEFAULT_GACHA_SETTINGS.weightImmortal, 1, 500),
      weightHeaven: getIntSetting('gacha_w_heaven', DEFAULT_GACHA_SETTINGS.weightHeaven, 1, 500),
      weightEarth: getIntSetting('gacha_w_earth', DEFAULT_GACHA_SETTINGS.weightEarth, 1, 800),
      weightMystic: getIntSetting('gacha_w_mystic', DEFAULT_GACHA_SETTINGS.weightMystic, 1, 800),
      weightMortal: getIntSetting('gacha_w_mortal', DEFAULT_GACHA_SETTINGS.weightMortal, 0, 800),
    };
  }

  function updateGachaSettings(patch) {
    if (patch.gachaSingleCost !== undefined) setIntSetting('gacha_single_cost', patch.gachaSingleCost, 10, 5000);
    if (patch.gachaTenCost !== undefined) setIntSetting('gacha_ten_cost', patch.gachaTenCost, 50, 50000);
    if (patch.gachaPity10 !== undefined) setIntSetting('gacha_pity_10', patch.gachaPity10, 5, 30);
    if (patch.gachaPity50 !== undefined) setIntSetting('gacha_pity_50', patch.gachaPity50, 15, 200);
    if (patch.weightMythic !== undefined) setIntSetting('gacha_w_mythic', patch.weightMythic, 1, 500);
    if (patch.weightImmortal !== undefined) setIntSetting('gacha_w_immortal', patch.weightImmortal, 1, 500);
    if (patch.weightHeaven !== undefined) setIntSetting('gacha_w_heaven', patch.weightHeaven, 1, 500);
    if (patch.weightEarth !== undefined) setIntSetting('gacha_w_earth', patch.weightEarth, 1, 800);
    if (patch.weightMystic !== undefined) setIntSetting('gacha_w_mystic', patch.weightMystic, 1, 800);
    if (patch.weightMortal !== undefined) setIntSetting('gacha_w_mortal', patch.weightMortal, 0, 800);
    return getGachaSettings();
  }

  function computeProbabilities(s) {
    const total =
      s.weightMythic +
      s.weightImmortal +
      s.weightHeaven +
      s.weightEarth +
      s.weightMystic +
      s.weightMortal;
    const safeTotal = Math.max(1, total);
    const pct = (w) => Math.round((w / safeTotal) * 1000) / 10;
    return {
      神品: pct(s.weightMythic),
      仙品: pct(s.weightImmortal),
      天品: pct(s.weightHeaven),
      地品: pct(s.weightEarth),
      玄品: pct(s.weightMystic),
      凡品: pct(s.weightMortal),
    };
  }

  function rollOneRarity(settings, pity10After, pity50After) {
    // Grand pity (default 50): guaranteed 仙品 or 神品!
    if (pity50After >= settings.gachaPity50) {
      const highTotal = settings.weightMythic + settings.weightImmortal;
      const roll = crypto.randomInt(0, Math.max(1, highTotal));
      return roll < settings.weightMythic ? '神品' : '仙品';
    }
    // Soft pity (default 10): guaranteed 天品 or above!
    if (pity10After >= settings.gachaPity10) {
      const midHighTotal = settings.weightMythic + settings.weightImmortal + settings.weightHeaven;
      const roll = crypto.randomInt(0, Math.max(1, midHighTotal));
      if (roll < settings.weightMythic) return '神品';
      if (roll < settings.weightMythic + settings.weightImmortal) return '仙品';
      return '天品';
    }

    const tiers = [
      ['神品', settings.weightMythic],
      ['仙品', settings.weightImmortal],
      ['天品', settings.weightHeaven],
      ['地品', settings.weightEarth],
      ['玄品', settings.weightMystic],
      ['凡品', settings.weightMortal],
    ];
    const total = tiers.reduce((acc, [, w]) => acc + w, 0);
    let r = crypto.randomInt(0, Math.max(1, total));
    for (const [rarity, w] of tiers) {
      if (r < w) return rarity;
      r -= w;
    }
    return '玄品';
  }

  function pickItemForRarity(profile, rarity, preferUnowned) {
    const pool = ITEMS_BY_RARITY[rarity] || ITEMS_BY_RARITY.玄品;
    const unownedCosmetics = pool.filter((item) => item.itemType !== 'stones' && !isItemOwned(profile, item));
    if (preferUnowned && unownedCosmetics.length > 0) {
      return randomPick(unownedCosmetics);
    }
    // For high tiers (天/仙/神), 75% bias toward unowned items so players feel rewarded!
    if (RARITY_RANK[rarity] >= 4 && unownedCosmetics.length > 0 && crypto.randomInt(0, 100) < 75) {
      return randomPick(unownedCosmetics);
    }
    return randomPick(pool);
  }

  function requireActiveUser(req, res) {
    const row = getAuthUserFromReq(req);
    if (!row) {
      sendJson(res, 401, { error: '请先登录后再前往天机台祈愿' });
      return null;
    }
    if (row.status === 'banned') {
      sendJson(res, 403, { error: '该账号已被仙门封禁，请联系管理员' });
      return null;
    }
    return row;
  }

  async function handleGachaApi(req, res, pathname) {
    // Public/authenticated pool info & personal pity/history
    if (req.method === 'GET' && pathname === '/api/gacha/info') {
      const settings = getGachaSettings();
      const user = getAuthUserFromReq(req);
      let pity10 = 0;
      let pity50 = 0;
      let totalDraws = 0;
      let gachaTickets = 0;
      let spiritStones = 0;
      let recentLogs = [];

      if (user && user.status !== 'banned') {
        let p = {};
        try {
          p = JSON.parse(user.profile_json || '{}');
        } catch {}
        pity10 = Math.max(0, Number(p.gachaPity10) || 0);
        pity50 = Math.max(0, Number(p.gachaPity50) || 0);
        totalDraws = Math.max(0, Number(p.gachaTotalDraws) || 0);
        gachaTickets = Math.max(0, Number(p.gachaTickets) || 0);
        spiritStones = Math.max(0, Number(p.spiritStones) || 0);
        recentLogs = db
          .prepare('SELECT * FROM gacha_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
          .all(user.id)
          .map((l) => ({
            id: l.id,
            costType: l.cost_type,
            rarity: l.rarity,
            itemType: l.item_type,
            itemId: l.item_id,
            itemName: l.item_name,
            isDuplicate: Boolean(l.is_duplicate),
            refundStones: Number(l.refund_stones) || 0,
            createdAt: Number(l.created_at) || 0,
          }));
      }

      sendJson(res, 200, {
        settings,
        probabilities: computeProbabilities(settings),
        catalog: GACHA_CATALOG,
        pity10,
        pity50,
        totalDraws,
        gachaTickets,
        spiritStones,
        recentLogs,
      });
      return true;
    }

    // Perform 1 or 10 draws (server authoritative!)
    if (req.method === 'POST' && pathname === '/api/gacha/draw') {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      const body = await readBody(req);
      const count = Number(body.count) === 10 ? 10 : 1;
      const costMode = body.costMode === 'stones' ? 'stones' : 'ticket';

      const settings = getGachaSettings();
      let profile;
      try {
        profile = { ...defaultProfile(user.username), ...JSON.parse(user.profile_json) };
      } catch {
        profile = defaultProfile(user.username);
      }
      const curTickets = Math.max(0, Number(profile.gachaTickets) || 0);
      const curStones = Math.max(0, Number(profile.spiritStones) || 0);

      let costLabel = '';
      if (costMode === 'ticket') {
        if (curTickets < count) {
          sendJson(res, 400, {
            error: `天机签不足（当前 ${curTickets} 张，需要 ${count} 张），可切换「灵石祈愿」或完成宗门任务获取！`,
          });
          return true;
        }
        profile.gachaTickets = curTickets - count;
        costLabel = 'ticket';
      } else {
        const stoneCost = count === 10 ? settings.gachaTenCost : settings.gachaSingleCost;
        if (curStones < stoneCost) {
          sendJson(res, 400, {
            error: `灵石不足（当前 ${curStones}，需要 ${stoneCost} 灵石）`,
          });
          return true;
        }
        profile.spiritStones = curStones - stoneCost;
        costLabel = 'stones';
      }

      let pity10 = Math.max(0, Number(profile.gachaPity10) || 0);
      let pity50 = Math.max(0, Number(profile.gachaPity50) || 0);
      let totalDraws = Math.max(0, Number(profile.gachaTotalDraws) || 0);

      const results = [];
      let highestRank = 1;
      let highestRarity = '凡品';
      const now = Date.now();
      const insertLogStmt = db.prepare(
        `INSERT INTO gacha_logs (
          id, user_id, username, cost_type, rarity, item_type, item_id, item_name, is_duplicate, refund_stones, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (let i = 0; i < count; i++) {
        pity10 += 1;
        pity50 += 1;
        totalDraws += 1;

        const isGrandPity = pity50 >= settings.gachaPity50;
        const rarity = rollOneRarity(settings, pity10, pity50);
        const item = pickItemForRarity(profile, rarity, isGrandPity);
        const outcome = grantItemToProfile(profile, item);

        if (RARITY_RANK[rarity] >= RARITY_RANK['天品']) {
          pity10 = 0;
        }
        if (RARITY_RANK[rarity] >= RARITY_RANK['仙品']) {
          pity50 = 0;
        }
        if (RARITY_RANK[rarity] > highestRank) {
          highestRank = RARITY_RANK[rarity];
          highestRarity = rarity;
        }

        const logId = crypto.randomUUID();
        insertLogStmt.run(
          logId,
          user.id,
          user.username,
          costLabel,
          rarity,
          item.itemType,
          item.id,
          item.name,
          outcome.isDuplicate ? 1 : 0,
          outcome.refundStones,
          now + i
        );

        results.push({
          drawId: logId,
          rarity,
          itemType: item.itemType,
          itemId: item.id,
          characterId: item.characterId || null,
          name: item.name,
          subLabel: item.subLabel,
          imageUrl: item.imageUrl || '',
          isDuplicate: outcome.isDuplicate,
          refundStones: outcome.refundStones,
          stonesGranted: outcome.stonesGranted,
          triggeredGrandPity: isGrandPity,
        });
      }

      profile.gachaPity10 = pity10;
      profile.gachaPity50 = pity50;
      profile.gachaTotalDraws = totalDraws;

      db.prepare('UPDATE users SET profile_json = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(profile),
        Date.now(),
        user.id
      );

      sendJson(res, 200, {
        ok: true,
        count,
        costMode: costLabel,
        highestRarity,
        results,
        pity10,
        pity50,
        totalDraws,
        updatedProfile: profile,
      });
      return true;
    }

    // Admin Gacha overview + stats + recent global logs
    if (req.method === 'GET' && pathname === '/api/admin/gacha') {
      const adminRow = requireAdmin(req, res);
      if (!adminRow) return true;
      const settings = getGachaSettings();
      const totalRow = db.prepare('SELECT COUNT(*) AS cnt FROM gacha_logs').get();
      const mythicRow = db.prepare("SELECT COUNT(*) AS cnt FROM gacha_logs WHERE rarity = '神品'").get();
      const immortalRow = db.prepare("SELECT COUNT(*) AS cnt FROM gacha_logs WHERE rarity = '仙品'").get();
      const recentGlobalLogs = db
        .prepare('SELECT * FROM gacha_logs ORDER BY created_at DESC LIMIT 40')
        .all()
        .map((l) => ({
          id: l.id,
          username: l.username,
          costType: l.cost_type,
          rarity: l.rarity,
          itemType: l.item_type,
          itemId: l.item_id,
          itemName: l.item_name,
          isDuplicate: Boolean(l.is_duplicate),
          refundStones: Number(l.refund_stones) || 0,
          createdAt: Number(l.created_at) || 0,
        }));

      sendJson(res, 200, {
        settings,
        probabilities: computeProbabilities(settings),
        stats: {
          totalDraws: Number(totalRow?.cnt) || 0,
          mythicDraws: Number(mythicRow?.cnt) || 0,
          immortalDraws: Number(immortalRow?.cnt) || 0,
        },
        recentLogs: recentGlobalLogs,
      });
      return true;
    }

    if (req.method === 'PUT' && pathname === '/api/admin/gacha/settings') {
      const adminRow = requireAdmin(req, res);
      if (!adminRow) return true;
      const body = await readBody(req);
      const saved = updateGachaSettings(body);
      sendJson(res, 200, {
        ok: true,
        settings: saved,
        probabilities: computeProbabilities(saved),
      });
      return true;
    }

    return false;
  }

  return {
    handleGachaApi,
    getGachaSettings,
    updateGachaSettings,
  };
}
