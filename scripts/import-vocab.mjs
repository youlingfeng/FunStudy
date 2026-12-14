import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'vocab');
const UNIT_SIZE = 50;

const QWERTY_MIRRORS = [
  'https://cdn.jsdelivr.net/gh/RealKai42/qwerty-learner@master/public/dicts',
  'https://raw.githubusercontent.com/RealKai42/qwerty-learner/master/public/dicts',
];

/**
 * Enrichment-only dictionaries:
 * Used strictly for COCA frequency ranking + cross-filling missing phonetics/POS,
 * never added as standalone words unless present in one of the 8 books.
 */
const FREQ_ENRICH_FILES = [
  'coca20000.json',
  'Oxford5000.json',
  'KaoYan_2024.json',
  'KaoYan_3_T.json',
];

/**
 * 3 Mainline K-12 books (textbook order first -> freq-sorted syllabus additions -> NCE bridge at tail)
 * 5 Retreat exam books (COCA frequency high -> low; each supports full & delta views)
 */
const BOOK_CONFIGS = [
  {
    id: 'primary',
    category: 'k12',
    orderedGroups: [
      // Grade 1 -> 6 (人教新起点 1-6 + 人教 PEP 3-6 按年级顺排)
      {
        sectionTitle: '人教版小学 1–6 年级',
        sectionShort: '人教小学',
        sectionKind: 'textbook',
        sortByFreq: false,
        files: [
          'PEP_SL_XiaoXue1_1_t.json',
          'PEP_SL_XiaoXue1_2_t.json',
          'PEP_SL_XiaoXue2_1_t.json',
          'PEP_SL_XiaoXue2_2_t.json',
          'PEPXiaoXue3_1_T.json',
          'PEPXiaoXue3_2_T.json',
          'PEP_SL_XiaoXue3_1_t.json',
          'PEP_SL_XiaoXue3_2_t.json',
          'PEPXiaoXue4_1_T.json',
          'PEPXiaoXue4_2_T.json',
          'PEP_SL_XiaoXue4_1_t.json',
          'PEP_SL_XiaoXue4_2_t.json',
          'PEPXiaoXue5_1_T.json',
          'PEPXiaoXue5_2_T.json',
          'PEP_SL_XiaoXue5_1_t.json',
          'PEP_SL_XiaoXue5_2_t.json',
          'PEPXiaoXue6_1_T.json',
          'PEPXiaoXue6_2_T.json',
          'PEP_SL_XiaoXue6_1_t.json',
          'PEP_SL_XiaoXue6_2_t.json',
        ],
      },
      // Bridge to Junior High: 新概念第 1 册
      {
        sectionTitle: '新概念英语 · 第 1 册（初中衔接）',
        sectionShort: '新概念1',
        sectionKind: 'nce',
        sortByFreq: false,
        files: ['nce-new-1.json'],
      },
    ],
  },
  {
    id: 'middle',
    category: 'k12',
    orderedGroups: [
      // Grade 7 -> 9 (人教版)
      {
        sectionTitle: '人教版初中 7–9 年级',
        sectionShort: '人教初中',
        sectionKind: 'textbook',
        sortByFreq: false,
        files: [
          'PEPChuZhong7_1_T.json',
          'PEPChuZhong7_2_T.json',
          'PEPChuZhong8_1_T.json',
          'PEPChuZhong8_2_T.json',
          'PEPChuZhong9_1_T.json',
        ],
      },
      // 中考核心补充（按 COCA 词频由高频到低频）
      {
        sectionTitle: '中考核心高频补充',
        sectionShort: '中考核心',
        sectionKind: 'exam',
        sortByFreq: true,
        files: ['ZhongKaoHeXin.json'],
      },
      // Bridge to Senior High: 新概念第 2 册
      {
        sectionTitle: '新概念英语 · 第 2 册（中考/高中衔接）',
        sectionShort: '新概念2',
        sectionKind: 'nce',
        sortByFreq: false,
        files: ['nce-new-2.json'],
      },
    ],
  },
  {
    id: 'high',
    category: 'k12',
    orderedGroups: [
      // 人教高中必修 1–5 + 选修 6–11
      {
        sectionTitle: '人教版高中必修/选修 1–11 册',
        sectionShort: '人教高中',
        sectionKind: 'textbook',
        sortByFreq: false,
        files: [
          'PEPGaoZhong_1_T.json',
          'PEPGaoZhong_2_T.json',
          'PEPGaoZhong_3_T.json',
          'PEPGaoZhong_4_T.json',
          'PEPGaoZhong_5_T.json',
          'PEPGaoZhong_6_T.json',
          'PEPGaoZhong_7_T.json',
          'PEPGaoZhong_8_T.json',
          'PEPGaoZhong_9_T.json',
          'PEPGaoZhong_10_T.json',
          'PEPGaoZhong_11_T.json',
        ],
      },
      // 高考 3500 + 历年真题核心高频 + 阅读高频（按 COCA 词频由高频到低频）
      {
        sectionTitle: '高考 3500 + 历年真题高频',
        sectionShort: '高考高频',
        sectionKind: 'exam',
        sortByFreq: true,
        files: [
          'GaoKao_3500.json',
          'GaoKaoZhenTiHeXinGaoPin.json',
          'gaokao-yuedu-gaopin.json',
        ],
      },
      // Bridge to CET-4 / Advanced Gaokao: 新概念第 3 册
      {
        sectionTitle: '新概念英语 · 第 3 册（高考拔高/四级衔接）',
        sectionShort: '新概念3',
        sectionKind: 'nce',
        sortByFreq: false,
        files: ['nce-new-3.json'],
      },
    ],
  },
  {
    id: 'cet4',
    category: 'retreat',
    deltaExcludeBooks: ['primary', 'middle', 'high'],
    orderedGroups: [
      {
        sortByFreq: true,
        files: ['CET4_T.json'],
      },
    ],
  },
  {
    id: 'cet6',
    category: 'retreat',
    deltaExcludeBooks: ['primary', 'middle', 'high', 'cet4'],
    orderedGroups: [
      {
        sortByFreq: true,
        files: ['CET6_T.json', 'nce-new-4.json'],
      },
    ],
  },
  {
    id: 'kaoyan',
    category: 'retreat',
    deltaExcludeBooks: ['primary', 'middle', 'high', 'cet4'],
    orderedGroups: [
      {
        sortByFreq: true,
        files: ['hongbaoshu-2026.json'],
      },
    ],
  },
  {
    id: 'ielts',
    category: 'retreat',
    deltaExcludeBooks: ['primary', 'middle', 'high', 'cet4', 'cet6'],
    orderedGroups: [
      {
        sortByFreq: true,
        files: ['IELTS_3_T.json'],
      },
    ],
  },
  {
    id: 'toefl',
    category: 'retreat',
    deltaExcludeBooks: ['primary', 'middle', 'high', 'cet4', 'cet6'],
    orderedGroups: [
      {
        sortByFreq: true,
        files: ['TOEFL_3_T.json'],
      },
    ],
  },
];

