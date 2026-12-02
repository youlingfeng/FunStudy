import { CHARACTERS, getCharacterById } from '../data/characters';
import { getPetById, PETS } from '../data/pets';
import { getRealmByIndex } from '../data/realms';
import { getSkinById, SKINS } from '../data/skins';
import { getWeaponById, WEAPONS } from '../data/weapons';
import type {
  BattleMode,
  CharacterDef,
  PetDef,
  RealmStage,
  SkinDef,
  WeaponDef,
} from '../types/game';

export interface FighterProfile {
  side: 'left' | 'right';
  displayName: string;
  character: CharacterDef;
  skin: SkinDef;
  weapon: WeaponDef | null;
  pet: PetDef | null;
  realm: RealmStage;
  maxHp: number;
  baseAttack: number;
  critBonusTotal: number;
  critWindowMs: number;
  isAi: boolean;
  aiAccuracy: number;
  aiMinDelayMs: number;
  aiMaxDelayMs: number;
}

export interface FighterRuntime {
  hp: number;
  maxHp: number;
  mp: number;
  shield: number;
  combo: number;
}

export interface PlayerAnswer {
  optionIndex: number | null;
  elapsedMs: number;
  isCorrect: boolean;
  isSpellExecute?: boolean;
  /** Exact option text or typed spelling/number entered by the player */
  rawAnswer?: string;
}

export interface PetAssistAction {
  pet: PetDef;
  damage: number;
  heal: number;
  shield: number;
  mpBonus: number;
}

export interface StrikeAction {
  attacker: 'left' | 'right';
  defender: 'left' | 'right';
  damage: number;
  isCrit: boolean;
  isUltimate: boolean;
  isCounter: boolean;
  isSpellExecute?: boolean;
  healAmount: number;
  shieldGained: number;
  mpRefund: number;
  skillName: string;
  mpGain: number;
  mpSpent: number;
  comboAfter: number;
  petAssist?: PetAssistAction;
}

export interface RoundResolution {
  actions: StrikeAction[];
  bannerText: string;
  p1ResetCombo: boolean;
  p2ResetCombo: boolean;
}

export function buildPlayerFighter(params: {
  side: 'left' | 'right';
  displayName: string;
  characterId: string;
  skinId: string;
  weaponId?: string | null;
  petId?: string | null;
  realmIndex: number;
}): FighterProfile {
  const character = getCharacterById(params.characterId);
  const skin = getSkinById(params.skinId);
  const weapon = getWeaponById(params.weaponId);
  const pet = getPetById(params.petId);
  const realm = getRealmByIndex(params.realmIndex);

  const skinAtkMult = 1 + (skin.atkBonusPct || 0) / 100;
  const wpAtk = weapon?.attackBonus ?? 0;
  const wpCrit = weapon?.critBonus ?? 0;
  const totalBaseAttack = Math.round((realm.baseAttack * character.atkBonus + wpAtk) * skinAtkMult);

  return {
    side: params.side,
    displayName: params.displayName,
    character,
    skin,
    weapon,
    pet,
    realm,
    maxHp: Math.round(realm.maxHp * character.hpBonus),
    baseAttack: totalBaseAttack,
    critBonusTotal: character.critBonus + wpCrit,
    critWindowMs: realm.critWindowMs,
    isAi: false,
    aiAccuracy: 0,
    aiMinDelayMs: 0,
    aiMaxDelayMs: 0,
  };
}

const AI_TITLES = ['蓬莱散修', '蜀山剑侍', '昆仑问道者', '青冥道友', '太虚真传', '天剑阁弟子'];

