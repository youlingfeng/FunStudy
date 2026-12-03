import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CHARACTERS, getCharacterById } from '../data/characters';
import { getPetById } from '../data/pets';
import { getRealmByIndex, isMajorBreakthroughStage, REALM_STAGES } from '../data/realms';
import { getSkinById, normalizeSkinId } from '../data/skins';
import { getWeaponById } from '../data/weapons';
import { apiClient, type CloudProfilePayload } from '../engines/apiClient';
import { soundEngine } from '../engines/soundEngine';
import type {
  ArenaId,
  AuthUser,
  EnglishCampaignBookProgress,
  EnglishCampaignCheckpoint,
  MathGradeId,
  PvpQuestionCount,
  QuestionPreference,
  SubjectId,
  VocabBookId,
  VocabWord,
  WrongWordRecord,
} from '../types/game';

type CoreBookId = Exclude<VocabBookId, 'wrong_words'>;

function createDefaultCampaign(): Record<CoreBookId, EnglishCampaignBookProgress> {
  return {
    primary: { unlockedUnit: 1, clearedUnits: [], checkpoints: {} },
    middle: { unlockedUnit: 1, clearedUnits: [], checkpoints: {} },
    high: { unlockedUnit: 1, clearedUnits: [], checkpoints: {} },
  };
}

interface GameState {
  playerName: string;
  realmIndex: number;
  exp: number;
  spiritStones: number;
  totalWins: number;
  totalMatches: number;
  bestCombo: number;

  selectedSubject: SubjectId;
  selectedBook: Exclude<VocabBookId, 'wrong_words'>;
  selectedMathGrade: MathGradeId;
  selectedUnit: number;
  questionPreference: QuestionPreference;
  selectedArena: ArenaId;
  avatarStyle: 'modular' | 'portrait';
  muted: boolean;

  ownedCharacters: string[];
  ownedSkins: string[];
  equippedCharacterId: string;
  equippedSkins: Record<string, string>;

  ownedWeapons: string[];
  equippedWeaponId: string | null;

  ownedPets: string[];
  equippedPetId: string | null;

  p2CharacterId: string;
  pvpQuestionCount: PvpQuestionCount;
  wrongWords: Record<string, WrongWordRecord>;
  englishCampaign: Record<CoreBookId, EnglishCampaignBookProgress>;
  purchasePolicyV2?: boolean;

  authToken: string | null;
  authUser: AuthUser | null;

  setPlayerName: (name: string) => void;
  setSelectedSubject: (subject: SubjectId) => void;
  setSelectedBook: (book: Exclude<VocabBookId, 'wrong_words'>) => void;
  setSelectedMathGrade: (grade: MathGradeId) => void;
  setSelectedUnit: (unit: number) => void;
  setQuestionPreference: (pref: QuestionPreference) => void;
  setSelectedArena: (arena: ArenaId) => void;
  setAvatarStyle: (style: 'modular' | 'portrait') => void;
  toggleMute: () => void;

  equipCharacter: (charId: string) => void;
  setP2Character: (charId: string) => void;
  setPvpQuestionCount: (count: PvpQuestionCount) => void;
  unlockCharacter: (charId: string) => boolean;

  equipSkin: (charId: string, skinId: string) => void;
  unlockSkin: (skinId: string) => boolean;

  equipWeapon: (weaponId: string | null) => void;
  unlockWeapon: (weaponId: string) => boolean;

  equipPet: (petId: string | null) => void;
  unlockPet: (petId: string) => boolean;

  recordWrongWord: (word: VocabWord, wrongAnswer?: string) => void;
  recordDemonTrialCorrect: (wordId: string) => boolean;
  removeWrongWord: (wordId: string) => void;

  saveCampaignCheckpoint: (bookId: CoreBookId, unit: number, cp: EnglishCampaignCheckpoint) => void;
  clearCampaignUnit: (bookId: CoreBookId, unit: number, maxUnits: number) => number;
  resetCampaignCheckpoint: (bookId: CoreBookId, unit: number) => void;

  applyMatchRewards: (params: {
    won: boolean;
    expGained: number;
    stonesGained: number;
    maxCombo: number;
    isTribulation: boolean;
  }) => { brokeThroughTo?: string; leveledSubStageTo?: string };

  canAttemptTribulation: () => boolean;

