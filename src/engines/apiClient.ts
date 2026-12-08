import type {
  AdminUpdateUserPayload,
  AdminUserRecord,
  AdminUsersSummary,
  AuthUser,
  EnglishCampaignBookProgress,
  LeaderboardEntry,
  MathCampaignProgress,
  MathGradeId,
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
  englishCampaign?: Record<Exclude<VocabBookId, 'wrong_words'>, EnglishCampaignBookProgress>;
  mathCampaign?: Record<MathGradeId, MathCampaignProgress>;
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

  getLeaderboard() {
    return requestJson<{ entries: LeaderboardEntry[] }>('/leaderboard', {
      method: 'GET',
    });
  },

  adminGetUsers(token: string) {
    return requestJson<{ summary: AdminUsersSummary; users: AdminUserRecord[] }>(
      '/admin/users',
      { method: 'GET' },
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
};
