const model = require('./model');
const companion = require('./companion');
const records = require('./records');
const health = require('./health');

const HEALTH_QUEUE_KEY = 'budiao-mini-health-v1';

function readRawState() {
  try {
    const raw = wx.getStorageSync(model.STORAGE_KEY);
    if (!raw) return model.emptyState();
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return model.validState(parsed);
  } catch (err) {
    return model.emptyState();
  }
}

function loadState(today = model.dateKey()) {
  return records.prepare(readRawState(), today);
}

function saveState(state, today = model.dateKey()) {
  const prepared = records.prepare(model.validState(state), today);
  if (state && Array.isArray(state.aiHistory)) {
    prepared.aiHistory = state.aiHistory.slice(-40);
  }
  if (state && state.updatedAt) {
    prepared.updatedAt = state.updatedAt;
  }
  wx.setStorageSync(model.STORAGE_KEY, prepared);
  return prepared;
}

function updateState(mutator, today = model.dateKey()) {
  const current = loadState(today);
  const next = mutator(current);
  return saveState(next, today);
}

function saveWorkout(input, today = model.dateKey()) {
  const current = loadState(today);
  const result = records.save(current, input, today);
  if (result.error) return result;
  const saved = saveState(result.state, today);
  return { state: saved, feedback: result.feedback };
}

function deleteWorkout(id, today = model.dateKey()) {
  return updateState((state) => {
    const logs = state.logs.filter((item) => item.id !== id);
    const meta = companion.meta(state, today);
    const growthEvents = meta.growthEvents.filter((event) => event.id !== id);
    return {
      ...state,
      logs,
      companion: { ...meta, growthEvents }
    };
  }, today);
}

function toggleRestDay(today = model.dateKey()) {
  return updateState((state) => {
    const meta = companion.meta(state, today);
    const exists = meta.restDays.includes(today);
    const restDays = exists
      ? meta.restDays.filter((d) => d !== today)
      : [...meta.restDays, today];
    return {
      ...state,
      companion: { ...meta, restDays }
    };
  }, today);
}

function toggleQuietMode(today = model.dateKey()) {
  return updateState((state) => {
    const meta = companion.meta(state, today);
    return {
      ...state,
      companion: { ...meta, quiet: !meta.quiet }
    };
  }, today);
}

function markReviewsSeen(weekStarts, today = model.dateKey()) {
  if (!Array.isArray(weekStarts) || !weekStarts.length) return loadState(today);
  return updateState((state) => {
    const meta = companion.meta(state, today);
    const reviewSeen = [...new Set([...meta.reviewSeen, ...weekStarts])];
    return {
      ...state,
      companion: { ...meta, reviewSeen }
    };
  }, today);
}

function touchSeen(today = model.dateKey()) {
  return updateState((state) => {
    const meta = companion.meta(state, today);
    if (meta.lastSeen === today) return state;
    return {
      ...state,
      companion: { ...meta, lastSeen: today }
    };
  }, today);
}

function loadHealthQueue() {
  try {
    const raw = wx.getStorageSync(HEALTH_QUEUE_KEY);
    return Array.isArray(raw) ? raw : [];
  } catch (err) {
    return [];
  }
}

function saveHealthQueue(rows) {
  wx.setStorageSync(HEALTH_QUEUE_KEY, Array.isArray(rows) ? rows : []);
}

function stageIncomingHealth(incoming, state, now = Date.now()) {
  const existing = loadHealthQueue();
  const next = health.stage(existing, incoming, state.logs || [], now);
  saveHealthQueue(next);
  return next;
}

function removeHealthRow(key) {
  const next = loadHealthQueue().filter((row) => row.key !== key);
  saveHealthQueue(next);
  return next;
}

module.exports = {
  loadState,
  saveState,
  updateState,
  saveWorkout,
  deleteWorkout,
  toggleRestDay,
  toggleQuietMode,
  markReviewsSeen,
  touchSeen,
  loadHealthQueue,
  saveHealthQueue,
  stageIncomingHealth,
  removeHealthRow
};
