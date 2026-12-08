import { API_BASE, TOKEN_KEY } from '../config/env';
import type {
  AuthResponse,
  CloudProfilePayload,
  HealthResponse,
  LeaderboardEntry,
  ProfileResponse,
} from '../types/api';

type Method = 'GET' | 'POST' | 'PUT';

interface RequestOptions {
  path: string;
  method?: Method;
  data?: unknown;
  auth?: boolean;
}

function request<T>(options: RequestOptions): Promise<T> {
  return new Promise((resolve, reject) => {
    const header: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (options.auth) {
      const token = wx.getStorageSync(TOKEN_KEY) as string | '';
      if (token) header['Authorization'] = `Bearer ${token}`;
    }

    wx.request({
      url: `${API_BASE}${options.path}`,
      method: options.method || 'GET',
      data: options.data,
      header,
      timeout: 10000,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data as T);
        } else {
          const body = res.data as { error?: string } | null;
          reject(new Error(body?.error || `请求失败 (${res.statusCode})`));
        }
      },
      fail: (err) => reject(new Error(err.errMsg || '网络请求失败')),
    });
  });
}

/** 与 Web 版 apiClient 一一对应，路径去掉 '/api' 前缀（已包含在 API_BASE） */
export const api = {
  health: () => request<HealthResponse>({ path: '/health' }),

  register: (params: {
    username: string;
    password: string;
    inviteCode?: string;
    initialProfile?: CloudProfilePayload;
  }) => request<AuthResponse>({ path: '/auth/register', method: 'POST', data: params }),

  login: (params: { username: string; password: string }) =>
    request<AuthResponse>({ path: '/auth/login', method: 'POST', data: params }),

  getProfile: () => request<ProfileResponse>({ path: '/profile', auth: true }),

  syncProfile: (profile: CloudProfilePayload) =>
    request<{ ok: boolean }>({ path: '/profile/sync', method: 'PUT', data: { profile }, auth: true }),

  getLeaderboard: () =>
    request<{ entries: LeaderboardEntry[] }>({ path: '/leaderboard' }),
};

export function saveToken(token: string): void {
  wx.setStorageSync(TOKEN_KEY, token);
}

export function clearToken(): void {
  wx.removeStorageSync(TOKEN_KEY);
}

export function getToken(): string {
  return (wx.getStorageSync(TOKEN_KEY) as string) || '';
}
