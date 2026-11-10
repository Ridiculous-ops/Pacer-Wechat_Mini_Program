const model = require('../../utils/model');
const companion = require('../../utils/companion');
const storage = require('../../utils/storage');

Page({
  data: {
    view: {},
    compareBase: 'previous',
    compareAvatar: { cell: 1, shoulder: 1, arm: 1, waist: 1, leg: 1, height: 1 },
    compareDesc: ''
  },

  onShow() {
    const today = model.dateKey();
    const state = storage.loadState(today);
    const view = companion.view(state, today);

    const seenTargets = view.archive
      .filter((w) => w.days || w.rests)
      .map((w) => w.start);
    if (seenTargets.length) {
      storage.markReviewsSeen(seenTargets, today);
    }

    this.setData({ view }, () => this.syncComparison());
  },

  switchBase(e) {
    const base = e.currentTarget.dataset.base;
    this.setData({ compareBase: base }, () => this.syncComparison());
  },

  syncComparison() {
    const { view, compareBase } = this.data;
    if (!view || !view.body) return;
    const target = compareBase === 'initial' ? view.initialBody : view.previousBody;
    this.setData({
      compareAvatar: target.avatar,
      compareDesc: target.description
    });
  }
});
