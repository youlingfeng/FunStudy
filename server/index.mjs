import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Server as SocketIOServer } from 'socket.io';
import { initGachaModule } from './gachaModule.mjs';
import { initSectModule } from './sectModule.mjs';

const PORT = Number(process.env.PORT || 3001);
const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const VOCAB_DIR = path.resolve(process.cwd(), 'public', 'vocab');
const DIST_DIR = path.resolve(process.cwd(), 'dist');
fs.mkdirSync(DATA_DIR, { recursive: true });

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

// ===== PERSISTENT TOKEN SECRET =====
const SECRET_FILE = path.join(DATA_DIR, '.secret');
let TOKEN_SECRET = process.env.FUNSTUDY_SECRET || '';
if (!TOKEN_SECRET) {
  if (fs.existsSync(SECRET_FILE)) {
    TOKEN_SECRET = fs.readFileSync(SECRET_FILE, 'utf8').trim();
  } else {
    TOKEN_SECRET = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, TOKEN_SECRET, 'utf8');
  }
}

// ===== SQLITE DATABASE =====
const ADMIN_USERNAMES = new Set(['游凌枫']);
const db = new DatabaseSync(path.join(DATA_DIR, 'funstudy.sqlite'));
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    status TEXT NOT NULL DEFAULT 'active',
    invite_code TEXT UNIQUE NOT NULL,
    invited_by TEXT,
    invited_count INTEGER NOT NULL DEFAULT 0,
    profile_json TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

const DEFAULT_GUEST_TRIAL_MINUTES = 5;

function getGuestTrialMinutes() {
  const row = db
    .prepare("SELECT value FROM app_settings WHERE key = 'guest_trial_minutes'")
    .get();
  if (!row) return DEFAULT_GUEST_TRIAL_MINUTES;
  const parsed = Number(row.value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1440) {
    return DEFAULT_GUEST_TRIAL_MINUTES;
  }
  return Math.floor(parsed);
}

function setGuestTrialMinutes(minutes) {
  const safe = Math.max(0, Math.min(1440, Math.floor(Number(minutes))));
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('guest_trial_minutes', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(String(safe), Date.now());
  return safe;
}

function ensureUserSchemaAndAdmins() {
  const cols = db
    .prepare('PRAGMA table_info(users)')
    .all()
    .map((c) => c.name);
  if (!cols.includes('role')) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
  }
  if (!cols.includes('status')) {
    db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
  }
  for (const adminName of ADMIN_USERNAMES) {
    db.prepare("UPDATE users SET role = 'admin', status = 'active' WHERE username = ?").run(
      adminName
    );
  }
}
ensureUserSchemaAndAdmins();

