import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CHARACTERS, getCharacterById } from '../data/characters';
import { getPetById } from '../data/pets';
import { canPurchaseDomain, getDomainById, normalizeDomainId } from '../data/domains';
import { REALM_STAGES } from '../data/realms';
import { getSkinById, normalizeSkinId } from '../data/skins';
import {
  bookUnitToGlobalStage,
  getEnglishClearedCount,
  getEnglishTotalStages,
  getEnglishUnlockedGlobalStage,
  getMathClearedCount,
  getMathUnlockedGlobalStage,
  globalMathToGradeStage,
  globalStageToBookUnit,
  gradeStageToGlobalMath,
  MATH_STAGES_PER_GRADE,
  MATH_TOTAL_STAGES,
  WRONG_WORD_MASTER_STREAK,
} from '../data/stageProgress';
import { getRetreatBookMeta, RETREAT_BOOK_IDS } from '../data/vocab';
import { getArtifactById, getSpiritWeaponById, normalizeTreasureId } from '../data/weapons';
import { ApiError, apiClient, type CloudProfilePayload } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import type {
  ArenaId,
  AuthUser,
  EnglishCampaignBookProgress,
  EnglishCampaignCheckpoint,
  K12BookId,
  LocalPvpSubjectStats,
  MathCampaignCheckpoint,
  MathCampaignProgress,
  MathGradeId,
  PvpQuestionCount,
  QuestionPreference,
  RetreatBookId,
  RetreatBookProgress,
  RetreatCheckpoint,
  RetreatScopeMode,
  RetreatScopeProgress,
  SubjectBattleStats,
  SubjectId,
  SubjectTribulationState,
  UnlockedRetreatMedalNotice,
  VocabWord,
  WrongWordRecord,
} from '../types/game';

export const TRIBULATION_MAX_FAILS = 3;
export const TRIBULATION_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour
export const DEFAULT_GUEST_TRIAL_MINUTES = 5;
export const RETREAT_PASS_ACCURACY = 85;

function createDefaultCampaign(): Record<K12BookId, EnglishCampaignBookProgress> {
  return {
    primary: { unlockedUnit: 1, clearedUnits: [], checkpoints: {} },
    middle: { unlockedUnit: 0, clearedUnits: [], checkpoints: {} },
    high: { unlockedUnit: 0, clearedUnits: [], checkpoints: {} },
  };
}

function createDefaultSubjectStats(): Record<SubjectId, SubjectBattleStats> {
  return {
    english: { wins: 0, matches: 0, bestCombo: 0 },
    math: { wins: 0, matches: 0, bestCombo: 0 },
  };
}

function createDefaultLocalPvpStats(): Record<SubjectId, LocalPvpSubjectStats> {
  return {
    english: { matches: 0, p1Wins: 0, p2Wins: 0 },
    math: { matches: 0, p1Wins: 0, p2Wins: 0 },
  };
}

function createDefaultTribulationBySubject(): Record<SubjectId, SubjectTribulationState> {
  return {
    english: { pendingStage: null, failCount: 0, cooldownUntil: null, clearedCount: 0 },
    math: { pendingStage: null, failCount: 0, cooldownUntil: null, clearedCount: 0 },
  };
}

function normalizeSubjectStats(
  raw?: Partial<Record<SubjectId, Partial<SubjectBattleStats>>> | null,
  fallbackWins = 0,
  fallbackMatches = 0,
  fallbackBestCombo = 0
): Record<SubjectId, SubjectBattleStats> {
  const def = createDefaultSubjectStats();
  if (!raw || typeof raw !== 'object') {
    def.english = {
      wins: Math.max(0, Number(fallbackWins) || 0),
      matches: Math.max(0, Number(fallbackMatches) || 0),
      bestCombo: Math.max(0, Number(fallbackBestCombo) || 0),
    };
    return def;
  }
  (['english', 'math'] as const).forEach((subj) => {
    const src = raw[subj];
    if (src) {
      def[subj] = {
        wins: Math.max(0, Number(src.wins) || 0),
        matches: Math.max(0, Number(src.matches) || 0),
        bestCombo: Math.max(0, Number(src.bestCombo) || 0),
      };
    }
  });
  return def;
}

function normalizeLocalPvpStats(
  raw?: Partial<Record<SubjectId, Partial<LocalPvpSubjectStats>>> | null
): Record<SubjectId, LocalPvpSubjectStats> {
  const def = createDefaultLocalPvpStats();
  if (!raw || typeof raw !== 'object') return def;
  (['english', 'math'] as const).forEach((subj) => {
    const src = raw[subj];
    if (src) {
      def[subj] = {
        matches: Math.max(0, Number(src.matches) || 0),
        p1Wins: Math.max(0, Number(src.p1Wins) || 0),
        p2Wins: Math.max(0, Number(src.p2Wins) || 0),
      };
    }
  });
  return def;
}

function normalizeTribulationBySubject(
  raw?: Partial<Record<SubjectId, Partial<SubjectTribulationState>>> | null,
  legacyPending = 0,
  legacyFailCount = 0,
  legacyCooldown: number | null = null,
  englishCleared = 0
): Record<SubjectId, SubjectTribulationState> {
  const def = createDefaultTribulationBySubject();
  const now = Date.now();
  if (!raw || typeof raw !== 'object') {
    const expired = Boolean(legacyCooldown && now >= legacyCooldown);
    def.english = {
      pendingStage: legacyPending > 0 ? Math.max(1, englishCleared || 1) : null,
      failCount: expired ? 0 : Math.max(0, Number(legacyFailCount) || 0),
      cooldownUntil: expired ? null : legacyCooldown,
      clearedCount: Math.max(0, englishCleared),
    };
    return def;
  }
  (['english', 'math'] as const).forEach((subj) => {
    const src = raw[subj];
    if (!src) return;
    const cd = typeof src.cooldownUntil === 'number' && src.cooldownUntil > now ? src.cooldownUntil : null;
    def[subj] = {
      pendingStage:
        typeof src.pendingStage === 'number' && src.pendingStage >= 1
          ? Math.floor(src.pendingStage)
          : null,
      failCount: cd === null && src.cooldownUntil ? 0 : Math.max(0, Number(src.failCount) || 0),
      cooldownUntil: cd,
      clearedCount: Math.max(0, Number(src.clearedCount) || 0),
    };
  });
  return def;
}

function createDefaultRetreatScope(): RetreatScopeProgress {
  return { unlockedUnit: 1, clearedUnits: [], checkpoints: {} };
}

function createDefaultRetreatProgress(): Record<RetreatBookId, RetreatBookProgress> {
  return {
    cet4: { full: createDefaultRetreatScope(), delta: createDefaultRetreatScope(), medalUnlockedAt: null },
    cet6: { full: createDefaultRetreatScope(), delta: createDefaultRetreatScope(), medalUnlockedAt: null },
    kaoyan: { full: createDefaultRetreatScope(), delta: createDefaultRetreatScope(), medalUnlockedAt: null },
    ielts: { full: createDefaultRetreatScope(), delta: createDefaultRetreatScope(), medalUnlockedAt: null },
    toefl: { full: createDefaultRetreatScope(), delta: createDefaultRetreatScope(), medalUnlockedAt: null },
  };
}

function normalizeRetreatProgress(
  raw?: Partial<Record<RetreatBookId, Partial<RetreatBookProgress>>> | null
): Record<RetreatBookId, RetreatBookProgress> {
  const def = createDefaultRetreatProgress();
  if (!raw || typeof raw !== 'object') return def;
  for (const b of RETREAT_BOOK_IDS) {
    const src = raw[b];
    if (!src) continue;
    const normScope = (sc?: Partial<RetreatScopeProgress>): RetreatScopeProgress => ({
      unlockedUnit: Math.max(1, Number(sc?.unlockedUnit) || 1),
      clearedUnits: Array.isArray(sc?.clearedUnits)
        ? Array.from(new Set(sc.clearedUnits.map((n) => Number(n)).filter((n) => n >= 1))).sort((a, c) => a - c)
        : [],
      checkpoints: sc?.checkpoints && typeof sc.checkpoints === 'object' ? { ...sc.checkpoints } : {},
    });
    def[b] = {
      full: normScope(src.full),
      delta: normScope(src.delta),
      medalUnlockedAt: typeof src.medalUnlockedAt === 'number' ? src.medalUnlockedAt : null,
    };
  }
  return def;
}

function createDefaultMathCampaign(): Record<MathGradeId, MathCampaignProgress> {
  return {
    math_low: { unlockedStage: 1, clearedStages: [] },
    math_mid: { unlockedStage: 0, clearedStages: [] },
    math_high: { unlockedStage: 0, clearedStages: [] },
  };
}