export function buildAiOpponent(params: {
  mode: BattleMode;
  playerRealmIndex: number;
  playerCharacterId: string;
}): FighterProfile {
  const { mode, playerRealmIndex, playerCharacterId } = params;

  if (mode === 'tribulation') {
    const bossRealm = getRealmByIndex(Math.min(26, playerRealmIndex + 1));
    const bossChar = getCharacterById('mo_chen');
    const bossSkin = getSkinById('mo_t5');
    const bossWeapon = WEAPONS[Math.min(WEAPONS.length - 1, Math.floor(bossRealm.majorIndex / 2) + 2)];
    const bossPet = PETS[Math.min(PETS.length - 1, Math.floor(bossRealm.majorIndex / 2) + 2)];
    return {
      side: 'right',
      displayName: `${bossRealm.majorName}天劫 · 墨尘心魔`,
      character: bossChar,
      skin: bossSkin,
      weapon: bossWeapon,
      pet: bossPet,
      realm: bossRealm,
      maxHp: Math.round(bossRealm.maxHp * 1.18),
      baseAttack: Math.round(bossRealm.baseAttack * 1.02 + bossWeapon.attackBonus * 0.5),
      critBonusTotal: bossChar.critBonus,
      critWindowMs: bossRealm.critWindowMs,
      isAi: true,
      aiAccuracy: Math.min(0.86, 0.64 + bossRealm.majorIndex * 0.03),
      aiMinDelayMs: Math.max(2100, 3900 - bossRealm.majorIndex * 180),
      aiMaxDelayMs: Math.max(4600, 7400 - bossRealm.majorIndex * 220),
    };
  }

  if (mode === 'demon_trial') {
    const realm = getRealmByIndex(playerRealmIndex);
    const demonChar = getCharacterById('lin_qingfeng');
    const demonSkin = getSkinById('lin_t3');
    return {
      side: 'right',
      displayName: '错词心魔 · 墨影',
      character: demonChar,
      skin: demonSkin,
      weapon: WEAPONS[1],
      pet: null,
      realm,
      maxHp: Math.round(realm.maxHp * 0.92),
      baseAttack: Math.round(realm.baseAttack * 0.9),
      critBonusTotal: demonChar.critBonus,
      critWindowMs: realm.critWindowMs,
      isAi: true,
      aiAccuracy: 0.56,
      aiMinDelayMs: 3600,
      aiMaxDelayMs: 7400,
    };
  }

  const otherChars = CHARACTERS.filter((c) => c.id !== playerCharacterId);
  const chosenChar = otherChars[Math.floor(Math.random() * otherChars.length)] ?? CHARACTERS[1];
  const charSkins = SKINS.filter((s) => s.characterId === chosenChar.id);
  const aiRealm = getRealmByIndex(playerRealmIndex);
  const maxTierIdx = Math.min(charSkins.length - 1, Math.max(1, aiRealm.majorIndex + 1));
  const chosenSkin = charSkins[Math.floor(Math.random() * (maxTierIdx + 1))] ?? getSkinById(chosenChar.defaultSkinId);
  const chosenWeapon = aiRealm.index >= 1 ? WEAPONS[Math.min(WEAPONS.length - 1, Math.floor(aiRealm.majorIndex / 2))] : null;
  const chosenPet = aiRealm.index >= 2 ? PETS[Math.floor(Math.random() * Math.min(PETS.length, aiRealm.majorIndex + 1))] : null;
  const prefix = AI_TITLES[Math.floor(Math.random() * AI_TITLES.length)];

  return {
    side: 'right',
    displayName: `${prefix} · ${chosenChar.name}`,
    character: chosenChar,
    skin: chosenSkin,
    weapon: chosenWeapon,
    pet: chosenPet,
    realm: aiRealm,
    maxHp: Math.round(aiRealm.maxHp * chosenChar.hpBonus * 0.98),
    baseAttack: Math.round(aiRealm.baseAttack * chosenChar.atkBonus * 0.95 + (chosenWeapon?.attackBonus ?? 0) * 0.4),
    critBonusTotal: chosenChar.critBonus,
    critWindowMs: aiRealm.critWindowMs,
    isAi: true,
    aiAccuracy: Math.min(0.82, 0.55 + aiRealm.majorIndex * 0.035),
    aiMinDelayMs: Math.max(2400, 4400 - aiRealm.majorIndex * 180),
    aiMaxDelayMs: Math.max(5200, 7900 - aiRealm.majorIndex * 200),
  };
}

export function rollAiAnswer(
  profile: FighterProfile,
  correctIndex: number,
  isSpellRound = false
): { optionIndex: number; delayMs: number } {
  const baseMin = isSpellRound ? profile.aiMinDelayMs + 3200 : profile.aiMinDelayMs;
  const baseMax = isSpellRound ? profile.aiMaxDelayMs + 4800 : profile.aiMaxDelayMs;
  const delayMs = Math.round(baseMin + Math.random() * (baseMax - baseMin));
  const acc = isSpellRound ? Math.max(0.45, profile.aiAccuracy - 0.1) : profile.aiAccuracy;
  const willBeCorrect = Math.random() < acc;
  if (willBeCorrect) {
    return { optionIndex: correctIndex, delayMs };
  }
  const wrongs = [0, 1, 2, 3].filter((i) => i !== correctIndex);
  const optionIndex = wrongs[Math.floor(Math.random() * wrongs.length)];
  return { optionIndex, delayMs };
}

