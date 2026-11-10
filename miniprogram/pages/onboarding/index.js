const model = require('../../utils/model');
const onboarding = require('../../utils/onboarding');
const bodyProfile = require('../../utils/body-profile');
const storage = require('../../utils/storage');

Page({
  data: {
    shapes: bodyProfile.SHAPES,
    fields: bodyProfile.FIELDS,
    adjustments: bodyProfile.ADJUSTMENTS,
    goals: onboarding.GOALS,
    draft: onboarding.draft(),
    previewAvatar: bodyProfile.preview(onboarding.draft()),
    showMeasures: false,
    errorMsg: ''
  },

  selectShape(e) {
    const shape = e.currentTarget.dataset.id;
    const draft = { ...this.data.draft, shape };
    this.setData({ draft, previewAvatar: bodyProfile.preview(draft), errorMsg: '' });
  },

  selectGoal(e) {
    const picked = e.currentTarget.dataset.goal;
    const goal = this.data.draft.goal === picked ? '' : picked;
    this.setData({ 'draft.goal': goal, errorMsg: '' });
  },

  onSliderChange(e) {
    const id = e.currentTarget.dataset.id;
    const val = Number(e.detail.value) || 0;
    const draft = {
      ...this.data.draft,
      adjustments: { ...this.data.draft.adjustments, [id]: val }
    };
    this.setData({ draft, previewAvatar: bodyProfile.preview(draft) });
  },

  toggleMeasures() {
    this.setData({ showMeasures: !this.data.showMeasures });
  },

  onFieldInput(e) {
    const id = e.currentTarget.dataset.id;
    const draft = { ...this.data.draft, [id]: e.detail.value };
    this.setData({ draft, previewAvatar: bodyProfile.preview(draft), errorMsg: '' });
  },

  onSkip() {
    const today = model.dateKey();
    const state = storage.loadState(today);
    const res = onboarding.finish(state, this.data.draft, today, true);
    storage.saveState(res.state, today);
    wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/index/index' }) });
  },

  onFinish() {
    const today = model.dateKey();
    const state = storage.loadState(today);
    const res = onboarding.finish(state, this.data.draft, today, false);
    if (res.error) {
      this.setData({ errorMsg: res.error });
      return;
    }
    storage.saveState(res.state, today);
    wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/index/index' }) });
  }
});
