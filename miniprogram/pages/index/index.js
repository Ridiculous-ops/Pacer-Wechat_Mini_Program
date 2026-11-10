const model = require('../../utils/model');
const companion = require('../../utils/companion');
const onboarding = require('../../utils/onboarding');
const storage = require('../../utils/storage');
const cloudService = require('../../utils/cloud-service');

Page({
  data: {
    view: {},
    suggestions: [],
    sevenDays: [],
    returningNotice: false,
    proactive: null,
    cloudLabel: '体型轮廓与云账号'
  },

  onShow() {
    const app = getApp();
    const today = model.dateKey();
    const state = storage.loadState(today);

    if (onboarding.needed(state) && !app.globalData.onboardingChecked) {
      app.globalData.onboardingChecked = true;
      wx.navigateTo({ url: '/pages/onboarding/index' });
      return;
    }

    this.refresh(state, today, app.globalData.returningNotice);
  },

  refresh(state, today = model.dateKey(), returningNotice = false) {
    const view = companion.view(state, today);
    const rawSuggestions = model.suggestions(state).map((item) => ({
      ...item,
      sportObj: model.sport(item.sport)
    }));
    const rawDays = model.lastSevenDays(state, today);
    const maxMin = Math.max(30, ...rawDays.map((d) => d.minutes));
    const sevenDays = rawDays.map((d) => ({
      ...d,
      isToday: d.date === today,
      barHeight: d.minutes ? Math.max(16, Math.round((d.minutes / maxMin) * 100)) : 8
    }));

    const auth = cloudService.loadAuth();
    this.setData({
      view,
      suggestions: rawSuggestions,
      sevenDays,
      returningNotice: !!returningNotice,
      cloudLabel: auth.user ? `${auth.user.nickname} · 云端同步` : '体型轮廓与云登录'
    });
    cloudService.getProactivePrompt(state, null, today).then((proactive) => {
      this.setData({ proactive });
    });
  },

  dismissReturning() {
    getApp().globalData.returningNotice = false;
    this.setData({ returningNotice: false });
  },

  onToggleRest() {
    const today = model.dateKey();
    const next = storage.toggleRestDay(today);
    this.refresh(next, today, this.data.returningNotice);
    const isRest = companion.view(next, today).rest;
    wx.showToast({
      title: isRest ? '今天一起歇一歇' : '已取消今日休息标记',
      icon: 'none'
    });
  },

  onToggleQuiet() {
    const today = model.dateKey();
    const next = storage.toggleQuietMode(today);
    this.refresh(next, today, this.data.returningNotice);
  },

  applySuggestion(e) {
    const { sport, minutes } = e.currentTarget.dataset;
    getApp().globalData.pendingDraft = {
      sport,
      minutes: String(minutes)
    };
    wx.switchTab({ url: '/pages/log/index' });
  },

  goLog() {
    wx.switchTab({ url: '/pages/log/index' });
  },

  goCoach() {
    wx.switchTab({ url: '/pages/coach/index' });
  },

  goReview() {
    wx.switchTab({ url: '/pages/review/index' });
  },

  goProfile() {
    wx.navigateTo({ url: '/pages/profile/index' });
  }
});