function buildStrike(params: {
  attackerSide: 'left' | 'right';
  attackerProfile: FighterProfile;
  attackerRuntime: FighterRuntime;
  elapsedMs: number;
  isCounter: boolean;
  isSpellExecute?: boolean;
}): StrikeAction {
  const { attackerSide, attackerProfile, attackerRuntime, elapsedMs, isCounter, isSpellExecute } =
    params;
  const defenderSide: 'left' | 'right' = attackerSide === 'left' ? 'right' : 'left';
  const nextCombo = attackerRuntime.combo + 1;
  const comboMult = 1 + Math.min(0.5, (nextCombo - 1) * 0.1);
  const isUltimate = !isCounter && attackerRuntime.mp >= 100;
  const critThreshold = isSpellExecute
    ? attackerProfile.critWindowMs + 3500
    : attackerProfile.critWindowMs;
  const isCrit = !isCounter && elapsedMs <= critThreshold;

  let mult = comboMult;
  if (isCounter) {
    mult *= 0.45;
  } else if (isUltimate) {
    mult *= attackerProfile.character.ultimate.damageMultiplier;
  }
  if (isSpellExecute && !isCounter) {
    mult *= 1.55;
  }
  if (isCrit) {
    mult *= 1.35 + attackerProfile.critBonusTotal;
  }

  const variance = 0.95 + Math.random() * 0.1;
  const rawDamage = Math.max(6, Math.round(attackerProfile.baseAttack * mult * variance));

  let healAmount = 0;
  let shieldGained = 0;
  let mpRefund = 0;
  if (isUltimate) {
    if (attackerProfile.character.ultimate.healPercent) {
      healAmount = Math.round(attackerRuntime.maxHp * attackerProfile.character.ultimate.healPercent);
    }
    if (attackerProfile.character.ultimate.shieldAmount) {
      shieldGained = Math.round(
        attackerRuntime.maxHp * attackerProfile.character.ultimate.shieldAmount
      );
    }
    if (attackerProfile.character.ultimate.mpRefund) {
      mpRefund = attackerProfile.character.ultimate.mpRefund;
    }
  }

  // Spirit Pet Assist only if a Spirit Pet is equipped!
  const pet = attackerProfile.pet;
  const petAssist: PetAssistAction | undefined =
    !isCounter && pet
      ? {
          pet,
          damage:
            pet.bonusDamageRatio > 0
              ? Math.max(3, Math.round(attackerProfile.baseAttack * pet.bonusDamageRatio))
              : 0,
          heal:
            pet.healPercent > 0
              ? Math.max(4, Math.round(attackerRuntime.maxHp * pet.healPercent))
              : 0,
          shield: pet.shieldFlat,
          mpBonus: pet.mpBonus,
        }
      : undefined;

  const wpEffectLabel = attackerProfile.weapon?.effectName ?? '灵气剑诀';

  return {
    attacker: attackerSide,
    defender: defenderSide,
    damage: rawDamage,
    isCrit,
    isUltimate,
    isCounter,
    isSpellExecute,
    healAmount,
    shieldGained,
    mpRefund,
    skillName: isUltimate
      ? attackerProfile.character.ultimate.name
      : isSpellExecute && !isCounter
        ? '剑诀拼写斩杀'
        : isCounter
          ? '化解反击'
          : isCrit
            ? `${wpEffectLabel}·会心`
            : wpEffectLabel,
    mpGain: isUltimate
      ? mpRefund
      : (isSpellExecute ? 40 : isCounter ? 15 : isCrit ? 32 : 25) + (petAssist?.mpBonus ?? 0),
    mpSpent: isUltimate ? 100 : 0,
    comboAfter: nextCombo,
    petAssist,
  };
}