  exportCloudProfile: () => CloudProfilePayload;
  setAuthSession: (token: string, user: AuthUser, profile?: CloudProfilePayload) => void;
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
      totalWins: 0,
      totalMatches: 0,
      bestCombo: 0,

      selectedSubject: 'english',
      selectedBook: 'primary',
      selectedMathGrade: 'math_low',
      selectedUnit: 0,
      questionPreference: 'execute_spell',
      selectedArena: 'qingyun',
      avatarStyle: 'portrait',
      muted: false,

      ownedCharacters: ['lin_qingfeng', 'su_hongxiu'],
      ownedSkins: [...DEFAULT_OWNED_SKINS],
      equippedCharacterId: 'lin_qingfeng',
      equippedSkins: { ...DEFAULT_EQUIPPED_SKINS },

      ownedWeapons: [],
      equippedWeaponId: null,

      ownedPets: [],
      equippedPetId: null,

      p2CharacterId: 'su_hongxiu',
      pvpQuestionCount: 15,
      wrongWords: {},
      englishCampaign: createDefaultCampaign(),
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
      setAvatarStyle: (style) => set({ avatarStyle: style }),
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

      setP2Character: (charId) => set({ p2CharacterId: charId }),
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
        const wp = getWeaponById(weaponId);
        if (!wp) return false;
        if (state.spiritStones < wp.price) return false;
        set({
          spiritStones: state.spiritStones - wp.price,
          ownedWeapons: [...state.ownedWeapons, weaponId],
          equippedWeaponId: weaponId,
        });
        scheduleCloudSync(get);
        return true;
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

      recordWrongWord: (word, wrongAnswer) => {
        set((s) => {
          const existing = s.wrongWords[word.id];
          return {
            wrongWords: {
              ...s.wrongWords,
              [word.id]: {
                word,
                wrongCount: existing ? existing.wrongCount + 1 : 1,
                streakCorrect: 0,
                lastWrongAt: Date.now(),
                lastWrongAnswer: wrongAnswer ?? existing?.lastWrongAnswer,
              },
            },
          };
        });
        scheduleCloudSync(get);
      },

