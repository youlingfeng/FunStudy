export type SubjectId = 'english' | 'math';

export type K12BookId = 'primary' | 'middle' | 'high';

export type RetreatBookId = 'cet4' | 'cet6' | 'kaoyan' | 'ielts' | 'toefl';

export type CoreBookId = K12BookId | RetreatBookId;

export type VocabBookId = CoreBookId | 'wrong_words';

export type RetreatScopeMode = 'full' | 'delta';

export type MathGradeId = 'math_low' | 'math_mid' | 'math_high';

export type QuestionMode =
  | 'en_to_zh'
  | 'zh_to_en'
  | 'listen_to_zh'
  | 'spell_execute'
  | 'math_choice'
  | 'math_execute';

export type QuestionPreference = 'choice_only' | 'execute_spell' | 'pure_spell';

export type BattleMode =
  | 'ai'
  | 'local_pvp'
  | 'tribulation'
  | 'demon_trial'
  | 'online_pvp'
  | 'sect_task'
  | 'retreat';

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

export interface VocabBookSection {
  title: string;
  short: string;
  kind: 'textbook' | 'exam' | 'nce';
  startUnit: number;
  endUnit: number;
  count: number;
}

export interface VocabBookManifestEntry {
  category?: 'k12' | 'retreat';
  count: number;
  units: number;
  sections?: VocabBookSection[];
  deltaCount?: number;
  deltaUnits?: number;
  file: string;
  sources: string[];
}

export interface VocabManifest {
  generatedAt: string;
  sourceRepo: string;
  masterFile?: string;
  indexFile?: string;
  uniqueTotal?: number;
  phraseTotal?: number;
  books: Record<CoreBookId, VocabBookManifestEntry>;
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
  /** Timestamp when archived into 已斩错题列表 after 3 consecutive correct answers */
  masteredAt?: number;
}

export interface SubjectBattleStats {
  wins: number;
  matches: number;
  bestCombo: number;
}

export interface LocalPvpSubjectStats {
  matches: number;
  p1Wins: number;
  p2Wins: number;
}

export interface SubjectTribulationState {
  /** Global stage number cleared and awaiting Tribulation to unlock next stage (null = not pending) */
  pendingStage: number | null;
  failCount: number;
  cooldownUntil: number | null;
  clearedCount: number;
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
  /** Subject for stage-based tribulation breakthrough */
  subjectId?: SubjectId;
  /** Global stage just verified via tribulation */
  clearedGlobalStage?: number;
  /** Newly unlocked global stage */
  unlockedGlobalStage?: number;
  /** Total stages in this subject (228 for English, 30 for Math) */
  totalSubjectStages?: number;
  /** 本次是否跨大阶段（小学→初中→高中 / 数学低→中→高 / 每5关里程碑） */
  isMajorAscend?: boolean;
  realmStep?: number;
  totalRealmSteps?: number;
  tribulationQuestionsCleared?: number;
  oldMaxHp?: number;
  newMaxHp?: number;
  oldAttack?: number;
  newAttack?: number;
  bonusStones: number;
  bonusTickets?: number;
  expGained?: number;
  unlockNote?: string;
}

export interface MathCampaignCheckpoint {
  stage: number;
  resumeIndex: number;
  totalQuestions: number;
  wrongCount: number;
  wrongQuestionsSoFar?: BattleQuestion[];
  retryMathQuestions?: BattleQuestion[];
  isManualExit?: boolean;
}

export interface MathCampaignProgress {
  unlockedStage: number;
  clearedStages: number[];
  checkpoint?: MathCampaignCheckpoint | null;
}

export interface EnglishCampaignCheckpoint {
  resumeIndex: number;
  failedWord: string;
  failedMeaning: string;
  totalWords: number;
  /** Non-empty when player finished the unit with 1~3 mistakes and must clear these remaining wrong words to pass */
  retryWrongWords?: VocabWord[];
  /** True when checkpoint was saved by exiting mid-campaign rather than failing on 4 mistakes */
  isManualExit?: boolean;
  /** Mistakes accumulated prior to exiting so 4-mistake rule remains fair on resume */
  wrongCount?: number;
  /** Wrong words accumulated prior to exiting so they are still checked on unit finish */
  wrongWordsSoFar?: VocabWord[];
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
  /** Sequential global stage number (1..228 for English, 1..30 for Math) */
  globalStage?: number;
  startIndex: number;
  maxUnits: number;
  /** Remaining wrong English words to clear before the unit counts as passed */
  retryWrongWords?: VocabWord[];
  /** Remaining wrong Math questions to clear before the stage counts as passed */
  retryMathQuestions?: BattleQuestion[];
}

