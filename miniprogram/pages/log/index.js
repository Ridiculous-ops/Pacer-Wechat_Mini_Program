const model = require('../../utils/model');
const companion = require('../../utils/companion');
const physique = require('../../utils/physique');
const health = require('../../utils/health');
const storage = require('../../utils/storage');

function createEmptyForm(today) {
  return {
    sport: 'walk',
    trainingPart: 'full',
    date: today,
    minutes: '25',
    feeling: '刚刚好',
    discomfort: '无',
    healthSource: null
  };
}

Page({
  data: {
    today: '',
    sports: model.SPORTS,
    parts: physique.PARTS,
    feelings: ['轻松', '刚刚好', '吃力'],
    discomforts: ['无', '有'],
    minutePresets: [15, 20, 30, 45, 60],
    providers: health.PROVIDERS,
    form: createEmptyForm(model.dateKey()),
    editingId: '',
    activeHealthKey: '',
    errorMsg: '',
    feedbackCard: null,
    feedbackExtra: '',
    logs: [],
    healthQueue: []
  },

  onShow() {
    const today = model.dateKey();
    const app = getApp();
    const state = storage.loadState(today);

    const updates = { today };
    if (app.globalData.pendingDraft) {
      updates.form = {
        ...createEmptyForm(today),
        ...app.globalData.pendingDraft
      };
      updates.editingId = '';
      updates.activeHealthKey = '';
      app.globalData.pendingDraft = null;
    } else if (!this.data.today) {
      updates.form = createEmptyForm(today);
    }

    this.setData(updates);
    this.refreshLists(state);
  },

  refreshLists(state = storage.loadState()) {
    const logs = model.orderedLogs(state).map((entry) => {
      const sportObj = model.sport(entry.sport);
      const partObj = entry.sport === 'strength'
        ? physique.PARTS.find((p) => p.id === (entry.trainingPart || 'full'))
        : null;
      return {
        ...entry,
        sportObj,
        dateLabel: model.formatDate(entry.date),
        partName: partObj ? partObj.name : ''
      };
    });

    const healthQueue = storage.loadHealthQueue().map((row) => {
      const p = health.PROVIDERS.find((x) => x.id === row.provider);
      return {
        ...row,
        sportObj: model.sport(row.sport),
        providerName: p ? p.name : row.provider
      };
    });

    this.setData({ logs, healthQueue });
  },

  selectSport(e) {
    this.setData({ 'form.sport': e.currentTarget.dataset.id, errorMsg: '' });
  },

  selectPart(e) {
    this.setData({ 'form.trainingPart': e.currentTarget.dataset.id, errorMsg: '' });
  },

  onDateChange(e) {
    this.setData({ 'form.date': e.detail.value, errorMsg: '' });
  },

  onMinutesInput(e) {
    this.setData({ 'form.minutes': e.detail.value, errorMsg: '' });
  },

  selectMinutes(e) {
    this.setData({ 'form.minutes': String(e.currentTarget.dataset.min), errorMsg: '' });
  },

  selectFeeling(e) {
    this.setData({ 'form.feeling': e.currentTarget.dataset.val, errorMsg: '' });
  },

  selectDiscomfort(e) {
    this.setData({ 'form.discomfort': e.currentTarget.dataset.val, errorMsg: '' });
  },

  resetForm() {
    const today = model.dateKey();
    this.setData({
      form: createEmptyForm(today),
      editingId: '',
      activeHealthKey: '',
      errorMsg: ''
    });
  },

  onSubmit() {
    const today = model.dateKey();
    const { form, editingId, activeHealthKey } = this.data;
    const isEditing = !!editingId;
    const id = editingId || (form.healthSource ? `health:${form.healthSource.key}` : `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

    const payload = {
      id,
      date: form.date,
      sport: form.sport,
      minutes: String(form.minutes).trim(),
      feeling: form.feeling,
      discomfort: form.discomfort,
      trainingPart: form.sport === 'strength' ? form.trainingPart : 'full'
    };
    if (form.healthSource) payload.healthSource = form.healthSource;

    const result = storage.saveWorkout(payload, today);
    if (result.error) {
      this.setData({ errorMsg: result.error });
      return;
    }

    if (activeHealthKey) {
      storage.removeHealthRow(activeHealthKey);
    }

    const savedEntry = { ...payload, minutes: Number(payload.minutes) };
    const feedbackCard = companion.feedback(savedEntry, isEditing);

    this.setData({
      feedbackCard,
      feedbackExtra: result.feedback,
      form: createEmptyForm(today),
      editingId: '',
      activeHealthKey: '',
      errorMsg: ''
    });
    this.refreshLists(result.state);
    wx.pageScrollTo({ scrollTop: 0, duration: 250 });
  },

  editLog(e) {
    const id = e.currentTarget.dataset.id;
    const target = this.data.logs.find((item) => item.id === id);
    if (!target) return;
    this.setData({
      editingId: target.id,
      activeHealthKey: '',
      errorMsg: '',
      form: {
        sport: target.sport,
        trainingPart: target.trainingPart || 'full',
        date: target.date,
        minutes: String(target.minutes),
        feeling: target.feeling,
        discomfort: target.discomfort,
        healthSource: target.healthSource || null
      }
    });
    wx.pageScrollTo({ scrollTop: 0, duration: 250 });
  },

  deleteLog(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删掉这条记录？',
      content: '搭子的体型和周回顾会按剩余真实记录重新计算。',
      confirmColor: '#BEF264',
      success: (res) => {
        if (!res.confirm) return;
        const next = storage.deleteWorkout(id, model.dateKey());
        if (this.data.editingId === id) this.resetForm();
        this.refreshLists(next);
      }
    });
  },

  stageSample() {
    const now = Date.now();
    const end = new Date(now - 10 * 60000);
    const start = new Date(end.getTime() - 28 * 60000);
    const samplePool = ['walk', 'run', 'bike', 'strength', 'mobility'];
    const sport = samplePool[Math.floor(Math.random() * samplePool.length)];
    const raw = {
      provider: 'healthkit',
      origin: 'watch-demo',
      externalId: `demo-${now}`,
      sport,
      start: start.toISOString(),
      end: end.toISOString()
    };
    const state = storage.loadState();
    storage.stageIncomingHealth([raw], state, now);
    this.refreshLists(state);
    wx.showToast({ title: '已暂存 1 条示例设备记录', icon: 'none' });
  },

  useHealthDraft(e) {
    const key = e.currentTarget.dataset.key;
    const row = storage.loadHealthQueue().find((item) => item.key === key);
    if (!row) return;
    const draft = health.toDraft(row);
    this.setData({
      activeHealthKey: row.key,
      editingId: '',
      errorMsg: '',
      form: {
        sport: draft.sport,
        trainingPart: draft.trainingPart,
        date: draft.date,
        minutes: draft.minutes,
        feeling: draft.feeling,
        discomfort: draft.discomfort,
        healthSource: draft.healthSource
      }
    });
    wx.pageScrollTo({ scrollTop: 0, duration: 250 });
  },

  dismissHealth(e) {
    const key = e.currentTarget.dataset.key;
    storage.removeHealthRow(key);
    this.refreshLists();
  }
});
