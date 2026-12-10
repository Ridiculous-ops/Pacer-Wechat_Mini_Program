const model = require('./model');
const aiCoach = require('./ai-coach');
const storage = require('./storage');

const AUTH_KEY = 'budiao-mini-auth-v1';
const DEFAULT_BASE_URL = 'http://localhost:3456';

function loadAuth() {
  try {
    const raw = wx.getStorageSync(AUTH_KEY);
    if (!raw) return { baseUrl: DEFAULT_BASE_URL, token: '', user: null };
    return {
      baseUrl: raw.baseUrl || DEFAULT_BASE_URL,
      token: raw.token || '',
      user: raw.user || null
    };
  } catch (err) {
    return { baseUrl: DEFAULT_BASE_URL, token: '', user: null };
  }
}

function saveAuth(auth) {
  wx.setStorageSync(AUTH_KEY, {
    baseUrl: String(auth.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, ''),
    token: auth.token || '',
    user: auth.user || null
  });
}

function wxRequest(baseUrl, path, method = 'GET', data = null, token = '') {
  return new Promise((resolve, reject) => {
    const header = { 'Content-Type': 'application/json' };
    if (token) header.Authorization = `Bearer ${token}`;
    wx.request({
      url: `${String(baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '')}${path}`,
      method,
      data: data || undefined,
      header,
      timeout: 6000,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data || {});
        } else {
          reject(new Error((res.data && res.data.error) || '云服务请求失败'));
        }
      },
      fail(err) {
        reject(new Error((err && err.errMsg) || '网络不可用'));
      }
    });
  });
}

async function loginWithPassword(baseUrl, username, password) {
  return wxRequest(baseUrl, '/api/auth/login', 'POST', { username, password });
}

async function registerWithPassword(baseUrl, username, password, nickname) {
  return wxRequest(baseUrl, '/api/auth/register', 'POST', { username, password, nickname });
}

function loginWithWeChat(baseUrl, nickname = '微信搭子') {
  return new Promise((resolve, reject) => {
    wx.login({
      success(loginRes) {
        const code = (loginRes && loginRes.code) || `wx-local-${Date.now()}`;
        wxRequest(baseUrl, '/api/auth/wechat', 'POST', { code, nickname })
          .then(resolve)
          .catch(reject);
      },
      fail() {
        reject(new Error('微信登录调用失败'));
      }
    });
  });
}

async function syncStateNow(today = model.dateKey()) {
  const auth = loadAuth();
  const localState = storage.loadState(today);
  if (!auth.token) {
    return { synced: false, state: localState, reason: '未登录' };
  }
  const res = await wxRequest(auth.baseUrl, '/api/sync/state', 'PUT', { state: localState }, auth.token);
  const saved = storage.saveState(res.state, today);
  return { synced: true, state: saved, revision: res.revision };
}

async function getProactivePrompt(state, session = null, today = model.dateKey()) {
  const localPrompt = aiCoach.proactivePrompt(state, session, today);
  const auth = loadAuth();
  if (!auth.baseUrl) return localPrompt;
  try {
    const res = await wxRequest(auth.baseUrl, '/api/ai/proactive', 'POST', { state, session }, auth.token);
    return res.prompt || localPrompt;
  } catch (err) {
    return localPrompt;
  }
}

async function sendCoachMessage(state, message, session = null, history = [], today = model.dateKey()) {
  const localReply = aiCoach.respond(state, message, { session, history }, today);
  const auth = loadAuth();
  if (!auth.baseUrl) return localReply;
  try {
    const res = await wxRequest(auth.baseUrl, '/api/ai/chat', 'POST', {
      state,
      message,
      session,
      history: history.slice(-6)
    }, auth.token);
    return res && res.reply ? res : localReply;
  } catch (err) {
    return localReply;
  }
}

module.exports = {
  loadAuth,
  saveAuth,
  loginWithPassword,
  registerWithPassword,
  loginWithWeChat,
  syncStateNow,
  getProactivePrompt,
  sendCoachMessage
};
