export type SubjectId = 'english';

export type VocabBookId = 'primary' | 'middle' | 'high' | 'wrong_words';

export type QuestionMode = 'en_to_zh' | 'zh_to_en' | 'listen_to_zh' | 'spell_execute';

export type QuestionPreference = 'choice_only' | 'execute_spell' | 'pure_spell';

export type BattleMode = 'ai' | 'local_pvp' | 'tribulation' | 'demon_trial' | 'online_pvp';

export type ArenaId = 'qingyun' | 'bamboo' | 'thunder';

export type ElementType = 'sword' | 'flame' | 'thunder' | 'ice' | 'ink' | 'wind' | 'nature' | 'chaos';

export type ItemRarity = '凡品' | '玄品' | '地品' | '天品' | '仙品' | '神品';

export type WeaponEffectType =
  | 'sword_beam'
  | 'frost_shard'
  | 'flame_nova'
  | 'thunder_strike'
  | 'star_rain'
  | 'chaos_cleave';

export interface VocabWord {
  id: string;
  word: string;
  phonetic: string;
  pos: string;
  meaning: string;
  example?: string;
  book: Exclude<VocabBookId, 'wrong_words'>;
  unit?: number;
}

export interface VocabBookManifestEntry {
  count: number;
  units: number;
  file: string;
  sources: string[];
}

export interface VocabManifest {
  generatedAt: string;
  sourceRepo: string;
  books: Record<Exclude<VocabBookId, 'wrong_words'>, VocabBookManifestEntry>;
}

export interface BattleQuestion {
  id: string;
  subjectId: SubjectId;
  mode: QuestionMode;
  prompt: string;
  subPrompt?: string;
  speakText?: string;
  options: string[];
  correctIndex: number;
  spellAnswer?: string;
  spellHintIndices?: number[];
  spellTileLetters?: string[];
  sourceWord: VocabWord;
}

export interface RealmStage {
  index: number;
  majorIndex: number;
  majorName: string;
  subName: '初期' | '中期' | '后期';
  fullName: string;
  title: string;
  requiredExp: number;
  maxHp: number;
  baseAttack: number;
  critWindowMs: number;
  color: string;
  badgeGradient: string;
  unlockNote?: string;
}

export interface SkillDef {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  damageMultiplier: number;
  healPercent?: number;
  shieldAmount?: number;
  mpRefund?: number;
  armorBreak?: boolean;
  vfxType: ElementType;
}

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  sect: string;
  bio: string;
  element: ElementType;
  hpBonus: number;
  atkBonus: number;
  critBonus: number;
  ultimate: SkillDef;
  defaultSkinId: string;
  unlockCost: number;
  unlockRealmIndex?: number;
}

export interface SkinPalette {
  primary: string;
  secondary: string;
  glow: string;
  trail: string;
  vfxType: ElementType;
}

export interface SkinDef {
  id: string;
  characterId: string;
  name: string;
  rarity: ItemRarity;
  vfxTier: 1 | 2 | 3 | 4 | 5 | 6;
  atkBonusPct: number;
  vfxDesc: string;
  description: string;
  imageUrl: string;
  imageFilter?: string;
  price: number;
  palette: SkinPalette;
}

export interface WeaponDef {
  id: string;
  name: string;
  rarity: ItemRarity;
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  attackBonus: number;
  critBonus: number;
  price: number;
  effectName: string;
  effectDesc: string;
  effectType: WeaponEffectType;
  accentColor: string;
  secondaryColor: string;
  glowColor: string;
}

export interface PetDef {
  id: string;
  name: string;
  species: string;
  rarity: ItemRarity;
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  price: number;
  imageUrl: string;
  skillName: string;
  skillDesc: string;
  bonusDamageRatio: number; // % of hero baseAttack added as pet follow-up
  healPercent: number; // % of hero maxHp healed on correct answer
  shieldFlat: number; // flat shield gained on correct answer
  mpBonus: number; // extra MP gained on correct answer
  vfxColor: string;
  vfxSecondary: string;
}

export interface ArenaDef {
  id: ArenaId;
  name: string;
  subtitle: string;
  imageUrl: string;
  particleColor: string;
  particleShape: 'petal' | 'leaf' | 'spark';
  requiredRealmMajor: number;
}

export interface WrongWordRecord {
  word: VocabWord;
  wrongCount: number;
  streakCorrect: number;
  lastWrongAt: number;
}

export interface MatchSummary {
  mode: BattleMode;
  winner: 'p1' | 'p2';
  totalRounds: number;
  p1Correct: number;
  p1Wrong: number;
  p1MaxCombo: number;
  p1FastestMs: number | null;
  expGained: number;
  stonesGained: number;
  brokeThroughTo?: string;
  wrongWordsThisMatch: VocabWord[];
  opponentName: string;
  opponentRealm: string;
}

export type FighterAnimState = 'idle' | 'attack' | 'ult' | 'hit' | 'defeat';

export interface FloatingTextItem {
  id: string;
  side: 'left' | 'right';
  text: string;
  subText?: string;
  tone: 'damage' | 'crit' | 'ult' | 'heal' | 'shield' | 'miss' | 'counter' | 'pet';
}

export interface AuthUser {
  id: string;
  username: string;
  inviteCode: string;
  invitedCount: number;
  invitedBy: string | null;
}

export interface LeaderboardEntry {
  username: string;
  playerName: string;
  realmIndex: number;
  totalWins: number;
  totalMatches: number;
  bestCombo: number;
  equippedCharacterId: string;
  equippedSkinId: string;
}
