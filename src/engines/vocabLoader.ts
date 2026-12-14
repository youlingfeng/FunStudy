import { ALL_CORE_BOOK_IDS, getWordsByBook, RETREAT_BOOK_IDS } from '../data/vocab';
import type {
  CoreBookId,
  EnglishCampaignBookProgress,
  RetreatBookId,
  RetreatBookProgress,
  RetreatScopeMode,
  VocabManifest,
  VocabWord,
} from '../types/game';

const UNIT_SIZE = 50;

interface MasterEntry {
  id: string;
  word: string;
  phonetic: string;
  pos: string;
  meaning: string;
}

interface BookSectionIndex {
  title: string;
  short: string;
  kind: 'textbook' | 'exam' | 'nce';
  startUnit: number;
  endUnit: number;
  startIdx: number;
  endIdx: number;
  count: number;
}

interface BookIndexEntry {
  full: string[];
  delta?: string[];
  sections?: BookSectionIndex[];
}

type BookIndexMap = Record<CoreBookId, BookIndexEntry>;

let manifestCache: VocabManifest | null = null;
let masterPromise: Promise<Map<string, MasterEntry> | null> | null = null;
let indexPromise: Promise<BookIndexMap | null> | null = null;
const resolvedBookCache = new Map<string, VocabWord[]>();

export async function loadVocabManifest(): Promise<VocabManifest | null> {
  if (manifestCache) return manifestCache;
  try {
    const res = await fetch('/vocab/manifest.json');
    if (!res.ok) return null;
    manifestCache = (await res.json()) as VocabManifest;
    return manifestCache;
  } catch {
    return null;
  }
}

async function loadMasterMap(): Promise<Map<string, MasterEntry> | null> {
  if (!masterPromise) {
    masterPromise = (async () => {
      try {
        const res = await fetch('/vocab/master.json');
        if (!res.ok) return null;
        const arr = (await res.json()) as MasterEntry[];
        if (!Array.isArray(arr) || arr.length === 0) return null;
        const map = new Map<string, MasterEntry>();
        for (const item of arr) {
          map.set(item.id, item);
        }
        return map;
      } catch {
        return null;
      }
    })();
  }
  return masterPromise;
}

async function loadBookIndex(): Promise<BookIndexMap | null> {
  if (!indexPromise) {
    indexPromise = (async () => {
      try {
        const res = await fetch('/vocab/book_index.json');
        if (!res.ok) return null;
        const parsed = (await res.json()) as BookIndexMap;
        if (!parsed || typeof parsed !== 'object') return null;
        return parsed;
      } catch {
        return null;
      }
    })();
  }
  return indexPromise;
}

/**
 * Load canonical vocabulary for any of the 8 books (3 K-12 + 5 Retreat exams).
 * - unit === 0 returns the entire book/scope
 * - unit > 0 returns the 50-word slice for that 1-based unit
 * - scope === 'delta' returns net-new entries for Retreat books (falls back to 'full' if not defined)
 */
export async function loadVocabBook(
  bookId: CoreBookId,
  unit = 0,
  scope: RetreatScopeMode = 'full'
): Promise<VocabWord[]> {
  const cacheKey = `${bookId}:${scope}`;
  let words = resolvedBookCache.get(cacheKey);

  if (!words) {
    const [masterMap, bookIndex] = await Promise.all([loadMasterMap(), loadBookIndex()]);
    if (masterMap && bookIndex && bookIndex[bookId]) {
      const useDelta =
        scope === 'delta' && Array.isArray(bookIndex[bookId].delta) && bookIndex[bookId].delta!.length > 0;
      const idList = useDelta ? bookIndex[bookId].delta! : bookIndex[bookId].full;
      const sections = !useDelta ? bookIndex[bookId].sections : undefined;

      const resolveUnitForIndex = (idx: number): number => {
        if (sections && sections.length > 0) {
          for (const sec of sections) {
            if (idx >= sec.startIdx && idx < sec.endIdx) {
              return sec.startUnit + Math.floor((idx - sec.startIdx) / UNIT_SIZE);
            }
          }
        }
        return Math.floor(idx / UNIT_SIZE) + 1;
      };

      const built: VocabWord[] = [];
      for (let i = 0; i < idList.length; i++) {
        const entry = masterMap.get(idList[i]);
        if (!entry) continue;
        built.push({
          id: entry.id,
          word: entry.word,
          phonetic: entry.phonetic,
          pos: entry.pos,
          meaning: entry.meaning,
          book: bookId,
          unit: resolveUnitForIndex(i),
        });
      }
      if (built.length > 0) {
        words = built;
        resolvedBookCache.set(cacheKey, words);
      }
    }
  }

  const finalPool = words ?? getWordsByBook(bookId);
  if (unit > 0) {
    const unitWords = finalPool.filter((w) => w.unit === unit);
    if (unitWords.length > 0) return unitWords;
  }
  return finalPool;
}

/**
 * Aggregate all unique words from every cleared K-12 campaign unit and cleared Retreat unit.
 * Guarantees 应劫而升 (Tribulation) padding NEVER tests unstudied vocabulary!
 */
export async function loadClearedStudyWords(
  englishCampaign: Partial<Record<CoreBookId, EnglishCampaignBookProgress>>,
  retreatProgress?: Partial<Record<RetreatBookId, RetreatBookProgress>>
): Promise<VocabWord[]> {
  const seen = new Set<string>();
  const collected: VocabWord[] = [];

  const pushWords = (list: VocabWord[]) => {
    for (const w of list) {
      if (!seen.has(w.id)) {
        seen.add(w.id);
        collected.push(w);
      }
    }
  };

  // 1. Cleared K-12 campaign units
  for (const bookId of ALL_CORE_BOOK_IDS) {
    const prog = englishCampaign?.[bookId];
    const cleared = prog?.clearedUnits ?? [];
    if (cleared.length === 0) continue;
    const clearedSet = new Set(cleared);
    const full = await loadVocabBook(bookId, 0, 'full');
    pushWords(full.filter((w) => w.unit != null && clearedSet.has(w.unit)));
  }

  // 2. Cleared Retreat units (both full & delta tracks)
  if (retreatProgress) {
    for (const rBook of RETREAT_BOOK_IDS) {
      const rProg = retreatProgress[rBook];
      if (!rProg) continue;
      for (const scope of ['full', 'delta'] as const) {
        const cleared = rProg[scope]?.clearedUnits ?? [];
        if (cleared.length === 0) continue;
        const clearedSet = new Set(cleared);
        const list = await loadVocabBook(rBook, 0, scope);
        pushWords(list.filter((w) => w.unit != null && clearedSet.has(w.unit)));
      }
    }
  }

  return collected;
}
