import { API_BASE, ENABLE_PVP } from '../../config/env';
import { api, saveToken } from '../../services/api';
import { loadLocalProfile, saveLocalProfile } from '../../utils/storage';
import type { HealthResponse } from '../../types/api';

Page({
  data: {
    apiBase: API_BASE,
    pvpEnabled: ENABLE_PVP,
    status: '未检测',
    statusClass: '',
    detail: '',
    loading: false,
    profileSummary: '本地无存档',
  },

  onLoad() {
    const profile = loadLocalProfile();
    if (profile) {
      this.setData({
        profileSummary: `本地存档：${profile.playerName} · ${profile.ownedSkins.length} 套外观`,
      });
    }
  },

  onCheckHealth() {
    if (this.data.loading) return;
    this.setData({ loading: true, status: '请求中…', statusClass: '', detail: '' });

    api
      .health()
      .then((res: HealthResponse) => {
        const c = res.vocabCounts;
        this.setData({
          loading: false,
          status: '连接成功',
          statusClass: 'status-ok',
          detail: `词库：小学 ${c.primary} / 初中 ${c.middle} / 高中 ${c.high} 条`,
        });
      })
      .catch((err: Error) => {
        this.setData({
          loading: false,
          status: '连接失败',
          statusClass: 'status-err',
          detail: err.message,
        });
      });
  },

  onLoginTest() {
    if (this.data.loading) return;
    this.setData({ loading: true, status: '请求中…', statusClass: '', detail: '' });

    api
      .login({ username: 'test_probe', password: 'test_probe' })
      .then((res) => {
        saveToken(res.token);
        saveLocalProfile(res.profile);
        this.setData({
          loading: false,
          status: '登录接口正常',
          statusClass: 'status-ok',
          detail: `账号 ${res.user.username}，已保存会话`,
          profileSummary: `本地存档：${res.profile.playerName}`,
        });
      })
      .catch((err: Error) => {
        // 401 说明接口连通、只是账号不存在，同样算通路正常
        const ok = /用户名或密码错误/.test(err.message);
        this.setData({
          loading: false,
          status: ok ? '接口连通（账号不存在，符合预期）' : '请求失败',
          statusClass: ok ? 'status-ok' : 'status-err',
          detail: err.message,
        });
      });
  },
});