export function resolveSimultaneousRound(params: {
  p1Profile: FighterProfile;
  p2Profile: FighterProfile;
  p1Runtime: FighterRuntime;
  p2Runtime: FighterRuntime;
  p1Answer: PlayerAnswer;
  p2Answer: PlayerAnswer;
}): RoundResolution {
  const { p1Profile, p2Profile, p1Runtime, p2Runtime, p1Answer, p2Answer } = params;
  const actions: StrikeAction[] = [];

  if (p1Answer.isCorrect && p2Answer.isCorrect) {
    const p1Faster = p1Answer.elapsedMs <= p2Answer.elapsedMs;
    if (p1Faster) {
      actions.push(
        buildStrike({
          attackerSide: 'left',
          attackerProfile: p1Profile,
          attackerRuntime: p1Runtime,
          elapsedMs: p1Answer.elapsedMs,
          isCounter: false,
          isSpellExecute: p1Answer.isSpellExecute,
        }),
        buildStrike({
          attackerSide: 'right',
          attackerProfile: p2Profile,
          attackerRuntime: p2Runtime,
          elapsedMs: p2Answer.elapsedMs,
          isCounter: true,
        })
      );
      return {
        actions,
        bannerText: `${p1Profile.displayName} ${p1Answer.isSpellExecute ? '拼写斩杀先手' : '先手抢攻'}！(${(p1Answer.elapsedMs / 1000).toFixed(2)}s)`,
        p1ResetCombo: false,
        p2ResetCombo: false,
      };
    } else {
      actions.push(
        buildStrike({
          attackerSide: 'right',
          attackerProfile: p2Profile,
          attackerRuntime: p2Runtime,
          elapsedMs: p2Answer.elapsedMs,
          isCounter: false,
          isSpellExecute: p2Answer.isSpellExecute,
        }),
        buildStrike({
          attackerSide: 'left',
          attackerProfile: p1Profile,
          attackerRuntime: p1Runtime,
          elapsedMs: p1Answer.elapsedMs,
          isCounter: true,
        })
      );
      return {
        actions,
        bannerText: `${p2Profile.displayName} 抢占先机！(${(p2Answer.elapsedMs / 1000).toFixed(2)}s)`,
        p1ResetCombo: false,
        p2ResetCombo: false,
      };
    }
  }

  if (p1Answer.isCorrect && !p2Answer.isCorrect) {
    actions.push(
      buildStrike({
        attackerSide: 'left',
        attackerProfile: p1Profile,
        attackerRuntime: p1Runtime,
        elapsedMs: p1Answer.elapsedMs,
        isCounter: false,
        isSpellExecute: p1Answer.isSpellExecute,
      })
    );
    return {
      actions,
      bannerText: p1Answer.isSpellExecute
        ? `${p1Profile.displayName} 剑诀拼写成功，触发 1.55x 斩杀！`
        : p1Profile.weapon
          ? `${p1Profile.displayName} 祭出【${p1Profile.weapon.name}】一剑破敌！`
          : `${p1Profile.displayName} 洞悉真意，灵气破敌！`,
      p1ResetCombo: false,
      p2ResetCombo: true,
    };
  }

  if (!p1Answer.isCorrect && p2Answer.isCorrect) {
    actions.push(
      buildStrike({
        attackerSide: 'right',
        attackerProfile: p2Profile,
        attackerRuntime: p2Runtime,
        elapsedMs: p2Answer.elapsedMs,
        isCounter: false,
        isSpellExecute: p2Answer.isSpellExecute,
      })
    );
    return {
      actions,
      bannerText: `${p2Profile.displayName} 抓住破绽，灵诀反击！`,
      p1ResetCombo: true,
      p2ResetCombo: false,
    };
  }

  return {
    actions: [],
    bannerText: '双方招式相持，未能破招！',
    p1ResetCombo: true,
    p2ResetCombo: true,
  };
}

export function applyDamageWithShield(
  defender: FighterRuntime,
  damage: number,
  armorBreak?: boolean
): { nextHp: number; nextShield: number; absorbed: number } {
  if (armorBreak || defender.shield <= 0) {
    return {
      nextHp: Math.max(0, defender.hp - damage),
      nextShield: armorBreak ? 0 : defender.shield,
      absorbed: 0,
    };
  }
  const absorbed = Math.min(defender.shield, damage);
  const remaining = damage - absorbed;
  return {
    nextHp: Math.max(0, defender.hp - remaining),
    nextShield: defender.shield - absorbed,
    absorbed,
  };
}
