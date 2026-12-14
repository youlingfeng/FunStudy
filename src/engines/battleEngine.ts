import {
  getEnglishCampaignBoss,
  getMathCampaignBoss,
  getTribulationBoss,
} from '../data/bosses';
import { getCharacterById } from '../data/characters';
import { getPetById } from '../data/pets';
import { FAIR_BASE_ATTACK, FAIR_BASE_HP, FAIR_CRIT_WINDOW_MS, getRealmByIndex } from '../data/realms';
import { getSkinById } from '../data/skins';
import {
  XINMO_PHANTOM_ART,
  XINMO_PHANTOM_NAME,
  XINMO_PHANTOM_PALETTE,
} from '../data/xinmoPhantom';
import {
  getArtifactById,
  getSpiritWeaponById,
} from '../data/weapons';
import type {
  BattleMode,
  CampaignStageConfig,
  CharacterDef,
  DemonBossDef,
  MathGradeId,
  PetDef,
  RealmStage,
  RetreatStageConfig,
  SkinDef,
  SubjectId,
  WeaponDef,
} from '../types/game';

export interface FighterProfile {
  side: 'left' | 'right';
  displayName: string;
  character: CharacterDef;
  skin: SkinDef;
  weapon: WeaponDef | null;
  artifact: WeaponDef | null;
  pet: PetDef | null;
  realm: RealmStage;
  /** Optional Shanhaijing / Primordial Chaos Demon Boss metadata (used in campaign & tribulation!) */
  boss?: DemonBossDef | null;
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
  artifactId?: string | null;
  petId?: string | null;
  realmIndex: number;
}): FighterProfile {
  const character = getCharacterById(params.characterId);
  const skin = getSkinById(params.skinId);
  const weapon = getSpiritWeaponById(params.weaponId);
  const artifact = getArtifactById(params.artifactId);
  const pet = getPetById(params.petId);
  const realm = getRealmByIndex(params.realmIndex);

  // Pure fair combat baseline — cosmetics (character/skin/weapon/artifact/pet/realm) grant ZERO ATK/HP/crit bonuses!
  return {
    side: params.side,
    displayName: params.displayName,
    character,
    skin,
    weapon,
    artifact,
    pet,
    realm,
    boss: null,
    maxHp: FAIR_BASE_HP,
    baseAttack: FAIR_BASE_ATTACK,
    critBonusTotal: 0,
    critWindowMs: FAIR_CRIT_WINDOW_MS,
    isAi: false,
    aiAccuracy: 0,
    aiMinDelayMs: 0,
    aiMaxDelayMs: 0,
  };
}

function bossToVirtualSkin(boss: DemonBossDef): SkinDef {
  return {
    id: boss.id,
    characterId: 'demon_boss',
    name: boss.name,
    rarity: boss.tier >= 7 ? '神品' : boss.tier >= 5 ? '仙品' : boss.tier >= 4 ? '天品' : boss.tier >= 3 ? '地品' : boss.tier >= 2 ? '玄品' : '凡品',
    vfxTier: Math.min(6, Math.max(1, boss.tier)) as 1 | 2 | 3 | 4 | 5 | 6,
    atkBonusPct: 0,
    vfxDesc: boss.lore,
    description: boss.lore,
    imageUrl: boss.imageUrl,
    price: 0,
    palette: boss.palette,
  };
}

