import { getWordsByBook } from '../data/vocab';
import type { VocabBookId, VocabManifest, VocabWord } from '../types/game';

type CoreBookId = Exclude<VocabBookId, 'wrong_words'>;

let manifestCache: VocabManifest | null = null;
const bookCache = new Map<CoreBookId, VocabWord[]>();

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

export async function loadVocabBook(bookId: CoreBookId, unit = 0): Promise<VocabWord[]> {
  let words = bookCache.get(bookId);
  if (!words) {
    try {
      const res = await fetch(`/vocab/${bookId}.json`);
      if (res.ok) {
        const parsed = (await res.json()) as VocabWord[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          words = parsed;
          bookCache.set(bookId, words);
        }
      }
    } catch {
      // Fallback to built-in curated words
    }
  }

  const finalPool = words ?? getWordsByBook(bookId);
  if (unit > 0) {
    const unitWords = finalPool.filter((w) => w.unit === unit);
    if (unitWords.length >= 6) return unitWords;
  }
  return finalPool;
}
