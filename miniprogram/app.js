const model = require('./utils/model');
const companion = require('./utils/companion');
const storage = require('./utils/storage');

App({
  globalData: {
    returningNotice: false,
    pendingDraft: null,
    pendingCoachStart: null
  },

  onLaunch() {
    const today = model.dateKey();
    const state = storage.loadState(today);
    const view = companion.view(state, today);
    this.globalData.returningNotice = !!view.returning;
    storage.touchSeen(today);
  }
});
