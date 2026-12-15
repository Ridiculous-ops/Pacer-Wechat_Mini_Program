const model = require('../../utils/model');
const companion = require('../../utils/companion');
const physique = require('../../utils/physique');
const aiCoach = require('../../utils/ai-coach');
const storage = require('../../utils/storage');
const cloudService = require('../../utils/cloud-service');

function formatDuration(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

Page({
  data: {
    sports: model.SPORTS,
    parts: physique.PARTS,
    minutePresets: [15, 20, 30, 45],
    checkInOptions: ['轻松', '刚刚好', '吃力', '有不适'],
    avatar: { cell: 1, shoulder: 1, arm: 1, waist: 1, leg: 1, height: 1 },
    mood: 'steady',
    hasRing: false,
    activeSportObj: model.sport('walk'),
    session: {
      active: false,
      paused: false,
      sport: 'walk',
      trainingPart: 'full',
      targetMinutes: 20,
      elapsedSeconds: 0,
      checkedIn: false,
      feeling: '',
      discomfort: '无'
    },
    elapsedText: '00:00',
    proactive: null,
    messages: [],
    quickReplies: [],
    inputText: ''
  },

  onShow() {
    const app = getApp();
    const today = model.dateKey();
    const state = storage.loadState(today);
    const view = companion.view(state, today);

    let session = this.data.session;
    if (app.globalData.pendingCoachStart) {
      const cfg = app.globalData.pendingCoachStart;
      app.globalData.pendingCoachStart = null;
      this.setData({
        avatar: view.body.avatar,
        mood: view.mood,
        hasRing: view.hasRing,
        messages: Array.isArray(state.aiHistory) ? state.aiHistory : []
      });
      this.beginWorkout(cfg.sport, cfg.minutes, cfg.trainingPart);
      return;
    }

    this.setData({
      avatar: view.body.avatar,
      mood: view.mood,
      hasRing: view.hasRing,
      activeSportObj: model.sport(session.sport),
      messages: Array.isArray(state.aiHistory) ? state.aiHistory : []
    });
    this.refreshProactive(state, session.active ? session : null, false);
  },

  onHide() {
    if (this._timer && !this.data.session.active) {
      clearInterval(this._timer);
      this._timer = null;
    }
  },

  onUnload() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  },

  selectSport(e) {
    const sport = e.currentTarget.dataset.id;
    this.setData({
      'session.sport': sport,
      activeSportObj: model.sport(sport)
    });
  },

  selectPart(e) {
    this.setData({ 'session.trainingPart': e.currentTarget.dataset.id });
  },

  selectMinutes(e) {
    this.setData({ 'session.targetMinutes': Number(e.currentTarget.dataset.min) });
  },

  startSession() {
    const { session } = this.data;
    this.beginWorkout(session.sport, session.targetMinutes, session.trainingPart);
  },

  beginWorkout(sport, minutes, trainingPart = 'full') {
    if (this._timer) clearInterval(this._timer);
    this._lastProactiveId = '';
    const nextSession = {
      active: true,
      paused: false,
      sport: sport || 'walk',
      trainingPart: trainingPart || 'full',
      targetMinutes: Number(minutes) || 20,
      elapsedSeconds: 0,
      checkedIn: false,
      feeling: '',
      discomfort: '无'
    };
    this.setData({
      session: nextSession,
      activeSportObj: model.sport(nextSession.sport),
      elapsedText: '00:00'
    });
    const state = storage.loadState();
    this.refreshProactive(state, nextSession, true);

    this._timer = setInterval(() => {
      const s = this.data.session;
      if (!s.active || s.paused) return;
      const elapsedSeconds = s.elapsedSeconds + 1;
      const updated = { ...s, elapsedSeconds };
      this.setData({
        'session.elapsedSeconds': elapsedSeconds,
        elapsedText: formatDuration(elapsedSeconds)
      });
      const ratio = elapsedSeconds / Math.max(60, s.targetMinutes * 60);
      if (elapsedSeconds === 1 || (ratio >= 0.4 && !s.checkedIn) || ratio >= 0.85) {
        this.refreshProactive(storage.loadState(), updated, true);
      }
    }, 1000);
  },

  togglePause() {
    this.setData({ 'session.paused': !this.data.session.paused });
  },

  onCheckIn(e) {
    const report = e.currentTarget.dataset.val;
    const step = aiCoach.sessionStep(this.data.session, report);
    const nextSession = {
      ...this.data.session,
      checkedIn: true,
      feeling: step.feeling,
      discomfort: step.discomfort
    };
    const nextMessages = [
      ...this.data.messages,
      { id: `chk-u-${Date.now()}`, role: 'user', text: `训练中体感：${report}` },
      { id: `chk-a-${Date.now() + 1}`, role: 'assistant', text: step.reply }
    ].slice(-40);

    this.setData({ session: nextSession, messages: nextMessages });
    this.persistHistory(nextMessages);
    this.refreshProactive(storage.loadState(), nextSession, false);
  },

  finishSession() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    const s = this.data.session;
    const mins = Math.max(1, Math.round(s.elapsedSeconds / 60));
    const today = model.dateKey();
    const res = storage.saveWorkout({
      id: `wx-${Date.now()}`,
      date: today,
      sport: s.sport,
      minutes: String(mins),
      feeling: s.feeling || '刚刚好',
      discomfort: s.discomfort || '无',
      trainingPart: s.trainingPart || 'full',
      updatedAt: Date.now()
    }, today);

    this.setData({
      'session.active': false,
      elapsedText: '00:00'
    });

    if (!res.error) {
      const nextMessages = [
        ...this.data.messages,
        { id: `fin-${Date.now()}`, role: 'assistant', text: `已完成 ${mins} 分钟${model.sport(s.sport).name}！${res.feedback}` }
      ].slice(-40);
      this.setData({ messages: nextMessages });
      this.persistHistory(nextMessages);
      cloudService.syncStateNow(today).catch(() => {});
      wx.showToast({ title: '已保存本次训练', icon: 'success' });
      this.refreshProactive(res.state, null, false);
    }
  },

  async refreshProactive(state, sessionArg, pushToChat) {
    const prompt = await cloudService.getProactivePrompt(state, sessionArg, model.dateKey());
    const updates = {
      proactive: prompt,
      quickReplies: prompt.quickReplies || []
    };
    if (pushToChat && prompt.id !== this._lastProactiveId) {
      this._lastProactiveId = prompt.id;
      const nextMessages = [
        ...this.data.messages,
        { id: `pro-${Date.now()}`, role: 'assistant', text: `[${prompt.phase}] ${prompt.message}` }
      ].slice(-40);
      updates.messages = nextMessages;
      this.persistHistory(nextMessages);
    }
    this.setData(updates);
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value });
  },

  tapQuick(e) {
    this.sendMessage(e.currentTarget.dataset.text);
  },

  onSend() {
    const text = String(this.data.inputText || '').trim();
    if (!text) return;
    this.setData({ inputText: '' });
    this.sendMessage(text);
  },

  async sendMessage(text) {
    const state = storage.loadState();
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text };
    const withUser = [...this.data.messages, userMsg].slice(-40);
    this.setData({ messages: withUser });

    const replyObj = await cloudService.sendCoachMessage(
      state,
      text,
      this.data.session.active ? this.data.session : null,
      withUser,
      model.dateKey()
    );
    const aiMsg = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      text: replyObj.reply,
      action: replyObj.action || null
    };
    const finalMsgs = [...withUser, aiMsg].slice(-40);
    this.setData({
      messages: finalMsgs,
      quickReplies: replyObj.suggestions || []
    });
    this.persistHistory(finalMsgs);
  },

  persistHistory(nextMessages) {
    const today = model.dateKey();
    storage.updateState((curr) => ({
      ...curr,
      aiHistory: nextMessages,
      updatedAt: Date.now()
    }), today);
    cloudService.syncStateNow(today).catch(() => {});
  },

  adoptProactive() {
    this.handleAction(this.data.proactive && this.data.proactive.suggestedAction);
  },

  adoptMsgAction(e) {
    const msg = this.data.messages[Number(e.currentTarget.dataset.idx)];
    this.handleAction(msg && msg.action);
  },

  handleAction(act) {
    if (!act) return;
    if (act.type === 'start_workout') {
      this.beginWorkout(act.sport, act.minutes, act.trainingPart);
    } else if (act.type === 'finish_early' || act.type === 'complete_session') {
      this.finishSession();
    }
  }
});