      recordDemonTrialCorrect: (wordId) => {
        const state = get();
        const rec = state.wrongWords[wordId];
        if (!rec) return false;
        const nextStreak = rec.streakCorrect + 1;
        if (nextStreak >= 2) {
          const copy = { ...state.wrongWords };
          delete copy[wordId];
          set({ wrongWords: copy });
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

      removeWrongWord: (wordId) => {
        set((s) => {
          const copy = { ...s.wrongWords };
          delete copy[wordId];
          return { wrongWords: copy };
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

      clearCampaignUnit: (bookId, unit, maxUnits) => {
        let nextUnlocked = unit;
        set((s) => {
          const base = s.englishCampaign ?? createDefaultCampaign();
          const bookProg = base[bookId] ?? { unlockedUnit: 1, clearedUnits: [], checkpoints: {} };
          const nextCheckpoints = { ...bookProg.checkpoints };
          delete nextCheckpoints[unit];
          const clearedUnits = bookProg.clearedUnits.includes(unit)
            ? bookProg.clearedUnits
            : [...bookProg.clearedUnits, unit].sort((a, b) => a - b);
          nextUnlocked = Math.min(maxUnits, Math.max(bookProg.unlockedUnit, unit + 1));
          return {
            englishCampaign: {
              ...base,
              [bookId]: {
                unlockedUnit: nextUnlocked,
                clearedUnits,
                checkpoints: nextCheckpoints,
              },
            },
          };
        });
        scheduleCloudSync(get);
        return nextUnlocked;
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

      canAttemptTribulation: () => {
        const s = get();
        const realm = getRealmByIndex(s.realmIndex);
        return isMajorBreakthroughStage(s.realmIndex) && s.exp >= realm.requiredExp;
      },

      applyMatchRewards: ({ won, expGained, stonesGained, maxCombo, isTribulation }) => {
        const s = get();
        let nextRealmIndex = s.realmIndex;
        let nextExp = s.exp + expGained;
        let nextStones = s.spiritStones + stonesGained;
        let brokeThroughTo: string | undefined;
        let leveledSubStageTo: string | undefined;

        if (isTribulation && won && isMajorBreakthroughStage(nextRealmIndex)) {
          const currentRealm = getRealmByIndex(nextRealmIndex);
          nextExp = Math.max(0, nextExp - currentRealm.requiredExp);
          nextRealmIndex = Math.min(REALM_STAGES.length - 1, nextRealmIndex + 1);
          nextStones += 120;
          brokeThroughTo = getRealmByIndex(nextRealmIndex).fullName;
        } else {
          while (nextRealmIndex < REALM_STAGES.length - 1) {
            const cur = getRealmByIndex(nextRealmIndex);
            if (isMajorBreakthroughStage(nextRealmIndex)) {
              if (nextExp > cur.requiredExp) {
                nextExp = cur.requiredExp;
              }
              break;
            }
            if (nextExp >= cur.requiredExp) {
              nextExp -= cur.requiredExp;
              nextRealmIndex += 1;
              leveledSubStageTo = getRealmByIndex(nextRealmIndex).fullName;
            } else {
              break;
            }
          }
        }

        set({
          realmIndex: nextRealmIndex,
          exp: nextExp,
          spiritStones: nextStones,
          totalMatches: s.totalMatches + 1,
          totalWins: s.totalWins + (won ? 1 : 0),
          bestCombo: Math.max(s.bestCombo, maxCombo),
        });

        scheduleCloudSync(get);
        return { brokeThroughTo, leveledSubStageTo };
      },

      exportCloudProfile: () => {
        const s = get();
        return {
          playerName: s.playerName,
          realmIndex: s.realmIndex,
          exp: s.exp,
          spiritStones: s.spiritStones,
          totalWins: s.totalWins,
          totalMatches: s.totalMatches,
          bestCombo: s.bestCombo,
          ownedCharacters: s.ownedCharacters,
          ownedSkins: s.ownedSkins,
          equippedCharacterId: s.equippedCharacterId,
          equippedSkins: s.equippedSkins,
          ownedWeapons: s.ownedWeapons,
          equippedWeaponId: s.equippedWeaponId,
          ownedPets: s.ownedPets,
          equippedPetId: s.equippedPetId,
          wrongWords: s.wrongWords,
          englishCampaign: s.englishCampaign,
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
                  realmIndex: profile.realmIndex ?? s.realmIndex,
                  exp: profile.exp ?? s.exp,
                  spiritStones: profile.spiritStones ?? s.spiritStones,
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
                  ownedPets: profile.ownedPets ?? s.ownedPets,
                  equippedPetId:
                    profile.equippedPetId !== undefined ? profile.equippedPetId : s.equippedPetId,
                  wrongWords: profile.wrongWords || s.wrongWords,
                  englishCampaign: profile.englishCampaign
                    ? { ...createDefaultCampaign(), ...profile.englishCampaign }
                    : s.englishCampaign,
                }
              : {}),
          };
        });
      },

      logoutAuth: () => set({ authToken: null, authUser: null }),

      syncToCloud: () => scheduleCloudSync(get),
    }),
    {
      name: 'funstudy-xianxia-save-v1',
      version: 5,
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
        if (version < 4) {
          state.avatarStyle = 'portrait';
        }
        if (version < 5) {
          // Restore production initial state from previous 100,000 test spirit stones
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
        return state as GameState;
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          soundEngine.muted = state.muted;
          state.ownedSkins = Array.from(
            new Set([...DEFAULT_OWNED_SKINS, ...(state.ownedSkins || []).map(normalizeSkinId)])
          );
          CHARACTERS.forEach((c) => {
            const cur = state.equippedSkins[c.id];
            state.equippedSkins[c.id] = cur ? normalizeSkinId(cur) : c.defaultSkinId;
          });
          if (!Array.isArray(state.ownedWeapons)) state.ownedWeapons = [];
          if (!Array.isArray(state.ownedPets)) state.ownedPets = [];
          if (state.equippedWeaponId && !state.ownedWeapons.includes(state.equippedWeaponId)) {
            state.equippedWeaponId = null;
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
                state.englishCampaign[b].unlockedUnit = Math.max(
                  1,
                  state.englishCampaign[b].unlockedUnit || 1
                );
                state.englishCampaign[b].clearedUnits = state.englishCampaign[b].clearedUnits || [];
                state.englishCampaign[b].checkpoints = state.englishCampaign[b].checkpoints || {};
              }
            });
          }
        }
      },
    }
  )
);
