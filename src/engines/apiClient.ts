import type {
  AdminAppSettings,
  AdminGachaOverview,
  AdminSectCreateCode,
  AdminSectDetailMember,
  AdminSectSummary,
  AdminUpdateUserPayload,
  AdminUserRecord,
  AdminUsersSummary,
  AppPublicConfig,
  AuthUser,
  EnglishCampaignBookProgress,
  GachaDrawResponse,
  GachaInfoResponse,
  GachaSettings,
  ItemRarity,
  K12BookId,
  LeaderboardEntry,
  LocalPvpSubjectStats,
  MathCampaignProgress,
  MathGradeId,
  MySectPayload,
  RetreatBookId,
  RetreatBookProgress,
  SectBadgeId,
  SectDepartment,
  SectRewardLimits,
  SectTaskQuestionPref,
  SectTaskRecord,
  SectTaskReportRow,
  SectTaskStartPayload,
  SectTaskSubmitResult,
  SectTaskTargetMode,
  SubjectBattleStats,
  SubjectId,
  SubjectTribulationState,
  VocabBookId,
  VocabWord,
  WrongWordRecord,
} from '../types/game';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface CloudProfilePayload {
  playerName: string;
  realmIndex: number;
  exp: number;
  spiritStones: number;
  gachaTickets?: number;
  gachaPity10?: number;
  gachaPity50?: number;
  gachaTotalDraws?: number;
  totalWins: number;
  totalMatches: number;
  bestCombo: number;
  ownedCharacters: string[];
  ownedSkins: string[];
  equippedCharacterId: string;
  equippedSkins: Record<string, string>;
  ownedWeapons?: string[];
  equippedWeaponId?: string | null;
  ownedArtifacts?: string[];
  equippedArtifactId?: string | null;
  ownedPets?: string[];
  equippedPetId?: string | null;
  ownedDomains?: string[];
  equippedDomainId?: string | null;
  wrongWords: Record<string, WrongWordRecord>;
  masteredWrongWords?: Record<string, WrongWordRecord>;
  englishCampaign?: Record<K12BookId, EnglishCampaignBookProgress>;
  retreatProgress?: Record<RetreatBookId, RetreatBookProgress>;
  mathCampaign?: Record<MathGradeId, MathCampaignProgress>;
  subjectStats?: Record<SubjectId, SubjectBattleStats>;
  localPvpStats?: Record<SubjectId, LocalPvpSubjectStats>;
  tribulationBySubject?: Record<SubjectId, SubjectTribulationState>;
  pendingTribulations?: number;
  tribulationFailCount?: number;
  tribulationCooldownUntil?: number | null;
  tribulationWrongQueue?: VocabWord[];
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  profile: CloudProfilePayload;
  inviteBonusStones?: number;
}

const API_BASE = '/api';

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || `请求失败 (${res.status})`, res.status);
  }
  return data as T;
}