interface GameState {
  playerName: string;
  realmIndex: number;
  /** Legacy field preserved at 0 for cloud payload compatibility (realm advances solely via 应劫而升!) */
  exp: number;
  spiritStones: number;
  /** 天机签（抽卡券），完成宗门挑战等任务获得，留作天机抽卡系统消耗 */
  gachaTickets: number;
  gachaPity10: number;
  gachaPity50: number;
  gachaTotalDraws: number;
  totalWins: number;
  totalMatches: number;
  bestCombo: number;

  selectedSubject: SubjectId;
  selectedBook: K12BookId;
  selectedMathGrade: MathGradeId;
  selectedUnit: number;
  questionPreference: QuestionPreference;
  selectedArena: ArenaId;
  muted: boolean;

  ownedCharacters: string[];
  ownedSkins: string[];
  equippedCharacterId: string;
  equippedSkins: Record<string, string>;

  ownedWeapons: string[];
  equippedWeaponId: string | null;

  ownedArtifacts: string[];
  equippedArtifactId: string | null;

  ownedPets: string[];
  equippedPetId: string | null;

  ownedDomains: string[];
  equippedDomainId: string | null;

  pvpQuestionCount: PvpQuestionCount;
  wrongWords: Record<string, WrongWordRecord>;
  /** Wrong words mastered after 3 consecutive correct answers (archived for review, excluded from tribulation/demon trial) */
  masteredWrongWords: Record<string, WrongWordRecord>;
  englishCampaign: Record<K12BookId, EnglishCampaignBookProgress>;
  retreatProgress: Record<RetreatBookId, RetreatBookProgress>;
  mathCampaign: Record<MathGradeId, MathCampaignProgress>;
  subjectStats: Record<SubjectId, SubjectBattleStats>;
  localPvpStats: Record<SubjectId, LocalPvpSubjectStats>;
  tribulationBySubject: Record<SubjectId, SubjectTribulationState>;

  /** Number of unlocked 应劫而升 (Tribulation) chances (0 or 1; reset to 0 after passing until next stage clear!) */
  pendingTribulations: number;
  /** Consecutive failures in 应劫而升 (0..3; reaching 3 triggers 1-hour cooldown) */
  tribulationFailCount: number;
  /** Epoch ms when the 1-hour 应劫而升 cooldown ends, or null if not cooling down */
  tribulationCooldownUntil: number | null;
  /** Wrong questions accumulated from campaign/battles to appear first in the next 应劫而升 */
  tribulationWrongQueue: VocabWord[];
  /** Server-configured guest free trial duration in minutes (0 = login required immediately) */
  guestTrialMinutes: number;
  /** Epoch ms when the guest first began their trial session (null if not yet started) */
  guestTrialStartedAt: number | null;

  purchasePolicyV2?: boolean;

  authToken: string | null;
  authUser: AuthUser | null;

  setPlayerName: (name: string) => void;
  setSelectedSubject: (subject: SubjectId) => void;
  setSelectedBook: (book: K12BookId) => void;
  setSelectedMathGrade: (grade: MathGradeId) => void;
  setSelectedUnit: (unit: number) => void;
  setQuestionPreference: (pref: QuestionPreference) => void;
  setSelectedArena: (arena: ArenaId) => void;
  toggleMute: () => void;

  equipCharacter: (charId: string) => void;
  setPvpQuestionCount: (count: PvpQuestionCount) => void;
  unlockCharacter: (charId: string) => boolean;

  equipSkin: (charId: string, skinId: string) => void;
  unlockSkin: (skinId: string) => boolean;

  equipWeapon: (weaponId: string | null) => void;
  unlockWeapon: (weaponId: string) => boolean;

  equipArtifact: (artifactId: string | null) => void;
  unlockArtifact: (artifactId: string) => boolean;

  equipPet: (petId: string | null) => void;
  unlockPet: (petId: string) => boolean;

  equipDomain: (domainId: string | null) => void;
  unlockDomain: (domainId: string) => boolean;
  addDevTestStones: (amount: number) => void;
  devSetRealmIndex: (index: number) => void;
  devUnlockAllStages: () => void;
  devSetMathStage: (gradeId: MathGradeId, stage: number) => void;
  devGrantTribulationChances: (count: number) => void;
  devClearTribulationCooldown: () => void;
  devSeedWrongWords: () => void;
  devResetProgress: () => void;
  devResetGuestLimit: () => void;
  setGuestTrialMinutes: (minutes: number) => void;
  fetchAppConfig: () => Promise<void>;
  ensureGuestTrialStarted: () => void;
  getGuestRemainingMs: (now?: number) => number;
  isGuestLocked: (now?: number) => boolean;

  recordWrongWord: (word: VocabWord, wrongAnswer?: string) => void;
  /** Increment consecutive correct streak for an active wrong word across any mode; archives to masteredWrongWords at 3 */
  recordWordCorrect: (wordId: string) => boolean;
  recordDemonTrialCorrect: (wordId: string) => boolean;
  removeWrongWord: (wordId: string) => void;
  removeMasteredWrongWord: (wordId: string) => void;
  recordLocalPvpResult: (subjectId: SubjectId, winner: 'p1' | 'p2') => void;

  saveCampaignCheckpoint: (bookId: K12BookId, unit: number, cp: EnglishCampaignCheckpoint) => void;
  clearCampaignUnit: (
    bookId: K12BookId,
    unit: number,
    maxUnits: number
  ) => { nextUnlocked: number; isFirstClear: boolean; globalStage: number };
  saveRetreatCheckpoint: (
    bookId: RetreatBookId,
    scope: RetreatScopeMode,
    unit: number,
    cp: RetreatCheckpoint
  ) => void;
  resetRetreatCheckpoint: (bookId: RetreatBookId, scope: RetreatScopeMode, unit: number) => void;
  clearRetreatUnit: (
    bookId: RetreatBookId,
    scope: RetreatScopeMode,
    unit: number,
    maxUnits: number,
    accuracy: number
  ) => {
    passed: boolean;
    nextUnlocked: number;
    isFirstClear: boolean;
    stonesAwarded: number;
    ticketsAwarded: number;
    unlockedMedalNow: UnlockedRetreatMedalNotice | null;
  };
  clearMathStage: (
    gradeId: MathGradeId,
    stage: number,
    maxStages: number
  ) => { nextUnlocked: number; isFirstClear: boolean; globalStage: number };
  saveMathCheckpoint: (gradeId: MathGradeId, cp: MathCampaignCheckpoint) => void;
  resetMathCheckpoint: (gradeId: MathGradeId) => void;
  resetCampaignCheckpoint: (bookId: K12BookId, unit: number) => void;

  applyMatchRewards: (params: {
    won: boolean;
    expGained?: number;
    stonesGained: number;
    maxCombo: number;
    isTribulation: boolean;
    subjectId?: SubjectId;
  }) => {
    brokeThroughTo?: string;
    leveledSubStageTo?: string;
    failCountAfter?: number;
    cooldownUntil?: number | null;
    unlockedGlobalStage?: number;
    clearedGlobalStage?: number;
    bonusTickets?: number;
  };

  getTribulationCooldownRemainingMs: (subjectId?: SubjectId) => number;
  canAttemptTribulation: (subjectId?: SubjectId) => boolean;

  exportCloudProfile: () => CloudProfilePayload;
  setAuthSession: (token: string, user: AuthUser, profile?: CloudProfilePayload) => void;
  refreshCloudProfile: () => Promise<boolean>;
  logoutAuth: () => void;
  syncToCloud: () => void;
}

const DEFAULT_EQUIPPED_SKINS: Record<string, string> = {
  lin_qingfeng: 'lin_t1',
  su_hongxiu: 'su_t1',
  mo_chen: 'mo_t1',
  gu_changge: 'gu_t1',
  yun_nishang: 'yun_t1',
  tie_zhan: 'tie_t1',
};

const DEFAULT_OWNED_SKINS = ['lin_t1', 'su_t1', 'mo_t1', 'gu_t1', 'yun_t1', 'tie_t1'];

