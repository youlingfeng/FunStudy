import { API_BASE } from './config/env';
import { loadLocalProfile } from './utils/storage';
import type { CloudProfilePayload } from './types/api';

interface GlobalData {
  apiBase: string;
  profile: CloudProfilePayload | null;
}

App({
  globalData: {
    apiBase: API_BASE,
    profile: null,
  } as GlobalData,

  onLaunch() {
    // 与 Web 版一致：本地存档自洽，启动不强制联网
    (this as any).globalData.profile = loadLocalProfile();
  },
});
