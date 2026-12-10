// Generated from packages/core/cloud.js. Run npm run sync:mini.
const model = require('./model');
const companion = require('./companion');
const records = require('./records');

function mergeAiHistory(localList = [], remoteList = []) {
  const byId = new Map();
  [...(Array.isArray(remoteList) ? remoteList : []), ...(Array.isArray(localList) ? localList : [])].forEach((msg) => {
    if (!msg || !msg.id) return;
    byId.set(msg.id, msg);
  });
  return [...byId.values()]
    .sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0))
    .slice(-40);
}

function mergeStates(localRaw, remoteRaw, today = model.dateKey()) {
  const local = model.validState(localRaw);
  const remote = model.validState(remoteRaw);

  const logMap = new Map();
  [...remote.logs, ...local.logs].forEach((item) => {
    if (!item || !item.id) return;
    const prev = logMap.get(item.id);
    if (!prev || Number(item.updatedAt || 0) >= Number(prev.updatedAt || 0)) {
      logMap.set(item.id, item);
    }
  });

  const localMeta = companion.meta(local, today);
  const remoteMeta = companion.meta(remote, today);
  const metOn = [localMeta.metOn, remoteMeta.metOn].filter(Boolean).sort()[0] || today;
  const lastSeen = [localMeta.lastSeen, remoteMeta.lastSeen].filter(Boolean).sort().reverse()[0] || today;

  const localProfileTime = (local.bodyProfile && local.bodyProfile.updatedOn) || '';
  const remoteProfileTime = (remote.bodyProfile && remote.bodyProfile.updatedOn) || '';
  const bodyProfile = localProfileTime >= remoteProfileTime
    ? (local.bodyProfile || remote.bodyProfile)
    : (remote.bodyProfile || local.bodyProfile);

  const localUpdated = Number(local.updatedAt || 0);
  const remoteUpdated = Number(remote.updatedAt || 0);
  const preferLocal = localUpdated >= remoteUpdated;

  const merged = {
    version: 1,
    logs: [...logMap.values()],
    preference: preferLocal ? (local.preference || remote.preference || '') : (remote.preference || local.preference || ''),
    goal: preferLocal ? (local.goal || remote.goal || '') : (remote.goal || local.goal || ''),
    bodyProfile,
    bodyPromptDismissed: !!(local.bodyPromptDismissed || remote.bodyPromptDismissed),
    onboarding: local.onboarding || remote.onboarding,
    aiHistory: mergeAiHistory(local.aiHistory, remote.aiHistory),
    updatedAt: Math.max(localUpdated, remoteUpdated, Date.now()),
    companion: {
      version: 1,
      metOn,
      lastSeen,
      quiet: preferLocal ? localMeta.quiet : remoteMeta.quiet,
      stageRank: Math.max(localMeta.stageRank, remoteMeta.stageRank),
      restDays: [...new Set([...localMeta.restDays, ...remoteMeta.restDays])].sort(),
      reviewSeen: [...new Set([...localMeta.reviewSeen, ...remoteMeta.reviewSeen])].sort(),
      growthEvents: []
    }
  };

  const prepared = records.prepare(merged, today);
  if (merged.aiHistory.length) prepared.aiHistory = merged.aiHistory;
  if (merged.updatedAt) prepared.updatedAt = merged.updatedAt;
  return prepared;
}

module.exports = {
  mergeAiHistory,
  mergeStates
};
