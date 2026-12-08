import { LOCAL_SAVE_KEY } from '../config/env';
import type { CloudProfilePayload } from '../types/api';

/**
 * 本地存档。与 Web 版一致：本地自洽，联网只做「拉一次 + 整包推」。
 * 注意：服务端不校验、不计算灵石，客户端整包覆盖写。
 * 后续做宗门/多人奖励时必须改成服务端权威，不能沿用这套。
 */
export function loadLocalProfile(): CloudProfilePayload | null {
  try {
    const raw = wx.getStorageSync(LOCAL_SAVE_KEY) as string | '';
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: CloudProfilePayload; version?: number };
    return parsed.state ?? (parsed as unknown as CloudProfilePayload);
  } catch {
    return null;
  }
}

export function saveLocalProfile(profile: CloudProfilePayload): void {
  try {
    wx.setStorageSync(
      LOCAL_SAVE_KEY,
      JSON.stringify({ state: profile, version: 1 })
    );
  } catch {
    // 存储写满时静默失败，不阻断玩法
  }
}

export function clearLocalProfile(): void {
  wx.removeStorageSync(LOCAL_SAVE_KEY);
}