export function buildAiOpponent(params: {
  mode: BattleMode;
  playerRealmIndex: number;
  playerCharacterId: string;
  subjectId?: SubjectId;
  campaignConfig?: CampaignStageConfig | null;
  retreatConfig?: RetreatStageConfig | null;
  mathGradeId?: MathGradeId;
  mathStage?: number;
}): FighterProfile {
  const { mode, playerRealmIndex, subjectId, campaignConfig, retreatConfig, mathGradeId, mathStage = 1 } = params;
  const playerRealm = getRealmByIndex(playerRealmIndex);
  const baseChar = getCharacterById('mo_chen');

  // 1. 应劫而升 (Tribulation) — Mythic Chaos Demon Sovereign scaling with realm!
  if (mode === 'tribulation') {
    const boss = getTribulationBoss(playerRealm.majorIndex);
    const bossSkin = bossToVirtualSkin(boss);
    const nextRealm = getRealmByIndex(playerRealmIndex + 1);
    return {
      side: 'right',
      displayName: `应劫邪魔 · ${boss.name}`,
      character: {
        ...baseChar,
        name: boss.name,
        title: boss.title,
        sect: boss.source,
        ultimate: {
          id: 'ult_chaos_tribulation',
          name: '混沌劫雷破',
          subtitle: `${boss.name} · 劫威降世`,
          description: boss.lore,
          damageMultiplier: 2.0,
          vfxType: boss.palette.vfxType,
        },
      },
      skin: bossSkin,
      weapon: null,
      artifact: null,
      pet: null,
      realm: nextRealm,
      boss,
      maxHp: FAIR_BASE_HP,
      baseAttack: FAIR_BASE_ATTACK,
      critBonusTotal: 0,
      critWindowMs: FAIR_CRIT_WINDOW_MS,
      isAi: true,
      aiAccuracy: Math.min(0.84, 0.62 + playerRealm.majorIndex * 0.025),
      aiMinDelayMs: Math.max(2400, 4200 - playerRealm.majorIndex * 140),
      aiMaxDelayMs: Math.max(4800, 7400 - playerRealm.majorIndex * 160),
    };
  }

  // 2. 错词心魔斩除
  if (mode === 'demon_trial') {
    const baseBoss = getTribulationBoss(Math.max(0, Math.min(4, playerRealm.majorIndex)));
    // 心魔试炼固定登场「心魔虚影」：沿用当前境界梯度的品阶，但不再显示应劫邪魔的名号
    const boss: DemonBossDef = {
      ...baseBoss,
      id: 'xinmo_shadow',
      name: XINMO_PHANTOM_NAME,
      title: '错词心魔',
      source: '心魔试炼',
      difficultyLabel: `${baseBoss.tier}阶 · 错词心魔`,
      lore: '由未斩之错词所化，无面无形，借君怯念成形。',
    };
    const phantomSkin: SkinDef = {
      ...bossToVirtualSkin(boss),
      imageUrl: XINMO_PHANTOM_ART,
      palette: XINMO_PHANTOM_PALETTE,
    };
    return {
      side: 'right',
      displayName: XINMO_PHANTOM_NAME,
      character: {
        ...baseChar,
        name: XINMO_PHANTOM_NAME,
        title: '错词心魔',
        sect: '心魔试炼',
      },
      skin: phantomSkin,
      weapon: null,
      artifact: null,
      pet: null,
      realm: playerRealm,
      boss,
      maxHp: FAIR_BASE_HP,
      baseAttack: FAIR_BASE_ATTACK,
      critBonusTotal: 0,
      critWindowMs: FAIR_CRIT_WINDOW_MS,
      isAi: true,
      aiAccuracy: 0.56,
      aiMinDelayMs: 3600,
      aiMaxDelayMs: 7400,
    };
  }

  // 3. 单人问道闯关 / 洞府闭关 -> Escalating Shanhaijing / Chaos Demon BOSS!
  const boss: DemonBossDef =
    retreatConfig
      ? getEnglishCampaignBoss(retreatConfig.bookId, retreatConfig.unit, retreatConfig.maxUnits)
      : campaignConfig
        ? getEnglishCampaignBoss(campaignConfig.bookId, campaignConfig.unit, campaignConfig.maxUnits)
        : subjectId === 'math' && mathGradeId
          ? getMathCampaignBoss(mathGradeId, mathStage)
          : getEnglishCampaignBoss('primary', 1, 34);

  const bossSkin = bossToVirtualSkin(boss);
  const difficultyIdx = boss.tier - 1;

  return {
    side: 'right',
    displayName: `${boss.difficultyLabel} · ${boss.name}`,
    character: {
      ...baseChar,
      name: boss.name,
      title: boss.title,
      sect: boss.source,
      ultimate: {
        id: `ult_${boss.id}`,
        name: `${boss.name}凶煞破`,
        subtitle: boss.title,
        description: boss.lore,
        damageMultiplier: 2.0,
        vfxType: boss.palette.vfxType,
      },
    },
    skin: bossSkin,
    weapon: null,
    artifact: null,
    pet: null,
    realm: playerRealm,
    boss,
    maxHp: FAIR_BASE_HP,
    baseAttack: FAIR_BASE_ATTACK,
    critBonusTotal: 0,
    critWindowMs: FAIR_CRIT_WINDOW_MS,
    isAi: true,
    aiAccuracy: Math.min(0.8, 0.52 + difficultyIdx * 0.045),
    aiMinDelayMs: Math.max(2500, 4600 - difficultyIdx * 260),
    aiMaxDelayMs: Math.max(5200, 8200 - difficultyIdx * 340),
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
    mult *= 1.35;
  }

  const variance = 0.96 + Math.random() * 0.08;
  const rawDamage = Math.max(6, Math.round(attackerProfile.baseAttack * mult * variance));

  // Cosmetics (pets/weapons/characters) provide pure visual VFX — NO extra heal, shield, MP, or bonus damage!
  const pet = attackerProfile.pet;
  const petAssist: PetAssistAction | undefined =
    !isCounter && pet
      ? {
          pet,
          damage: 0,
          heal: 0,
          shield: 0,
          mpBonus: 0,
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
    healAmount: 0,
    shieldGained: 0,
    mpRefund: 0,
    skillName: isUltimate
      ? attackerProfile.character.ultimate.name
      : isSpellExecute && !isCounter
        ? '剑诀拼写斩杀'
        : isCounter
          ? '化解反击'
          : isCrit
            ? `${wpEffectLabel}·会心`
            : wpEffectLabel,
    mpGain: isUltimate ? 0 : isSpellExecute ? 40 : isCounter ? 15 : isCrit ? 32 : 25,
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
