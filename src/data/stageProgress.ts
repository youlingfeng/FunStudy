import type {
  ArenaId,
  EnglishCampaignBookProgress,
  K12BookId,
  MathCampaignProgress,
  MathGradeId,
  SubjectId,
  VocabManifest,
} from '../types/game';

export const DEFAULT_K12_UNITS: Record<K12BookId, number> = {
  primary: 35,
  middle: 63,
  high: 130,
};

export const MATH_STAGES_PER_GRADE = 10;
export const MATH_TOTAL_STAGES = 30;
export const WRONG_WORD_MASTER_STREAK = 3;

export const K12_ORDER: K12BookId[] = ['primary', 'middle', 'high'];
export const MATH_GRADE_ORDER: MathGradeId[] = ['math_low', 'math_mid', 'math_high'];

export function getK12UnitCounts(manifest?: VocabManifest | null): Record<K12BookId, number> {
  return {
    primary: manifest?.books?.primary?.units ?? DEFAULT_K12_UNITS.primary,
    middle: manifest?.books?.middle?.units ?? DEFAULT_K12_UNITS.middle,
    high: manifest?.books?.high?.units ?? DEFAULT_K12_UNITS.high,
  };
}

export function getEnglishTotalStages(manifest?: VocabManifest | null): number {
  const c = getK12UnitCounts(manifest);
  return c.primary + c.middle + c.high;
}

export function getEnglishBookOffset(bookId: K12BookId, manifest?: VocabManifest | null): number {
  const c = getK12UnitCounts(manifest);
  if (bookId === 'primary') return 0;
  if (bookId === 'middle') return c.primary;
  return c.primary + c.middle;
}

export function bookUnitToGlobalStage(
  bookId: K12BookId,
  localUnit: number,
  manifest?: VocabManifest | null
): number {
  return getEnglishBookOffset(bookId, manifest) + Math.max(1, localUnit);
}

export function globalStageToBookUnit(
  globalStage: number,
  manifest?: VocabManifest | null
): { bookId: K12BookId; localUnit: number; maxUnits: number } {
  const c = getK12UnitCounts(manifest);
  const total = c.primary + c.middle + c.high;
  const g = Math.max(1, Math.min(total, Math.floor(globalStage)));
  if (g <= c.primary) {
    return { bookId: 'primary', localUnit: g, maxUnits: c.primary };
  }
  if (g <= c.primary + c.middle) {
    return { bookId: 'middle', localUnit: g - c.primary, maxUnits: c.middle };
  }
  return { bookId: 'high', localUnit: g - c.primary - c.middle, maxUnits: c.high };
}

export function getEnglishBookRangeLabel(
  bookId: K12BookId,
  manifest?: VocabManifest | null
): { start: number; end: number; count: number } {
  const c = getK12UnitCounts(manifest);
  const offset = getEnglishBookOffset(bookId, manifest);
  return { start: offset + 1, end: offset + c[bookId], count: c[bookId] };
}

export function getEnglishClearedCount(
  englishCampaign?: Partial<Record<K12BookId, EnglishCampaignBookProgress>> | null
): number {
  if (!englishCampaign) return 0;
  return (
    (englishCampaign.primary?.clearedUnits?.length ?? 0) +
    (englishCampaign.middle?.clearedUnits?.length ?? 0) +
    (englishCampaign.high?.clearedUnits?.length ?? 0)
  );
}

/**
 * Single-track linear English unlocked global stage (1..228).
 * Strictly derived from highest unlocked linear frontier.
 */
export function getEnglishUnlockedGlobalStage(
  englishCampaign?: Partial<Record<K12BookId, EnglishCampaignBookProgress>> | null,
  manifest?: VocabManifest | null
): number {
  const c = getK12UnitCounts(manifest);
  const total = c.primary + c.middle + c.high;
  if (!englishCampaign) return 1;
  const p = englishCampaign.primary;
  const m = englishCampaign.middle;
  const h = englishCampaign.high;

  // Check highest linear tier that has unlocked >= 1 beyond prior completion
  if ((h?.unlockedUnit ?? 0) > 0 && ((m?.clearedUnits?.length ?? 0) >= c.middle || (h?.clearedUnits?.length ?? 0) > 0 || (h?.unlockedUnit ?? 0) > 1)) {
    return Math.min(total, c.primary + c.middle + Math.max(1, h?.unlockedUnit ?? 1));
  }
  if ((m?.unlockedUnit ?? 0) > 0 && ((p?.clearedUnits?.length ?? 0) >= c.primary || (m?.clearedUnits?.length ?? 0) > 0 || (m?.unlockedUnit ?? 0) > 1)) {
    return Math.min(total, c.primary + Math.max(1, m?.unlockedUnit ?? 1));
  }
  return Math.max(1, Math.min(c.primary, p?.unlockedUnit ?? 1));
}