// ===== CRYPTO & TOKEN HELPERS =====
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = String(stored).split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signToken(payload) {
  const body = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function generateCode(len = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function defaultProfile(username) {
  return {
    playerName: username,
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
    ownedCharacters: ['lin_qingfeng', 'su_hongxiu'],
    ownedSkins: ['lin_t1', 'su_t1', 'mo_t1', 'gu_t1', 'yun_t1', 'tie_t1'],
    equippedCharacterId: 'lin_qingfeng',
    equippedSkins: {
      lin_qingfeng: 'lin_t1',
      su_hongxiu: 'su_t1',
      mo_chen: 'mo_t1',
      gu_changge: 'gu_t1',
      yun_nishang: 'yun_t1',
      tie_zhan: 'tie_t1',
    },
    ownedWeapons: [],
    equippedWeaponId: null,
    ownedArtifacts: [],
    equippedArtifactId: null,
    ownedPets: [],
    equippedPetId: null,
    wrongWords: {},
  };
}

// ===== VOCABULARY LOADER FOR SERVER-AUTHORITATIVE ONLINE PK & SECT TASKS =====
const ALL_BOOK_IDS = ['primary', 'middle', 'high', 'cet4', 'cet6', 'kaoyan', 'ielts', 'toefl'];
const vocabPools = Object.fromEntries(ALL_BOOK_IDS.map((id) => [id, []]));
const vocabMaxUnits = {
  primary: 34,
  middle: 62,
  high: 131,
  cet4: 53,
  cet6: 59,
  kaoyan: 96,
  ielts: 72,
  toefl: 86,
};

const masterPath = path.join(VOCAB_DIR, 'master.json');
const indexPath = path.join(VOCAB_DIR, 'book_index.json');
if (fs.existsSync(masterPath) && fs.existsSync(indexPath)) {
  try {
    const masterList = JSON.parse(fs.readFileSync(masterPath, 'utf8'));
    const bookIndex = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
    const masterMap = new Map(masterList.map((entry) => [entry.id, entry]));
    for (const bookId of ALL_BOOK_IDS) {
      const idList = Array.isArray(bookIndex[bookId]?.full) ? bookIndex[bookId].full : [];
      const sections = Array.isArray(bookIndex[bookId]?.sections) ? bookIndex[bookId].sections : null;
      const resolveUnit = (idx) => {
        if (sections && sections.length > 0) {
          for (const sec of sections) {
            if (idx >= sec.startIdx && idx < sec.endIdx) {
              return sec.startUnit + Math.floor((idx - sec.startIdx) / 50);
            }
          }
        }
        return Math.floor(idx / 50) + 1;
      };
      const built = [];
      let maxU = 1;
      for (let i = 0; i < idList.length; i++) {
        const entry = masterMap.get(idList[i]);
        if (!entry) continue;
        const unit = resolveUnit(i);
        if (unit > maxU) maxU = unit;
        built.push({
          id: entry.id,
          word: entry.word,
          phonetic: entry.phonetic,
          pos: entry.pos,
          meaning: entry.meaning,
          book: bookId,
          unit,
        });
      }
      vocabPools[bookId] = built;
      vocabMaxUnits[bookId] = maxU;
    }
  } catch (err) {
    console.warn('[Server] Failed to parse master.json / book_index.json:', err.message);
  }
} else {
  // Legacy fallback if split files exist
  for (const bookId of ['primary', 'middle', 'high']) {
    const filePath = path.join(VOCAB_DIR, `${bookId}.json`);
    if (fs.existsSync(filePath)) {
      try {
        vocabPools[bookId] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const maxU = vocabPools[bookId].reduce((acc, w) => Math.max(acc, Number(w.unit) || 1), 1);
        vocabMaxUnits[bookId] = maxU;
      } catch {
        vocabPools[bookId] = [];
      }
    }
  }
}
console.log(
  `[Server] Loaded unified vocab pools: ${ALL_BOOK_IDS.map((id) => `${id}=${vocabPools[id].length}(${vocabMaxUnits[id]}u)`).join(', ')}`
);

const ALLOWED_QUESTION_COUNTS = [10, 15, 20, 30];
const BOOK_LABELS = {
  primary: '小学英语',
  middle: '初中英语',
  high: '高中英语',
  cet4: '四级英语',
  cet6: '六级英语',
  kaoyan: '考研英语',
  ielts: '雅思英语',
  toefl: '托福英语',
};
const MATH_LABELS = { math_low: '数学低段', math_mid: '数学中段', math_high: '数学高段' };

function normalizeOnlineRule(raw = {}) {
  const subjectId = raw.subjectId === 'math' ? 'math' : 'english';
  const bookId = vocabPools[raw.bookId]?.length ? raw.bookId : 'primary';
  const mathGradeId = ['math_low', 'math_mid', 'math_high'].includes(raw.mathGradeId)
    ? raw.mathGradeId
    : 'math_low';
  const maxUnitsForBook = vocabMaxUnits[bookId] || 14;
  const unitScope = ['cumulative', 'single', 'all'].includes(raw.unitScope)
    ? raw.unitScope
    : 'cumulative';
  const parsedMaxUnit = Math.floor(Number(raw.maxUnit) || maxUnitsForBook);
  const maxUnit =
    unitScope === 'all'
      ? maxUnitsForBook
      : Math.max(1, Math.min(maxUnitsForBook, parsedMaxUnit));
  const parsedCount = Math.floor(Number(raw.questionCount) || 10);
  const questionCount = ALLOWED_QUESTION_COUNTS.includes(parsedCount) ? parsedCount : 10;
  return { subjectId, bookId, mathGradeId, unitScope, maxUnit, questionCount };
}

function formatOnlineRuleLabel(rule) {
  const maxUnitsForBook = vocabMaxUnits[rule.bookId] || 14;
  if (rule.subjectId === 'math') {
    return `${MATH_LABELS[rule.mathGradeId] || '小学数学'} · ${rule.questionCount}题`;
  }
  const bookName = BOOK_LABELS[rule.bookId] || '小学英语';
  let scopeText = '全卷随机';
  if (rule.unitScope === 'single') {
    scopeText = `第${rule.maxUnit}单元`;
  } else if (rule.unitScope === 'cumulative' && rule.maxUnit < maxUnitsForBook) {
    scopeText = rule.maxUnit === 1 ? '第1单元' : `1~${rule.maxUnit}单元`;
  }
  return `${bookName} · ${scopeText} · ${rule.questionCount}题`;
}

// ===== FAIR COSMETIC-ONLY COMBAT CONFIG (NO REALM/GEAR/CHAR ATK OR HP BONUSES!) =====
const CHAR_STATS = {
  lin_qingfeng: {
    hpBonus: 1.0,
    atkBonus: 1.0,
    critBonus: 0,
    ultMult: 2.0,
    ultName: '万剑归宗',
    ultSub: '青莲剑域 · 剑影凌霄',
  },
  su_hongxiu: {
    hpBonus: 1.0,
    atkBonus: 1.0,
    critBonus: 0,
    ultMult: 2.0,
    ultName: '红莲焚天诀',
    ultSub: '业火莲华 · 绯焰凌空',
  },
  mo_chen: {
    hpBonus: 1.0,
    atkBonus: 1.0,
    critBonus: 0,
    ultMult: 2.0,
    ultName: '九霄神雷引',
    ultSub: '天机符阵 · 紫霄降雷',
  },
  gu_changge: {
    hpBonus: 1.0,
    atkBonus: 1.0,
    critBonus: 0,
    ultMult: 2.0,
    ultName: '山河画卷斩',
    ultSub: '太虚风云 · 泼墨山河',
  },
  yun_nishang: {
    hpBonus: 1.0,
    atkBonus: 1.0,
    critBonus: 0,
    ultMult: 2.0,
    ultName: '九转花语阵',
    ultSub: '灵蝶花雨 · 青莲流辉',
  },
  tie_zhan: {
    hpBonus: 1.0,
    atkBonus: 1.0,
    critBonus: 0,
    ultMult: 2.0,
    ultName: '苍龙裂地斩',
    ultSub: '霸刀无双 · 金龙破空',
  },
};

function computeStats(_realmIndex, charId, _weaponId, _artifactId) {
  const c = CHAR_STATS[charId] || CHAR_STATS.lin_qingfeng;
  return {
    maxHp: 200,
    baseAttack: 20,
    critWindowMs: 2800,
    charMeta: c,
  };
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function drawOnlineMathQuestion(gradeId) {
  let prompt = '';
  let ans = 0;
  let tag = '小学速算';
  let explanation = '';

  if (gradeId === 'math_high') {
    const k = randInt(1, 3);
    if (k === 1) {
      const a = randInt(2, 8);
      const x = randInt(3, 14);
      const b = randInt(3, 18);
      const rhs = a * x + b;
      tag = '简易方程';
      prompt = `方程 ${a}x + ${b} = ${rhs}，求 x = ?`;
      ans = x;
      explanation = `${a}x = ${rhs - b}，故 x = ${x}`;
    } else if (k === 2) {
      const base = [100, 120, 150, 200, 240, 300, 400][randInt(0, 6)];
      const pct = [10, 15, 20, 25, 30, 40, 50][randInt(0, 6)];
      ans = Math.round((base * pct) / 100);
      tag = '百分数';
      prompt = `${base} 的 ${pct}% 是多少？`;
      explanation = `${base} × ${pct}% = ${ans}`;
    } else {
      const pairs = [[2.5, 4], [1.25, 8], [1.5, 6], [2.4, 5], [3.5, 4], [0.5, 18]];
      const [a, b] = pairs[randInt(0, pairs.length - 1)];
      ans = Math.round(a * b * 100) / 100;
      tag = '小数巧算';
      prompt = `${a} × ${b} = ?`;
      explanation = `${a} × ${b} = ${ans}`;
    }
  } else if (gradeId === 'math_mid') {
    const k = randInt(1, 3);
    if (k === 1) {
      const a = randInt(12, 42);
      const b = randInt(3, 9);
      ans = a * b;
      tag = '多位乘法';
      prompt = `${a} × ${b} = ?`;
      explanation = `${a} × ${b} = ${ans}`;
    } else if (k === 2) {
      const a = randInt(6, 20);
      const b = randInt(5, 18);
      const c = randInt(2, 6);
      ans = (a + b) * c;
      tag = '括号混合运算';
      prompt = `(${a} + ${b}) × ${c} = ?`;
      explanation = `先算 ${a}+${b}=${a + b}，再乘 ${c} 得 ${ans}`;
    } else {
      const d = randInt(4, 12);
      const q = randInt(11, 24);
      ans = q;
      tag = '多位除法';
      prompt = `${d * q} ÷ ${d} = ?`;
      explanation = `${d} × ${q} = ${d * q}`;
    }
  } else {
    const k = randInt(1, 3);
    if (k === 1) {
      const a = randInt(12, 65);
      const b = randInt(9, 98 - a);
      ans = a + b;
      tag = '百内加法';
      prompt = `${a} + ${b} = ?`;
      explanation = `${a} + ${b} = ${ans}`;
    } else if (k === 2) {
      const a = randInt(2, 9);
      const b = randInt(2, 9);
      ans = a * b;
      tag = '九九乘法';
      prompt = `${a} × ${b} = ?`;
      explanation = `${a} × ${b} = ${ans}`;
    } else {
      const d = randInt(2, 9);
      const q = randInt(2, 9);
      ans = q;
      tag = '表内除法';
      prompt = `${d * q} ÷ ${d} = ?`;
      explanation = `${d} × ${q} = ${d * q}`;
    }
  }

  const ansStr = String(ans);
  const set = new Set([ansStr]);
  for (const cand of shuffle([ans + 1, ans - 1, ans + 2, ans - 2, ans + 10, ans - 10, ans + 3])) {
    if (set.size >= 4) break;
    if (cand >= 0) set.add(String(cand));
  }
  const options = shuffle(Array.from(set));
  const correctIndex = options.indexOf(ansStr);
  const id = `math_online_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;

  return {
    id,
    mode: 'math_choice',
    prompt,
    subPrompt: `小学数学 · ${tag}`,
    options,
    correctIndex,
    sourceWord: {
      id,
      word: prompt,
      phonetic: `答案：${ansStr}`,
      pos: `[${tag}]`,
      meaning: explanation,
      book: 'primary',
    },
  };
}

function drawOnlineQuestion(
  bookId,
  usedIds,
  subjectId = 'english',
  mathGradeId = 'math_low',
  unitScope = 'all',
  maxUnit = 999
) {
  if (subjectId === 'math') {
    return drawOnlineMathQuestion(mathGradeId);
  }
  const fullPool = vocabPools[bookId]?.length ? vocabPools[bookId] : vocabPools.primary;
  let pool = fullPool;
  if (unitScope === 'single') {
    const filtered = fullPool.filter((w) => (Number(w.unit) || 1) === maxUnit);
    if (filtered.length > 0) pool = filtered;
  } else if (unitScope === 'cumulative') {
    const filtered = fullPool.filter((w) => (Number(w.unit) || 1) <= maxUnit);
    if (filtered.length > 0) pool = filtered;
  }

  let candidates = pool.filter((w) => !usedIds.has(w.id));
  if (candidates.length === 0) {
    usedIds.clear();
    candidates = [...pool];
  }
  const target = candidates[Math.floor(Math.random() * candidates.length)];
  usedIds.add(target.id);

  const mode = Math.random() < 0.72 ? 'en_to_zh' : 'zh_to_en';
  const samePos = fullPool.filter(
    (w) => w.id !== target.id && w.pos === target.pos && w.meaning !== target.meaning
  );
  const others = fullPool.filter((w) => w.id !== target.id && w.meaning !== target.meaning);
  const distractors = [];
  const usedMean = new Set([target.meaning]);
  for (const src of [samePos, others]) {
    for (const item of shuffle(src)) {
      if (distractors.length >= 3) break;
      if (!usedMean.has(item.meaning)) {
        distractors.push(item);
        usedMean.add(item.meaning);
      }
    }
  }
  const choices = shuffle([target, ...distractors]);
  const correctIndex = choices.findIndex((c) => c.id === target.id);

  if (mode === 'zh_to_en') {
    return {
      id: `${target.id}_${Date.now()}`,
      mode,
      prompt: target.meaning,
      subPrompt: `${target.pos !== 'word' ? '词性 ' + target.pos + ' · ' : ''}选出对应英文单词`,
      speakText: target.word,
      options: choices.map((c) => c.word),
      correctIndex,
      sourceWord: target,
    };
  }
  return {
    id: `${target.id}_${Date.now()}`,
    mode: 'en_to_zh',
    prompt: target.word,
    subPrompt: `${target.phonetic}${target.pos !== 'word' ? '  ' + target.pos : ''}`,
    speakText: target.word,
    options: choices.map((c) => c.meaning),
    correctIndex,
    sourceWord: target,
  };
}

// ===== HTTP REST HANDLER =====
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(data));
}

function getAuthUserFromReq(req) {
  const auth = req.headers['authorization'] || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const payload = verifyToken(token);
  if (!payload?.userId) return null;
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.userId);
  return row || null;
}

function formatAuthUser(row) {
  return {
    id: row.id,
    username: row.username,
    role: row.role === 'admin' ? 'admin' : 'user',
    status: row.status === 'banned' ? 'banned' : 'active',
    inviteCode: row.invite_code,
    invitedCount: Number(row.invited_count) || 0,
    invitedBy: row.invited_by || null,
  };
}

function computeSubjectProgress(p = {}) {
  const pUnits = vocabMaxUnits.primary || 35;
  const mUnits = vocabMaxUnits.middle || 63;
  const hUnits = vocabMaxUnits.high || 130;
  const totalEng = pUnits + mUnits + hUnits;

  const ec = p.englishCampaign || {};
  const englishClearedCount =
    (ec.primary?.clearedUnits?.length || 0) +
    (ec.middle?.clearedUnits?.length || 0) +
    (ec.high?.clearedUnits?.length || 0);

  let englishUnlockedStage = 1;
  if (
    (ec.high?.unlockedUnit || 0) > 0 &&
    ((ec.middle?.clearedUnits?.length || 0) >= mUnits ||
      (ec.high?.clearedUnits?.length || 0) > 0 ||
      (ec.high?.unlockedUnit || 0) > 1)
  ) {
    englishUnlockedStage = Math.min(totalEng, pUnits + mUnits + Math.max(1, ec.high?.unlockedUnit || 1));
  } else if (
    (ec.middle?.unlockedUnit || 0) > 0 &&
    ((ec.primary?.clearedUnits?.length || 0) >= pUnits ||
      (ec.middle?.clearedUnits?.length || 0) > 0 ||
      (ec.middle?.unlockedUnit || 0) > 1)
  ) {
    englishUnlockedStage = Math.min(totalEng, pUnits + Math.max(1, ec.middle?.unlockedUnit || 1));
  } else {
    englishUnlockedStage = Math.max(1, Math.min(pUnits, ec.primary?.unlockedUnit || 1));
  }

  const mc = p.mathCampaign || {};
  const mathClearedCount =
    (mc.math_low?.clearedStages?.length || 0) +
    (mc.math_mid?.clearedStages?.length || 0) +
    (mc.math_high?.clearedStages?.length || 0);

  let mathUnlockedStage = 1;
  if (
    (mc.math_high?.unlockedStage || 0) > 0 &&
    ((mc.math_mid?.clearedStages?.length || 0) >= 10 ||
      (mc.math_high?.clearedStages?.length || 0) > 0 ||
      (mc.math_high?.unlockedStage || 0) > 1)
  ) {
    mathUnlockedStage = Math.min(30, 20 + Math.max(1, mc.math_high?.unlockedStage || 1));
  } else if (
    (mc.math_mid?.unlockedStage || 0) > 0 &&
    ((mc.math_low?.clearedStages?.length || 0) >= 10 ||
      (mc.math_mid?.clearedStages?.length || 0) > 0 ||
      (mc.math_mid?.unlockedStage || 0) > 1)
  ) {
    mathUnlockedStage = Math.min(30, 10 + Math.max(1, mc.math_mid?.unlockedStage || 1));
  } else {
    mathUnlockedStage = Math.max(1, Math.min(10, mc.math_low?.unlockedStage || 1));
  }

  return {
    englishClearedCount,
    englishUnlockedStage,
    mathClearedCount,
    mathUnlockedStage,
  };
}

function formatAdminUserRecord(row) {
  let p = {};
  try {
    p = JSON.parse(row.profile_json || '{}') || {};
  } catch {
    p = {};
  }
  const equippedCharacterId = p.equippedCharacterId || 'lin_qingfeng';
  const sp = computeSubjectProgress(p);
  return {
    id: row.id,
    username: row.username,
    role: row.role === 'admin' ? 'admin' : 'user',
    status: row.status === 'banned' ? 'banned' : 'active',
    isCoreAdmin: ADMIN_USERNAMES.has(row.username),
    inviteCode: row.invite_code,
    invitedBy: row.invited_by || null,
    invitedCount: Number(row.invited_count) || 0,
    createdAt: Number(row.created_at) || 0,
    updatedAt: Number(row.updated_at) || 0,
    playerName: p.playerName || row.username,
    realmIndex: Math.max(0, Math.min(70, Number(p.realmIndex) || 0)),
    englishClearedCount: sp.englishClearedCount,
    englishUnlockedStage: sp.englishUnlockedStage,
    mathClearedCount: sp.mathClearedCount,
    mathUnlockedStage: sp.mathUnlockedStage,
    spiritStones: Math.max(0, Number(p.spiritStones) || 0),
    gachaTickets: Math.max(0, Number(p.gachaTickets) || 0),
    totalWins: Math.max(0, Number(p.totalWins) || 0),
    totalMatches: Math.max(0, Number(p.totalMatches) || 0),
    bestCombo: Math.max(0, Number(p.bestCombo) || 0),
    pendingTribulations: Math.max(0, Number(p.pendingTribulations) || 0),
    tribulationFailCount: Math.max(0, Number(p.tribulationFailCount) || 0),
    tribulationCooldownUntil: p.tribulationCooldownUntil ?? null,
    wrongWordsCount:
      p.wrongWords && typeof p.wrongWords === 'object' ? Object.keys(p.wrongWords).length : 0,
    ownedCharactersCount: Array.isArray(p.ownedCharacters) ? p.ownedCharacters.length : 0,
    ownedSkinsCount: Array.isArray(p.ownedSkins) ? p.ownedSkins.length : 0,
    equippedCharacterId,
    equippedSkinId: p.equippedSkins?.[equippedCharacterId] || 'lin_t1',
  };
}

function requireAdmin(req, res) {
  const row = getAuthUserFromReq(req);
  if (!row) {
    sendJson(res, 401, { error: '未登录或会话已过期' });
    return null;
  }
  if (row.status === 'banned') {
    sendJson(res, 403, { error: '该账号已被仙门封禁，请联系管理员' });
    return null;
  }
  if (row.role !== 'admin') {
    sendJson(res, 403, { error: '权限不足：仅仙门管理员可访问' });
    return null;
  }
  return row;
}

const sectModule = initSectModule({
  db,
  vocabPools,
  vocabMaxUnits,
  sendJson,
  readBody,
  getAuthUserFromReq,
  requireAdmin,
  defaultProfile,
  generateCode,
});

const gachaModule = initGachaModule({
  db,
  sendJson,
  readBody,
  getAuthUserFromReq,
  requireAdmin,
  defaultProfile,
});

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = url.pathname;

  // Let Socket.IO handle its own polling/upgrade endpoints cleanly
  if (pathname.startsWith('/socket.io')) {
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
    return;
  }

  try {
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        vocabCounts: Object.fromEntries(ALL_BOOK_IDS.map((id) => [id, vocabPools[id].length])),
        activeRooms: rooms.size,
      });
    }

    if (req.method === 'GET' && pathname === '/api/config') {
      return sendJson(res, 200, {
        guestTrialMinutes: getGuestTrialMinutes(),
      });
    }

    if (req.method === 'POST' && pathname === '/api/auth/register') {
      const body = await readBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      const inviteCodeInput = String(body.inviteCode || '').trim().toUpperCase();

      if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]{2,16}$/.test(username)) {
        return sendJson(res, 400, { error: '道号/用户名需为 2~16 位中英文或数字' });
      }
      if (password.length < 4 || password.length > 32) {
        return sendJson(res, 400, { error: '密码长度需在 4~32 位之间' });
      }

      const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (existing) {
        return sendJson(res, 409, { error: '该用户名已被占用，请更换道号' });
      }

      let inviterRow = null;
      let inviteBonusStones = 0;
      if (inviteCodeInput) {
        inviterRow = db
          .prepare('SELECT * FROM users WHERE invite_code = ?')
          .get(inviteCodeInput);
        if (!inviterRow) {
          return sendJson(res, 400, { error: '无效的道友邀请码，请检查后重试' });
        }
        inviteBonusStones = 150;
      }

      const baseProf = body.initialProfile
        ? { ...defaultProfile(username), ...body.initialProfile }
        : defaultProfile(username);
      baseProf.spiritStones = (Number(baseProf.spiritStones) || 120) + inviteBonusStones;
      if (!baseProf.playerName || baseProf.playerName === '青云剑修') {
        baseProf.playerName = username;
      }

      const userId = crypto.randomUUID();
      let myInviteCode = generateCode(6);
      while (db.prepare('SELECT id FROM users WHERE invite_code = ?').get(myInviteCode)) {
        myInviteCode = generateCode(6);
      }

      const now = Date.now();
      const initialRole = ADMIN_USERNAMES.has(username) ? 'admin' : 'user';
      db.prepare(
        `INSERT INTO users (id, username, password_hash, role, status, invite_code, invited_by, invited_count, profile_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'active', ?, ?, 0, ?, ?, ?)`
      ).run(
        userId,
        username,
        hashPassword(password),
        initialRole,
        myInviteCode,
        inviterRow ? inviterRow.username : null,
        JSON.stringify(baseProf),
        now,
        now
      );

      // Reward inviter with +150 spirit stones
      if (inviterRow) {
        try {
          const invProf = JSON.parse(inviterRow.profile_json);
          invProf.spiritStones = (Number(invProf.spiritStones) || 0) + 150;
          db.prepare(
            `UPDATE users SET invited_count = invited_count + 1, profile_json = ?, updated_at = ? WHERE id = ?`
          ).run(JSON.stringify(invProf), now, inviterRow.id);
        } catch {
          // ignore
        }
      }

      const token = signToken({ userId, username });
      return sendJson(res, 200, {
        token,
        user: {
          id: userId,
          username,
          role: initialRole,
          status: 'active',
          inviteCode: myInviteCode,
          invitedCount: 0,
          invitedBy: inviterRow ? inviterRow.username : null,
        },
        profile: baseProf,
        inviteBonusStones,
      });
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');

      const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
      if (!row || !verifyPassword(password, row.password_hash)) {
        return sendJson(res, 401, { error: '用户名或密码错误' });
      }
      if (row.status === 'banned') {
        return sendJson(res, 403, { error: '该账号已被仙门封禁，请联系管理员' });
      }

      const token = signToken({ userId: row.id, username: row.username });
      return sendJson(res, 200, {
        token,
        user: formatAuthUser(row),
        profile: JSON.parse(row.profile_json),
      });
    }

    if (req.method === 'GET' && pathname === '/api/profile') {
      const row = getAuthUserFromReq(req);
      if (!row) return sendJson(res, 401, { error: '未登录或会话已过期' });
      if (row.status === 'banned') {
        return sendJson(res, 403, { error: '该账号已被仙门封禁，请联系管理员' });
      }
      return sendJson(res, 200, {
        user: formatAuthUser(row),
        profile: JSON.parse(row.profile_json),
      });
    }

    if (req.method === 'PUT' && pathname === '/api/profile/sync') {
      const row = getAuthUserFromReq(req);
      if (!row) return sendJson(res, 401, { error: '未登录' });
      if (row.status === 'banned') {
        return sendJson(res, 403, { error: '该账号已被仙门封禁，无法同步存档' });
      }
      const body = await readBody(req);
      if (!body.profile || typeof body.profile !== 'object') {
        return sendJson(res, 400, { error: '存档数据无效' });
      }
      db.prepare('UPDATE users SET profile_json = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(body.profile),
        Date.now(),
        row.id
      );
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname === '/api/admin/users') {
      const adminRow = requireAdmin(req, res);
      if (!adminRow) return;
      const rows = db
        .prepare(
          "SELECT * FROM users ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, updated_at DESC"
        )
        .all();
      const users = rows.map(formatAdminUserRecord);
      const summary = {
        totalUsers: users.length,
        activeUsers: users.filter((u) => u.status === 'active').length,
        bannedUsers: users.filter((u) => u.status === 'banned').length,
        adminUsers: users.filter((u) => u.role === 'admin').length,
        totalSpiritStones: users.reduce((acc, u) => acc + u.spiritStones, 0),
        activeRooms: rooms.size,
      };
      return sendJson(res, 200, {
        summary,
        users,
        settings: {
          guestTrialMinutes: getGuestTrialMinutes(),
          ...sectModule.getSectSettings(),
        },
      });
    }

    if (req.method === 'PUT' && pathname === '/api/admin/settings') {
      const adminRow = requireAdmin(req, res);
      if (!adminRow) return;
      const body = await readBody(req);
      let trialSaved = getGuestTrialMinutes();
      if (body.guestTrialMinutes !== undefined) {
        const raw = Number(body.guestTrialMinutes);
        if (!Number.isFinite(raw) || !Number.isInteger(raw) || raw < 0 || raw > 1440) {
          return sendJson(res, 400, { error: '试玩分钟数需为 0 ~ 1440 之间的整数（0 表示关闭试玩）' });
        }
        trialSaved = setGuestTrialMinutes(raw);
      }
      const sectLimitsSaved = sectModule.updateSectSettings(body);
      return sendJson(res, 200, {
        ok: true,
        settings: {
          guestTrialMinutes: trialSaved,
          ...sectLimitsSaved,
        },
      });
    }

    const adminUserMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (req.method === 'PUT' && adminUserMatch) {
      const adminRow = requireAdmin(req, res);
      if (!adminRow) return;
      const targetId = decodeURIComponent(adminUserMatch[1]);
      const targetRow = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
      if (!targetRow) {
        return sendJson(res, 404, { error: '未找到目标用户' });
      }

      const body = await readBody(req);
      const isCoreAdmin = ADMIN_USERNAMES.has(targetRow.username);
      const isSelf = targetRow.id === adminRow.id;

      let nextRole = targetRow.role === 'admin' ? 'admin' : 'user';
      if (body.role !== undefined) {
        if (body.role !== 'admin' && body.role !== 'user') {
          return sendJson(res, 400, { error: '无效的角色类型' });
        }
        if ((isCoreAdmin || isSelf) && body.role !== 'admin') {
          return sendJson(res, 400, { error: '不可移除核心管理员或当前登录账号的管理员权限' });
        }
        nextRole = body.role;
      }

      let nextStatus = targetRow.status === 'banned' ? 'banned' : 'active';
      if (body.status !== undefined) {
        if (body.status !== 'active' && body.status !== 'banned') {
          return sendJson(res, 400, { error: '无效的账号状态' });
        }
        if ((isCoreAdmin || isSelf) && body.status === 'banned') {
          return sendJson(res, 400, { error: '不可封禁核心管理员或当前登录账号' });
        }
        nextStatus = body.status;
      }

      let nextPasswordHash = targetRow.password_hash;
      if (body.newPassword !== undefined && String(body.newPassword).length > 0) {
        const pwd = String(body.newPassword);
        if (pwd.length < 4 || pwd.length > 32) {
          return sendJson(res, 400, { error: '重置密码长度需在 4~32 位之间' });
        }
        nextPasswordHash = hashPassword(pwd);
      }

      let profile;
      try {
        profile = { ...defaultProfile(targetRow.username), ...JSON.parse(targetRow.profile_json) };
      } catch {
        profile = defaultProfile(targetRow.username);
      }

      if (body.playerName !== undefined) {
        const name = String(body.playerName).trim();
        if (name.length < 2 || name.length > 16) {
          return sendJson(res, 400, { error: '道号长度需在 2~16 个字符之间' });
        }
        profile.playerName = name;
      }

      if (body.spiritStones !== undefined) {
        const stones = Math.floor(Number(body.spiritStones));
        if (!Number.isFinite(stones) || stones < 0 || stones > 999_999_999) {
          return sendJson(res, 400, { error: '灵石数量需为 0 ~ 999,999,999 的整数' });
        }
        profile.spiritStones = stones;
      }

      if (body.spiritStonesDelta !== undefined) {
        const delta = Math.floor(Number(body.spiritStonesDelta));
        if (!Number.isFinite(delta)) {
          return sendJson(res, 400, { error: '灵石增减值无效' });
        }
        profile.spiritStones = Math.max(
          0,
          Math.min(999_999_999, (Number(profile.spiritStones) || 0) + delta)
        );
      }

      if (body.gachaTickets !== undefined) {
        const t = Math.floor(Number(body.gachaTickets));
        if (!Number.isFinite(t) || t < 0 || t > 99_999) {
          return sendJson(res, 400, { error: '天机签数量需为 0 ~ 99,999 的整数' });
        }
        profile.gachaTickets = t;
      }

      if (body.realmIndex !== undefined) {
        const idx = Math.floor(Number(body.realmIndex));
        if (!Number.isFinite(idx) || idx < 0 || idx > 70) {
          return sendJson(res, 400, { error: '境界索引需在 0 ~ 70 之间' });
        }
        profile.realmIndex = idx;
      }

      if (body.englishUnlockedStage !== undefined) {
        const pU = vocabMaxUnits.primary || 35;
        const mU = vocabMaxUnits.middle || 63;
        const hU = vocabMaxUnits.high || 130;
        const totalE = pU + mU + hU;
        const target = Math.max(1, Math.min(totalE, Math.floor(Number(body.englishUnlockedStage) || 1)));
        const ec = profile.englishCampaign || {
          primary: { unlockedUnit: 1, clearedUnits: [], checkpoints: {} },
          middle: { unlockedUnit: 0, clearedUnits: [], checkpoints: {} },
          high: { unlockedUnit: 0, clearedUnits: [], checkpoints: {} },
        };
        if (target <= pU) {
          ec.primary = { ...(ec.primary || { clearedUnits: [], checkpoints: {} }), unlockedUnit: target };
          ec.middle = { ...(ec.middle || { clearedUnits: [], checkpoints: {} }), unlockedUnit: 0 };
          ec.high = { ...(ec.high || { clearedUnits: [], checkpoints: {} }), unlockedUnit: 0 };
        } else if (target <= pU + mU) {
          ec.primary = { ...(ec.primary || { clearedUnits: [], checkpoints: {} }), unlockedUnit: pU };
          ec.middle = { ...(ec.middle || { clearedUnits: [], checkpoints: {} }), unlockedUnit: target - pU };
          ec.high = { ...(ec.high || { clearedUnits: [], checkpoints: {} }), unlockedUnit: 0 };
        } else {
          ec.primary = { ...(ec.primary || { clearedUnits: [], checkpoints: {} }), unlockedUnit: pU };
          ec.middle = { ...(ec.middle || { clearedUnits: [], checkpoints: {} }), unlockedUnit: mU };
          ec.high = { ...(ec.high || { clearedUnits: [], checkpoints: {} }), unlockedUnit: target - pU - mU };
        }
        profile.englishCampaign = ec;
      }

      if (body.mathUnlockedStage !== undefined) {
        const targetM = Math.max(1, Math.min(30, Math.floor(Number(body.mathUnlockedStage) || 1)));
        const mc = profile.mathCampaign || {
          math_low: { unlockedStage: 1, clearedStages: [] },
          math_mid: { unlockedStage: 0, clearedStages: [] },
          math_high: { unlockedStage: 0, clearedStages: [] },
        };
        if (targetM <= 10) {
          mc.math_low = { ...(mc.math_low || { clearedStages: [] }), unlockedStage: targetM };
          mc.math_mid = { ...(mc.math_mid || { clearedStages: [] }), unlockedStage: 0 };
          mc.math_high = { ...(mc.math_high || { clearedStages: [] }), unlockedStage: 0 };
        } else if (targetM <= 20) {
          mc.math_low = { ...(mc.math_low || { clearedStages: [] }), unlockedStage: 10 };
          mc.math_mid = { ...(mc.math_mid || { clearedStages: [] }), unlockedStage: targetM - 10 };
          mc.math_high = { ...(mc.math_high || { clearedStages: [] }), unlockedStage: 0 };
        } else {
          mc.math_low = { ...(mc.math_low || { clearedStages: [] }), unlockedStage: 10 };
          mc.math_mid = { ...(mc.math_mid || { clearedStages: [] }), unlockedStage: 10 };
          mc.math_high = { ...(mc.math_high || { clearedStages: [] }), unlockedStage: targetM - 20 };
        }
        profile.mathCampaign = mc;
      }

      if (body.pendingTribulations !== undefined) {
        const pt = Math.floor(Number(body.pendingTribulations));
        if (!Number.isFinite(pt) || pt < 0 || pt > 1) {
          return sendJson(res, 400, { error: '应劫资格仅支持 0 或 1' });
        }
        profile.pendingTribulations = pt;
      }

      if (body.clearTribulationCooldown) {
        profile.tribulationCooldownUntil = null;
        profile.tribulationFailCount = 0;
      }

      const now = Date.now();
      db.prepare(
        `UPDATE users
         SET role = ?, status = ?, password_hash = ?, profile_json = ?, updated_at = ?
         WHERE id = ?`
      ).run(nextRole, nextStatus, nextPasswordHash, JSON.stringify(profile), now, targetRow.id);

      const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(targetRow.id);
      return sendJson(res, 200, {
        ok: true,
        user: formatAdminUserRecord(updatedRow),
      });
    }

    if (req.method === 'GET' && pathname === '/api/leaderboard') {
      const subjectParam = url.searchParams.get('subject') === 'math' ? 'math' : 'english';
      const rows = db
        .prepare("SELECT username, profile_json FROM users WHERE status != 'banned'")
        .all();
      const entries = rows
        .map((r) => {
          try {
            const p = JSON.parse(r.profile_json);
            const charId = p.equippedCharacterId || 'lin_qingfeng';
            const sp = computeSubjectProgress(p);
            const ss = p.subjectStats || {};
            return {
              username: r.username,
              playerName: p.playerName || r.username,
              realmIndex: Number(p.realmIndex) || 0,
              englishClearedCount: sp.englishClearedCount,
              englishUnlockedStage: sp.englishUnlockedStage,
              mathClearedCount: sp.mathClearedCount,
              mathUnlockedStage: sp.mathUnlockedStage,
              englishWins: Number(ss.english?.wins ?? p.totalWins) || 0,
              englishMatches: Number(ss.english?.matches ?? p.totalMatches) || 0,
              englishBestCombo: Number(ss.english?.bestCombo ?? p.bestCombo) || 0,
              mathWins: Number(ss.math?.wins) || 0,
              mathMatches: Number(ss.math?.matches) || 0,
              mathBestCombo: Number(ss.math?.bestCombo) || 0,
              totalWins: Number(p.totalWins) || 0,
              totalMatches: Number(p.totalMatches) || 0,
              bestCombo: Number(p.bestCombo) || 0,
              equippedCharacterId: charId,
              equippedSkinId: p.equippedSkins?.[charId] || 'lin_default',
            };
          } catch {
            return null;
          }
        })
        .filter(Boolean)
        .sort((a, b) => {
          if (subjectParam === 'math') {
            return (
              b.mathClearedCount - a.mathClearedCount ||
              b.mathUnlockedStage - a.mathUnlockedStage ||
              b.mathWins - a.mathWins ||
              b.mathBestCombo - a.mathBestCombo
            );
          }
          return (
            b.englishClearedCount - a.englishClearedCount ||
            b.englishUnlockedStage - a.englishUnlockedStage ||
            b.englishWins - a.englishWins ||
            b.englishBestCombo - a.englishBestCombo
          );
        })
        .slice(0, 30);

      return sendJson(res, 200, { entries });
    }

    if (
      pathname.startsWith('/api/gacha') ||
      pathname.startsWith('/api/admin/gacha')
    ) {
      const handled = await gachaModule.handleGachaApi(req, res, pathname);
      if (handled) return;
    }

    if (
      pathname.startsWith('/api/sect') ||
      pathname.startsWith('/api/admin/sect')
    ) {
      const handled = await sectModule.handleSectApi(req, res, pathname);
      if (handled) return;
    }

    if (pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: '接口不存在' });
    }

    // ===== PRODUCTION STATIC FRONTEND SERVING (dist/) =====
    if ((req.method === 'GET' || req.method === 'HEAD') && fs.existsSync(DIST_DIR)) {
      const safeRel = decodeURIComponent(pathname).replace(/^\/+/, '');
      let filePath = path.resolve(DIST_DIR, safeRel || 'index.html');
      if (!filePath.startsWith(DIST_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      if (fs.existsSync(filePath)) {
        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        const isHtml = ext === '.html';
        const isHashedAsset = /^assets\/.+-[A-Za-z0-9_-]{8}\.(js|css)$/.test(safeRel);
        const cacheControl = isHtml
          ? 'no-cache'
          : isHashedAsset
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=86400';
        const stat = fs.statSync(filePath);
        res.writeHead(200, {
          'Content-Type': contentType,
          'Content-Length': stat.size,
          'Cache-Control': cacheControl,
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(filePath).pipe(res);
        return;
      }
    }

    return sendJson(res, 404, { error: '接口不存在' });
  } catch (err) {
    console.error('[API Error]', err);
    return sendJson(res, 500, { error: err.message || '服务器内部错误' });
  }
});

// ===== SOCKET.IO REAL-TIME ONLINE ROOM PK =====
const io = new SocketIOServer(server, {
  cors: { origin: '*' },
});

const rooms = new Map(); // roomCode -> RoomState
let matchQueue = []; // Array<{ socketId, subjectId, bookId, mathGradeId, unitScope, maxUnit, questionCount, arenaId, player, enqueuedAt }>

function buildRoomPlayer(socketId, info, questionCount = 10) {
  const stats = computeStats(info.realmIndex, info.characterId, info.weaponId, info.artifactId);
  const maxHp = Math.max(100, (Number(questionCount) || 10) * 20);
  return {
    socketId,
    displayName: info.displayName || '青云道友',
    characterId: info.characterId || 'lin_qingfeng',
    skinId: info.skinId || 'lin_t1',
    weaponId: info.weaponId || null,
    artifactId: info.artifactId || null,
    petId: info.petId || null,
    realmIndex: Number(info.realmIndex) || 0,
    maxHp,
    hp: maxHp,
    mp: 0,
    shield: 0,
    combo: 0,
    baseAttack: stats.baseAttack,
    critWindowMs: stats.critWindowMs,
    charMeta: stats.charMeta,
    correct: 0,
    wrong: 0,
    maxCombo: 0,
    fastestMs: null,
    wrongWords: [],
  };
}

function serializeRoom(room) {
  const mapP = (p) =>
    p
      ? {
          socketId: p.socketId,
          displayName: p.displayName,
          characterId: p.characterId,
          skinId: p.skinId,
          weaponId: p.weaponId,
          artifactId: p.artifactId,
          petId: p.petId,
          realmIndex: p.realmIndex,
          hp: p.hp,
          maxHp: p.maxHp,
          mp: p.mp,
          shield: p.shield,
          combo: p.combo,
        }
      : null;

  return {
    roomCode: room.roomCode,
    subjectId: room.subjectId,
    bookId: room.bookId,
    mathGradeId: room.mathGradeId,
    unitScope: room.unitScope,
    maxUnit: room.maxUnit,
    questionCount: room.questionCount,
    ruleLabel: formatOnlineRuleLabel(room),
    arenaId: room.arenaId,
    status: room.status,
    roundNum: room.roundNum,
    p1: mapP(room.p1),
    p2: mapP(room.p2),
  };
}

function startOnlineRound(room) {
  if (!room || room.status !== 'playing') return;
  room.roundNum += 1;
  const q = drawOnlineQuestion(
    room.bookId,
    room.usedIds,
    room.subjectId,
    room.mathGradeId,
    room.unitScope,
    room.maxUnit
  );
  room.currentQuestion = q;
  room.roundStartAt = Date.now();
  room.answers = { p1: null, p2: null };

  // Strip correctIndex before sending to clients (server authoritative!)
  io.to(room.roomCode).emit('room:question', {
    roundNum: room.roundNum,
    durationMs: 10000,
    question: {
      id: q.id,
      mode: q.mode,
      prompt: q.prompt,
      subPrompt: q.subPrompt,
      speakText: q.speakText,
      options: q.options,
    },
    room: serializeRoom(room),
  });

  clearTimeout(room.roundTimer);
  room.roundTimer = setTimeout(() => {
    resolveOnlineRound(room);
  }, 10200);
}

function makeOnlineStrike(attackerSide, attacker, elapsedMs, isCounter) {
  const defenderSide = attackerSide === 'p1' ? 'p2' : 'p1';
  const nextCombo = attacker.combo + 1;
  const comboMult = 1 + Math.min(0.5, (nextCombo - 1) * 0.1);
  const isUltimate = !isCounter && attacker.mp >= 100;
  const isCrit = !isCounter && elapsedMs <= attacker.critWindowMs;

  let mult = comboMult;
  if (isCounter) mult *= 0.45;
  else if (isUltimate) mult *= attacker.charMeta.ultMult;
  if (isCrit) mult *= 1.35 + attacker.charMeta.critBonus;

  const damage = Math.max(6, Math.round(attacker.baseAttack * mult * (0.96 + Math.random() * 0.08)));
  const healAmount =
    isUltimate && attacker.charMeta.healPct ? Math.round(attacker.maxHp * attacker.charMeta.healPct) : 0;
  const shieldGained =
    isUltimate && attacker.charMeta.shieldPct
      ? Math.round(attacker.maxHp * attacker.charMeta.shieldPct)
      : 0;

  return {
    attacker: attackerSide,
    defender: defenderSide,
    damage,
    isCrit,
    isUltimate,
    isCounter,
    armorBreak: Boolean(isUltimate && attacker.charMeta.armorBreak),
    healAmount,
    shieldGained,
    skillName: isUltimate
      ? attacker.charMeta.ultName
      : isCounter
        ? '化解反击'
        : isCrit
          ? '疾风会心斩'
          : '灵气剑诀',
    ultSubtitle: attacker.charMeta.ultSub,
    mpGain: isUltimate ? 0 : isCounter ? 15 : isCrit ? 32 : 25,
    mpSpent: isUltimate ? 100 : 0,
    comboAfter: nextCombo,
  };
}

function applyOnlineStrike(room, action) {
  const atk = action.attacker === 'p1' ? room.p1 : room.p2;
  const def = action.defender === 'p1' ? room.p1 : room.p2;
  if (atk.hp <= 0) return false;

  if (action.armorBreak || def.shield <= 0) {
    def.hp = Math.max(0, def.hp - action.damage);
    if (action.armorBreak) def.shield = 0;
  } else {
    const absorbed = Math.min(def.shield, action.damage);
    def.shield -= absorbed;
    def.hp = Math.max(0, def.hp - (action.damage - absorbed));
  }

  atk.hp = Math.min(atk.maxHp, atk.hp + action.healAmount);
  atk.mp = Math.min(100, Math.max(0, atk.mp - action.mpSpent + action.mpGain));
  atk.shield += action.shieldGained;
  atk.combo = action.comboAfter;
  atk.maxCombo = Math.max(atk.maxCombo, atk.combo);
  return true;
}

function resolveOnlineRound(room) {
  if (!room || room.status !== 'playing' || !room.currentQuestion) return;
  clearTimeout(room.roundTimer);
  const q = room.currentQuestion;
  room.currentQuestion = null;

  const rawP1 = room.answers.p1;
  const rawP2 = room.answers.p2;
  const p1Interrupted = !rawP1 && Boolean(rawP2?.isCorrect);
  const p2Interrupted = !rawP2 && Boolean(rawP1?.isCorrect);
  const a1 = rawP1 || { optionIndex: null, elapsedMs: 10000, isCorrect: false, interrupted: p1Interrupted };
  const a2 = rawP2 || { optionIndex: null, elapsedMs: 10000, isCorrect: false, interrupted: p2Interrupted };

  // Track stats (a player interrupted by opponent's faster correct strike is NOT penalized as wrong)
  for (const [player, ans] of [
    [room.p1, a1],
    [room.p2, a2],
  ]) {
    if (ans.isCorrect) {
      player.correct += 1;
      if (player.fastestMs === null || ans.elapsedMs < player.fastestMs) {
        player.fastestMs = ans.elapsedMs;
      }
    } else if (ans.interrupted) {
      player.combo = 0;
    } else {
      player.wrong += 1;
      player.combo = 0;
      if (!player.wrongWords.some((w) => w.id === q.sourceWord.id)) {
        player.wrongWords.push(q.sourceWord);
      }
    }
  }

  const actions = [];
  let bannerText = '双方招式相持，未能破招！';

  if (a1.isCorrect && a2.isCorrect) {
    if (a1.elapsedMs <= a2.elapsedMs) {
      actions.push(makeOnlineStrike('p1', room.p1, a1.elapsedMs, false));
      actions.push(makeOnlineStrike('p2', room.p2, a2.elapsedMs, true));
      bannerText = `${room.p1.displayName} 先手抢攻！(${(a1.elapsedMs / 1000).toFixed(2)}s)`;
    } else {
      actions.push(makeOnlineStrike('p2', room.p2, a2.elapsedMs, false));
      actions.push(makeOnlineStrike('p1', room.p1, a1.elapsedMs, true));
      bannerText = `${room.p2.displayName} 先手抢攻！(${(a2.elapsedMs / 1000).toFixed(2)}s)`;
    }
  } else if (a1.isCorrect) {
    actions.push(makeOnlineStrike('p1', room.p1, a1.elapsedMs, false));
    bannerText = p2Interrupted
      ? `${room.p1.displayName} 抢先破招，即刻出剑！(${(a1.elapsedMs / 1000).toFixed(2)}s)`
      : `${room.p1.displayName} 洞悉真意，一剑破敌！`;
  } else if (a2.isCorrect) {
    actions.push(makeOnlineStrike('p2', room.p2, a2.elapsedMs, false));
    bannerText = p1Interrupted
      ? `${room.p2.displayName} 抢先破招，即刻出剑！(${(a2.elapsedMs / 1000).toFixed(2)}s)`
      : `${room.p2.displayName} 洞悉真意，灵诀破敌！`;
  }

  const appliedActions = [];
  for (const act of actions) {
    if (applyOnlineStrike(room, act)) {
      appliedActions.push(act);
    }
    if (room.p1.hp <= 0 || room.p2.hp <= 0) break;
  }

  io.to(room.roomCode).emit('room:round_result', {
    roundNum: room.roundNum,
    correctIndex: q.correctIndex,
    sourceWord: q.sourceWord,
    p1Answer: a1,
    p2Answer: a2,
    actions: appliedActions,
    bannerText,
    room: serializeRoom(room),
  });

  const someoneKo = room.p1.hp <= 0 || room.p2.hp <= 0;
  const reachedMaxRounds = room.roundNum >= (room.questionCount || 10);
  if (someoneKo || reachedMaxRounds) {
    room.status = 'ended';
    let winner = 'p1';
    if (room.p2.hp <= 0 && room.p1.hp > 0) {
      winner = 'p1';
    } else if (room.p1.hp <= 0 && room.p2.hp > 0) {
      winner = 'p2';
    } else if (room.p1.hp !== room.p2.hp) {
      winner = room.p1.hp > room.p2.hp ? 'p1' : 'p2';
    } else if (room.p1.correct !== room.p2.correct) {
      winner = room.p1.correct > room.p2.correct ? 'p1' : 'p2';
    } else {
      const t1 = room.p1.fastestMs ?? 999999;
      const t2 = room.p2.fastestMs ?? 999999;
      winner = t1 <= t2 ? 'p1' : 'p2';
    }
    setTimeout(() => {
      io.to(room.roomCode).emit('room:match_over', {
        winner,
        totalRounds: room.roundNum,
        stats: {
          p1: {
            correct: room.p1.correct,
            wrong: room.p1.wrong,
            maxCombo: room.p1.maxCombo,
            fastestMs: room.p1.fastestMs,
            wrongWords: room.p1.wrongWords,
          },
          p2: {
            correct: room.p2.correct,
            wrong: room.p2.wrong,
            maxCombo: room.p2.maxCombo,
            fastestMs: room.p2.fastestMs,
            wrongWords: room.p2.wrongWords,
          },
        },
        room: serializeRoom(room),
      });
      rooms.delete(room.roomCode);
    }, 1700);
  } else {
    const delay = appliedActions.some((a) => a.isUltimate) ? 2600 : appliedActions.length > 1 ? 2200 : 1750;
    room.nextRoundTimer = setTimeout(() => {
      startOnlineRound(room);
    }, delay);
  }
}

function cleanupSocketFromRooms(socketId) {
  matchQueue = matchQueue.filter((item) => item.socketId !== socketId);
  for (const [code, room] of rooms.entries()) {
    if (room.p1?.socketId === socketId || room.p2?.socketId === socketId) {
      clearTimeout(room.roundTimer);
      clearTimeout(room.nextRoundTimer);
      const leaverName =
        room.p1?.socketId === socketId ? room.p1.displayName : room.p2?.displayName || '对手';
      io.to(code).emit('room:opponent_left', {
        message: `${leaverName} 已离开演武场，对局结束。`,
      });
      rooms.delete(code);
    }
  }
}

function isSameLevelQueueEntry(a, b) {
  if (a.subjectId !== b.subjectId) return false;
  if (a.subjectId === 'math') return a.mathGradeId === b.mathGradeId;
  return a.bookId === b.bookId;
}

function computeIntersectionRule(a, b) {
  const questionCount = Math.min(a.questionCount, b.questionCount);
  if (a.subjectId === 'math') {
    return {
      subjectId: 'math',
      bookId: a.bookId,
      mathGradeId: a.mathGradeId,
      unitScope: 'all',
      maxUnit: 1,
      questionCount,
    };
  }
  const maxUnitsForBook = vocabMaxUnits[a.bookId] || 14;
  if (a.unitScope === 'single' && b.unitScope === 'single' && a.maxUnit === b.maxUnit) {
    return {
      subjectId: 'english',
      bookId: a.bookId,
      mathGradeId: a.mathGradeId,
      unitScope: 'single',
      maxUnit: a.maxUnit,
      questionCount,
    };
  }
  const limitA = a.unitScope === 'all' ? maxUnitsForBook : a.maxUnit;
  const limitB = b.unitScope === 'all' ? maxUnitsForBook : b.maxUnit;
  const effectiveMaxUnit = Math.max(1, Math.min(limitA, limitB));
  return {
    subjectId: 'english',
    bookId: a.bookId,
    mathGradeId: a.mathGradeId,
    unitScope: effectiveMaxUnit >= maxUnitsForBook ? 'all' : 'cumulative',
    maxUnit: effectiveMaxUnit,
    questionCount,
  };
}

function pairMatchedPlayers(peer, current) {
  const peerSocket = io.sockets.sockets.get(peer.socketId);
  const currentSocket = io.sockets.sockets.get(current.socketId);
  if (!peerSocket || !currentSocket) return null;

  let roomCode = generateCode(6);
  while (rooms.has(roomCode)) roomCode = generateCode(6);

  const mergedRule = computeIntersectionRule(peer, current);
  const room = {
    roomCode,
    ...mergedRule,
    arenaId: peer.arenaId || current.arenaId || 'qingyun',
    status: 'playing',
    roundNum: 0,
    p1: buildRoomPlayer(peer.socketId, peer.player || {}, mergedRule.questionCount),
    p2: buildRoomPlayer(current.socketId, current.player || {}, mergedRule.questionCount),
    usedIds: new Set(),
    currentQuestion: null,
    roundStartAt: 0,
    answers: { p1: null, p2: null },
    roundTimer: null,
    nextRoundTimer: null,
  };
  rooms.set(roomCode, room);
  peerSocket.join(roomCode);
  currentSocket.join(roomCode);

  const ser = serializeRoom(room);
  peerSocket.emit('match:found', { roomCode, seat: 'p1', room: ser });
  currentSocket.emit('match:found', { roomCode, seat: 'p2', room: ser });
  setTimeout(() => startOnlineRound(room), 1200);
  return room;
}

// Relax questionCount matching after 5s wait (still strictly same subject + level, with fair unit intersection)
setInterval(() => {
  if (matchQueue.length < 2) return;
  const now = Date.now();
  let matchedAny = true;
  while (matchedAny && matchQueue.length >= 2) {
    matchedAny = false;
    for (let i = 0; i < matchQueue.length; i++) {
      const a = matchQueue[i];
      if (!io.sockets.sockets.get(a.socketId)) {
        matchQueue.splice(i, 1);
        matchedAny = true;
        break;
      }
      if (now - a.enqueuedAt < 5000) continue;
      const j = matchQueue.findIndex(
        (b, idx) => idx !== i && b.socketId !== a.socketId && isSameLevelQueueEntry(a, b)
      );
      if (j !== -1) {
        const firstIdx = Math.max(i, j);
        const secondIdx = Math.min(i, j);
        const entry1 = matchQueue.splice(firstIdx, 1)[0];
        const entry2 = matchQueue.splice(secondIdx, 1)[0];
        pairMatchedPlayers(entry2, entry1);
        matchedAny = true;
        break;
      }
    }
  }
}, 1500);

io.on('connection', (socket) => {
  socket.on('room:create', ({ subjectId, bookId, mathGradeId, unitScope, maxUnit, questionCount, arenaId, player }, cb) => {
    cleanupSocketFromRooms(socket.id);
    let roomCode = generateCode(6);
    while (rooms.has(roomCode)) roomCode = generateCode(6);

    const rule = normalizeOnlineRule({
      subjectId,
      bookId,
      mathGradeId,
      unitScope,
      maxUnit,
      questionCount,
    });

    const room = {
      roomCode,
      ...rule,
      arenaId: arenaId || 'qingyun',
      status: 'waiting',
      roundNum: 0,
      p1: buildRoomPlayer(socket.id, player || {}, rule.questionCount),
      p2: null,
      usedIds: new Set(),
      currentQuestion: null,
      roundStartAt: 0,
      answers: { p1: null, p2: null },
      roundTimer: null,
      nextRoundTimer: null,
    };

    rooms.set(roomCode, room);
    socket.join(roomCode);
    cb?.({ ok: true, roomCode, seat: 'p1', room: serializeRoom(room) });
  });

  socket.on('room:join', ({ roomCode, player }, cb) => {
    const code = String(roomCode || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      return cb?.({ ok: false, error: '未找到该房间邀请码，请确认是否已失效' });
    }
    if (room.status !== 'waiting' || room.p2) {
      return cb?.({ ok: false, error: '该演武场已满员或已开战' });
    }
    if (room.p1.socketId === socket.id) {
      return cb?.({ ok: false, error: '你已在此房间中' });
    }

    room.p2 = buildRoomPlayer(socket.id, player || {}, room.questionCount);
    room.status = 'playing';
    socket.join(code);

    cb?.({ ok: true, roomCode: code, seat: 'p2', room: serializeRoom(room) });
    io.to(code).emit('room:ready', { room: serializeRoom(room) });

    setTimeout(() => startOnlineRound(room), 1200);
  });

  socket.on('match:queue', ({ subjectId, bookId, mathGradeId, unitScope, maxUnit, questionCount, arenaId, player }, cb) => {
    cleanupSocketFromRooms(socket.id);
    const rule = normalizeOnlineRule({
      subjectId,
      bookId,
      mathGradeId,
      unitScope,
      maxUnit,
      questionCount,
    });
    const entry = {
      socketId: socket.id,
      ...rule,
      arenaId: arenaId || 'qingyun',
      player: player || {},
      enqueuedAt: Date.now(),
    };

    // Prune disconnected sockets first
    matchQueue = matchQueue.filter((m) => Boolean(io.sockets.sockets.get(m.socketId)));

    // 1. Prefer same subject + same level + same questionCount
    let idx = matchQueue.findIndex(
      (m) =>
        m.socketId !== socket.id &&
        isSameLevelQueueEntry(m, entry) &&
        m.questionCount === entry.questionCount
    );
    // 2. Fallback: same subject + same level if peer has waited >= 5s (takes min questionCount)
    if (idx === -1) {
      const now = Date.now();
      idx = matchQueue.findIndex(
        (m) =>
          m.socketId !== socket.id &&
          isSameLevelQueueEntry(m, entry) &&
          now - m.enqueuedAt >= 5000
      );
    }

    if (idx !== -1) {
      const peer = matchQueue.splice(idx, 1)[0];
      const room = pairMatchedPlayers(peer, entry);
      if (room) {
        cb?.({ ok: true, matched: true, roomCode: room.roomCode, room: serializeRoom(room) });
        return;
      }
    }

    matchQueue.push(entry);
    cb?.({ ok: true, matched: false, queued: true, ruleLabel: formatOnlineRuleLabel(rule) });
  });

  socket.on('match:cancel', () => {
    matchQueue = matchQueue.filter((m) => m.socketId !== socket.id);
  });

  socket.on('room:answer', ({ roomCode, roundNum, optionIndex }) => {
    const room = rooms.get(String(roomCode || '').toUpperCase());
    if (!room || room.status !== 'playing' || !room.currentQuestion) return;
    if (room.roundNum !== roundNum) return;

    const seat = room.p1?.socketId === socket.id ? 'p1' : room.p2?.socketId === socket.id ? 'p2' : null;
    if (!seat || room.answers[seat]) return;

    const elapsedMs = Date.now() - room.roundStartAt;
    const isCorrect = optionIndex === room.currentQuestion.correctIndex;
    room.answers[seat] = { optionIndex, elapsedMs, isCorrect };

    // Instant attack: as soon as either player answers correctly, launch the strike immediately (zero waiting!)
    if (isCorrect) {
      resolveOnlineRound(room);
      return;
    }

    socket.to(room.roomCode).emit('room:opponent_locked', { seat });

    if (room.answers.p1 && room.answers.p2) {
      resolveOnlineRound(room);
    }
  });

  socket.on('room:leave', () => {
    cleanupSocketFromRooms(socket.id);
  });

  socket.on('disconnect', () => {
    cleanupSocketFromRooms(socket.id);
  });
});

sectModule.startScheduler();
server.listen(PORT, () => {
  console.log(`[FunStudy Server] Auth + Cloud Save + Online PK + Sect System running at http://localhost:${PORT}`);
});
