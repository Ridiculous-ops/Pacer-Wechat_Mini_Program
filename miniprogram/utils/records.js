// Generated from packages/core/records.js. Run npm run sync:mini.
const model = require('./model');
const companion = require('./companion');
const physique = require('./physique');
function prepare(state, today = model.dateKey()) {
  return {...state, companion: {...companion.meta(state, today),
    stageRank: companion.view(state, today).stageRank, growthEvents: physique.ledger(state, today)}};
}
function save(state, input, today = model.dateKey()) {
  if (!companion.validDate(input.date) || input.date > today) return {error: '请选择今天或之前的有效日期'};
  if (!model.SPORTS.some(s => s.id === input.sport)) return {error: '请选择运动'};
  if (!/^\d+(\.\d+)?$/.test(String(input.minutes).trim()) || !Number.isFinite(+input.minutes) || +input.minutes < 1 || +input.minutes > 300) return {error: '时长请输入 1–300 分钟'};
  if (!['轻松','刚刚好','吃力'].includes(input.feeling) || !['无','有'].includes(input.discomfort)) return {error: '请补充体感与不适情况'};
  if (!physique.PARTS.some(p => p.id === (input.trainingPart || 'full'))) return {error: '请选择训练部位'};
  const entry = {...input, minutes: +input.minutes, trainingPart: input.sport === 'strength' ? input.trainingPart || 'full' : 'full'};
  if (!entry.id || typeof entry.id !== 'string') return {error: '记录标识缺失'};
  if (companion.duplicate(state, entry)) return {error: '这条运动已经记过了'};
  const next = prepare(model.upsertLog(state, entry), today);
  const gains = physique.gain(companion.view(state,today).body, companion.view(next,today).body);
  return {state: next, feedback: entry.feeling === '吃力' || entry.discomfort === '有'
    ? '这次记住了。今天一起缓一缓，体型不会因为休息缩回去。'
    : gains.length ? `伙伴的${gains.join('、')}有了新变化。下周再来看看。` : '这次记住了。身体和动作会慢慢变化，不用为了伙伴加练。'};
}
module.exports = {prepare, save};
