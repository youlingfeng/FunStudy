/**
 * 后端地址总开关 —— 全工程只有这一处需要改。
 *
 * 现状：Web 版用相对路径 '/api'（靠 vite proxy 转发到 3001）。
 * 小程序 wx.request 不支持相对路径，必须写绝对地址。
 *
 * 阶段 1（开发调试，域名未备案）：
 *   填国内服务器公网 IP，如 http://123.45.67.89:3001/api
 *   并在微信开发者工具勾选「不校验合法域名」（project.config.json 已设 urlCheck:false）。
 *   真机预览时手机需与服务器互通；本机模拟器可用 127.0.0.1。
 *
 * 阶段 2（域名备案通过后）：
 *   改成 https 域名，如 https://api.yourdomain.com/api
 *   在公众平台配置 request 合法域名，并把 urlCheck 改回 true。
 */
export const API_BASE = 'http://127.0.0.1:3001/api';

/** 立绘等静态资源前缀。图片不进小程序包（体积超限），走 CDN 或服务器静态目录。 */
export const ASSET_BASE = '';

/** 本地存档 key，与 Web 版 persist 名区分，避免结构混淆 */
export const LOCAL_SAVE_KEY = 'funstudy-mp-save-v1';
export const TOKEN_KEY = 'funstudy-mp-token';

/** 一期屏蔽实时对战：云函数代理不了 WebSocket，等 wss 域名备案后再开 */
export const ENABLE_PVP = false;
