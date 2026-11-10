const model = require('../../utils/model');
const companion = require('../../utils/companion');
const onboarding = require('../../utils/onboarding');
const bodyProfile = require('../../utils/body-profile');
const storage = require('../../utils/storage');
const cloudService = require('../../utils/cloud-service');

Page({
  data: {
    shapes: bodyProfile.SHAPES,
    fields: bodyProfile.FIELDS,
    adjustments: bodyProfile.ADJUSTMENTS,
    goals: onboarding.GOALS,
    preferences: [
      { id: '', label: '顺其自然' },
      { id: '温和一点', label: '温和一点' },
      { id: '逐步进阶', label: '逐步进阶' }
    ],
    draft: bodyProfile.draft(null),
    goal: '',
    preference: '',
    tiers: {},
    previewAvatar: bodyProfile.avatar(null),
    mood: 'steady',
    traitColor: 'lime',
    hasRing: false,
    errorMsg: '',
    cloudBaseUrl: 'http://localhost:3456',
    cloudUser: null,
    syncInfo: '',
    authMode: 'login',
    authUsername: '',
    authNickname: '',
    authPassword: '',
    authError: ''
  },

  onLoad() {
    const today = model.dateKey();
    const state = storage.loadState(today);
    const view = companion.view(state, today);
    const draft = bodyProfile.draft(state.bodyProfile);
    const auth = cloudService.loadAuth();
    const tiers = {
      upper: view.body.upper,
      lower: view.body.lower,
      core: view.body.core
    };
    this.setData({
      draft,
      goal: state.goal || '',
      preference: state.preference || '',
      tiers,
      mood: view.mood,
      traitColor: view.trait.color,
      hasRing: view.hasRing,
      previewAvatar: this.computePreview(draft, tiers),
      cloudBaseUrl: auth.baseUrl,
      cloudUser: auth.user
    });
  },

  computePreview(draft, tiers) {
    const validated = bodyProfile.validate(draft, '');
    if (validated.profile) return bodyProfile.avatar(validated.profile, tiers);
    return bodyProfile.avatar({ version: 1, shape: draft.shape, measurements: {}, adjustments: draft.adjustments }, tiers);
  },

  selectShape(e) {
    const shape = e.currentTarget.dataset.id;
    const draft = { ...this.data.draft, shape };
    this.setData({
      draft,
      previewAvatar: this.computePreview(draft, this.data.tiers),
      errorMsg: ''
    });
  },

  selectGoal(e) {
    const picked = e.currentTarget.dataset.goal;
    this.setData({ goal: this.data.goal === picked ? '' : picked, errorMsg: '' });
  },

  selectPref(e) {
    this.setData({ preference: e.currentTarget.dataset.pref, errorMsg: '' });
  },

  onSliderChange(e) {
    const id = e.currentTarget.dataset.id;
    const val = Number(e.detail.value) || 0;
    const draft = {
      ...this.data.draft,
      adjustments: { ...this.data.draft.adjustments, [id]: val }
    };
    this.setData({
      draft,
      previewAvatar: this.computePreview(draft, this.data.tiers)
    });
  },

  onFieldInput(e) {
    const id = e.currentTarget.dataset.id;
    const draft = { ...this.data.draft, [id]: e.detail.value };
    this.setData({
      draft,
      previewAvatar: this.computePreview(draft, this.data.tiers),
      errorMsg: ''
    });
  },

  onSave() {
    const today = model.dateKey();
    const res = bodyProfile.validate(this.data.draft, today);
    if (res.error) {
      this.setData({ errorMsg: res.error });
      return;
    }

    storage.updateState((state) => ({
      ...state,
      bodyProfile: res.profile,
      goal: this.data.goal,
      preference: this.data.preference,
      bodyPromptDismissed: true,
      updatedAt: Date.now()
    }), today);

    cloudService.syncStateNow(today).catch(() => {});
    wx.showToast({ title: '已保存', icon: 'success' });
    setTimeout(() => {
      wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/index/index' }) });
    }, 300);
  },

  onBaseUrlInput(e) {
    const cloudBaseUrl = e.detail.value;
    this.setData({ cloudBaseUrl });
    const curr = cloudService.loadAuth();
    cloudService.saveAuth({ ...curr, baseUrl: cloudBaseUrl });
  },

  switchAuthMode(e) {
    this.setData({ authMode: e.currentTarget.dataset.mode, authError: '' });
  },

  onAuthUserInput(e) { this.setData({ authUsername: e.detail.value, authError: '' }); },
  onAuthNickInput(e) { this.setData({ authNickname: e.detail.value, authError: '' }); },
  onAuthPassInput(e) { this.setData({ authPassword: e.detail.value, authError: '' }); },

  async onWeChatLogin() {
    try {
      this.setData({ authError: '' });
      const res = await cloudService.loginWithWeChat(this.data.cloudBaseUrl);
      cloudService.saveAuth({ baseUrl: this.data.cloudBaseUrl, token: res.token, user: res.user });
      const syncRes = await cloudService.syncStateNow(model.dateKey());
      this.setData({
        cloudUser: res.user,
        syncInfo: syncRes.synced ? `已同步 · Rev ${syncRes.revision}` : '已登录'
      });
      wx.showToast({ title: '微信登录并同步成功', icon: 'success' });
    } catch (err) {
      this.setData({ authError: err.message });
    }
  },

  async onAuthSubmit() {
    try {
      this.setData({ authError: '' });
      const { authMode, cloudBaseUrl, authUsername, authPassword, authNickname } = this.data;
      const res = authMode === 'login'
        ? await cloudService.loginWithPassword(cloudBaseUrl, authUsername, authPassword)
        : await cloudService.registerWithPassword(cloudBaseUrl, authUsername, authPassword, authNickname);
      cloudService.saveAuth({ baseUrl: cloudBaseUrl, token: res.token, user: res.user });
      const syncRes = await cloudService.syncStateNow(model.dateKey());
      this.setData({
        cloudUser: res.user,
        authPassword: '',
        syncInfo: syncRes.synced ? `已同步 · Rev ${syncRes.revision}` : '已登录'
      });
      wx.showToast({ title: '登录并同步成功', icon: 'success' });
    } catch (err) {
      this.setData({ authError: err.message });
    }
  },

  async onSyncNow() {
    try {
      const res = await cloudService.syncStateNow(model.dateKey());
      this.setData({ syncInfo: `同步完成 · Rev ${res.revision}` });
      wx.showToast({ title: '云端同步完成', icon: 'success' });
    } catch (err) {
      this.setData({ syncInfo: err.message });
    }
  },

  onLogout() {
    cloudService.saveAuth({ baseUrl: this.data.cloudBaseUrl, token: '', user: null });
    this.setData({ cloudUser: null, syncInfo: '' });
    wx.showToast({ title: '已退出云端账号', icon: 'none' });
  }
});
