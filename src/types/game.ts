export type SubjectId = 'english' | 'math';

export type VocabBookId = 'primary' | 'middle' | 'high' | 'wrong_words';

export type MathGradeId = 'math_low' | 'math_mid' | 'math_high';

export type QuestionMode =
  | 'en_to_zh'
  | 'zh_to_en'
  | 'listen_to_zh'
  | 'spell_execute'
  | 'math_choice'
  | 'math_execute';

export type QuestionPreference = 'choice_only' | 'execute_spell' | 'pure_spell';

export type BattleMode = 'ai' | 'local_pvp' | 'tribulation' | 'demon_trial' | 'online_pvp';

export type ArenaId = 'qingyun' | 'bamboo' | 'thunder' | 'xinmo';

export type ElementType = 'sword' | 'flame' | 'thunder' | 'ice' | 'ink' | 'wind' | 'nature' | 'chaos';

export type ItemRarity = '凡品' | '玄品' | '地品' | '天品' | '仙品' | '神品';

export type WeaponCategory = 'flying_sword' | 'artifact';

export type WeaponVisualType =
  | 'lotus_sword'
  | 'frost_sword'
  | 'thunder_sword'
  | 'sword_array'
  | 'xuanyuan_sword'
  | 'gourd'
  | 'fan'
  | 'pagoda'
  | 'seal'
  | 'bell';

export type WeaponEffectType =
  | 'sword_beam'
  | 'frost_shard'
  | 'gourd_dart'
  | 'flame_nova'
  | 'thunder_strike'
  | 'pagoda_seal'
  | 'star_rain'
  | 'heaven_seal'
  | 'chaos_cleave'
  | 'chaos_bell';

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
  /** For spell_execute / math_execute mode */
  spellAnswer?: string;
  spellHintIndices?: number[];
  spellTileLetters?: string[];
  /** Human-readable solution explanation (especially helpful for Math!) */
  explanation?: string;
  sourceWord: VocabWord;
}

export interface RealmStage {
  index: number;
  majorIndex: number;
  majorName: string;
  subIndex: number;
  subCount: number;
  subName: string;
  fullName: string;
  title: string;
  requiredExp: number;
  maxHp: number;
  baseAttack: number;
  critWindowMs: number;
  /** Minimum questions required to clear 应劫而升 at this realm (always >= 20, rising with difficulty) */
  tribulationQuestionCount: number;
  /** Answer timer seconds per question in 应劫而升 (scales from relaxed to intense) */
  tribulationTimeLimitSec: number;
  color: string;
  badgeGradient: string;
  unlockNote?: string;
}

export interface DemonBossDef {
  id: string;
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  name: string;
  title: string;
  source: string;
  lore: string;
  difficultyLabel: string;
  imageUrl: string;
  palette: SkinPalette;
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

export interface HeroMountPose {
  /** Target line angle connecting left foot -> right foot in screen space (deg):
   *  negative = left foot lower / right foot higher (blade slopes up-right ↗, flipX=false)
   *  positive = left foot higher / right foot lower (blade flipped horizontally ↖, flipX=true)
   */
  footAngleDeg: number;
  /** Flip mount horizontally when left foot is higher than right foot so clouds remain upright below the blade */
  flipX: boolean;
  /** Optional fine nudge in pixels to seat the blade right beneath the soles */
  offsetX?: number;
  offsetY?: number;
}

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  visualType: WeaponVisualType;
  originMyth: string;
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
  /** High-res transparent PNG weapon/mount artwork */
  imageUrl?: string;
  /** Vertical pivot ratio of the grip center on legacy vertical PNGs */
  gripPivotY?: number;
  /** Measured native blade-spine angle in degrees (negative = hilt bottom-left, tip top-right ↗) */
  nativeSlopeDeg?: number;
  /** Optional real-time WebGL living shader overlay for mythic beast flying mounts */
  mountVfxKind?: 'dragon_gold' | 'phoenix_flame';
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
  /** Most recent wrong answer chosen or typed by the player for easy comparison */
  lastWrongAnswer?: string;
}

export interface WrongQuestionReview {
  id: string;
  word: VocabWord;
  prompt: string;
  subPrompt?: string;
  userAnswer: string;
  correctAnswer: string;
  isTimeout?: boolean;
  explanation?: string;
}

export type PvpQuestionCount = 10 | 15 | 20 | 30;

export interface PvpFighterResultStats {
  displayName: string;
  characterId: string;
  skinId: string;
  weaponName: string | null;
  remainingHp: number;
  maxHp: number;
  correct: number;
  wrong: number;
  maxCombo: number;
  ultTriggers: number;
  totalDamage: number;
  avgAnswerMs: number | null;
  fastestMs: number | null;
  wrongWords: VocabWord[];
  wrongReviews: WrongQuestionReview[];
}