// ===== MATH SEQUENTIAL STAGE HELPERS (1..30) =====

export function getMathGradeOffset(gradeId: MathGradeId): number {
  if (gradeId === 'math_low') return 0;
  if (gradeId === 'math_mid') return MATH_STAGES_PER_GRADE;
  return MATH_STAGES_PER_GRADE * 2;
}

export function gradeStageToGlobalMath(gradeId: MathGradeId, localStage: number): number {
  return getMathGradeOffset(gradeId) + Math.max(1, localStage);
}

export function globalMathToGradeStage(globalStage: number): {
  gradeId: MathGradeId;
  localStage: number;
} {
  const g = Math.max(1, Math.min(MATH_TOTAL_STAGES, Math.floor(globalStage)));
  if (g <= MATH_STAGES_PER_GRADE) {
    return { gradeId: 'math_low', localStage: g };
  }
  if (g <= MATH_STAGES_PER_GRADE * 2) {
    return { gradeId: 'math_mid', localStage: g - MATH_STAGES_PER_GRADE };
  }
  return { gradeId: 'math_high', localStage: g - MATH_STAGES_PER_GRADE * 2 };
}

export function getMathClearedCount(
  mathCampaign?: Partial<Record<MathGradeId, MathCampaignProgress>> | null
): number {
  if (!mathCampaign) return 0;
  return (
    (mathCampaign.math_low?.clearedStages?.length ?? 0) +
    (mathCampaign.math_mid?.clearedStages?.length ?? 0) +
    (mathCampaign.math_high?.clearedStages?.length ?? 0)
  );
}

export function getMathUnlockedGlobalStage(
  mathCampaign?: Partial<Record<MathGradeId, MathCampaignProgress>> | null
): number {
  if (!mathCampaign) return 1;
  const lo = mathCampaign.math_low;
  const mid = mathCampaign.math_mid;
  const hi = mathCampaign.math_high;

  if (
    (hi?.unlockedStage ?? 0) > 0 &&
    ((mid?.clearedStages?.length ?? 0) >= MATH_STAGES_PER_GRADE ||
      (hi?.clearedStages?.length ?? 0) > 0 ||
      (hi?.unlockedStage ?? 0) > 1)
  ) {
    return Math.min(MATH_TOTAL_STAGES, MATH_STAGES_PER_GRADE * 2 + Math.max(1, hi?.unlockedStage ?? 1));
  }
  if (
    (mid?.unlockedStage ?? 0) > 0 &&
    ((lo?.clearedStages?.length ?? 0) >= MATH_STAGES_PER_GRADE ||
      (mid?.clearedStages?.length ?? 0) > 0 ||
      (mid?.unlockedStage ?? 0) > 1)
  ) {
    return Math.min(MATH_TOTAL_STAGES, MATH_STAGES_PER_GRADE + Math.max(1, mid?.unlockedStage ?? 1));
  }
  return Math.max(1, Math.min(MATH_STAGES_PER_GRADE, lo?.unlockedStage ?? 1));
}

/** Stage-based Tribulation parameters (replaces legacy realm-based scaling) */
export function getTribulationParamsForStage(
  subjectId: SubjectId,
  clearedOrCurrentStage: number
): { questionCount: number; timeLimitSec: number; difficultyTier: number } {
  const st = Math.max(1, clearedOrCurrentStage);
  if (subjectId === 'math') {
    if (st <= 10) return { questionCount: 20, timeLimitSec: 12, difficultyTier: 1 };
    if (st <= 20) return { questionCount: 22, timeLimitSec: 11, difficultyTier: 3 };
    return { questionCount: 25, timeLimitSec: 10, difficultyTier: 5 };
  }
  if (st <= 35) return { questionCount: 20, timeLimitSec: 12, difficultyTier: 1 };
  if (st <= 98) return { questionCount: 22, timeLimitSec: 11, difficultyTier: 3 };
  if (st <= 168) return { questionCount: 25, timeLimitSec: 10, difficultyTier: 5 };
  return { questionCount: 28, timeLimitSec: 9, difficultyTier: 7 };
}

const RANDOM_ARENA_POOL: ArenaId[] = ['qingyun', 'bamboo', 'thunder', 'xinmo'];

export function pickRandomArenaId(): ArenaId {
  return RANDOM_ARENA_POOL[Math.floor(Math.random() * RANDOM_ARENA_POOL.length)];
}