function scheduleCloudSync(get: () => GameState) {
  const s = get();
  if (!s.authToken) return;
  const payload = s.exportCloudProfile();
  apiClient.syncProfile(s.authToken, payload).catch(() => {});
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      playerName: '青云剑修',
      realmIndex: 0,
      exp: 0,
      spiritStones: 120,
      gachaTickets: 0,
      gachaPity10: 0,
      gachaPity50: 0,
      gachaTotalDraws: 0,
      totalWins: 0,
      totalMatches: 0,
      bestCombo: 0,

      selectedSubject: 'english',
      selectedBook: 'primary',
      selectedMathGrade: 'math_low',
      selectedUnit: 0,
      questionPreference: 'execute_spell',
      selectedArena: 'qingyun',
      muted: false,

      ownedCharacters: ['lin_qingfeng', 'su_hongxiu'],
      ownedSkins: [...DEFAULT_OWNED_SKINS],
      equippedCharacterId: 'lin_qingfeng',
      equippedSkins: { ...DEFAULT_EQUIPPED_SKINS },

      ownedWeapons: [],
      equippedWeaponId: null,

      ownedArtifacts: [],
      equippedArtifactId: null,

      ownedPets: [],
      equippedPetId: null,

      ownedDomains: [],
      equippedDomainId: null,

      pvpQuestionCount: 15,
      wrongWords: {},
      masteredWrongWords: {},
      englishCampaign: createDefaultCampaign(),
      retreatProgress: createDefaultRetreatProgress(),
      mathCampaign: createDefaultMathCampaign(),
      subjectStats: createDefaultSubjectStats(),
      localPvpStats: createDefaultLocalPvpStats(),
      tribulationBySubject: createDefaultTribulationBySubject(),

      pendingTribulations: 0,
      tribulationFailCount: 0,
      tribulationCooldownUntil: null,
      tribulationWrongQueue: [],
      guestTrialMinutes: DEFAULT_GUEST_TRIAL_MINUTES,
      guestTrialStartedAt: null,

      purchasePolicyV2: true,

      authToken: null,
      authUser: null,

      setPlayerName: (name) => {
        set({ playerName: name.trim() || '青云剑修' });
        scheduleCloudSync(get);
      },
      setSelectedSubject: (subject) => set({ selectedSubject: subject }),
      setSelectedBook: (book) => set({ selectedBook: book, selectedUnit: 0 }),
      setSelectedMathGrade: (grade) => set({ selectedMathGrade: grade }),
      setSelectedUnit: (unit) => set({ selectedUnit: Math.max(0, unit) }),
      setQuestionPreference: (pref) => set({ questionPreference: pref }),
      setSelectedArena: (arena) => set({ selectedArena: arena }),
      toggleMute: () =>
        set((s) => {
          const next = !s.muted;
          soundEngine.muted = next;
          return { muted: next };
        }),

      equipCharacter: (charId) => {
        const state = get();
        if (!state.ownedCharacters.includes(charId)) return;
        set({ equippedCharacterId: charId });
        scheduleCloudSync(get);
      },

      setPvpQuestionCount: (count) => set({ pvpQuestionCount: count }),

      unlockCharacter: (charId) => {
        const state = get();
        if (state.ownedCharacters.includes(charId)) return true;
        const charDef = getCharacterById(charId);
        if (state.spiritStones < charDef.unlockCost) return false;
        set({
          spiritStones: state.spiritStones - charDef.unlockCost,
          ownedCharacters: [...state.ownedCharacters, charId],
          ownedSkins: Array.from(new Set([...state.ownedSkins, charDef.defaultSkinId])),
          equippedCharacterId: charId,
        });
        scheduleCloudSync(get);
        return true;
      },

      equipSkin: (charId, skinId) => {
        const norm = normalizeSkinId(skinId);
        const state = get();
        if (!state.ownedSkins.includes(norm)) return;
        set({
          equippedSkins: {
            ...state.equippedSkins,
            [charId]: norm,
          },
        });
        scheduleCloudSync(get);
      },

      unlockSkin: (skinId) => {
        const norm = normalizeSkinId(skinId);
        const state = get();
        if (state.ownedSkins.includes(norm)) return true;
        const skin = getSkinById(norm);
        if (state.spiritStones < skin.price) return false;
        set({
          spiritStones: state.spiritStones - skin.price,
          ownedSkins: [...state.ownedSkins, norm],
          equippedSkins: {
            ...state.equippedSkins,
            [skin.characterId]: norm,
          },
        });
        scheduleCloudSync(get);
        return true;
      },

      equipWeapon: (weaponId) => {
        if (weaponId === null) {
          set({ equippedWeaponId: null });
          scheduleCloudSync(get);
          return;
        }
        const state = get();
        if (!state.ownedWeapons.includes(weaponId)) return;
        set({ equippedWeaponId: weaponId });
        scheduleCloudSync(get);
      },

      unlockWeapon: (weaponId) => {
        const state = get();
        if (state.ownedWeapons.includes(weaponId)) return true;
        const wp = getSpiritWeaponById(weaponId);
        if (!wp) return false;
        if (state.spiritStones < wp.price) return false;
        set({
          spiritStones: state.spiritStones - wp.price,
          ownedWeapons: [...state.ownedWeapons, wp.id],
          equippedWeaponId: wp.id,
        });
        scheduleCloudSync(get);
        return true;
      },

      equipArtifact: (artifactId) => {
        if (artifactId === null) {
          set({ equippedArtifactId: null });
          scheduleCloudSync(get);
          return;
        }
        const state = get();
        if (!state.ownedArtifacts.includes(artifactId)) return;
        set({ equippedArtifactId: artifactId });
        scheduleCloudSync(get);
      },

      unlockArtifact: (artifactId) => {
        const state = get();
        if (state.ownedArtifacts.includes(artifactId)) return true;
        const art = getArtifactById(artifactId);
        if (!art) return false;
        if (state.spiritStones < art.price) return false;
        set({
          spiritStones: state.spiritStones - art.price,
          ownedArtifacts: [...state.ownedArtifacts, art.id],
          equippedArtifactId: art.id,
        });
        scheduleCloudSync(get);
        return true;
      },

      unlockDomain: (domainId) => {
        const state = get();
        const norm = normalizeDomainId(domainId);
        if (state.ownedDomains.includes(norm)) return true;
        const domain = getDomainById(norm);
        if (!domain) return false;
        if (!canPurchaseDomain(domain)) return false;
        if (state.spiritStones < domain.price) return false;
        set({
          spiritStones: state.spiritStones - domain.price,
          ownedDomains: Array.from(new Set([...state.ownedDomains, domain.id])),
          equippedDomainId: domain.id,
        });
        scheduleCloudSync(get);
        return true;
      },

      equipDomain: (domainId) => {
        if (domainId === null) {
          set({ equippedDomainId: null });
          scheduleCloudSync(get);
          return;
        }
        const state = get();
        const norm = normalizeDomainId(domainId);
        if (!state.ownedDomains.includes(norm)) return;
        set({ equippedDomainId: norm });
        scheduleCloudSync(get);
      },

      equipPet: (petId) => {
        if (petId === null) {
          set({ equippedPetId: null });
          scheduleCloudSync(get);
          return;
        }
        const state = get();
        if (!state.ownedPets.includes(petId)) return;
        set({ equippedPetId: petId });
        scheduleCloudSync(get);
      },

      unlockPet: (petId) => {
        const state = get();
        if (state.ownedPets.includes(petId)) return true;
        const pet = getPetById(petId);
        if (!pet) return false;
        if (state.spiritStones < pet.price) return false;
        set({
          spiritStones: state.spiritStones - pet.price,
          ownedPets: [...state.ownedPets, petId],
          equippedPetId: petId,
        });
        scheduleCloudSync(get);
        return true;
      },

      addDevTestStones: (amount) => {
        if (!import.meta.env.DEV) return;
        set((s) => ({ spiritStones: s.spiritStones + amount }));
      },

      devSetRealmIndex: (index) => {
        if (!import.meta.env.DEV) return;
        const clamped = Math.max(0, Math.min(REALM_STAGES.length - 1, Math.round(index)));
        set({ realmIndex: clamped });
      },

      devUnlockAllStages: () => {
        if (!import.meta.env.DEV) return;
        set((s) => {
          const baseEn = s.englishCampaign ?? createDefaultCampaign();
          const baseMath = s.mathCampaign ?? createDefaultMathCampaign();
          return {
            englishCampaign: {
              primary: { ...baseEn.primary, unlockedUnit: 35 },
              middle: { ...baseEn.middle, unlockedUnit: 63 },
              high: { ...baseEn.high, unlockedUnit: 130 },
            },
            mathCampaign: {
              math_low: { ...baseMath.math_low, unlockedStage: 10 },
              math_mid: { ...baseMath.math_mid, unlockedStage: 10 },
              math_high: { ...baseMath.math_high, unlockedStage: 10 },
            },
          };
        });
      },

      devSetMathStage: (gradeId, stage) => {
        if (!import.meta.env.DEV) return;
        const clamped = Math.max(1, Math.min(20, Math.round(stage)));
        set((s) => {
          const baseMath = s.mathCampaign ?? createDefaultMathCampaign();
          const cur = baseMath[gradeId] ?? { unlockedStage: 1, clearedStages: [] };
          return {
            mathCampaign: {
              ...baseMath,
              [gradeId]: {
                ...cur,
                unlockedStage: clamped,
              },
            },
          };
        });
      },

      devGrantTribulationChances: (_count) => {
        if (!import.meta.env.DEV) return;
        set((s) => {
          const subj = s.selectedSubject;
          const frontier =
            subj === 'math'
              ? getMathUnlockedGlobalStage(s.mathCampaign)
              : getEnglishUnlockedGlobalStage(s.englishCampaign);
          const baseTrib = normalizeTribulationBySubject(s.tribulationBySubject);
          return {
            pendingTribulations: 1,
            tribulationCooldownUntil: null,
            tribulationFailCount: 0,
            tribulationBySubject: {
              ...baseTrib,
              [subj]: {
                ...baseTrib[subj],
                pendingStage: frontier,
                failCount: 0,
                cooldownUntil: null,
              },
            },
          };
        });
      },

      devClearTribulationCooldown: () => {
        if (!import.meta.env.DEV) return;
        set((s) => {
          const baseTrib = normalizeTribulationBySubject(s.tribulationBySubject);
          return {
            tribulationCooldownUntil: null,
            tribulationFailCount: 0,
            tribulationBySubject: {
              english: { ...baseTrib.english, cooldownUntil: null, failCount: 0 },
              math: { ...baseTrib.math, cooldownUntil: null, failCount: 0 },
            },
          };
        });
      },

      devSeedWrongWords: () => {
        if (!import.meta.env.DEV) return;
        const samples: VocabWord[] = [
          { id: 'dev_w1', word: 'celestial', phonetic: '/səˈlestʃəl/', pos: 'adj.', meaning: '天上的；仙界的', book: 'high', unit: 1 },
          { id: 'dev_w2', word: 'serene', phonetic: '/səˈriːn/', pos: 'adj.', meaning: '宁静的；安详的', book: 'high', unit: 1 },
          { id: 'dev_w3', word: 'luminous', phonetic: '/ˈluːmɪnəs/', pos: 'adj.', meaning: '发光的；明亮的', book: 'middle', unit: 1 },
          { id: 'dev_w4', word: 'harmony', phonetic: '/ˈhɑːrməni/', pos: 'n.', meaning: '和谐；融洽', book: 'middle', unit: 1 },
          { id: 'dev_w5', word: 'phoenix', phonetic: '/ˈfiːnɪks/', pos: 'n.', meaning: '凤凰；不死鸟', book: 'primary', unit: 1 },
        ];
        set((s) => {
          const nextWrong = { ...s.wrongWords };
          const curQueue = [...(s.tribulationWrongQueue ?? [])];
          const now = Date.now();
          for (const w of samples) {
            if (!nextWrong[w.id]) {
              nextWrong[w.id] = {
                word: w,
                wrongCount: 1,
                streakCorrect: 0,
                lastWrongAt: now,
                lastWrongAnswer: '（本地测试注入错题）',
              };
            }
            if (!curQueue.some((item) => item.id === w.id)) {
              curQueue.push(w);
            }
          }
          return {
            wrongWords: nextWrong,
            tribulationWrongQueue: curQueue,
          };
        });
      },

      devResetProgress: () => {
        if (!import.meta.env.DEV) return;
        set({
          realmIndex: 0,
          exp: 0,
          englishCampaign: createDefaultCampaign(),
          retreatProgress: createDefaultRetreatProgress(),
          mathCampaign: createDefaultMathCampaign(),
          tribulationBySubject: createDefaultTribulationBySubject(),
          pendingTribulations: 0,
          tribulationFailCount: 0,
          tribulationCooldownUntil: null,
          tribulationWrongQueue: [],
          guestTrialStartedAt: null,
        });
      },

      devResetGuestLimit: () => {
        if (!import.meta.env.DEV) return;
        set({ guestTrialStartedAt: null });
      },

      setGuestTrialMinutes: (minutes) => {
        const safe = Math.max(0, Math.min(1440, Math.floor(Number(minutes) || 0)));
        set({ guestTrialMinutes: safe });
      },

      fetchAppConfig: async () => {
        try {
          const cfg = await apiClient.getPublicConfig();
          if (typeof cfg.guestTrialMinutes === 'number' && Number.isFinite(cfg.guestTrialMinutes)) {
            set({
              guestTrialMinutes: Math.max(0, Math.min(1440, Math.floor(cfg.guestTrialMinutes))),
            });
          }
        } catch {
          // Offline / dev fallback keeps current value
        }
      },

      ensureGuestTrialStarted: () => {
        const s = get();
        if (s.authToken && s.authUser) return;
        if (!s.guestTrialStartedAt) {
          set({ guestTrialStartedAt: Date.now() });
        }
      },

      getGuestRemainingMs: (now = Date.now()) => {
        const s = get();
        if (s.authToken && s.authUser) return Number.POSITIVE_INFINITY;
        const limitMinutes = Math.max(0, Math.floor(s.guestTrialMinutes ?? DEFAULT_GUEST_TRIAL_MINUTES));
        if (limitMinutes <= 0) return 0;
        const totalMs = limitMinutes * 60 * 1000;
        if (!s.guestTrialStartedAt) return totalMs;
        return Math.max(0, s.guestTrialStartedAt + totalMs - now);
      },

      isGuestLocked: (now = Date.now()) => {
        const s = get();
        if (s.authToken && s.authUser) return false;
        const limitMinutes = Math.max(0, Math.floor(s.guestTrialMinutes ?? DEFAULT_GUEST_TRIAL_MINUTES));
        if (limitMinutes <= 0) return true;
        if (!s.guestTrialStartedAt) return false;
        return now >= s.guestTrialStartedAt + limitMinutes * 60 * 1000;
      },

      recordWrongWord: (word, wrongAnswer) => {
        set((s) => {
          const existing = s.wrongWords[word.id];
          const prevMastered = s.masteredWrongWords?.[word.id];
          const nextMastered = { ...(s.masteredWrongWords ?? {}) };
          if (prevMastered) {
            delete nextMastered[word.id];
          }
          const curQueue = s.tribulationWrongQueue ?? [];
          const nextQueue = curQueue.some((w) => w.id === word.id)
            ? curQueue
            : [...curQueue, word];
          return {
            wrongWords: {
              ...s.wrongWords,
              [word.id]: {
                word,
                wrongCount: (existing?.wrongCount ?? prevMastered?.wrongCount ?? 0) + 1,
                streakCorrect: 0,
                lastWrongAt: Date.now(),
                lastWrongAnswer: wrongAnswer ?? existing?.lastWrongAnswer,
              },
            },
            masteredWrongWords: nextMastered,
            tribulationWrongQueue: nextQueue,
          };
        });
        scheduleCloudSync(get);
      },

      recordWordCorrect: (wordId) => {
        const state = get();
        const rec = state.wrongWords[wordId];
        if (!rec) return false;
        const nextStreak = rec.streakCorrect + 1;
        if (nextStreak >= WRONG_WORD_MASTER_STREAK) {
          const copy = { ...state.wrongWords };
          delete copy[wordId];
          const nextQueue = (state.tribulationWrongQueue ?? []).filter((w) => w.id !== wordId);
          set({
            wrongWords: copy,
            masteredWrongWords: {
              ...(state.masteredWrongWords ?? {}),
              [wordId]: {
                ...rec,
                streakCorrect: WRONG_WORD_MASTER_STREAK,
                masteredAt: Date.now(),
              },
            },
            tribulationWrongQueue: nextQueue,
          });
          scheduleCloudSync(get);
          return true;
        }
        set({
          wrongWords: {
            ...state.wrongWords,
            [wordId]: { ...rec, streakCorrect: nextStreak },
          },
        });
        scheduleCloudSync(get);
        return false;
      },

      recordDemonTrialCorrect: (wordId) => {
        return get().recordWordCorrect(wordId);
      },

      removeWrongWord: (wordId) => {
        set((s) => {
          const copy = { ...s.wrongWords };
          const rec = copy[wordId];
          delete copy[wordId];
          const nextQueue = (s.tribulationWrongQueue ?? []).filter((w) => w.id !== wordId);
          return {
            wrongWords: copy,
            masteredWrongWords: rec
              ? {
                  ...(s.masteredWrongWords ?? {}),
                  [wordId]: { ...rec, streakCorrect: WRONG_WORD_MASTER_STREAK, masteredAt: Date.now() },
                }
              : (s.masteredWrongWords ?? {}),
            tribulationWrongQueue: nextQueue,
          };
        });
        scheduleCloudSync(get);
      },

      removeMasteredWrongWord: (wordId) => {
        set((s) => {
          const copy = { ...(s.masteredWrongWords ?? {}) };
          delete copy[wordId];
          return { masteredWrongWords: copy };
        });
        scheduleCloudSync(get);
      },

      recordLocalPvpResult: (subjectId, winner) => {
        set((s) => {
          const base = normalizeLocalPvpStats(s.localPvpStats);
          const cur = base[subjectId];
          return {
            localPvpStats: {
              ...base,
              [subjectId]: {
                matches: cur.matches + 1,
                p1Wins: cur.p1Wins + (winner === 'p1' ? 1 : 0),
                p2Wins: cur.p2Wins + (winner === 'p2' ? 1 : 0),
              },
            },
          };
        });
        scheduleCloudSync(get);
      },

      saveCampaignCheckpoint: (bookId, unit, cp) => {
        set((s) => {
          const base = s.englishCampaign ?? createDefaultCampaign();
          const bookProg = base[bookId] ?? { unlockedUnit: 1, clearedUnits: [], checkpoints: {} };
          return {
            englishCampaign: {
              ...base,
              [bookId]: {
                ...bookProg,
                checkpoints: {
                  ...bookProg.checkpoints,
                  [unit]: cp,
                },
              },
            },
          };
        });
        scheduleCloudSync(get);
      },

      clearCampaignUnit: (bookId, unit, _maxUnits) => {
        const globalStage = bookUnitToGlobalStage(bookId, unit);
        let nextUnlocked = unit;
        let isFirstClear = false;
        set((s) => {
          const base = s.englishCampaign ?? createDefaultCampaign();
          const bookProg = base[bookId] ?? { unlockedUnit: 0, clearedUnits: [], checkpoints: {} };
          const nextCheckpoints = { ...bookProg.checkpoints };
          delete nextCheckpoints[unit];
          isFirstClear = !bookProg.clearedUnits.includes(unit);
          const clearedUnits = isFirstClear
            ? [...bookProg.clearedUnits, unit].sort((a, b) => a - b)
            : bookProg.clearedUnits;
          // Strict linear progression: first-clearing the frontier stage unlocks Tribulation FIRST,
          // and passing Tribulation formally unlocks the next stage (globalStage + 1)!
          nextUnlocked = bookProg.unlockedUnit;

          const baseTrib = normalizeTribulationBySubject(s.tribulationBySubject);
          const curEngTrib = baseTrib.english;
          const totalEnStages = getEnglishTotalStages();
          const shouldOpenTrib = isFirstClear && globalStage <= totalEnStages;
          const nextEngTrib: SubjectTribulationState = shouldOpenTrib
            ? { ...curEngTrib, pendingStage: globalStage }
            : curEngTrib;

          const totalClearedAfter =
            (bookId === 'primary' ? clearedUnits.length : (base.primary?.clearedUnits?.length ?? 0)) +
            (bookId === 'middle' ? clearedUnits.length : (base.middle?.clearedUnits?.length ?? 0)) +
            (bookId === 'high' ? clearedUnits.length : (base.high?.clearedUnits?.length ?? 0));
          const milestoneTicket = isFirstClear && totalClearedAfter > 0 && totalClearedAfter % 5 === 0 ? 1 : 0;
          return {
            englishCampaign: {
              ...base,
              [bookId]: {
                unlockedUnit: nextUnlocked,
                clearedUnits,
                checkpoints: nextCheckpoints,
              },
            },
            tribulationBySubject: {
              ...baseTrib,
              english: nextEngTrib,
            },
            pendingTribulations: nextEngTrib.pendingStage !== null || baseTrib.math.pendingStage !== null ? 1 : 0,
            gachaTickets: (s.gachaTickets ?? 0) + milestoneTicket,
          };
        });
        scheduleCloudSync(get);
        return { nextUnlocked, isFirstClear, globalStage };
      },

      clearMathStage: (gradeId, stage, _maxStages) => {
        const globalStage = gradeStageToGlobalMath(gradeId, stage);
        let nextUnlocked = stage;
        let isFirstClear = false;
        set((s) => {
          const base = s.mathCampaign ?? createDefaultMathCampaign();
          const prog = base[gradeId] ?? { unlockedStage: 0, clearedStages: [] };
          isFirstClear = !prog.clearedStages.includes(stage);
          const clearedStages = isFirstClear
            ? [...prog.clearedStages, stage].sort((a, b) => a - b)
            : prog.clearedStages;
          // Strict linear progression: first clear requires passing Math Tribulation to unlock next stage!
          nextUnlocked = prog.unlockedStage;

          const baseTrib = normalizeTribulationBySubject(s.tribulationBySubject);
          const curMathTrib = baseTrib.math;
          const shouldOpenTrib = isFirstClear && globalStage <= MATH_TOTAL_STAGES;
          const nextMathTrib: SubjectTribulationState = shouldOpenTrib
            ? { ...curMathTrib, pendingStage: globalStage }
            : curMathTrib;

          const totalClearedAfter =
            (gradeId === 'math_low' ? clearedStages.length : (base.math_low?.clearedStages?.length ?? 0)) +
            (gradeId === 'math_mid' ? clearedStages.length : (base.math_mid?.clearedStages?.length ?? 0)) +
            (gradeId === 'math_high' ? clearedStages.length : (base.math_high?.clearedStages?.length ?? 0));
          const milestoneTicket = isFirstClear && totalClearedAfter > 0 && totalClearedAfter % 5 === 0 ? 1 : 0;

          return {
            mathCampaign: {
              ...base,
              [gradeId]: {
                unlockedStage: nextUnlocked,
                clearedStages,
                checkpoint: null,
              },
            },
            tribulationBySubject: {
              ...baseTrib,
              math: nextMathTrib,
            },
            pendingTribulations: nextMathTrib.pendingStage !== null || baseTrib.english.pendingStage !== null ? 1 : 0,
            gachaTickets: (s.gachaTickets ?? 0) + milestoneTicket,
          };
        });
        scheduleCloudSync(get);
        return { nextUnlocked, isFirstClear, globalStage };
      },

      saveMathCheckpoint: (gradeId, cp) => {
        set((s) => {
          const base = s.mathCampaign ?? createDefaultMathCampaign();
          const prog = base[gradeId] ?? { unlockedStage: 1, clearedStages: [] };
          return {
            mathCampaign: {
              ...base,
              [gradeId]: {
                ...prog,
                checkpoint: cp,
              },
            },
          };
        });
        scheduleCloudSync(get);
      },

      resetMathCheckpoint: (gradeId) => {
        set((s) => {
          const base = s.mathCampaign ?? createDefaultMathCampaign();
          const prog = base[gradeId] ?? { unlockedStage: 1, clearedStages: [] };
          return {
            mathCampaign: {
              ...base,
              [gradeId]: {
                ...prog,
                checkpoint: null,
              },
            },
          };
        });
        scheduleCloudSync(get);
      },

      resetCampaignCheckpoint: (bookId, unit) => {
        set((s) => {
          const base = s.englishCampaign ?? createDefaultCampaign();
          const bookProg = base[bookId] ?? { unlockedUnit: 1, clearedUnits: [], checkpoints: {} };
          const nextCheckpoints = { ...bookProg.checkpoints };
          delete nextCheckpoints[unit];
          return {
            englishCampaign: {
              ...base,
              [bookId]: {
                ...bookProg,
                checkpoints: nextCheckpoints,
              },
            },
          };
        });
        scheduleCloudSync(get);
      },

      saveRetreatCheckpoint: (bookId, scope, unit, cp) => {
        set((s) => {
          const base = normalizeRetreatProgress(s.retreatProgress);
          const curBook = base[bookId];
          const curScope = curBook[scope];
          return {
            retreatProgress: {
              ...base,
              [bookId]: {
                ...curBook,
                [scope]: {
                  ...curScope,
                  checkpoints: {
                    ...curScope.checkpoints,
                    [unit]: cp,
                  },
                },
              },
            },
          };
        });
        scheduleCloudSync(get);
      },

      resetRetreatCheckpoint: (bookId, scope, unit) => {
        set((s) => {
          const base = normalizeRetreatProgress(s.retreatProgress);
          const curBook = base[bookId];
          const curScope = curBook[scope];
          const nextCps = { ...curScope.checkpoints };
          delete nextCps[unit];
          return {
            retreatProgress: {
              ...base,
              [bookId]: {
                ...curBook,
                [scope]: {
                  ...curScope,
                  checkpoints: nextCps,
                },
              },
            },
          };
        });
        scheduleCloudSync(get);
      },

      clearRetreatUnit: (bookId, scope, unit, maxUnits, accuracy) => {
        const passed = accuracy >= RETREAT_PASS_ACCURACY;
        const meta = getRetreatBookMeta(bookId);
        let nextUnlocked = unit;
        let isFirstClear = false;
        let stonesAwarded = 0;
        let ticketsAwarded = 0;
        let unlockedMedalNow: UnlockedRetreatMedalNotice | null = null;

        set((s) => {
          const base = normalizeRetreatProgress(s.retreatProgress);
          const curBook = base[bookId];
          const curScope = curBook[scope];
          const nextCps = { ...curScope.checkpoints };
          delete nextCps[unit];

          if (!passed) {
            return {
              retreatProgress: {
                ...base,
                [bookId]: {
                  ...curBook,
                  [scope]: {
                    ...curScope,
                    checkpoints: nextCps,
                  },
                },
              },
            };
          }

          isFirstClear = !curScope.clearedUnits.includes(unit);
          const nextCleared = isFirstClear
            ? [...curScope.clearedUnits, unit].sort((a, b) => a - b)
            : curScope.clearedUnits;
          nextUnlocked = Math.min(maxUnits, Math.max(curScope.unlockedUnit, unit + 1));

          // Generous retreat spirit stone reward (does NOT advance mainline realmIndex or pendingTribulations!)
          stonesAwarded = isFirstClear
            ? meta.unitClearStones + (accuracy >= 95 ? 30 : 0)
            : 30;

          // Cumulative retreat first-clears milestone: +1 gacha ticket every 5 cleared retreat units
          let totalRetreatCleared = 0;
          for (const rb of RETREAT_BOOK_IDS) {
            for (const sc of ['full', 'delta'] as const) {
              if (rb === bookId && sc === scope) {
                totalRetreatCleared += nextCleared.length;
              } else {
                totalRetreatCleared += base[rb][sc].clearedUnits.length;
              }
            }
          }
          if (isFirstClear && totalRetreatCleared > 0 && totalRetreatCleared % 5 === 0) {
            ticketsAwarded += 1;
          }

          let nextMedalUnlockedAt = curBook.medalUnlockedAt ?? null;
          if (nextCleared.length >= maxUnits && !nextMedalUnlockedAt) {
            nextMedalUnlockedAt = Date.now();
            stonesAwarded += meta.completionStones;
            ticketsAwarded += meta.completionTickets;
            unlockedMedalNow = {
              bookId,
              title: meta.medalTitle,
              badgeName: meta.medalName,
              examLabel: meta.examLabel,
              bonusStones: meta.completionStones,
              bonusTickets: meta.completionTickets,
            };
          }

          return {
            retreatProgress: {
              ...base,
              [bookId]: {
                ...curBook,
                [scope]: {
                  unlockedUnit: nextUnlocked,
                  clearedUnits: nextCleared,
                  checkpoints: nextCps,
                },
                medalUnlockedAt: nextMedalUnlockedAt,
              },
            },
            spiritStones: s.spiritStones + stonesAwarded,
            gachaTickets: (s.gachaTickets ?? 0) + ticketsAwarded,
          };
        });

        scheduleCloudSync(get);
        return {
          passed,
          nextUnlocked,
          isFirstClear,
          stonesAwarded,
          ticketsAwarded,
          unlockedMedalNow,
        };
      },

      getTribulationCooldownRemainingMs: (subjectId) => {
        const s = get();
        const subj = subjectId ?? s.selectedSubject;
        const trib = normalizeTribulationBySubject(
          s.tribulationBySubject,
          s.pendingTribulations,
          s.tribulationFailCount,
          s.tribulationCooldownUntil,
          getEnglishClearedCount(s.englishCampaign)
        )[subj];
        if (!trib.cooldownUntil) return 0;
        return Math.max(0, trib.cooldownUntil - Date.now());
      },

      canAttemptTribulation: (subjectId) => {
        const s = get();
        const subj = subjectId ?? s.selectedSubject;
        const trib = normalizeTribulationBySubject(
          s.tribulationBySubject,
          s.pendingTribulations,
          s.tribulationFailCount,
          s.tribulationCooldownUntil,
          getEnglishClearedCount(s.englishCampaign)
        )[subj];
        if (trib.pendingStage === null) return false;
        if (trib.cooldownUntil && Date.now() < trib.cooldownUntil) return false;
        return true;
      },

      applyMatchRewards: ({ won, stonesGained, maxCombo, isTribulation, subjectId }) => {
        const s = get();
        const subj: SubjectId = subjectId ?? s.selectedSubject;
        // Winning awards ONLY Spirit Stones (NO EXP grinding); defeat awards 0 stones!
        const awardedStones = won ? Math.max(0, stonesGained) : 0;
        let nextRealmIndex = s.realmIndex;
        let nextStones = s.spiritStones + awardedStones;
        let nextTickets = s.gachaTickets ?? 0;
        let nextWrongQueue = s.tribulationWrongQueue ?? [];
        let nextEnglishCampaign = s.englishCampaign ?? createDefaultCampaign();
        let nextMathCampaign = s.mathCampaign ?? createDefaultMathCampaign();

        const baseTrib = normalizeTribulationBySubject(
          s.tribulationBySubject,
          s.pendingTribulations,
          s.tribulationFailCount,
          s.tribulationCooldownUntil,
          getEnglishClearedCount(s.englishCampaign)
        );
        const curTrib = { ...baseTrib[subj] };

        // Clear any expired cooldown before evaluating
        if (curTrib.cooldownUntil && Date.now() >= curTrib.cooldownUntil) {
          curTrib.cooldownUntil = null;
          curTrib.failCount = 0;
        }

        let brokeThroughTo: string | undefined;
        let unlockedGlobalStage: number | undefined;
        let clearedGlobalStage: number | undefined;
        let bonusTickets = 0;

        if (isTribulation) {
          if (won) {
            const totalLimit = subj === 'math' ? MATH_TOTAL_STAGES : getEnglishTotalStages();
            const currentFrontier =
              subj === 'math'
                ? getMathUnlockedGlobalStage(nextMathCampaign)
                : getEnglishUnlockedGlobalStage(nextEnglishCampaign);
            const justCleared = curTrib.pendingStage ?? currentFrontier;
            clearedGlobalStage = justCleared;
            const nextGlobal = Math.min(totalLimit, justCleared + 1);
            unlockedGlobalStage = nextGlobal;

            // Unlock the next sequential global stage (seamlessly crossing Primary->Middle->High or Math Low->Mid->High!)
            if (subj === 'english') {
              const target = globalStageToBookUnit(nextGlobal);
              const existingBook = nextEnglishCampaign[target.bookId] ?? {
                unlockedUnit: 0,
                clearedUnits: [],
                checkpoints: {},
              };
              nextEnglishCampaign = {
                ...nextEnglishCampaign,
                [target.bookId]: {
                  ...existingBook,
                  unlockedUnit: Math.max(existingBook.unlockedUnit, target.localUnit),
                },
              };
              brokeThroughTo = `英语 · 第 ${nextGlobal} 关`;
            } else {
              const target = globalMathToGradeStage(nextGlobal);
              const existingGrade = nextMathCampaign[target.gradeId] ?? {
                unlockedStage: 0,
                clearedStages: [],
              };
              nextMathCampaign = {
                ...nextMathCampaign,
                [target.gradeId]: {
                  ...existingGrade,
                  unlockedStage: Math.max(existingGrade.unlockedStage, target.localStage),
                },
              };
              brokeThroughTo = `小学数学 · 第 ${nextGlobal} 关`;
            }

            // Keep legacy realmIndex advancing gently for server compatibility
            nextRealmIndex = Math.min(REALM_STAGES.length - 1, nextRealmIndex + 1);
            curTrib.pendingStage = null;
            curTrib.failCount = 0;
            curTrib.cooldownUntil = null;
            curTrib.clearedCount += 1;

            // Only clear THIS subject's items from tribulationWrongQueue
            nextWrongQueue = nextWrongQueue.filter((w) =>
              subj === 'math' ? !w.id.startsWith('math_') : w.id.startsWith('math_')
            );
            nextStones += 120;

            // Grant +2 gacha tickets on major tier crossing or every 5 tribulations cleared
            const crossedTier =
              (subj === 'english' && (justCleared === 35 || justCleared === 98 || justCleared === totalLimit)) ||
              (subj === 'math' && (justCleared === 10 || justCleared === 20 || justCleared === totalLimit));
            if (crossedTier || (curTrib.clearedCount > 0 && curTrib.clearedCount % 5 === 0)) {
              bonusTickets = 2;
              nextTickets += bonusTickets;
            }
          } else {
            curTrib.failCount += 1;
            if (curTrib.failCount >= TRIBULATION_MAX_FAILS) {
              curTrib.failCount = TRIBULATION_MAX_FAILS;
              curTrib.cooldownUntil = Date.now() + TRIBULATION_COOLDOWN_MS;
            }
          }
        }

        const nextTribMap = {
          ...baseTrib,
          [subj]: curTrib,
        };

        // Update per-subject battle stats
        const baseSubjStats = normalizeSubjectStats(
          s.subjectStats,
          s.totalWins,
          s.totalMatches,
          s.bestCombo
        );
        const curSubjStat = baseSubjStats[subj];
        const nextSubjStats: Record<SubjectId, SubjectBattleStats> = {
          ...baseSubjStats,
          [subj]: {
            wins: curSubjStat.wins + (won ? 1 : 0),
            matches: curSubjStat.matches + 1,
            bestCombo: Math.max(curSubjStat.bestCombo, maxCombo),
          },
        };

        set({
          realmIndex: nextRealmIndex,
          exp: 0,
          spiritStones: nextStones,
          gachaTickets: nextTickets,
          englishCampaign: nextEnglishCampaign,
          mathCampaign: nextMathCampaign,
          tribulationBySubject: nextTribMap,
          pendingTribulations:
            nextTribMap.english.pendingStage !== null || nextTribMap.math.pendingStage !== null
              ? 1
              : 0,
          tribulationFailCount: curTrib.failCount,
          tribulationCooldownUntil: curTrib.cooldownUntil,
          tribulationWrongQueue: nextWrongQueue,
          subjectStats: nextSubjStats,
          totalMatches: s.totalMatches + 1,
          totalWins: s.totalWins + (won ? 1 : 0),
          bestCombo: Math.max(s.bestCombo, maxCombo),
        });

        scheduleCloudSync(get);
        return {
          brokeThroughTo,
          failCountAfter: curTrib.failCount,
          cooldownUntil: curTrib.cooldownUntil,
          unlockedGlobalStage,
          clearedGlobalStage,
          bonusTickets,
        };
      },

      exportCloudProfile: () => {
        const s = get();
        return {
          playerName: s.playerName,
          realmIndex: s.realmIndex,
          exp: 0,
          spiritStones: s.spiritStones,
          gachaTickets: s.gachaTickets,
          gachaPity10: s.gachaPity10,
          gachaPity50: s.gachaPity50,
          gachaTotalDraws: s.gachaTotalDraws,
          totalWins: s.totalWins,
          totalMatches: s.totalMatches,
          bestCombo: s.bestCombo,
          ownedCharacters: s.ownedCharacters,
          ownedSkins: s.ownedSkins,
          equippedCharacterId: s.equippedCharacterId,
          equippedSkins: s.equippedSkins,
          ownedWeapons: s.ownedWeapons,
          equippedWeaponId: s.equippedWeaponId,
          ownedArtifacts: s.ownedArtifacts,
          equippedArtifactId: s.equippedArtifactId,
          ownedPets: s.ownedPets,
          equippedPetId: s.equippedPetId,
          ownedDomains: s.ownedDomains,
          equippedDomainId: s.equippedDomainId,
          wrongWords: s.wrongWords,
          masteredWrongWords: s.masteredWrongWords,
          englishCampaign: s.englishCampaign,
          retreatProgress: s.retreatProgress,
          mathCampaign: s.mathCampaign,
          subjectStats: s.subjectStats,
          localPvpStats: s.localPvpStats,
          tribulationBySubject: s.tribulationBySubject,
          pendingTribulations: s.pendingTribulations,
          tribulationFailCount: s.tribulationFailCount,
          tribulationCooldownUntil: s.tribulationCooldownUntil,
          tribulationWrongQueue: s.tribulationWrongQueue,
        };
      },

      setAuthSession: (token, user, profile) => {
        set((s) => {
          const normalizedOwned = profile?.ownedSkins?.length
            ? Array.from(new Set([...DEFAULT_OWNED_SKINS, ...profile.ownedSkins.map(normalizeSkinId)]))
            : s.ownedSkins;
          const mergedEquippedSkins: Record<string, string> = {
            ...DEFAULT_EQUIPPED_SKINS,
            ...s.equippedSkins,
          };
          if (profile?.equippedSkins) {
            for (const [k, v] of Object.entries(profile.equippedSkins)) {
              mergedEquippedSkins[k] = normalizeSkinId(v);
            }
          }
          return {
            authToken: token,
            authUser: user,
            ...(profile
              ? {
                  playerName: profile.playerName || s.playerName,
                  realmIndex: Math.min(REALM_STAGES.length - 1, profile.realmIndex ?? s.realmIndex),
                  exp: 0,
                  spiritStones: profile.spiritStones ?? s.spiritStones,
                  gachaTickets: profile.gachaTickets ?? s.gachaTickets,
                  gachaPity10: profile.gachaPity10 ?? s.gachaPity10,
                  gachaPity50: profile.gachaPity50 ?? s.gachaPity50,
                  gachaTotalDraws: profile.gachaTotalDraws ?? s.gachaTotalDraws,
                  totalWins: profile.totalWins ?? s.totalWins,
                  totalMatches: profile.totalMatches ?? s.totalMatches,
                  bestCombo: profile.bestCombo ?? s.bestCombo,
                  ownedCharacters: profile.ownedCharacters?.length
                    ? profile.ownedCharacters
                    : s.ownedCharacters,
                  ownedSkins: normalizedOwned,
                  equippedCharacterId: profile.equippedCharacterId || s.equippedCharacterId,
                  equippedSkins: mergedEquippedSkins,
                  ownedWeapons: profile.ownedWeapons ?? s.ownedWeapons,
                  equippedWeaponId:
                    profile.equippedWeaponId !== undefined
                      ? profile.equippedWeaponId
                      : s.equippedWeaponId,
                  ownedArtifacts: profile.ownedArtifacts ?? s.ownedArtifacts,
                  equippedArtifactId:
                    profile.equippedArtifactId !== undefined
                      ? profile.equippedArtifactId
                      : s.equippedArtifactId,
                  ownedPets: profile.ownedPets ?? s.ownedPets,
                  equippedPetId:
                    profile.equippedPetId !== undefined ? profile.equippedPetId : s.equippedPetId,
                  ownedDomains: profile.ownedDomains ?? s.ownedDomains,
                  equippedDomainId:
                    profile.equippedDomainId !== undefined
                      ? profile.equippedDomainId
                      : s.equippedDomainId,
                  wrongWords: profile.wrongWords || s.wrongWords,
                  masteredWrongWords: profile.masteredWrongWords ?? s.masteredWrongWords ?? {},
                  englishCampaign: profile.englishCampaign
                    ? { ...createDefaultCampaign(), ...profile.englishCampaign }
                    : s.englishCampaign,
                  retreatProgress: profile.retreatProgress
                    ? normalizeRetreatProgress(profile.retreatProgress)
                    : normalizeRetreatProgress(s.retreatProgress),
                  mathCampaign: profile.mathCampaign
                    ? { ...createDefaultMathCampaign(), ...profile.mathCampaign }
                    : s.mathCampaign,
                  subjectStats: normalizeSubjectStats(
                    profile.subjectStats,
                    profile.totalWins ?? s.totalWins,
                    profile.totalMatches ?? s.totalMatches,
                    profile.bestCombo ?? s.bestCombo
                  ),
                  localPvpStats: normalizeLocalPvpStats(profile.localPvpStats ?? s.localPvpStats),
                  tribulationBySubject: normalizeTribulationBySubject(
                    profile.tribulationBySubject,
                    profile.pendingTribulations ?? s.pendingTribulations,
                    profile.tribulationFailCount ?? s.tribulationFailCount,
                    profile.tribulationCooldownUntil ?? s.tribulationCooldownUntil,
                    getEnglishClearedCount(profile.englishCampaign ?? s.englishCampaign)
                  ),
                  pendingTribulations: profile.pendingTribulations ?? s.pendingTribulations,
                  tribulationFailCount: profile.tribulationFailCount ?? s.tribulationFailCount,
                  tribulationCooldownUntil:
                    profile.tribulationCooldownUntil !== undefined
                      ? profile.tribulationCooldownUntil
                      : s.tribulationCooldownUntil,
                  tribulationWrongQueue: profile.tribulationWrongQueue ?? s.tribulationWrongQueue,
                }
              : {}),
          };
        });
      },

      refreshCloudProfile: async () => {
        const token = get().authToken;
        if (!token) return false;
        try {
          const fresh = await apiClient.getProfile(token);
          get().setAuthSession(token, fresh.user, fresh.profile);
          return true;
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            get().logoutAuth();
          }
          return false;
        }
      },

      logoutAuth: () => set({ authToken: null, authUser: null }),

      syncToCloud: () => scheduleCloudSync(get),
    }),
    {
      name: 'funstudy-xianxia-save-v1',
      version: 6,
      migrate: (persisted: unknown, version: number) => {
        const state = (persisted || {}) as Partial<GameState>;
        if (version < 2) {
          if (state.ownedWeapons?.length === 1 && state.ownedWeapons[0] === 'wp_qingfeng') {
            state.ownedWeapons = [];
            state.equippedWeaponId = null;
          }
          if (state.ownedPets?.length === 1 && state.ownedPets[0] === 'pet_fox') {
            state.ownedPets = [];
            state.equippedPetId = null;
          }
          state.purchasePolicyV2 = true;
        }
        if (version < 5) {
          state.realmIndex = 0;
          state.exp = 0;
          state.spiritStones = 120;
          state.totalWins = 0;
          state.totalMatches = 0;
          state.bestCombo = 0;
          state.ownedCharacters = ['lin_qingfeng', 'su_hongxiu'];
          state.ownedSkins = [...DEFAULT_OWNED_SKINS];
          state.equippedCharacterId = 'lin_qingfeng';
          state.equippedSkins = { ...DEFAULT_EQUIPPED_SKINS };
          state.ownedWeapons = [];
          state.equippedWeaponId = null;
          state.ownedPets = [];
          state.equippedPetId = null;
          state.wrongWords = {};
          state.authToken = null;
          state.authUser = null;
        }
        if (version < 6) {
          state.exp = 0;
          if (!state.mathCampaign) state.mathCampaign = createDefaultMathCampaign();
          const ec = state.englishCampaign ?? createDefaultCampaign();
          const totalCleared =
            (ec.primary?.clearedUnits?.length ?? 0) +
            (ec.middle?.clearedUnits?.length ?? 0) +
            (ec.high?.clearedUnits?.length ?? 0);
          const curRealm = Math.min(REALM_STAGES.length - 1, state.realmIndex ?? 0);
          state.realmIndex = curRealm;
          state.pendingTribulations = totalCleared > curRealm ? 1 : 0;
          state.tribulationFailCount = state.tribulationFailCount ?? 0;
          state.tribulationCooldownUntil = state.tribulationCooldownUntil ?? null;
          state.tribulationWrongQueue = state.tribulationWrongQueue ?? [];
        }
        return state as GameState;
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          soundEngine.muted = state.muted;
          state.exp = 0;
          state.realmIndex = Math.max(0, Math.min(REALM_STAGES.length - 1, state.realmIndex || 0));
          state.ownedSkins = Array.from(
            new Set([...DEFAULT_OWNED_SKINS, ...(state.ownedSkins || []).map(normalizeSkinId)])
          );
          CHARACTERS.forEach((c) => {
            const cur = state.equippedSkins[c.id];
            state.equippedSkins[c.id] = cur ? normalizeSkinId(cur) : c.defaultSkinId;
          });
          if (!Array.isArray(state.ownedWeapons)) state.ownedWeapons = [];
          if (!Array.isArray(state.ownedArtifacts)) state.ownedArtifacts = [];
          if (!Array.isArray(state.ownedPets)) state.ownedPets = [];
          if (!Array.isArray(state.ownedDomains)) {
            state.ownedDomains = [];
          } else {
            state.ownedDomains = Array.from(
              new Set(state.ownedDomains.map(normalizeDomainId).filter((id) => Boolean(getDomainById(id))))
            );
          }
          if (state.equippedDomainId) {
            const nd = normalizeDomainId(state.equippedDomainId);
            state.equippedDomainId = state.ownedDomains.includes(nd) ? nd : null;
          }
          if (!Array.isArray(state.tribulationWrongQueue)) state.tribulationWrongQueue = [];
          if (typeof state.pendingTribulations !== 'number') {
            state.pendingTribulations = 0;
          } else {
            state.pendingTribulations = Math.min(1, Math.max(0, state.pendingTribulations));
          }
          if (typeof state.gachaTickets !== 'number' || !Number.isFinite(state.gachaTickets)) {
            state.gachaTickets = 0;
          }
          if (typeof state.gachaPity10 !== 'number') state.gachaPity10 = 0;
          if (typeof state.gachaPity50 !== 'number') state.gachaPity50 = 0;
          if (typeof state.gachaTotalDraws !== 'number') state.gachaTotalDraws = 0;
          if (typeof state.guestTrialMinutes !== 'number' || !Number.isFinite(state.guestTrialMinutes)) {
            state.guestTrialMinutes = DEFAULT_GUEST_TRIAL_MINUTES;
          }
          if (typeof state.guestTrialStartedAt !== 'number') {
            state.guestTrialStartedAt = null;
          }
          if (typeof state.tribulationFailCount !== 'number') state.tribulationFailCount = 0;
          if (state.tribulationCooldownUntil && Date.now() >= state.tribulationCooldownUntil) {
            state.tribulationCooldownUntil = null;
            state.tribulationFailCount = 0;
          }

          const normalizedWeapons: string[] = [];
          const normalizedArtifacts = new Set<string>(
            state.ownedArtifacts.map(normalizeTreasureId).filter((id) => Boolean(getArtifactById(id)))
          );
          for (const rawId of state.ownedWeapons) {
            const nid = normalizeTreasureId(rawId);
            if (getArtifactById(nid)) {
              normalizedArtifacts.add(nid);
            } else if (getSpiritWeaponById(nid) && !normalizedWeapons.includes(nid)) {
              normalizedWeapons.push(nid);
            }
          }
          state.ownedWeapons = normalizedWeapons;
          state.ownedArtifacts = Array.from(normalizedArtifacts);

          if (state.equippedWeaponId) {
            const nid = normalizeTreasureId(state.equippedWeaponId);
            if (getArtifactById(nid)) {
              if (!state.equippedArtifactId && state.ownedArtifacts.includes(nid)) {
                state.equippedArtifactId = nid;
              }
              state.equippedWeaponId = null;
            } else if (state.ownedWeapons.includes(nid)) {
              state.equippedWeaponId = nid;
            } else {
              state.equippedWeaponId = null;
            }
          }
          if (state.equippedArtifactId) {
            const aid = normalizeTreasureId(state.equippedArtifactId);
            state.equippedArtifactId = state.ownedArtifacts.includes(aid) ? aid : null;
          }
          if (state.equippedPetId && !state.ownedPets.includes(state.equippedPetId)) {
            state.equippedPetId = null;
          }
          if (!state.englishCampaign) {
            state.englishCampaign = createDefaultCampaign();
          } else {
            const def = createDefaultCampaign();
            (['primary', 'middle', 'high'] as const).forEach((b) => {
              if (!state.englishCampaign[b]) {
                state.englishCampaign[b] = def[b];
              } else {
                const defaultMin = b === 'primary' ? 1 : 0;
                state.englishCampaign[b].unlockedUnit = Math.max(
                  defaultMin,
                  state.englishCampaign[b].unlockedUnit ?? defaultMin
                );
                state.englishCampaign[b].clearedUnits = state.englishCampaign[b].clearedUnits || [];
                state.englishCampaign[b].checkpoints = state.englishCampaign[b].checkpoints || {};
              }
            });
          }
          if (!(['primary', 'middle', 'high'] as const).includes(state.selectedBook)) {
            state.selectedBook = 'primary';
          }
          state.retreatProgress = normalizeRetreatProgress(state.retreatProgress);
          if (!state.mathCampaign) {
            state.mathCampaign = createDefaultMathCampaign();
          } else {
            const defMath = createDefaultMathCampaign();
            (['math_low', 'math_mid', 'math_high'] as const).forEach((g) => {
              if (!state.mathCampaign[g]) {
                state.mathCampaign[g] = defMath[g];
              } else {
                const defaultMin = g === 'math_low' ? 1 : 0;
                state.mathCampaign[g].unlockedStage = Math.max(
                  defaultMin,
                  state.mathCampaign[g].unlockedStage ?? defaultMin
                );
                state.mathCampaign[g].clearedStages = state.mathCampaign[g].clearedStages || [];
              }
            });
          }
          if (!state.masteredWrongWords || typeof state.masteredWrongWords !== 'object') {
            state.masteredWrongWords = {};
          }
          state.subjectStats = normalizeSubjectStats(
            state.subjectStats,
            state.totalWins,
            state.totalMatches,
            state.bestCombo
          );
          state.localPvpStats = normalizeLocalPvpStats(state.localPvpStats);
          state.tribulationBySubject = normalizeTribulationBySubject(
            state.tribulationBySubject,
            state.pendingTribulations,
            state.tribulationFailCount,
            state.tribulationCooldownUntil,
            getEnglishClearedCount(state.englishCampaign)
          );
          if (state.selectedSubject !== 'english' && state.selectedSubject !== 'math') {
            state.selectedSubject = 'english';
          }
          // Unused constant reference guard for MATH_STAGES_PER_GRADE / getMathClearedCount
          void MATH_STAGES_PER_GRADE;
          void getMathClearedCount;
        }
      },
    }
  )
);
