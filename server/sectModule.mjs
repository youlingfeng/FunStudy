import crypto from 'node:crypto';

const VALID_BADGES = new Set(['qingyun', 'phoenix', 'dragon', 'lotus', 'thunder', 'star']);
const VALID_BOOKS = new Set(['primary', 'middle', 'high', 'cet4', 'cet6', 'kaoyan', 'ielts', 'toefl']);
const VALID_MATH_GRADES = new Set(['math_low', 'math_mid', 'math_high']);
const VALID_Q_PREFS = new Set(['follow_player', 'choice_only', 'execute_spell', 'pure_spell']);

const DEFAULT_SECT_LIMITS = {
  sectMaxRewardStones: 300,
  sectMaxRewardTickets: 2,
  sectDailyRewardLimit: 3,
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Format date & HH:mm in Asia/Shanghai (UTC+8) consistently regardless of Docker host TZ */
function getBeijingNowParts(ts = Date.now()) {
  const bj = new Date(ts + 8 * 60 * 60 * 1000);
  const year = bj.getUTCFullYear();
  const month = String(bj.getUTCMonth() + 1).padStart(2, '0');
  const day = String(bj.getUTCDate()).padStart(2, '0');
  const hh = String(bj.getUTCHours()).padStart(2, '0');
  const mm = String(bj.getUTCMinutes()).padStart(2, '0');
  const dow = bj.getUTCDay(); // 0=Sun .. 6=Sat
  return {
    dateStr: `${year}-${month}-${day}`,
    timeStr: `${hh}:${mm}`,
    dow,
    dayStartUtcMs: Date.UTC(year, bj.getUTCMonth(), bj.getUTCDate()) - 8 * 60 * 60 * 1000,
  };
}

function buildLevelSummary(subjectId, bookId, unitStart, unitEnd, mathGradeId) {
  if (subjectId === 'math') {
    const map = {
      math_low: '小学数学 · 低段（1~2年级）',
      math_mid: '小学数学 · 中段（3~4年级）',
      math_high: '小学数学 · 高段（5~6年级）',
    };
    return map[mathGradeId] || map.math_low;
  }
  const bookNames = {
    primary: '小学英语',
    middle: '初中英语',
    high: '高中英语',
    cet4: '四级英语',
    cet6: '六级英语',
    kaoyan: '考研英语',
    ielts: '雅思英语',
    toefl: '托福英语',
  };
  const label = bookNames[bookId] || '小学英语';
  return `${label} · 第 ${unitStart}~${unitEnd} 单元`;
}

export function initSectModule({
  db,
  vocabPools,
  vocabMaxUnits,
  sendJson,
  readBody,
  getAuthUserFromReq,
  requireAdmin,
  defaultProfile,
  generateCode,
}) {
  // ===== 1. SQLITE TABLES (additive, safe on existing DB) =====
  db.exec(`
    CREATE TABLE IF NOT EXISTS sect_create_codes (
      code TEXT PRIMARY KEY,
      created_by TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      max_uses INTEGER NOT NULL DEFAULT 1,
      used_count INTEGER NOT NULL DEFAULT 0,
      max_members INTEGER NOT NULL DEFAULT 50,
      expires_at INTEGER,
      status TEXT NOT NULL DEFAULT 'active',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sects (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      motto TEXT NOT NULL DEFAULT '',
      badge TEXT NOT NULL DEFAULT 'qingyun',
      master_user_id TEXT NOT NULL,
      join_code TEXT UNIQUE NOT NULL,
      max_members INTEGER NOT NULL DEFAULT 50,
      status TEXT NOT NULL DEFAULT 'active',
      created_via_code TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sect_departments (
      id TEXT PRIMARY KEY,
      sect_id TEXT NOT NULL,
      name TEXT NOT NULL,
      level_label TEXT NOT NULL DEFAULT '',
      subject_id TEXT NOT NULL DEFAULT 'english',
      book_id TEXT NOT NULL DEFAULT 'primary',
      unit_start INTEGER NOT NULL DEFAULT 1,
      unit_end INTEGER NOT NULL DEFAULT 3,
      math_grade_id TEXT NOT NULL DEFAULT 'math_low',
      join_code TEXT UNIQUE NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sect_members (
      user_id TEXT PRIMARY KEY,
      sect_id TEXT NOT NULL,
      department_id TEXT,
      role TEXT NOT NULL DEFAULT 'member',
      joined_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sect_task_templates (
      id TEXT PRIMARY KEY,
      sect_id TEXT NOT NULL,
      title TEXT NOT NULL,
      target_mode TEXT NOT NULL DEFAULT 'dept_adaptive',
      target_dept_ids_json TEXT NOT NULL DEFAULT '[]',
      subject_id TEXT NOT NULL DEFAULT 'english',
      book_id TEXT NOT NULL DEFAULT 'primary',
      unit_start INTEGER NOT NULL DEFAULT 1,
      unit_end INTEGER NOT NULL DEFAULT 3,
      math_grade_id TEXT NOT NULL DEFAULT 'math_low',
      question_count INTEGER NOT NULL DEFAULT 15,
      question_pref TEXT NOT NULL DEFAULT 'follow_player',
      pass_accuracy INTEGER NOT NULL DEFAULT 80,
      reward_stones INTEGER NOT NULL DEFAULT 80,
      reward_tickets INTEGER NOT NULL DEFAULT 1,
      schedule_days_json TEXT NOT NULL DEFAULT '[1,2,3,4,5]',
      schedule_time TEXT NOT NULL DEFAULT '19:00',
      due_hours INTEGER NOT NULL DEFAULT 24,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_triggered_date TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sect_tasks (
      id TEXT PRIMARY KEY,
      sect_id TEXT NOT NULL,
      template_id TEXT,
      title TEXT NOT NULL,
      target_mode TEXT NOT NULL DEFAULT 'dept_adaptive',
      target_dept_ids_json TEXT NOT NULL DEFAULT '[]',
      subject_id TEXT NOT NULL DEFAULT 'english',
      book_id TEXT NOT NULL DEFAULT 'primary',
      unit_start INTEGER NOT NULL DEFAULT 1,
      unit_end INTEGER NOT NULL DEFAULT 3,
      math_grade_id TEXT NOT NULL DEFAULT 'math_low',
      question_count INTEGER NOT NULL DEFAULT 15,
      question_pref TEXT NOT NULL DEFAULT 'follow_player',
      pass_accuracy INTEGER NOT NULL DEFAULT 80,
      reward_stones INTEGER NOT NULL DEFAULT 80,
      reward_tickets INTEGER NOT NULL DEFAULT 1,
      due_at INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_by TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sect_task_submissions (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      sect_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      department_id TEXT,
      subject_id TEXT NOT NULL,
      level_summary TEXT NOT NULL DEFAULT '',
      correct_count INTEGER NOT NULL,
      wrong_count INTEGER NOT NULL,
      total_count INTEGER NOT NULL,
      accuracy INTEGER NOT NULL,
      passed INTEGER NOT NULL DEFAULT 0,
      reward_claimed INTEGER NOT NULL DEFAULT 0,
      stones_awarded INTEGER NOT NULL DEFAULT 0,
      tickets_awarded INTEGER NOT NULL DEFAULT 0,
      completed_at INTEGER NOT NULL,
      UNIQUE(task_id, user_id)
    );
  `);

  // ===== 2. SETTINGS HELPERS =====
  function getIntSetting(key, fallback, min, max) {
    const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key);
    if (!row) return fallback;
    const n = Number(row.value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
  }

  function setIntSetting(key, value, min, max) {
    const safe = Math.max(min, Math.min(max, Math.floor(Number(value))));
    db.prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    ).run(key, String(safe), Date.now());
    return safe;
  }

  function getSectSettings() {
    return {
      sectMaxRewardStones: getIntSetting(
        'sect_max_reward_stones',
        DEFAULT_SECT_LIMITS.sectMaxRewardStones,
        0,
        10000
      ),
      sectMaxRewardTickets: getIntSetting(
        'sect_max_reward_tickets',
        DEFAULT_SECT_LIMITS.sectMaxRewardTickets,
        0,
        20
      ),
      sectDailyRewardLimit: getIntSetting(
        'sect_daily_reward_limit',
        DEFAULT_SECT_LIMITS.sectDailyRewardLimit,
        1,
        50
      ),
    };
  }

  function updateSectSettings(patch) {
    if (patch.sectMaxRewardStones !== undefined) {
      setIntSetting('sect_max_reward_stones', patch.sectMaxRewardStones, 0, 10000);
    }
    if (patch.sectMaxRewardTickets !== undefined) {
      setIntSetting('sect_max_reward_tickets', patch.sectMaxRewardTickets, 0, 20);
    }
    if (patch.sectDailyRewardLimit !== undefined) {
      setIntSetting('sect_daily_reward_limit', patch.sectDailyRewardLimit, 1, 50);
    }
    return getSectSettings();
  }

  // ===== 3. UNIQUE CODE GENERATORS & NORMALIZERS =====
  function uniqueSectJoinCode() {
    let code = generateCode(6);
    while (
      db.prepare('SELECT id FROM sects WHERE join_code = ?').get(code) ||
      db.prepare('SELECT id FROM sect_departments WHERE join_code = ?').get(code)
    ) {
      code = generateCode(6);
    }
    return code;
  }

  function uniqueCreateCode() {
    let code = `SECT-${generateCode(6)}`;
    while (db.prepare('SELECT code FROM sect_create_codes WHERE code = ?').get(code)) {
      code = `SECT-${generateCode(6)}`;
    }
    return code;
  }

  function normalizeLevelConfig(raw = {}) {
    const subjectId = raw.subjectId === 'math' ? 'math' : 'english';
    const bookId = VALID_BOOKS.has(raw.bookId) ? raw.bookId : 'primary';
    const maxU = vocabMaxUnits[bookId] || 14;
    let unitStart = Math.max(1, Math.min(maxU, Math.floor(Number(raw.unitStart) || 1)));
    let unitEnd = Math.max(1, Math.min(maxU, Math.floor(Number(raw.unitEnd) || Math.min(3, maxU))));
    if (unitEnd < unitStart) {
      const tmp = unitStart;
      unitStart = unitEnd;
      unitEnd = tmp;
    }
    const mathGradeId = VALID_MATH_GRADES.has(raw.mathGradeId) ? raw.mathGradeId : 'math_low';
    const levelLabel =
      String(raw.levelLabel || '').trim() ||
      buildLevelSummary(subjectId, bookId, unitStart, unitEnd, mathGradeId);
    return { subjectId, bookId, unitStart, unitEnd, mathGradeId, levelLabel };
  }

  function requireActiveUser(req, res) {
    const row = getAuthUserFromReq(req);
    if (!row) {
      sendJson(res, 401, { error: '请先登录后再访问宗门功能' });
      return null;
    }
    if (row.status === 'banned') {
      sendJson(res, 403, { error: '该账号已被仙门封禁，请联系管理员' });
      return null;
    }
    return row;
  }

  function getMemberWithSect(userId) {
    const mem = db.prepare('SELECT * FROM sect_members WHERE user_id = ?').get(userId);
    if (!mem) return null;
    const sect = db.prepare('SELECT * FROM sects WHERE id = ?').get(mem.sect_id);
    if (!sect) return null;
    return { mem, sect };
  }

  function formatDepartment(d) {
    return {
      id: d.id,
      sectId: d.sect_id,
      name: d.name,
      levelLabel: d.level_label,
      subjectId: d.subject_id,
      bookId: d.book_id,
      unitStart: Number(d.unit_start) || 1,
      unitEnd: Number(d.unit_end) || 3,
      mathGradeId: d.math_grade_id,
      joinCode: d.join_code,
      sortOrder: Number(d.sort_order) || 0,
      createdAt: Number(d.created_at) || 0,
    };
  }

  function formatTemplate(t) {
    let targetDeptIds = [];
    let scheduleDays = [1, 2, 3, 4, 5];
    try {
      targetDeptIds = JSON.parse(t.target_dept_ids_json || '[]');
    } catch {}
    try {
      scheduleDays = JSON.parse(t.schedule_days_json || '[1,2,3,4,5]');
    } catch {}
    return {
      id: t.id,
      sectId: t.sect_id,
      title: t.title,
      targetMode: t.target_mode,
      targetDeptIds: Array.isArray(targetDeptIds) ? targetDeptIds : [],
      subjectId: t.subject_id,
      bookId: t.book_id,
      unitStart: Number(t.unit_start) || 1,
      unitEnd: Number(t.unit_end) || 3,
      mathGradeId: t.math_grade_id,
      questionCount: Number(t.question_count) || 15,
      questionPref: t.question_pref || 'follow_player',
      passAccuracy: Number(t.pass_accuracy) || 80,
      rewardStones: Number(t.reward_stones) || 0,
      rewardTickets: Number(t.reward_tickets) || 0,
      scheduleDays: Array.isArray(scheduleDays) ? scheduleDays : [1, 2, 3, 4, 5],
      scheduleTime: t.schedule_time || '19:00',
      dueHours: Number(t.due_hours) || 24,
      enabled: Boolean(t.enabled),
      lastTriggeredDate: t.last_triggered_date || null,
      createdAt: Number(t.created_at) || 0,
    };
  }

  function formatTask(t, mySub = null, stats = null) {
    let targetDeptIds = [];
    try {
      targetDeptIds = JSON.parse(t.target_dept_ids_json || '[]');
    } catch {}
    return {
      id: t.id,
      sectId: t.sect_id,
      templateId: t.template_id || null,
      title: t.title,
      targetMode: t.target_mode,
      targetDeptIds: Array.isArray(targetDeptIds) ? targetDeptIds : [],
      subjectId: t.subject_id,
      bookId: t.book_id,
      unitStart: Number(t.unit_start) || 1,
      unitEnd: Number(t.unit_end) || 3,
      mathGradeId: t.math_grade_id,
      questionCount: Number(t.question_count) || 15,
      questionPref: t.question_pref || 'follow_player',
      passAccuracy: Number(t.pass_accuracy) || 80,
      rewardStones: Number(t.reward_stones) || 0,
      rewardTickets: Number(t.reward_tickets) || 0,
      dueAt: Number(t.due_at) || 0,
      status: t.status,
      createdBy: t.created_by,
      createdAt: Number(t.created_at) || 0,
      mySubmission: mySub
        ? {
            correctCount: Number(mySub.correct_count) || 0,
            wrongCount: Number(mySub.wrong_count) || 0,
            totalCount: Number(mySub.total_count) || 0,
            accuracy: Number(mySub.accuracy) || 0,
            passed: Boolean(mySub.passed),
            rewardClaimed: Boolean(mySub.reward_claimed),
            stonesAwarded: Number(mySub.stones_awarded) || 0,
            ticketsAwarded: Number(mySub.tickets_awarded) || 0,
            completedAt: Number(mySub.completed_at) || 0,
            levelSummary: mySub.level_summary || '',
          }
        : null,
      stats: stats || { submittedCount: 0, passedCount: 0 },
    };
  }

  function isMemberTargetedByTask(taskRow, memberRow) {
    let deptIds = [];
    try {
      deptIds = JSON.parse(taskRow.target_dept_ids_json || '[]');
    } catch {}
    if (!Array.isArray(deptIds) || deptIds.length === 0) return true;
    return Boolean(memberRow.department_id && deptIds.includes(memberRow.department_id));
  }

  function createTaskFromTemplate(tplRow, dateLabel, triggeredBy = '定时派发') {
    const limits = getSectSettings();
    const rewardStones = Math.min(limits.sectMaxRewardStones, Math.max(0, Number(tplRow.reward_stones) || 0));
    const rewardTickets = Math.min(limits.sectMaxRewardTickets, Math.max(0, Number(tplRow.reward_tickets) || 0));
    const now = Date.now();
    const dueHours = Math.max(1, Math.min(168, Number(tplRow.due_hours) || 24));
    const taskId = crypto.randomUUID();
    const title = dateLabel ? `${tplRow.title}（${dateLabel}）` : tplRow.title;

    db.prepare(
      `INSERT INTO sect_tasks (
        id, sect_id, template_id, title, target_mode, target_dept_ids_json,
        subject_id, book_id, unit_start, unit_end, math_grade_id,
        question_count, question_pref, pass_accuracy,
        reward_stones, reward_tickets, due_at, status, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
    ).run(
      taskId,
      tplRow.sect_id,
      tplRow.id,
      title,
      tplRow.target_mode,
      tplRow.target_dept_ids_json,
      tplRow.subject_id,
      tplRow.book_id,
      tplRow.unit_start,
      tplRow.unit_end,
      tplRow.math_grade_id,
      tplRow.question_count,
      tplRow.question_pref,
      tplRow.pass_accuracy,
      rewardStones,
      rewardTickets,
      now + dueHours * 60 * 60 * 1000,
      triggeredBy,
      now
    );
    return db.prepare('SELECT * FROM sect_tasks WHERE id = ?').get(taskId);
  }

  // ===== 4. SCHEDULED TASK DISPATCHER (Asia/Shanghai UTC+8) =====
  function runScheduledTick() {
    const { dateStr, timeStr, dow } = getBeijingNowParts();
    const templates = db
      .prepare(
        `SELECT t.*
         FROM sect_task_templates t
         JOIN sects s ON s.id = t.sect_id
         WHERE t.enabled = 1 AND s.status = 'active'`
      )
      .all();

    for (const tpl of templates) {
      if (tpl.last_triggered_date === dateStr) continue;
      let days = [];
      try {
        days = JSON.parse(tpl.schedule_days_json || '[]');
      } catch {
        days = [];
      }
      if (!Array.isArray(days) || !days.includes(dow)) continue;
      const schedTime = String(tpl.schedule_time || '19:00');
      if (timeStr >= schedTime) {
        try {
          createTaskFromTemplate(tpl, dateStr, '定时派发');
          db.prepare('UPDATE sect_task_templates SET last_triggered_date = ? WHERE id = ?').run(
            dateStr,
            tpl.id
          );
          console.log(`[SectScheduler] Published scheduled task "${tpl.title}" for sect=${tpl.sect_id} (${dateStr} ${schedTime})`);
        } catch (err) {
          console.error('[SectScheduler] Failed to publish template:', tpl.id, err);
        }
      }
    }
  }

  let schedulerTimer = null;
  function startScheduler() {
    if (schedulerTimer) return;
    runScheduledTick();
    schedulerTimer = setInterval(runScheduledTick, 30_000);
  }

  function buildMySectPayload(userRow) {
    const limits = getSectSettings();
    const info = getMemberWithSect(userRow.id);
    if (!info) {
      return {
        sect: null,
        limits,
        vocabMaxUnits,
      };
    }
    const { mem, sect } = info;
    const departments = db
      .prepare('SELECT * FROM sect_departments WHERE sect_id = ? ORDER BY sort_order ASC, created_at ASC')
      .all(sect.id)
      .map(formatDepartment);
    const deptMap = new Map(departments.map((d) => [d.id, d]));

    const memberRows = db
      .prepare(
        `SELECT m.user_id, m.department_id, m.role, m.joined_at, u.username, u.status, u.profile_json, u.updated_at
         FROM sect_members m
         JOIN users u ON u.id = m.user_id
         WHERE m.sect_id = ?
         ORDER BY CASE WHEN m.role = 'master' THEN 0 ELSE 1 END, m.joined_at ASC`
      )
      .all(sect.id);

    const { dayStartUtcMs } = getBeijingNowParts();
    const todaySubs = db
      .prepare(
        `SELECT user_id, COUNT(*) AS cnt
         FROM sect_task_submissions
         WHERE sect_id = ? AND passed = 1 AND completed_at >= ?
         GROUP BY user_id`
      )
      .all(sect.id, dayStartUtcMs);
    const todayPassedMap = new Map(todaySubs.map((r) => [r.user_id, Number(r.cnt) || 0]));

    const members = memberRows.map((mr) => {
      let p = {};
      try {
        p = JSON.parse(mr.profile_json || '{}') || {};
      } catch {}
      const dept = mr.department_id ? deptMap.get(mr.department_id) : null;
      return {
        userId: mr.user_id,
        username: mr.username,
        playerName: p.playerName || mr.username,
        role: mr.role,
        accountStatus: mr.status === 'banned' ? 'banned' : 'active',
        departmentId: mr.department_id || null,
        departmentName: dept?.name || null,
        realmIndex: Math.max(0, Math.min(70, Number(p.realmIndex) || 0)),
        englishClearedCount:
          (p.englishCampaign?.primary?.clearedUnits?.length || 0) +
          (p.englishCampaign?.middle?.clearedUnits?.length || 0) +
          (p.englishCampaign?.high?.clearedUnits?.length || 0),
        mathClearedCount:
          (p.mathCampaign?.math_low?.clearedStages?.length || 0) +
          (p.mathCampaign?.math_mid?.clearedStages?.length || 0) +
          (p.mathCampaign?.math_high?.clearedStages?.length || 0),
        spiritStones: Math.max(0, Number(p.spiritStones) || 0),
        gachaTickets: Math.max(0, Number(p.gachaTickets) || 0),
        todayPassedCount: todayPassedMap.get(mr.user_id) || 0,
        joinedAt: Number(mr.joined_at) || 0,
        updatedAt: Number(mr.updated_at) || 0,
      };
    });

    const masterMember = members.find((m) => m.userId === sect.master_user_id);

    const taskRows = db
      .prepare('SELECT * FROM sect_tasks WHERE sect_id = ? ORDER BY created_at DESC LIMIT 40')
      .all(sect.id);

    const subRows = db
      .prepare('SELECT * FROM sect_task_submissions WHERE sect_id = ?')
      .all(sect.id);
    const mySubMap = new Map();
    const taskStatsMap = new Map();
    for (const sr of subRows) {
      if (sr.user_id === userRow.id) {
        mySubMap.set(sr.task_id, sr);
      }
      const cur = taskStatsMap.get(sr.task_id) || { submittedCount: 0, passedCount: 0 };
      cur.submittedCount += 1;
      if (sr.passed) cur.passedCount += 1;
      taskStatsMap.set(sr.task_id, cur);
    }

    const isMaster = mem.role === 'master';
    const visibleTasks = taskRows
      .filter((t) => isMaster || isMemberTargetedByTask(t, mem))
      .map((t) => formatTask(t, mySubMap.get(t.id), taskStatsMap.get(t.id)));

    const templates = isMaster
      ? db
          .prepare('SELECT * FROM sect_task_templates WHERE sect_id = ? ORDER BY created_at DESC')
          .all(sect.id)
          .map(formatTemplate)
      : [];

    const dailyClaimsRow = db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM sect_task_submissions
         WHERE user_id = ? AND reward_claimed = 1 AND completed_at >= ?`
      )
      .get(userRow.id, dayStartUtcMs);

    return {
      sect: {
        id: sect.id,
        name: sect.name,
        motto: sect.motto,
        badge: sect.badge,
        masterUserId: sect.master_user_id,
        masterName: masterMember?.playerName || masterMember?.username || '门主',
        joinCode: sect.join_code,
        maxMembers: Number(sect.max_members) || 50,
        memberCount: members.length,
        status: sect.status,
        createdAt: Number(sect.created_at) || 0,
      },
      myRole: mem.role,
      myDepartment: mem.department_id ? deptMap.get(mem.department_id) || null : null,
      myDailyRewardsClaimed: Number(dailyClaimsRow?.cnt) || 0,
      departments,
      members,
      tasks: visibleTasks,
      templates,
      limits,
      vocabMaxUnits,
    };
  }

  // ===== 5. HTTP ROUTE HANDLER =====
  async function handleSectApi(req, res, pathname) {
    // --- PLAYER / MASTER ROUTES ---
    if (req.method === 'GET' && pathname === '/api/sect/my') {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      sendJson(res, 200, buildMySectPayload(user));
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/sect/create') {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      if (getMemberWithSect(user.id)) {
        sendJson(res, 400, { error: '你已加入宗门，请先退出当前宗门后再创建新宗门' });
        return true;
      }

      const body = await readBody(req);
      const createCode = String(body.createCode || '').trim().toUpperCase();
      const name = String(body.name || '').trim();
      const motto = String(body.motto || '').trim().slice(0, 60);
      const badge = VALID_BADGES.has(body.badge) ? body.badge : 'qingyun';

      if (!createCode) {
        sendJson(res, 400, { error: '请输入管理员签发的开宗邀请码' });
        return true;
      }
      if (name.length < 2 || name.length > 16) {
        sendJson(res, 400, { error: '宗门名称需为 2~16 个字符' });
        return true;
      }

      const codeRow = db
        .prepare('SELECT * FROM sect_create_codes WHERE code = ?')
        .get(createCode);
      if (!codeRow || codeRow.status !== 'active') {
        sendJson(res, 400, { error: '开宗邀请码无效或已作废，请联系管理员获取' });
        return true;
      }
      if (codeRow.expires_at && Date.now() > Number(codeRow.expires_at)) {
        sendJson(res, 400, { error: '该开宗邀请码已过期，请联系管理员重新签发' });
        return true;
      }
      if (Number(codeRow.used_count) >= Number(codeRow.max_uses)) {
        sendJson(res, 400, { error: '该开宗邀请码已达使用上限' });
        return true;
      }
      if (db.prepare('SELECT id FROM sects WHERE name = ?').get(name)) {
        sendJson(res, 409, { error: '该宗门名称已存在，请换一个霸气宗号' });
        return true;
      }

      const now = Date.now();
      const sectId = crypto.randomUUID();
      const joinCode = uniqueSectJoinCode();
      const maxMembers = Math.max(5, Math.min(500, Number(codeRow.max_members) || 50));

      db.prepare(
        `INSERT INTO sects (id, name, motto, badge, master_user_id, join_code, max_members, status, created_via_code, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`
      ).run(sectId, name, motto || '以词为剑，共问道途！', badge, user.id, joinCode, maxMembers, createCode, now, now);

      db.prepare(
        `INSERT INTO sect_members (user_id, sect_id, department_id, role, joined_at)
         VALUES (?, ?, NULL, 'master', ?)`
      ).run(user.id, sectId, now);

      db.prepare(
        'UPDATE sect_create_codes SET used_count = used_count + 1 WHERE code = ?'
      ).run(createCode);

      sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/sect/join') {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      if (getMemberWithSect(user.id)) {
        sendJson(res, 400, { error: '你已归属其他宗门，每人同时只能加入 1 个宗门' });
        return true;
      }

      const body = await readBody(req);
      const code = String(body.joinCode || '').trim().toUpperCase();
      if (!code) {
        sendJson(res, 400, { error: '请输入宗门招徒码或堂口专属码' });
        return true;
      }

      let sect = db.prepare('SELECT * FROM sects WHERE join_code = ?').get(code);
      let deptId = null;
      if (!sect) {
        const dept = db.prepare('SELECT * FROM sect_departments WHERE join_code = ?').get(code);
        if (dept) {
          sect = db.prepare('SELECT * FROM sects WHERE id = ?').get(dept.sect_id);
          deptId = dept.id;
        }
      }
      if (!sect) {
        sendJson(res, 404, { error: '未找到对应的宗门或堂口招徒码，请核对后重试' });
        return true;
      }
      if (sect.status !== 'active') {
        sendJson(res, 403, { error: '该宗门已被管理员冻结，暂不可加入' });
        return true;
      }
      const countRow = db
        .prepare('SELECT COUNT(*) AS cnt FROM sect_members WHERE sect_id = ?')
        .get(sect.id);
      if ((Number(countRow?.cnt) || 0) >= (Number(sect.max_members) || 50)) {
        sendJson(res, 400, { error: '该宗门人数已满，请联系门主或管理员扩容' });
        return true;
      }

      db.prepare(
        `INSERT INTO sect_members (user_id, sect_id, department_id, role, joined_at)
         VALUES (?, ?, ?, 'member', ?)`
      ).run(user.id, sect.id, deptId, Date.now());

      sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/sect/leave') {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      const info = getMemberWithSect(user.id);
      if (!info) {
        sendJson(res, 400, { error: '你尚未加入任何宗门' });
        return true;
      }
      const { mem, sect } = info;
      if (mem.role === 'master') {
        const cnt = Number(
          db.prepare('SELECT COUNT(*) AS cnt FROM sect_members WHERE sect_id = ?').get(sect.id)?.cnt
        );
        if (cnt > 1) {
          sendJson(res, 400, { error: '门主退出前请先在成员列表中将门主之位转让给其他成员' });
          return true;
        }
        // Last member leaving disbands the empty sect
        disbandSectById(sect.id);
      } else {
        db.prepare('DELETE FROM sect_members WHERE user_id = ?').run(user.id);
      }
      sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
      return true;
    }

    if (req.method === 'PUT' && pathname === '/api/sect/settings') {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      const info = getMemberWithSect(user.id);
      if (!info || info.mem.role !== 'master') {
        sendJson(res, 403, { error: '仅宗门门主可修改宗门设置' });
        return true;
      }
      const { sect } = info;
      const body = await readBody(req);
      let nextName = sect.name;
      if (body.name !== undefined) {
        const trimmed = String(body.name).trim();
        if (trimmed.length < 2 || trimmed.length > 16) {
          sendJson(res, 400, { error: '宗门名称需为 2~16 个字符' });
          return true;
        }
        const dup = db
          .prepare('SELECT id FROM sects WHERE name = ? AND id != ?')
          .get(trimmed, sect.id);
        if (dup) {
          sendJson(res, 409, { error: '该宗门名称已被占用' });
          return true;
        }
        nextName = trimmed;
      }
      const nextMotto =
        body.motto !== undefined ? String(body.motto).trim().slice(0, 60) : sect.motto;
      const nextBadge = VALID_BADGES.has(body.badge) ? body.badge : sect.badge;
      const nextJoinCode = body.regenerateJoinCode ? uniqueSectJoinCode() : sect.join_code;

      db.prepare(
        'UPDATE sects SET name = ?, motto = ?, badge = ?, join_code = ?, updated_at = ? WHERE id = ?'
      ).run(nextName, nextMotto, nextBadge, nextJoinCode, Date.now(), sect.id);

      sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
      return true;
    }

    // --- DEPARTMENTS CRUD (master only) ---
    if (req.method === 'POST' && pathname === '/api/sect/departments') {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      const info = getMemberWithSect(user.id);
      if (!info || info.mem.role !== 'master') {
        sendJson(res, 403, { error: '仅门主可创建下级部门' });
        return true;
      }
      if (info.sect.status !== 'active') {
        sendJson(res, 403, { error: '宗门已被冻结，无法操作' });
        return true;
      }
      const body = await readBody(req);
      const name = String(body.name || '').trim();
      if (name.length < 2 || name.length > 16) {
        sendJson(res, 400, { error: '部门名称需为 2~16 个字符' });
        return true;
      }
      const existingCount = Number(
        db.prepare('SELECT COUNT(*) AS cnt FROM sect_departments WHERE sect_id = ?').get(info.sect.id)?.cnt
      );
      if (existingCount >= 20) {
        sendJson(res, 400, { error: '单个宗门最多创建 20 个下级部门' });
        return true;
      }

      const lvl = normalizeLevelConfig(body);
      const deptId = crypto.randomUUID();
      const joinCode = uniqueSectJoinCode();
      db.prepare(
        `INSERT INTO sect_departments (
          id, sect_id, name, level_label, subject_id, book_id, unit_start, unit_end, math_grade_id, join_code, sort_order, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        deptId,
        info.sect.id,
        name,
        lvl.levelLabel,
        lvl.subjectId,
        lvl.bookId,
        lvl.unitStart,
        lvl.unitEnd,
        lvl.mathGradeId,
        joinCode,
        existingCount,
        Date.now()
      );
      sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
      return true;
    }

    const deptMatch = pathname.match(/^\/api\/sect\/departments\/([^/]+)$/);
    if (deptMatch && (req.method === 'PUT' || req.method === 'DELETE')) {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      const info = getMemberWithSect(user.id);
      if (!info || info.mem.role !== 'master') {
        sendJson(res, 403, { error: '仅门主可管理下级部门' });
        return true;
      }
      const deptId = decodeURIComponent(deptMatch[1]);
      const deptRow = db
        .prepare('SELECT * FROM sect_departments WHERE id = ? AND sect_id = ?')
        .get(deptId, info.sect.id);
      if (!deptRow) {
        sendJson(res, 404, { error: '未找到该部门' });
        return true;
      }

      if (req.method === 'DELETE') {
        db.prepare('UPDATE sect_members SET department_id = NULL WHERE department_id = ?').run(deptId);
        db.prepare('DELETE FROM sect_departments WHERE id = ?').run(deptId);
        sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
        return true;
      }

      const body = await readBody(req);
      const nextName =
        body.name !== undefined ? String(body.name).trim() : deptRow.name;
      if (nextName.length < 2 || nextName.length > 16) {
        sendJson(res, 400, { error: '部门名称需为 2~16 个字符' });
        return true;
      }
      const lvl = normalizeLevelConfig({
        subjectId: body.subjectId ?? deptRow.subject_id,
        bookId: body.bookId ?? deptRow.book_id,
        unitStart: body.unitStart ?? deptRow.unit_start,
        unitEnd: body.unitEnd ?? deptRow.unit_end,
        mathGradeId: body.mathGradeId ?? deptRow.math_grade_id,
        levelLabel: body.levelLabel,
      });
      const nextJoinCode = body.regenerateJoinCode ? uniqueSectJoinCode() : deptRow.join_code;

      db.prepare(
        `UPDATE sect_departments
         SET name = ?, level_label = ?, subject_id = ?, book_id = ?, unit_start = ?, unit_end = ?, math_grade_id = ?, join_code = ?
         WHERE id = ?`
      ).run(
        nextName,
        lvl.levelLabel,
        lvl.subjectId,
        lvl.bookId,
        lvl.unitStart,
        lvl.unitEnd,
        lvl.mathGradeId,
        nextJoinCode,
        deptId
      );
      sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
      return true;
    }

    // --- MEMBER MANAGEMENT (master only) ---
    const memberMatch = pathname.match(/^\/api\/sect\/members\/([^/]+)$/);
    if (memberMatch && req.method === 'PUT') {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      const info = getMemberWithSect(user.id);
      if (!info || info.mem.role !== 'master') {
        sendJson(res, 403, { error: '仅门主可管理宗门成员' });
        return true;
      }
      const targetUserId = decodeURIComponent(memberMatch[1]);
      const targetMem = db
        .prepare('SELECT * FROM sect_members WHERE user_id = ? AND sect_id = ?')
        .get(targetUserId, info.sect.id);
      if (!targetMem) {
        sendJson(res, 404, { error: '该成员不在本宗门内' });
        return true;
      }

      const body = await readBody(req);
      if (body.kick) {
        if (targetUserId === user.id) {
          sendJson(res, 400, { error: '不可移出自己' });
          return true;
        }
        db.prepare('DELETE FROM sect_members WHERE user_id = ? AND sect_id = ?').run(
          targetUserId,
          info.sect.id
        );
        sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
        return true;
      }

      if (body.transferMaster) {
        if (targetUserId === user.id) {
          sendJson(res, 400, { error: '你已是当前门主' });
          return true;
        }
        db.prepare("UPDATE sect_members SET role = 'member' WHERE user_id = ?").run(user.id);
        db.prepare("UPDATE sect_members SET role = 'master' WHERE user_id = ?").run(targetUserId);
        db.prepare('UPDATE sects SET master_user_id = ?, updated_at = ? WHERE id = ?').run(
          targetUserId,
          Date.now(),
          info.sect.id
        );
        sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
        return true;
      }

      if (body.departmentId !== undefined) {
        const nextDeptId = body.departmentId ? String(body.departmentId) : null;
        if (nextDeptId) {
          const validDept = db
            .prepare('SELECT id FROM sect_departments WHERE id = ? AND sect_id = ?')
            .get(nextDeptId, info.sect.id);
          if (!validDept) {
            sendJson(res, 400, { error: '目标部门不存在' });
            return true;
          }
        }
        db.prepare('UPDATE sect_members SET department_id = ? WHERE user_id = ?').run(
          nextDeptId,
          targetUserId
        );
      }

      sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
      return true;
    }

    // --- MANUAL SECT TASKS (master create / close / delete / report) ---
    if (req.method === 'POST' && pathname === '/api/sect/tasks') {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      const info = getMemberWithSect(user.id);
      if (!info || info.mem.role !== 'master') {
        sendJson(res, 403, { error: '仅门主可发布宗门挑战任务' });
        return true;
      }
      if (info.sect.status !== 'active') {
        sendJson(res, 403, { error: '宗门已被冻结，无法发布任务' });
        return true;
      }

      const body = await readBody(req);
      const title = String(body.title || '').trim();
      if (title.length < 2 || title.length > 32) {
        sendJson(res, 400, { error: '任务名称需为 2~32 个字符' });
        return true;
      }

      const targetMode = body.targetMode === 'uniform' ? 'uniform' : 'dept_adaptive';
      const targetDeptIds = Array.isArray(body.targetDeptIds)
        ? body.targetDeptIds.map((x) => String(x)).filter(Boolean)
        : [];
      const lvl = normalizeLevelConfig(body);
      const questionCount = Math.max(5, Math.min(50, Math.floor(Number(body.questionCount) || 15)));
      const questionPref = VALID_Q_PREFS.has(body.questionPref) ? body.questionPref : 'follow_player';
      const passAccuracy = Math.max(50, Math.min(100, Math.floor(Number(body.passAccuracy) || 80)));
      const dueHours = Math.max(1, Math.min(168, Math.floor(Number(body.dueHours) || 24)));

      const limits = getSectSettings();
      const rewardStones = Math.max(0, Math.floor(Number(body.rewardStones) || 0));
      const rewardTickets = Math.max(0, Math.floor(Number(body.rewardTickets) || 0));
      if (rewardStones > limits.sectMaxRewardStones) {
        sendJson(res, 400, {
          error: `单任务灵石奖励不可超过管理员设定的上限（${limits.sectMaxRewardStones} 灵石）`,
        });
        return true;
      }
      if (rewardTickets > limits.sectMaxRewardTickets) {
        sendJson(res, 400, {
          error: `单任务天机签奖励不可超过管理员设定的上限（${limits.sectMaxRewardTickets} 抽）`,
        });
        return true;
      }

      const now = Date.now();
      const taskId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO sect_tasks (
          id, sect_id, template_id, title, target_mode, target_dept_ids_json,
          subject_id, book_id, unit_start, unit_end, math_grade_id,
          question_count, question_pref, pass_accuracy,
          reward_stones, reward_tickets, due_at, status, created_by, created_at
        ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
      ).run(
        taskId,
        info.sect.id,
        title,
        targetMode,
        JSON.stringify(targetDeptIds),
        lvl.subjectId,
        lvl.bookId,
        lvl.unitStart,
        lvl.unitEnd,
        lvl.mathGradeId,
        questionCount,
        questionPref,
        passAccuracy,
        rewardStones,
        rewardTickets,
        now + dueHours * 60 * 60 * 1000,
        user.username,
        now
      );

      sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
      return true;
    }

    const taskActionMatch = pathname.match(/^\/api\/sect\/tasks\/([^/]+)(?:\/(close|report|start|submit))?$/);
    if (taskActionMatch) {
      const taskId = decodeURIComponent(taskActionMatch[1]);
      const action = taskActionMatch[2] || '';
      const user = requireActiveUser(req, res);
      if (!user) return true;
      const info = getMemberWithSect(user.id);
      if (!info) {
        sendJson(res, 403, { error: '你尚未加入宗门' });
        return true;
      }
      const taskRow = db
        .prepare('SELECT * FROM sect_tasks WHERE id = ? AND sect_id = ?')
        .get(taskId, info.sect.id);
      if (!taskRow) {
        sendJson(res, 404, { error: '未找到该宗门任务' });
        return true;
      }

      if (req.method === 'DELETE' && !action) {
        if (info.mem.role !== 'master') {
          sendJson(res, 403, { error: '仅门主可删除任务' });
          return true;
        }
        db.prepare('DELETE FROM sect_task_submissions WHERE task_id = ?').run(taskId);
        db.prepare('DELETE FROM sect_tasks WHERE id = ?').run(taskId);
        sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
        return true;
      }

      if (req.method === 'PUT' && action === 'close') {
        if (info.mem.role !== 'master') {
          sendJson(res, 403, { error: '仅门主可结束任务' });
          return true;
        }
        db.prepare("UPDATE sect_tasks SET status = 'closed' WHERE id = ?").run(taskId);
        sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
        return true;
      }

      if (req.method === 'GET' && action === 'report') {
        if (info.mem.role !== 'master') {
          sendJson(res, 403, { error: '仅门主可查看任务完成报表' });
          return true;
        }
        const allMembers = db
          .prepare(
            `SELECT m.user_id, m.department_id, m.role, u.username, u.profile_json
             FROM sect_members m JOIN users u ON u.id = m.user_id
             WHERE m.sect_id = ?`
          )
          .all(info.sect.id);
        const depts = db
          .prepare('SELECT id, name FROM sect_departments WHERE sect_id = ?')
          .all(info.sect.id);
        const deptNameMap = new Map(depts.map((d) => [d.id, d.name]));
        const subs = db
          .prepare('SELECT * FROM sect_task_submissions WHERE task_id = ?')
          .all(taskId);
        const subMap = new Map(subs.map((s) => [s.user_id, s]));

        const rows = allMembers
          .filter((m) => isMemberTargetedByTask(taskRow, m))
          .map((m) => {
            let p = {};
            try {
              p = JSON.parse(m.profile_json || '{}') || {};
            } catch {}
            const sub = subMap.get(m.user_id);
            return {
              userId: m.user_id,
              username: m.username,
              playerName: p.playerName || m.username,
              departmentName: m.department_id ? deptNameMap.get(m.department_id) || '未分堂' : '未分堂',
              submitted: Boolean(sub),
              passed: Boolean(sub?.passed),
              accuracy: sub ? Number(sub.accuracy) : null,
              correctCount: sub ? Number(sub.correct_count) : 0,
              totalCount: sub ? Number(sub.total_count) : Number(taskRow.question_count),
              levelSummary: sub?.level_summary || '',
              completedAt: sub ? Number(sub.completed_at) : null,
            };
          });
        sendJson(res, 200, {
          task: formatTask(taskRow),
          rows,
        });
        return true;
      }

      if (req.method === 'GET' && action === 'start') {
        if (info.sect.status !== 'active') {
          sendJson(res, 403, { error: '宗门已被冻结，暂不可挑战任务' });
          return true;
        }
        if (taskRow.status !== 'active' || Date.now() > Number(taskRow.due_at)) {
          sendJson(res, 400, { error: '该挑战任务已截止或关闭' });
          return true;
        }
        if (info.mem.role !== 'master' && !isMemberTargetedByTask(taskRow, info.mem)) {
          sendJson(res, 403, { error: '该挑战任务未分配给你所在的部门' });
          return true;
        }

        // Resolve member-adaptive level vs uniform level!
        let subjectId = taskRow.subject_id;
        let bookId = taskRow.book_id;
        let unitStart = Number(taskRow.unit_start) || 1;
        let unitEnd = Number(taskRow.unit_end) || 3;
        let mathGradeId = taskRow.math_grade_id;
        let deptName = null;

        if (taskRow.target_mode === 'dept_adaptive' && info.mem.department_id) {
          const dept = db
            .prepare('SELECT * FROM sect_departments WHERE id = ?')
            .get(info.mem.department_id);
          if (dept) {
            subjectId = dept.subject_id;
            bookId = dept.book_id;
            unitStart = Number(dept.unit_start) || 1;
            unitEnd = Number(dept.unit_end) || 3;
            mathGradeId = dept.math_grade_id;
            deptName = dept.name;
          }
        }

        const levelSummary =
          (deptName ? `${deptName} · ` : '') +
          buildLevelSummary(subjectId, bookId, unitStart, unitEnd, mathGradeId);
        const questionCount = Math.max(5, Math.min(50, Number(taskRow.question_count) || 15));

        let words = [];
        if (subjectId === 'english') {
          const fullPool = vocabPools[bookId] || vocabPools.primary || [];
          const inRange = fullPool.filter((w) => {
            const u = Number(w.unit) || 1;
            return u >= unitStart && u <= unitEnd;
          });
          const candidatePool = inRange.length > 0 ? inRange : fullPool;
          const shuffled = shuffle(candidatePool);
          words = shuffled.slice(0, questionCount);
          let loop = 0;
          while (words.length < questionCount && candidatePool.length > 0) {
            words.push(candidatePool[loop % candidatePool.length]);
            loop += 1;
          }
        }

        sendJson(res, 200, {
          taskId: taskRow.id,
          sectId: info.sect.id,
          sectName: info.sect.name,
          title: taskRow.title,
          subjectId,
          bookId,
          unitStart,
          unitEnd,
          mathGradeId,
          questionCount,
          questionPref: taskRow.question_pref || 'follow_player',
          passAccuracy: Number(taskRow.pass_accuracy) || 80,
          rewardStones: Number(taskRow.reward_stones) || 0,
          rewardTickets: Number(taskRow.reward_tickets) || 0,
          levelSummary,
          words,
        });
        return true;
      }

      if (req.method === 'POST' && action === 'submit') {
        const body = await readBody(req);
        const totalCount = Math.max(1, Math.min(100, Math.floor(Number(body.totalCount) || taskRow.question_count)));
        const correctCount = Math.max(0, Math.min(totalCount, Math.floor(Number(body.correctCount) || 0)));
        const wrongCount = Math.max(0, totalCount - correctCount);
        const accuracy = Math.round((correctCount / totalCount) * 100);
        const passed = accuracy >= (Number(taskRow.pass_accuracy) || 80);
        const levelSummary = String(body.levelSummary || '').slice(0, 80);
        const subjectId = body.subjectId === 'math' ? 'math' : 'english';

        const existing = db
          .prepare('SELECT * FROM sect_task_submissions WHERE task_id = ? AND user_id = ?')
          .get(taskId, user.id);

        const limits = getSectSettings();
        const { dayStartUtcMs } = getBeijingNowParts();
        const dailyClaimsRow = db
          .prepare(
            `SELECT COUNT(*) AS cnt
             FROM sect_task_submissions
             WHERE user_id = ? AND reward_claimed = 1 AND completed_at >= ?`
          )
          .get(user.id, dayStartUtcMs);
        const dailyClaimedCount = Number(dailyClaimsRow?.cnt) || 0;

        let alreadyClaimed = Boolean(existing?.reward_claimed);
        let dailyLimitReached = false;
        let stonesAwarded = 0;
        let ticketsAwarded = 0;
        let rewardClaimedNow = false;
        let updatedProfile = null;

        if (passed && !alreadyClaimed) {
          if (dailyClaimedCount >= limits.sectDailyRewardLimit) {
            dailyLimitReached = true;
          } else {
            stonesAwarded = Math.min(limits.sectMaxRewardStones, Math.max(0, Number(taskRow.reward_stones) || 0));
            ticketsAwarded = Math.min(limits.sectMaxRewardTickets, Math.max(0, Number(taskRow.reward_tickets) || 0));
            rewardClaimedNow = true;
            alreadyClaimed = true;

            // Credit rewards authoritatively inside user's SQLite profile_json
            let prof;
            try {
              prof = { ...defaultProfile(user.username), ...JSON.parse(user.profile_json) };
            } catch {
              prof = defaultProfile(user.username);
            }
            prof.spiritStones = (Number(prof.spiritStones) || 0) + stonesAwarded;
            prof.gachaTickets = (Number(prof.gachaTickets) || 0) + ticketsAwarded;
            db.prepare('UPDATE users SET profile_json = ?, updated_at = ? WHERE id = ?').run(
              JSON.stringify(prof),
              Date.now(),
              user.id
            );
            updatedProfile = prof;
          }
        }

        const now = Date.now();
        db.prepare(
          `INSERT INTO sect_task_submissions (
            id, task_id, sect_id, user_id, department_id, subject_id, level_summary,
            correct_count, wrong_count, total_count, accuracy, passed,
            reward_claimed, stones_awarded, tickets_awarded, completed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(task_id, user_id) DO UPDATE SET
            correct_count = excluded.correct_count,
            wrong_count = excluded.wrong_count,
            total_count = excluded.total_count,
            accuracy = excluded.accuracy,
            passed = MAX(sect_task_submissions.passed, excluded.passed),
            reward_claimed = MAX(sect_task_submissions.reward_claimed, excluded.reward_claimed),
            stones_awarded = CASE WHEN sect_task_submissions.reward_claimed = 1 THEN sect_task_submissions.stones_awarded ELSE excluded.stones_awarded END,
            tickets_awarded = CASE WHEN sect_task_submissions.reward_claimed = 1 THEN sect_task_submissions.tickets_awarded ELSE excluded.tickets_awarded END,
            completed_at = excluded.completed_at`
        ).run(
          crypto.randomUUID(),
          taskId,
          info.sect.id,
          user.id,
          info.mem.department_id || null,
          subjectId,
          levelSummary,
          correctCount,
          wrongCount,
          totalCount,
          accuracy,
          passed ? 1 : 0,
          alreadyClaimed ? 1 : 0,
          stonesAwarded,
          ticketsAwarded,
          now
        );

        sendJson(res, 200, {
          ok: true,
          passed,
          accuracy,
          passAccuracy: Number(taskRow.pass_accuracy) || 80,
          rewardClaimedNow,
          alreadyClaimedBefore: Boolean(existing?.reward_claimed),
          dailyLimitReached,
          dailyLimit: limits.sectDailyRewardLimit,
          stonesAwarded,
          ticketsAwarded,
          updatedProfile,
        });
        return true;
      }
    }

    // --- SCHEDULED TEMPLATES CRUD (master only) ---
    if (req.method === 'POST' && pathname === '/api/sect/templates') {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      const info = getMemberWithSect(user.id);
      if (!info || info.mem.role !== 'master') {
        sendJson(res, 403, { error: '仅门主可配置定时挑战任务' });
        return true;
      }
      if (info.sect.status !== 'active') {
        sendJson(res, 403, { error: '宗门已被冻结' });
        return true;
      }

      const body = await readBody(req);
      const title = String(body.title || '').trim();
      if (title.length < 2 || title.length > 32) {
        sendJson(res, 400, { error: '定时任务名称需为 2~32 个字符' });
        return true;
      }
      const targetMode = body.targetMode === 'uniform' ? 'uniform' : 'dept_adaptive';
      const targetDeptIds = Array.isArray(body.targetDeptIds)
        ? body.targetDeptIds.map((x) => String(x)).filter(Boolean)
        : [];
      const lvl = normalizeLevelConfig(body);
      const questionCount = Math.max(5, Math.min(50, Math.floor(Number(body.questionCount) || 15)));
      const questionPref = VALID_Q_PREFS.has(body.questionPref) ? body.questionPref : 'follow_player';
      const passAccuracy = Math.max(50, Math.min(100, Math.floor(Number(body.passAccuracy) || 80)));
      const dueHours = Math.max(1, Math.min(168, Math.floor(Number(body.dueHours) || 24)));

      const scheduleDays = Array.isArray(body.scheduleDays)
        ? Array.from(new Set(body.scheduleDays.map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)))
        : [1, 2, 3, 4, 5];
      if (scheduleDays.length === 0) {
        sendJson(res, 400, { error: '请至少选择 1 个每周触发日期' });
        return true;
      }
      const scheduleTime = /^\d{2}:\d{2}$/.test(String(body.scheduleTime || ''))
        ? String(body.scheduleTime)
        : '19:00';

      const limits = getSectSettings();
      const rewardStones = Math.max(0, Math.floor(Number(body.rewardStones) || 0));
      const rewardTickets = Math.max(0, Math.floor(Number(body.rewardTickets) || 0));
      if (rewardStones > limits.sectMaxRewardStones || rewardTickets > limits.sectMaxRewardTickets) {
        sendJson(res, 400, {
          error: `奖励超过管理员设定上限（最高 ${limits.sectMaxRewardStones} 灵石 / ${limits.sectMaxRewardTickets} 抽）`,
        });
        return true;
      }

      db.prepare(
        `INSERT INTO sect_task_templates (
          id, sect_id, title, target_mode, target_dept_ids_json,
          subject_id, book_id, unit_start, unit_end, math_grade_id,
          question_count, question_pref, pass_accuracy,
          reward_stones, reward_tickets, schedule_days_json, schedule_time,
          due_hours, enabled, last_triggered_date, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, ?)`
      ).run(
        crypto.randomUUID(),
        info.sect.id,
        title,
        targetMode,
        JSON.stringify(targetDeptIds),
        lvl.subjectId,
        lvl.bookId,
        lvl.unitStart,
        lvl.unitEnd,
        lvl.mathGradeId,
        questionCount,
        questionPref,
        passAccuracy,
        rewardStones,
        rewardTickets,
        JSON.stringify(scheduleDays),
        scheduleTime,
        dueHours,
        Date.now()
      );

      sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
      return true;
    }

    const tplMatch = pathname.match(/^\/api\/sect\/templates\/([^/]+)$/);
    if (tplMatch && (req.method === 'PUT' || req.method === 'DELETE')) {
      const user = requireActiveUser(req, res);
      if (!user) return true;
      const info = getMemberWithSect(user.id);
      if (!info || info.mem.role !== 'master') {
        sendJson(res, 403, { error: '仅门主可管理定时任务' });
        return true;
      }
      const tplId = decodeURIComponent(tplMatch[1]);
      const tplRow = db
        .prepare('SELECT * FROM sect_task_templates WHERE id = ? AND sect_id = ?')
        .get(tplId, info.sect.id);
      if (!tplRow) {
        sendJson(res, 404, { error: '未找到该定时任务模板' });
        return true;
      }

      if (req.method === 'DELETE') {
        db.prepare('DELETE FROM sect_task_templates WHERE id = ?').run(tplId);
        sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
        return true;
      }

      const body = await readBody(req);
      if (body.runNow) {
        const { dateStr } = getBeijingNowParts();
        createTaskFromTemplate(tplRow, dateStr, `${user.username}(立即派发)`);
        sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
        return true;
      }

      const nextEnabled =
        body.enabled !== undefined ? (body.enabled ? 1 : 0) : tplRow.enabled;
      const nextTime =
        body.scheduleTime !== undefined && /^\d{2}:\d{2}$/.test(String(body.scheduleTime))
          ? String(body.scheduleTime)
          : tplRow.schedule_time;
      db.prepare('UPDATE sect_task_templates SET enabled = ?, schedule_time = ? WHERE id = ?').run(
        nextEnabled,
        nextTime,
        tplId
      );
      sendJson(res, 200, { ok: true, ...buildMySectPayload(user) });
      return true;
    }

    // --- ADMIN SECT MANAGEMENT ROUTES ---
    if (req.method === 'GET' && pathname === '/api/admin/sects') {
      const adminRow = requireAdmin(req, res);
      if (!adminRow) return true;

      const codes = db
        .prepare('SELECT * FROM sect_create_codes ORDER BY created_at DESC LIMIT 100')
        .all()
        .map((c) => ({
          code: c.code,
          createdBy: c.created_by,
          note: c.note,
          maxUses: Number(c.max_uses) || 1,
          usedCount: Number(c.used_count) || 0,
          maxMembers: Number(c.max_members) || 50,
          expiresAt: c.expires_at ? Number(c.expires_at) : null,
          status: c.status,
          createdAt: Number(c.created_at) || 0,
        }));

      const sectRows = db.prepare('SELECT * FROM sects ORDER BY created_at DESC').all();
      const sects = sectRows.map((s) => {
        const masterUser = db.prepare('SELECT username, profile_json FROM users WHERE id = ?').get(s.master_user_id);
        let masterName = masterUser?.username || '未知';
        try {
          const mp = JSON.parse(masterUser?.profile_json || '{}');
          if (mp.playerName) masterName = mp.playerName;
        } catch {}
        const memberCount = Number(
          db.prepare('SELECT COUNT(*) AS cnt FROM sect_members WHERE sect_id = ?').get(s.id)?.cnt
        );
        const deptCount = Number(
          db.prepare('SELECT COUNT(*) AS cnt FROM sect_departments WHERE sect_id = ?').get(s.id)?.cnt
        );
        const taskCount = Number(
          db.prepare('SELECT COUNT(*) AS cnt FROM sect_tasks WHERE sect_id = ?').get(s.id)?.cnt
        );
        return {
          id: s.id,
          name: s.name,
          motto: s.motto,
          badge: s.badge,
          masterUserId: s.master_user_id,
          masterUsername: masterUser?.username || '',
          masterName,
          joinCode: s.join_code,
          maxMembers: Number(s.max_members) || 50,
          memberCount,
          deptCount,
          taskCount,
          status: s.status,
          createdViaCode: s.created_via_code || null,
          createdAt: Number(s.created_at) || 0,
        };
      });

      sendJson(res, 200, {
        codes,
        sects,
        settings: getSectSettings(),
      });
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/admin/sect-codes') {
      const adminRow = requireAdmin(req, res);
      if (!adminRow) return true;
      const body = await readBody(req);
      const note = String(body.note || '').trim().slice(0, 60);
      const maxUses = Math.max(1, Math.min(100, Math.floor(Number(body.maxUses) || 1)));
      const maxMembers = Math.max(5, Math.min(500, Math.floor(Number(body.maxMembers) || 50)));
      const expiresInDays = Number(body.expiresInDays);
      const expiresAt =
        Number.isFinite(expiresInDays) && expiresInDays > 0
          ? Date.now() + Math.min(365, Math.floor(expiresInDays)) * 24 * 60 * 60 * 1000
          : null;

      const code = uniqueCreateCode();
      const now = Date.now();
      db.prepare(
        `INSERT INTO sect_create_codes (code, created_by, note, max_uses, used_count, max_members, expires_at, status, created_at)
         VALUES (?, ?, ?, ?, 0, ?, ?, 'active', ?)`
      ).run(code, adminRow.username, note, maxUses, maxMembers, expiresAt, now);

      sendJson(res, 200, {
        ok: true,
        code: {
          code,
          createdBy: adminRow.username,
          note,
          maxUses,
          usedCount: 0,
          maxMembers,
          expiresAt,
          status: 'active',
          createdAt: now,
        },
      });
      return true;
    }

    const revokeCodeMatch = pathname.match(/^\/api\/admin\/sect-codes\/([^/]+)\/revoke$/);
    if (req.method === 'PUT' && revokeCodeMatch) {
      const adminRow = requireAdmin(req, res);
      if (!adminRow) return true;
      const code = decodeURIComponent(revokeCodeMatch[1]);
      db.prepare("UPDATE sect_create_codes SET status = 'revoked' WHERE code = ?").run(code);
      sendJson(res, 200, { ok: true });
      return true;
    }

    const adminSectMatch = pathname.match(/^\/api\/admin\/sects\/([^/]+)(?:\/(detail))?$/);
    if (adminSectMatch) {
      const adminRow = requireAdmin(req, res);
      if (!adminRow) return true;
      const sectId = decodeURIComponent(adminSectMatch[1]);
      const sub = adminSectMatch[2] || '';
      const sect = db.prepare('SELECT * FROM sects WHERE id = ?').get(sectId);
      if (!sect) {
        sendJson(res, 404, { error: '未找到该宗门' });
        return true;
      }

      if (req.method === 'GET' && sub === 'detail') {
        const departments = db
          .prepare('SELECT * FROM sect_departments WHERE sect_id = ? ORDER BY sort_order ASC')
          .all(sectId)
          .map(formatDepartment);
        const deptMap = new Map(departments.map((d) => [d.id, d.name]));
        const members = db
          .prepare(
            `SELECT m.user_id, m.department_id, m.role, m.joined_at, u.username, u.profile_json
             FROM sect_members m JOIN users u ON u.id = m.user_id
             WHERE m.sect_id = ?
             ORDER BY CASE WHEN m.role = 'master' THEN 0 ELSE 1 END, m.joined_at ASC`
          )
          .all(sectId)
          .map((m) => {
            let p = {};
            try {
              p = JSON.parse(m.profile_json || '{}');
            } catch {}
            return {
              userId: m.user_id,
              username: m.username,
              playerName: p.playerName || m.username,
              role: m.role,
              departmentId: m.department_id || null,
              departmentName: m.department_id ? deptMap.get(m.department_id) || '未分堂' : '未分堂',
              realmIndex: Number(p.realmIndex) || 0,
              englishClearedCount:
                (p.englishCampaign?.primary?.clearedUnits?.length || 0) +
                (p.englishCampaign?.middle?.clearedUnits?.length || 0) +
                (p.englishCampaign?.high?.clearedUnits?.length || 0),
              mathClearedCount:
                (p.mathCampaign?.math_low?.clearedStages?.length || 0) +
                (p.mathCampaign?.math_mid?.clearedStages?.length || 0) +
                (p.mathCampaign?.math_high?.clearedStages?.length || 0),
              joinedAt: Number(m.joined_at) || 0,
            };
          });
        sendJson(res, 200, { departments, members });
        return true;
      }

      if (req.method === 'DELETE' && !sub) {
        disbandSectById(sectId);
        sendJson(res, 200, { ok: true });
        return true;
      }

      if (req.method === 'PUT' && !sub) {
        const body = await readBody(req);
        const nextStatus =
          body.status === 'frozen' || body.status === 'active' ? body.status : sect.status;
        const nextMaxMembers =
          body.maxMembers !== undefined
            ? Math.max(5, Math.min(500, Math.floor(Number(body.maxMembers) || sect.max_members)))
            : sect.max_members;

        let nextMasterId = sect.master_user_id;
        if (body.transferMasterUserId && body.transferMasterUserId !== sect.master_user_id) {
          const targetMem = db
            .prepare('SELECT * FROM sect_members WHERE user_id = ? AND sect_id = ?')
            .get(String(body.transferMasterUserId), sectId);
          if (!targetMem) {
            sendJson(res, 400, { error: '新门主必须是该宗门的现有成员' });
            return true;
          }
          db.prepare("UPDATE sect_members SET role = 'member' WHERE sect_id = ?").run(sectId);
          db.prepare("UPDATE sect_members SET role = 'master' WHERE user_id = ?").run(targetMem.user_id);
          nextMasterId = targetMem.user_id;
        }

        db.prepare(
          'UPDATE sects SET status = ?, max_members = ?, master_user_id = ?, updated_at = ? WHERE id = ?'
        ).run(nextStatus, nextMaxMembers, nextMasterId, Date.now(), sectId);

        sendJson(res, 200, { ok: true });
        return true;
      }
    }

    return false;
  }

  function disbandSectById(sectId) {
    db.prepare('DELETE FROM sect_task_submissions WHERE sect_id = ?').run(sectId);
    db.prepare('DELETE FROM sect_tasks WHERE sect_id = ?').run(sectId);
    db.prepare('DELETE FROM sect_task_templates WHERE sect_id = ?').run(sectId);
    db.prepare('DELETE FROM sect_members WHERE sect_id = ?').run(sectId);
    db.prepare('DELETE FROM sect_departments WHERE sect_id = ?').run(sectId);
    db.prepare('DELETE FROM sects WHERE id = ?').run(sectId);
  }

  return {
    handleSectApi,
    getSectSettings,
    updateSectSettings,
    startScheduler,
  };
}