export interface RetreatCheckpoint {
  resumeIndex: number;
  totalWords: number;
  correctSoFar: number;
  wrongSoFar: number;
  wrongWordsSoFar?: VocabWord[];
  lastWord?: string;
  lastMeaning?: string;
}

export interface RetreatScopeProgress {
  unlockedUnit: number;
  clearedUnits: number[];
  checkpoints: Record<number, RetreatCheckpoint>;
}

export interface RetreatBookProgress {
  full: RetreatScopeProgress;
  delta: RetreatScopeProgress;
  /** Epoch ms when the Enlightenment Medal for this exam was unlocked */
  medalUnlockedAt?: number | null;
}

export interface RetreatStageConfig {
  bookId: RetreatBookId;
  scope: RetreatScopeMode;
  unit: number;
  startIndex: number;
  maxUnits: number;
}

export interface UnlockedRetreatMedalNotice {
  bookId: RetreatBookId;
  title: string;
  badgeName: string;
  examLabel: string;
  bonusStones: number;
  bonusTickets: number;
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
    globalStage?: number;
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
    subjectId?: SubjectId;
    passed: boolean;
    totalQuestions: number;
    wrongIncludedCount: number;
    failCountAfter: number;
    cooldownUntil?: number | null;
    newRealmName?: string;
    unlockedGlobalStage?: number;
  };
  /** Detailed split stats for Local 2P PK */
  localPvpDetails?: {
    questionCount: PvpQuestionCount;
    durationSec: number;
    p1: PvpFighterResultStats;
    p2: PvpFighterResultStats;
  };
  /** 宗门答题挑战任务结算信息 */
  sectTaskInfo?: {
    taskId: string;
    sectName: string;
    title: string;
    levelSummary: string;
    passed: boolean;
    accuracy: number;
    passAccuracy: number;
    stonesAwarded: number;
    ticketsAwarded: number;
    rewardClaimedNow: boolean;
    alreadyClaimedBefore?: boolean;
    dailyLimitReached?: boolean;
    dailyLimit?: number;
  };
  /** 洞府闭关结算信息 */
  retreatInfo?: {
    bookId: RetreatBookId;
    bookName: string;
    scope: RetreatScopeMode;
    unit: number;
    maxUnits: number;
    totalWords: number;
    accuracy: number;
    passAccuracy: number;
    passed: boolean;
    isFirstClear: boolean;
    stonesAwarded: number;
    ticketsAwarded: number;
    nextUnitUnlocked?: number;
    unlockedMedalNow?: UnlockedRetreatMedalNotice | null;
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

export interface AppPublicConfig {
  guestTrialMinutes: number;
}

export interface SectRewardLimits {
  sectMaxRewardStones: number;
  sectMaxRewardTickets: number;
  sectDailyRewardLimit: number;
}

export interface AdminAppSettings extends AppPublicConfig, SectRewardLimits {}

export type SectBadgeId = 'qingyun' | 'phoenix' | 'dragon' | 'lotus' | 'thunder' | 'star';
export type SectTaskQuestionPref = 'follow_player' | QuestionPreference;
export type SectTaskTargetMode = 'dept_adaptive' | 'uniform';

export interface SectDepartment {
  id: string;
  sectId: string;
  name: string;
  levelLabel: string;
  subjectId: SubjectId;
  bookId: Exclude<VocabBookId, 'wrong_words'>;
  unitStart: number;
  unitEnd: number;
  mathGradeId: MathGradeId;
  joinCode: string;
  sortOrder: number;
  createdAt: number;
}

export interface SectMemberSummary {
  userId: string;
  username: string;
  playerName: string;
  role: 'master' | 'member';
  accountStatus: UserAccountStatus;
  departmentId: string | null;
  departmentName: string | null;
  realmIndex: number;
  englishClearedCount?: number;
  englishUnlockedStage?: number;
  mathClearedCount?: number;
  mathUnlockedStage?: number;
  spiritStones: number;
  gachaTickets: number;
  todayPassedCount: number;
  joinedAt: number;
  updatedAt: number;
}

export interface SectTaskSubmission {
  correctCount: number;
  wrongCount: number;
  totalCount: number;
  accuracy: number;
  passed: boolean;
  rewardClaimed: boolean;
  stonesAwarded: number;
  ticketsAwarded: number;
  completedAt: number;
  levelSummary: string;
}

export interface SectTaskRecord {
  id: string;
  sectId: string;
  templateId: string | null;
  title: string;
  targetMode: SectTaskTargetMode;
  targetDeptIds: string[];
  subjectId: SubjectId;
  bookId: Exclude<VocabBookId, 'wrong_words'>;
  unitStart: number;
  unitEnd: number;
  mathGradeId: MathGradeId;
  questionCount: number;
  questionPref: SectTaskQuestionPref;
  passAccuracy: number;
  rewardStones: number;
  rewardTickets: number;
  dueAt: number;
  status: 'active' | 'closed';
  createdBy: string;
  createdAt: number;
  mySubmission: SectTaskSubmission | null;
  stats: { submittedCount: number; passedCount: number };
}

export interface SectTaskTemplate {
  id: string;
  sectId: string;
  title: string;
  targetMode: SectTaskTargetMode;
  targetDeptIds: string[];
  subjectId: SubjectId;
  bookId: Exclude<VocabBookId, 'wrong_words'>;
  unitStart: number;
  unitEnd: number;
  mathGradeId: MathGradeId;
  questionCount: number;
  questionPref: SectTaskQuestionPref;
  passAccuracy: number;
  rewardStones: number;
  rewardTickets: number;
  scheduleDays: number[];
  scheduleTime: string;
  dueHours: number;
  enabled: boolean;
  lastTriggeredDate: string | null;
  createdAt: number;
}

export interface SectDetail {
  id: string;
  name: string;
  motto: string;
  badge: SectBadgeId;
  masterUserId: string;
  masterName: string;
  joinCode: string;
  maxMembers: number;
  memberCount: number;
  status: 'active' | 'frozen';
  createdAt: number;
}

export interface MySectPayload {
  sect: SectDetail | null;
  myRole?: 'master' | 'member';
  myDepartment?: SectDepartment | null;
  myDailyRewardsClaimed?: number;
  departments?: SectDepartment[];
  members?: SectMemberSummary[];
  tasks?: SectTaskRecord[];
  templates?: SectTaskTemplate[];
  limits: SectRewardLimits;
  vocabMaxUnits: Record<Exclude<VocabBookId, 'wrong_words'>, number>;
}

export interface SectTaskStartPayload {
  taskId: string;
  sectId: string;
  sectName: string;
  title: string;
  subjectId: SubjectId;
  bookId: Exclude<VocabBookId, 'wrong_words'>;
  unitStart: number;
  unitEnd: number;
  mathGradeId: MathGradeId;
  questionCount: number;
  questionPref: SectTaskQuestionPref;
  passAccuracy: number;
  rewardStones: number;
  rewardTickets: number;
  levelSummary: string;
  words: VocabWord[];
}

export interface SectTaskSubmitResult {
  ok: boolean;
  passed: boolean;
  accuracy: number;
  passAccuracy: number;
  rewardClaimedNow: boolean;
  alreadyClaimedBefore: boolean;
  dailyLimitReached: boolean;
  dailyLimit: number;
  stonesAwarded: number;
  ticketsAwarded: number;
  updatedProfile: Record<string, unknown> | null;
}

export interface SectTaskReportRow {
  userId: string;
  username: string;
  playerName: string;
  departmentName: string;
  submitted: boolean;
  passed: boolean;
  accuracy: number | null;
  correctCount: number;
  totalCount: number;
  levelSummary: string;
  completedAt: number | null;
}

export interface AdminSectCreateCode {
  code: string;
  createdBy: string;
  note: string;
  maxUses: number;
  usedCount: number;
  maxMembers: number;
  expiresAt: number | null;
  status: 'active' | 'revoked';
  createdAt: number;
}

export interface AdminSectSummary {
  id: string;
  name: string;
  motto: string;
  badge: SectBadgeId;
  masterUserId: string;
  masterUsername: string;
  masterName: string;
  joinCode: string;
  maxMembers: number;
  memberCount: number;
  deptCount: number;
  taskCount: number;
  status: 'active' | 'frozen';
  createdViaCode: string | null;
  createdAt: number;
}

export interface AdminSectDetailMember {
  userId: string;
  username: string;
  playerName: string;
  role: 'master' | 'member';
  departmentId: string | null;
  departmentName: string;
  realmIndex: number;
  englishClearedCount?: number;
  mathClearedCount?: number;
  joinedAt: number;
}

export type GachaItemType = 'skin' | 'weapon' | 'artifact' | 'pet' | 'domain' | 'stones';

export interface GachaSettings {
  gachaSingleCost: number;
  gachaTenCost: number;
  gachaPity10: number;
  gachaPity50: number;
  weightMythic: number;
  weightImmortal: number;
  weightHeaven: number;
  weightEarth: number;
  weightMystic: number;
  weightMortal: number;
}

export interface GachaCatalogItem {
  id: string;
  itemType: GachaItemType;
  characterId?: string;
  name: string;
  subLabel: string;
  rarity: ItemRarity;
  imageUrl?: string;
  stonesAmount?: number;
  refundStones: number;
}

export interface GachaDrawItemResult {
  drawId: string;
  rarity: ItemRarity;
  itemType: GachaItemType;
  itemId: string;
  characterId: string | null;
  name: string;
  subLabel: string;
  imageUrl: string;
  isDuplicate: boolean;
  refundStones: number;
  stonesGranted: number;
  triggeredGrandPity: boolean;
}

export interface GachaLogEntry {
  id: string;
  username?: string;
  costType: 'ticket' | 'stones';
  rarity: ItemRarity;
  itemType: GachaItemType;
  itemId: string;
  itemName: string;
  isDuplicate: boolean;
  refundStones: number;
  createdAt: number;
}

export interface GachaInfoResponse {
  settings: GachaSettings;
  probabilities: Record<ItemRarity, number>;
  catalog: GachaCatalogItem[];
  pity10: number;
  pity50: number;
  totalDraws: number;
  gachaTickets: number;
  spiritStones: number;
  recentLogs: GachaLogEntry[];
}

export interface GachaDrawResponse {
  ok: boolean;
  count: 1 | 10;
  costMode: 'ticket' | 'stones';
  highestRarity: ItemRarity;
  results: GachaDrawItemResult[];
  pity10: number;
  pity50: number;
  totalDraws: number;
  updatedProfile: Record<string, unknown>;
}

export interface AdminGachaOverview {
  settings: GachaSettings;
  probabilities: Record<ItemRarity, number>;
  stats: {
    totalDraws: number;
    mythicDraws: number;
    immortalDraws: number;
  };
  recentLogs: GachaLogEntry[];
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
  englishClearedCount?: number;
  englishUnlockedStage?: number;
  mathClearedCount?: number;
  mathUnlockedStage?: number;
  spiritStones: number;
  gachaTickets?: number;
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
  gachaTickets?: number;
  realmIndex?: number;
  englishUnlockedStage?: number;
  mathUnlockedStage?: number;
  pendingTribulations?: number;
  clearTribulationCooldown?: boolean;
  newPassword?: string;
}

export interface LeaderboardEntry {
  username: string;
  playerName: string;
  realmIndex: number;
  englishClearedCount?: number;
  englishUnlockedStage?: number;
  mathClearedCount?: number;
  mathUnlockedStage?: number;
  englishWins?: number;
  englishMatches?: number;
  englishBestCombo?: number;
  mathWins?: number;
  mathMatches?: number;
  mathBestCombo?: number;
  totalWins: number;
  totalMatches: number;
  bestCombo: number;
  equippedCharacterId: string;
  equippedSkinId: string;
}
