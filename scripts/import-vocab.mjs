import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'vocab');

const QWERTY_MIRRORS = [
  'https://cdn.jsdelivr.net/gh/RealKai42/qwerty-learner@master/public/dicts',
  'https://raw.githubusercontent.com/RealKai42/qwerty-learner/master/public/dicts',
];

const BOOK_FILES = {
  primary: [
    'PEPXiaoXue3_1_T.json',
    'PEPXiaoXue3_2_T.json',
    'PEPXiaoXue4_1_T.json',
    'PEPXiaoXue4_2_T.json',
    'PEPXiaoXue5_1_T.json',
    'PEPXiaoXue5_2_T.json',
    'PEPXiaoXue6_1_T.json',
    'PEPXiaoXue6_2_T.json',
  ],
  middle: [
    'PEPChuZhong7_1_T.json',
    'PEPChuZhong7_2_T.json',
    'PEPChuZhong8_1_T.json',
    'PEPChuZhong8_2_T.json',
    'PEPChuZhong9_1_T.json',
  ],
  high: [
    'GaoKao_3500.json',
  ],
};

async function fetchDictJson(filename) {
  let lastErr;
  for (const base of QWERTY_MIRRORS) {
    const url = `${base}/${filename}`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

function extractPosAndMeaning(transArr) {
  const rawList = Array.isArray(transArr) ? transArr : [String(transArr || '')];
  const joined = rawList
    .map((s) => String(s).trim())
    .filter(Boolean)
    .slice(0, 2)
    .join('；');

  if (!joined) return null;

  // Match leading part-of-speech like "n.", "v.", "vt.", "vi.", "adj.", "adv.", "prep.", "conj."
  const posMatch = joined.match(/^([a-zA-Z]{1,5}\.(?:\/[a-zA-Z]{1,5}\.)?)\s*(.+)$/);
  if (posMatch) {
    const pos = posMatch[1];
    const meaning = cleanMeaning(posMatch[2]);
    if (!meaning) return null;
    return { pos, meaning };
  }

  const meaning = cleanMeaning(joined);
  if (!meaning) return null;
  return { pos: 'word', meaning };
}

function cleanMeaning(text) {
  return text
    .replace(/\s+/g, ' ')
    .replace(/[,，;；]+$/, '')
    .trim()
    .slice(0, 28);
}

function formatPhonetic(raw) {
  const clean = String(raw || '').trim().replace(/^\/|\/$/g, '');
  return clean ? `/${clean}/` : '';
}

function isCleanSingleWord(w) {
  return /^[a-zA-Z][a-zA-Z-]{1,18}$/.test(w);
}

async function importBook(bookId, files) {
  const seen = new Set();
  const words = [];
  const loadedSources = [];

  for (const file of files) {
    try {
      const list = await fetchDictJson(file);
      if (!Array.isArray(list)) continue;
      loadedSources.push(file);

      for (const item of list) {
        const rawWord = String(item?.name || '').trim();
        if (!isCleanSingleWord(rawWord)) continue;

        const key = rawWord.toLowerCase();
        if (seen.has(key)) continue;

        const parsed = extractPosAndMeaning(item?.trans);
        if (!parsed) continue;

        seen.add(key);
        const idx = words.length;
        words.push({
          id: `${bookId[0]}g_${idx + 1}`,
          word: rawWord,
          phonetic: formatPhonetic(item?.usphone || item?.ukphone),
          pos: parsed.pos,
          meaning: parsed.meaning,
          book: bookId,
          unit: Math.floor(idx / 50) + 1,
        });
      }
      console.log(`[${bookId}] Imported ${file} -> cumulative ${words.length} unique words`);
    } catch (err) {
      console.warn(`[${bookId}] Warning: skipped ${file}: ${err.message}`);
    }
  }

  return { words, loadedSources };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const manifest = {
    generatedAt: new Date().toISOString(),
    sourceRepo: 'RealKai42/qwerty-learner (public/dicts)',
    books: {},
  };

  for (const [bookId, files] of Object.entries(BOOK_FILES)) {
    const { words, loadedSources } = await importBook(bookId, files);
    if (words.length === 0) {
      throw new Error(`No words imported for book ${bookId}`);
    }
    const outPath = path.join(OUT_DIR, `${bookId}.json`);
    await fs.writeFile(outPath, JSON.stringify(words), 'utf8');
    manifest.books[bookId] = {
      count: words.length,
      units: Math.ceil(words.length / 50),
      file: `/vocab/${bookId}.json`,
      sources: loadedSources,
    };
  }

  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log('\nImport complete! Manifest:');
  console.log(JSON.stringify(manifest, null, 2));
}

main().catch((err) => {
  console.error('Vocab import failed:', err);
  process.exit(1);
});