export interface BreakthroughInfo {
  oldRealmName: string;
  newRealmName: string;
  oldRealmGradient: string;
  newRealmGradient: string;
  oldRealmTitle?: string;
  newRealmTitle?: string;
  /** 本次是否跨大境界（大境界 → 法天象地；小境界 → 端坐法座） */
  isMajorAscend?: boolean;
  realmStep?: number;
  totalRealmSteps?: number;
  tribulationQuestionsCleared?: number;
  oldMaxHp?: number;
  newMaxHp?: number;
  oldAttack?: number;
  newAttack?: number;
  bonusStones: number;
  expGained?: number;
  unlockNote?: string;
}

export interface MathCampaignProgress {
  unlockedStage: number;
  clearedStages: number[];
}

export interface EnglishCampaignCheckpoint {
  resumeIndex: number;
  failedWord: string;
  failedMeaning: string;
  totalWords: number;
  /** Non-empty when player finished the unit with 1~3 mistakes and must clear these remaining wrong words to pass */
  retryWrongWords?: VocabWord[];
}

export interface EnglishCampaignBookProgress {
  /** 1-based highest unlocked unit (starts at 1; clearing unit N unlocks N+1) */
  unlockedUnit: number;
  /** List of 1-based unit numbers cleared with 100% accuracy */
  clearedUnits: number[];
  /** Saved failure checkpoints keyed by 1-based unit number */
  checkpoints: Record<number, EnglishCampaignCheckpoint>;
}

export interface CampaignStageConfig {
  bookId: Exclude<VocabBookId, 'wrong_words'>;
  unit: number;
  startIndex: number;
  maxUnits: number;
  /** Remaining wrong English words to clear before the unit counts as passed */
  retryWrongWords?: VocabWord[];
  /** Remaining wrong Math questions to clear before the stage counts as passed */
  retryMathQuestions?: BattleQuestion[];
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
  breakthroughInfo?: BreakthroughInfo;
  wrongWordsThisMatch: VocabWord[];
  wrongReviewsThisMatch?: WrongQuestionReview[];
  opponentName: string;
  opponentRealm: string;
  /** English/Math Single-Player Campaign stage completion / failure checkpoint info */
  campaignInfo?: {
    subjectId?: SubjectId;
    bookId: Exclude<VocabBookId, 'wrong_words'>;
    mathGradeId?: MathGradeId;
    unit: number;
    maxUnits: number;
    totalWords: number;
    cleared: boolean;
    /** True when player finished all questions with 1~3 errors (not failed, must clear wrong questions to pass) */
    needsWrongRetry?: boolean;
    pendingWrongCount?: number;
    retryWrongWords?: VocabWord[];
    retryMathQuestions?: BattleQuestion[];
    unlockedTribulation?: boolean;
    nextUnitUnlocked?: number;
    resumeIndex?: number;
    failedWord?: string;
    failedMeaning?: string;
    bossName?: string;
  };
  /** 应劫而升 (Tribulation) detailed outcome */
  tribulationInfo?: {
    passed: boolean;
    totalQuestions: number;
    wrongIncludedCount: number;
    failCountAfter: number;
    cooldownUntil?: number | null;
    newRealmName?: string;
  };
  /** Detailed split stats for Local 2P PK */
  localPvpDetails?: {
    questionCount: PvpQuestionCount;
    durationSec: number;
    p1: PvpFighterResultStats;
    p2: PvpFighterResultStats;
  };
}

export type FighterAnimState = 'idle' | 'attack' | 'ult' | 'hit' | 'defeat';

export interface FloatingTextItem {
  id: string;
  side: 'left' | 'right';
  text: string;
  subText?: string;
  tone: 'damage' | 'crit' | 'ult' | 'heal' | 'shield' | 'miss' | 'counter' | 'pet';
}

export type UserRole = 'user' | 'admin';
export type UserAccountStatus = 'active' | 'banned';

export interface AuthUser {
  id: string;
  username: string;
  role?: UserRole;
  status?: UserAccountStatus;
  inviteCode: string;
  invitedCount: number;
  invitedBy: string | null;
}

export interface AdminUsersSummary {
  totalUsers: number;
  activeUsers: number;
  bannedUsers: number;
  adminUsers: number;
  totalSpiritStones: number;
  activeRooms: number;
}

export interface AdminUserRecord {
  id: string;
  username: string;
  role: UserRole;
  status: UserAccountStatus;
  isCoreAdmin: boolean;
  inviteCode: string;
  invitedBy: string | null;
  invitedCount: number;
  createdAt: number;
  updatedAt: number;
  playerName: string;
  realmIndex: number;
  spiritStones: number;
  totalWins: number;
  totalMatches: number;
  bestCombo: number;
  pendingTribulations: number;
  tribulationFailCount: number;
  tribulationCooldownUntil: number | null;
  wrongWordsCount: number;
  ownedCharactersCount: number;
  ownedSkinsCount: number;
  equippedCharacterId: string;
  equippedSkinId: string;
}

export interface AdminUpdateUserPayload {
  status?: UserAccountStatus;
  role?: UserRole;
  playerName?: string;
  spiritStones?: number;
  spiritStonesDelta?: number;
  realmIndex?: number;
  pendingTribulations?: number;
  clearTribulationCooldown?: boolean;
  newPassword?: string;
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