export const apiClient = {
  register(params: {
    username: string;
    password: string;
    inviteCode?: string;
    initialProfile?: CloudProfilePayload;
  }) {
    return requestJson<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  login(params: { username: string; password: string }) {
    return requestJson<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  getProfile(token: string) {
    return requestJson<{ user: AuthUser; profile: CloudProfilePayload }>(
      '/profile',
      { method: 'GET' },
      token
    );
  },

  syncProfile(token: string, profile: CloudProfilePayload) {
    return requestJson<{ ok: boolean }>(
      '/profile/sync',
      {
        method: 'PUT',
        body: JSON.stringify({ profile }),
      },
      token
    );
  },

  getLeaderboard(subject: SubjectId = 'english') {
    return requestJson<{ entries: LeaderboardEntry[] }>(
      `/leaderboard?subject=${encodeURIComponent(subject)}`,
      { method: 'GET' }
    );
  },

  getPublicConfig() {
    return requestJson<AppPublicConfig>('/config', {
      method: 'GET',
    });
  },

  adminGetUsers(token: string) {
    return requestJson<{
      summary: AdminUsersSummary;
      users: AdminUserRecord[];
      settings?: AdminAppSettings;
    }>('/admin/users', { method: 'GET' }, token);
  },

  adminUpdateSettings(token: string, settings: Partial<AdminAppSettings>) {
    return requestJson<{ ok: boolean; settings: AdminAppSettings }>(
      '/admin/settings',
      {
        method: 'PUT',
        body: JSON.stringify(settings),
      },
      token
    );
  },

  adminUpdateUser(token: string, userId: string, payload: AdminUpdateUserPayload) {
    return requestJson<{ ok: boolean; user: AdminUserRecord }>(
      `/admin/users/${encodeURIComponent(userId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  // ===== ADMIN SECT MANAGEMENT =====
  adminGetSects(token: string) {
    return requestJson<{
      codes: AdminSectCreateCode[];
      sects: AdminSectSummary[];
      settings: SectRewardLimits;
    }>('/admin/sects', { method: 'GET' }, token);
  },

  adminCreateSectCode(
    token: string,
    params: { note?: string; maxUses?: number; expiresInDays?: number; maxMembers?: number }
  ) {
    return requestJson<{ ok: boolean; code: AdminSectCreateCode }>(
      '/admin/sect-codes',
      { method: 'POST', body: JSON.stringify(params) },
      token
    );
  },

  adminRevokeSectCode(token: string, code: string) {
    return requestJson<{ ok: boolean }>(
      `/admin/sect-codes/${encodeURIComponent(code)}/revoke`,
      { method: 'PUT' },
      token
    );
  },

  adminGetSectDetail(token: string, sectId: string) {
    return requestJson<{ departments: SectDepartment[]; members: AdminSectDetailMember[] }>(
      `/admin/sects/${encodeURIComponent(sectId)}/detail`,
      { method: 'GET' },
      token
    );
  },

  adminUpdateSect(
    token: string,
    sectId: string,
    patch: { status?: 'active' | 'frozen'; maxMembers?: number; transferMasterUserId?: string }
  ) {
    return requestJson<{ ok: boolean }>(
      `/admin/sects/${encodeURIComponent(sectId)}`,
      { method: 'PUT', body: JSON.stringify(patch) },
      token
    );
  },

  adminDeleteSect(token: string, sectId: string) {
    return requestJson<{ ok: boolean }>(
      `/admin/sects/${encodeURIComponent(sectId)}`,
      { method: 'DELETE' },
      token
    );
  },

  // ===== PLAYER / SECT MASTER APIs =====
  getMySect(token: string) {
    return requestJson<MySectPayload>('/sect/my', { method: 'GET' }, token);
  },

  createSect(
    token: string,
    params: { createCode: string; name: string; motto?: string; badge?: SectBadgeId }
  ) {
    return requestJson<MySectPayload & { ok: boolean }>(
      '/sect/create',
      { method: 'POST', body: JSON.stringify(params) },
      token
    );
  },

  joinSect(token: string, joinCode: string) {
    return requestJson<MySectPayload & { ok: boolean }>(
      '/sect/join',
      { method: 'POST', body: JSON.stringify({ joinCode }) },
      token
    );
  },

  leaveSect(token: string) {
    return requestJson<MySectPayload & { ok: boolean }>(
      '/sect/leave',
      { method: 'POST' },
      token
    );
  },

  updateSectSettings(
    token: string,
    patch: { name?: string; motto?: string; badge?: SectBadgeId; regenerateJoinCode?: boolean }
  ) {
    return requestJson<MySectPayload & { ok: boolean }>(
      '/sect/settings',
      { method: 'PUT', body: JSON.stringify(patch) },
      token
    );
  },

  createSectDepartment(
    token: string,
    params: {
      name: string;
      levelLabel?: string;
      subjectId: SubjectId;
      bookId: Exclude<VocabBookId, 'wrong_words'>;
      unitStart: number;
      unitEnd: number;
      mathGradeId: MathGradeId;
    }
  ) {
    return requestJson<MySectPayload & { ok: boolean }>(
      '/sect/departments',
      { method: 'POST', body: JSON.stringify(params) },
      token
    );
  },

  updateSectDepartment(
    token: string,
    deptId: string,
    patch: {
      name?: string;
      levelLabel?: string;
      subjectId?: SubjectId;
      bookId?: Exclude<VocabBookId, 'wrong_words'>;
      unitStart?: number;
      unitEnd?: number;
      mathGradeId?: MathGradeId;
      regenerateJoinCode?: boolean;
    }
  ) {
    return requestJson<MySectPayload & { ok: boolean }>(
      `/sect/departments/${encodeURIComponent(deptId)}`,
      { method: 'PUT', body: JSON.stringify(patch) },
      token
    );
  },

  deleteSectDepartment(token: string, deptId: string) {
    return requestJson<MySectPayload & { ok: boolean }>(
      `/sect/departments/${encodeURIComponent(deptId)}`,
      { method: 'DELETE' },
      token
    );
  },

  updateSectMember(
    token: string,
    userId: string,
    patch: { departmentId?: string | null; kick?: boolean; transferMaster?: boolean }
  ) {
    return requestJson<MySectPayload & { ok: boolean }>(
      `/sect/members/${encodeURIComponent(userId)}`,
      { method: 'PUT', body: JSON.stringify(patch) },
      token
    );
  },

  publishSectTask(
    token: string,
    params: {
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
      dueHours: number;
    }
  ) {
    return requestJson<MySectPayload & { ok: boolean }>(
      '/sect/tasks',
      { method: 'POST', body: JSON.stringify(params) },
      token
    );
  },

  closeSectTask(token: string, taskId: string) {
    return requestJson<MySectPayload & { ok: boolean }>(
      `/sect/tasks/${encodeURIComponent(taskId)}/close`,
      { method: 'PUT' },
      token
    );
  },

  deleteSectTask(token: string, taskId: string) {
    return requestJson<MySectPayload & { ok: boolean }>(
      `/sect/tasks/${encodeURIComponent(taskId)}`,
      { method: 'DELETE' },
      token
    );
  },

  getSectTaskReport(token: string, taskId: string) {
    return requestJson<{ task: SectTaskRecord; rows: SectTaskReportRow[] }>(
      `/sect/tasks/${encodeURIComponent(taskId)}/report`,
      { method: 'GET' },
      token
    );
  },

  startSectTask(token: string, taskId: string) {
    return requestJson<SectTaskStartPayload>(
      `/sect/tasks/${encodeURIComponent(taskId)}/start`,
      { method: 'GET' },
      token
    );
  },

  submitSectTask(
    token: string,
    taskId: string,
    payload: {
      correctCount: number;
      totalCount: number;
      subjectId: SubjectId;
      levelSummary: string;
    }
  ) {
    return requestJson<SectTaskSubmitResult>(
      `/sect/tasks/${encodeURIComponent(taskId)}/submit`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  createSectTemplate(
    token: string,
    params: {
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
    }
  ) {
    return requestJson<MySectPayload & { ok: boolean }>(
      '/sect/templates',
      { method: 'POST', body: JSON.stringify(params) },
      token
    );
  },

  updateSectTemplate(
    token: string,
    tplId: string,
    patch: { enabled?: boolean; scheduleTime?: string; runNow?: boolean }
  ) {
    return requestJson<MySectPayload & { ok: boolean }>(
      `/sect/templates/${encodeURIComponent(tplId)}`,
      { method: 'PUT', body: JSON.stringify(patch) },
      token
    );
  },

  deleteSectTemplate(token: string, tplId: string) {
    return requestJson<MySectPayload & { ok: boolean }>(
      `/sect/templates/${encodeURIComponent(tplId)}`,
      { method: 'DELETE' },
      token
    );
  },

  // ===== GACHA ALTAR APIs =====
  getGachaInfo(token?: string | null) {
    return requestJson<GachaInfoResponse>('/gacha/info', { method: 'GET' }, token);
  },

  drawGacha(token: string, count: 1 | 10, costMode: 'ticket' | 'stones') {
    return requestJson<GachaDrawResponse>(
      '/gacha/draw',
      {
        method: 'POST',
        body: JSON.stringify({ count, costMode }),
      },
      token
    );
  },

  adminGetGacha(token: string) {
    return requestJson<AdminGachaOverview>('/admin/gacha', { method: 'GET' }, token);
  },

  adminUpdateGachaSettings(token: string, patch: Partial<GachaSettings>) {
    return requestJson<{
      ok: boolean;
      settings: GachaSettings;
      probabilities: Record<ItemRarity, number>;
    }>(
      '/admin/gacha/settings',
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      },
      token
    );
  },
};