const jsonCache = new Map();

async function fetchDictJson(filename) {
  if (jsonCache.has(filename)) return jsonCache.get(filename);
  let lastErr;
  for (const base of QWERTY_MIRRORS) {
    const url = `${base}/${filename}`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const data = await res.json();
      jsonCache.set(filename, data);
      return data;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

function normalizeRawWord(raw) {
  const s = String(raw || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return null;
  // Drop entries with digits, parentheses, slashes, brackets, or Chinese
  if (/[^a-zA-Z' -]/.test(s)) return null;
  if (s.length < 2 || s.length > 34) return null;
  const tokens = s.split(' ').filter(Boolean);
  if (tokens.length === 0 || tokens.length > 4) return null;
  for (const tk of tokens) {
    if (!/^[a-zA-Z][a-zA-Z'-]*[a-zA-Z]?$/.test(tk)) return null;
    if (tk.includes('--') || tk.includes("''")) return null;
  }
  // Drop irregular-verb table rows like "feed fed fed" / "build built built"
  if (
    tokens.length >= 2 &&
    tokens[tokens.length - 1].toLowerCase() === tokens[tokens.length - 2].toLowerCase()
  ) {
    return null;
  }
  return tokens.join(' ');
}

function formatPhonetic(raw) {
  const clean = String(raw || '')
    .trim()
    .replace(/^[/[\s]+|[/\]\s]+$/g, '');
  return clean ? `/${clean}/` : '';
}

function cleanMeaningSegment(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/^[,，;；、:：\s]+|[,，;；、:：\s]+$/g, '')
    .trim();
}

function extractPosAndMeanings(transArr, isPhrase) {
  const rawList = Array.isArray(transArr) ? transArr : [String(transArr || '')];
  const segments = [];
  let detectedPos = '';

  for (const rawItem of rawList) {
    const s = String(rawItem || '').trim();
    if (!s) continue;
    const posMatch = s.match(/^([a-zA-Z]{1,6}\.(?:\/[a-zA-Z]{1,6}\.)?)\s*(.+)$/);
    let body = s;
    if (posMatch) {
      if (!detectedPos) detectedPos = posMatch[1].toLowerCase();
      body = posMatch[2];
    }
    const parts = body.split(/[；;]+/).map(cleanMeaningSegment).filter(Boolean);
    for (const p of parts) {
      if (p) segments.push(p);
    }
  }

  if (segments.length === 0) return null;
  const pos = detectedPos || (isPhrase ? 'phr.' : 'word');
  return { pos, segments };
}

function mergeMeaningSegments(existingSegments, newSegments, maxLen = 48) {
  const merged = [...existingSegments];
  for (const seg of newSegments) {
    if (!seg) continue;
    const norm = seg.replace(/\s+/g, '');
    const dup = merged.some((m) => {
      const mNorm = m.replace(/\s+/g, '');
      return mNorm === norm || mNorm.includes(norm) || norm.includes(mNorm);
    });
    if (!dup) merged.push(seg);
  }

  // Pack cleanly within maxLen without cutting mid-segment if possible
  const out = [];
  let len = 0;
  for (const seg of merged) {
    const addLen = out.length === 0 ? seg.length : seg.length + 1;
    if (out.length === 0 && seg.length > maxLen) {
      out.push(seg.slice(0, maxLen).replace(/[,，、;；]+$/, ''));
      break;
    }
    if (len + addLen > maxLen) break;
    out.push(seg);
    len += addLen;
  }
  return {
    segments: merged.slice(0, 6),
    meaning: out.join('；'),
  };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  // 1. Collect all unique files and fetch them concurrently in controlled batches
  const allFiles = new Set(FREQ_ENRICH_FILES);
  for (const cfg of BOOK_CONFIGS) {
    for (const grp of cfg.orderedGroups) {
      for (const f of grp.files) allFiles.add(f);
    }
  }

  console.log(`Fetching ${allFiles.size} dictionaries from RealKai42/qwerty-learner...`);
  const fileList = Array.from(allFiles);
  const BATCH = 6;
  for (let i = 0; i < fileList.length; i += BATCH) {
    await Promise.all(
      fileList.slice(i, i + BATCH).map(async (f) => {
        try {
          await fetchDictJson(f);
        } catch (err) {
          console.warn(`[WARN] Failed to fetch ${f}: ${err.message}`);
        }
      })
    );
  }

  // 2. Build COCA frequency + global phonetic/POS enrichment map
  const cocaRankMap = new Map();
  const enrichMetaMap = new Map(); // lowerWord -> { phonetic, pos }

  const registerEnrichList = (list, isCoca = false, isOxford = false) => {
    if (!Array.isArray(list)) return;
    list.forEach((item, idx) => {
      const w = normalizeRawWord(item?.name);
      if (!w) return;
      const key = w.toLowerCase();
      if (isCoca && !cocaRankMap.has(key)) {
        cocaRankMap.set(key, idx + 1);
      } else if (isOxford && !cocaRankMap.has(key)) {
        cocaRankMap.set(key, 20500 + idx + 1);
      }

      const phonetic = formatPhonetic(item?.usphone || item?.ukphone);
      const parsed = extractPosAndMeanings(item?.trans, w.includes(' '));
      const cur = enrichMetaMap.get(key) || { phonetic: '', pos: '' };
      if (!cur.phonetic && phonetic) cur.phonetic = phonetic;
      if ((!cur.pos || cur.pos === 'word') && parsed?.pos && parsed.pos !== 'word') {
        cur.pos = parsed.pos;
      }
      enrichMetaMap.set(key, cur);
    });
  };

  registerEnrichList(jsonCache.get('coca20000.json'), true, false);
  registerEnrichList(jsonCache.get('Oxford5000.json'), false, true);
  registerEnrichList(jsonCache.get('KaoYan_2024.json'));
  registerEnrichList(jsonCache.get('KaoYan_3_T.json'));
  // Also harvest phonetics/POS from all book files so high-school/CET4/IELTS enrich PEP primary/middle
  for (const cfg of BOOK_CONFIGS) {
    for (const grp of cfg.orderedGroups) {
      for (const f of grp.files) {
        registerEnrichList(jsonCache.get(f));
      }
    }
  }

  // 3. Process the 8 books into a single canonical word registry + per-book ordered ID lists
  const masterByKey = new Map(); // lowerWord -> canonical record
  const masterList = [];
  const bookKeySets = new Map(); // bookId -> Set<lowerWord>
  const bookFullIds = {}; // bookId -> string[]
  const bookSections = {}; // bookId -> Array<{ title, short, kind, startUnit, endUnit, startIdx, endIdx, count }>
  const bookDeltaIds = {}; // retreatBookId -> string[]
  const bookSources = {};

  for (const cfg of BOOK_CONFIGS) {
    const seenInBook = new Set();
    const fullIds = [];
    const sections = [];
    const loadedSources = [];
    let nextUnitCursor = 1;

    for (const grp of cfg.orderedGroups) {
      const groupNewKeys = [];
      const startIdx = fullIds.length;

      for (const file of grp.files) {
        const list = jsonCache.get(file);
        if (!Array.isArray(list)) continue;
        loadedSources.push(file);

        for (const item of list) {
          const cleanWord = normalizeRawWord(item?.name);
          if (!cleanWord) continue;
          const key = cleanWord.toLowerCase();
          const isPhrase = cleanWord.includes(' ');
          const parsed = extractPosAndMeanings(item?.trans, isPhrase);
          if (!parsed) continue;

          const phonetic = formatPhonetic(item?.usphone || item?.ukphone);
          const enrich = enrichMetaMap.get(key);

          let rec = masterByKey.get(key);
          if (!rec) {
            const id = `v_${masterList.length + 1}`;
            const merged = mergeMeaningSegments([], parsed.segments, 48);
            if (!merged.meaning) continue;
            rec = {
              id,
              word: cleanWord,
              phonetic: phonetic || enrich?.phonetic || '',
              pos:
                parsed.pos !== 'word'
                  ? parsed.pos
                  : enrich?.pos && enrich.pos !== 'word'
                    ? enrich.pos
                    : isPhrase
                      ? 'phr.'
                      : 'word',
              meaning: merged.meaning,
              _segments: merged.segments,
              _cocaRank: cocaRankMap.get(key) ?? 99999,
            };
            masterByKey.set(key, rec);
            masterList.push(rec);
          } else {
            // Merge polysemy & backfill missing metadata
            if (!rec.phonetic && (phonetic || enrich?.phonetic)) {
              rec.phonetic = phonetic || enrich?.phonetic || '';
            }
            if (rec.pos === 'word' && parsed.pos !== 'word') {
              rec.pos = parsed.pos;
            }
            const merged = mergeMeaningSegments(rec._segments, parsed.segments, 48);
            rec._segments = merged.segments;
            rec.meaning = merged.meaning;
            // Prefer lowercase display if previous entry was all-caps or capitalized mid-sentence unless proper noun
            if (rec.word === rec.word.toUpperCase() && cleanWord !== cleanWord.toUpperCase()) {
              rec.word = cleanWord;
            }
          }

          if (!seenInBook.has(key)) {
            seenInBook.add(key);
            groupNewKeys.push(key);
          }
        }
      }

      if (grp.sortByFreq) {
        groupNewKeys.sort((a, b) => {
          const ra = masterByKey.get(a)._cocaRank;
          const rb = masterByKey.get(b)._cocaRank;
          if (ra !== rb) return ra - rb;
          // Secondary: shorter common words before rarer long compounds
          return a.length - b.length;
        });
      }

      for (const k of groupNewKeys) {
        fullIds.push(masterByKey.get(k).id);
      }
      const endIdx = fullIds.length;
      const count = endIdx - startIdx;
      if (count > 0 && grp.sectionTitle) {
        const unitSpan = Math.max(1, Math.ceil(count / UNIT_SIZE));
        const startUnit = nextUnitCursor;
        const endUnit = startUnit + unitSpan - 1;
        nextUnitCursor = endUnit + 1;
        sections.push({
          title: grp.sectionTitle,
          short: grp.sectionShort || grp.sectionTitle,
          kind: grp.sectionKind || 'textbook',
          startUnit,
          endUnit,
          startIdx,
          endIdx,
          count,
        });
      }
    }

    bookKeySets.set(cfg.id, seenInBook);
    bookFullIds[cfg.id] = fullIds;
    if (sections.length > 0) {
      bookSections[cfg.id] = sections;
    }
    bookSources[cfg.id] = loadedSources;
    const totalUnits =
      sections.length > 0
        ? sections[sections.length - 1].endUnit
        : Math.max(1, Math.ceil(fullIds.length / UNIT_SIZE));
    console.log(
      `[${cfg.id}] Full unique entries: ${fullIds.length} (${totalUnits} units)${
        sections.length > 0
          ? ' -> ' + sections.map((s) => `${s.short}[U${s.startUnit}-U${s.endUnit}:${s.count}词]`).join(' | ')
          : ''
      }`
    );
  }

  // 4. Compute fixed tiered delta views for the 5 Retreat books
  for (const cfg of BOOK_CONFIGS) {
    if (cfg.category !== 'retreat') continue;
    const excludeKeys = new Set();
    for (const exBook of cfg.deltaExcludeBooks || []) {
      const set = bookKeySets.get(exBook);
      if (set) {
        for (const k of set) excludeKeys.add(k);
      }
    }
    const idToKey = new Map();
    for (const [k, rec] of masterByKey.entries()) idToKey.set(rec.id, k);

    const deltaIds = bookFullIds[cfg.id].filter((id) => !excludeKeys.has(idToKey.get(id)));
    bookDeltaIds[cfg.id] = deltaIds;
    console.log(
      `[${cfg.id}] Delta (net-new) entries: ${deltaIds.length} (${Math.ceil(deltaIds.length / UNIT_SIZE)} units), excluded ${bookFullIds[cfg.id].length - deltaIds.length} lower-tier overlaps`
    );
  }

  // 5. Serialize compact master.json, book_index.json, and manifest.json
  if (masterList.length < 1000) {
    throw new Error(
      `Aborted writing vocab files: only ${masterList.length} entries loaded (network unavailable?)`
    );
  }
  const serialMaster = masterList.map((r) => ({
    id: r.id,
    word: r.word,
    phonetic: r.phonetic,
    pos: r.pos,
    meaning: r.meaning,
  }));

  const bookIndex = {};
  const manifestBooks = {};

  for (const cfg of BOOK_CONFIGS) {
    const fullIds = bookFullIds[cfg.id];
    const deltaIds = bookDeltaIds[cfg.id];
    const sections = bookSections[cfg.id];
    bookIndex[cfg.id] = {
      full: fullIds,
      ...(deltaIds ? { delta: deltaIds } : {}),
      ...(sections ? { sections } : {}),
    };

    const totalUnits =
      sections && sections.length > 0
        ? sections[sections.length - 1].endUnit
        : Math.max(1, Math.ceil(fullIds.length / UNIT_SIZE));

    manifestBooks[cfg.id] = {
      category: cfg.category,
      count: fullIds.length,
      units: totalUnits,
      ...(sections
        ? {
            sections: sections.map((s) => ({
              title: s.title,
              short: s.short,
              kind: s.kind,
              startUnit: s.startUnit,
              endUnit: s.endUnit,
              count: s.count,
            })),
          }
        : {}),
      ...(deltaIds
        ? {
            deltaCount: deltaIds.length,
            deltaUnits: Math.max(1, Math.ceil(deltaIds.length / UNIT_SIZE)),
          }
        : {}),
      file: '/vocab/master.json',
      sources: bookSources[cfg.id],
    };
  }

  const phraseCount = serialMaster.filter((w) => w.word.includes(' ')).length;
  const noPhoneticCount = serialMaster.filter((w) => !w.phonetic).length;
  const noPosCount = serialMaster.filter((w) => w.pos === 'word').length;

  const manifest = {
    generatedAt: new Date().toISOString(),
    sourceRepo: 'RealKai42/qwerty-learner (public/dicts)',
    masterFile: '/vocab/master.json',
    indexFile: '/vocab/book_index.json',
    uniqueTotal: serialMaster.length,
    phraseTotal: phraseCount,
    books: manifestBooks,
  };

  await fs.writeFile(path.join(OUT_DIR, 'master.json'), JSON.stringify(serialMaster), 'utf8');
  await fs.writeFile(path.join(OUT_DIR, 'book_index.json'), JSON.stringify(bookIndex), 'utf8');
  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  // Remove legacy split files so public/vocab stays lean and clean
  for (const legacy of ['primary.json', 'middle.json', 'high.json']) {
    await fs.rm(path.join(OUT_DIR, legacy), { force: true });
  }

  const masterStat = await fs.stat(path.join(OUT_DIR, 'master.json'));
  const indexStat = await fs.stat(path.join(OUT_DIR, 'book_index.json'));

  console.log('\n=== Unified Vocab Pool Generated ===');
  console.log(
    `Unique canonical entries: ${serialMaster.length} (phrases: ${phraseCount}, missing phonetic: ${noPhoneticCount}, generic POS 'word': ${noPosCount})`
  );
  console.log(
    `Disk size: master.json=${(masterStat.size / 1024).toFixed(1)} KB, book_index.json=${(indexStat.size / 1024).toFixed(1)} KB`
  );
  console.log(JSON.stringify(manifest.books, null, 2));
}

main().catch((err) => {
  console.error('Vocab import failed:', err);
  process.exit(1);
});
