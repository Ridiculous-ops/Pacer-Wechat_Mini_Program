// Generated from packages/core/companion.js. Run npm run sync:mini.
// All observations are recomputed from facts. Minutes never buy growth.
const model = require('./model');
const physique = require('./physique');
const TRAITS = [
  {id:'walk', name:'步行', mark:'↗', pattern:'小路纹', color:'lime'},
  {id:'run', name:'跑步', mark:'⌁', pattern:'风纹', color:'orange'},
  {id:'bike', name:'骑行', mark:'◒', pattern:'环纹', color:'lavender'},
  {id:'strength', name:'力量', mark:'✳', pattern:'岩纹', color:'blue'},
  {id:'ball', name:'球类', mark:'◉', pattern:'跳点纹', color:'pink'},
  {id:'mobility', name:'舒展', mark:'〰', pattern:'涟漪纹', color:'cream'}
];
function validDate(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y,m,d] = key.split('-').map(Number);
  return model.dateKey(new Date(y,m-1,d)) === key;
}
function shift(key, n) { const [y,m,d]=key.split('-').map(Number); return model.dateKey(new Date(y,m-1,d+n)); }
function daysBetween(a,b) { return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000); }
function weekStart(key) { const [y,m,d]=key.split('-').map(Number); return shift(key,-((new Date(y,m-1,d).getDay()+6)%7)); }
function meta(state,today) {
  const c=state.companion||{};
  return {version:1, metOn:validDate(c.metOn)&&c.metOn<=today?c.metOn:today,
    lastSeen:validDate(c.lastSeen)?c.lastSeen:'', quiet:!!c.quiet, stageRank:[0,1,2].includes(c.stageRank)?c.stageRank:0,
    growthEvents:Array.isArray(c.growthEvents)?c.growthEvents:[],
    restDays:[...new Set((Array.isArray(c.restDays)?c.restDays:[]).filter(d=>validDate(d)&&d<=today))],
    reviewSeen:Array.isArray(c.reviewSeen)?c.reviewSeen.filter(validDate):[]};
}
function facts(state,today) {
  return state.logs.filter(l=>validDate(l.date)&&l.date<=today&&TRAITS.some(t=>t.id===l.sport)&&
    Number.isFinite(Number(l.minutes))&&Number(l.minutes)>=1&&Number(l.minutes)<=300&&['轻松','刚刚好','吃力'].includes(l.feeling));
}
function summarize(logs,restDays,start,end) {
  const rows=logs.filter(l=>l.date>=start&&l.date<=end);
  const days=[...new Set(rows.map(l=>l.date))];
  const traits=TRAITS.map(t=>({...t,days:new Set(rows.filter(l=>l.sport===t.id).map(l=>l.date)).size})).filter(t=>t.days);
  const hardDays=new Set(rows.filter(l=>l.feeling==='吃力'||l.discomfort==='有').map(l=>l.date)).size;
  const rests=restDays.filter(d=>d>=start&&d<=end).length;
  const comfortable=traits.map(t=>({...t,comfortableDays:new Set(rows.filter(l=>l.sport===t.id&&l.feeling!=='吃力'&&l.discomfort!=='有').map(l=>l.date)).size})).sort((a,b)=>b.comfortableDays-a.comfortableDays)[0];
  const evidence=comfortable&&comfortable.comfortableDays>=2?`${comfortable.name}有 ${comfortable.comfortableDays} 天被你记为轻松或刚刚好。`:days.length?'样本还少，先记住这些真实感受。':'没有运动记录，不替你猜这周发生了什么。';
  return {start,end,label:`${model.formatDate(start)} — ${model.formatDate(end)}`,days:days.length,rests,hardDays,traits,
    title:days.length?'这一周，一起练成什么样':rests?'这一周，也留了喘息的空间':'这一页，留白也可以',
    evidence, response:hardDays?`有 ${hardDays} 天提到吃力或不适，我把步子放慢。下次休息或轻一点都可以。`:rests?`你主动留了 ${rests} 天休息时间。照顾自己也值得记住。`:'肌肉与动作会慢慢变化，不用为了伙伴加练。'};
}
function view(state,today=model.dateKey()) {
  const c=meta(state,today),logs=facts(state,today),start=weekStart(today);
  const growth=physique.growth(state,today,shift(start,-1));
  const week=summarize(logs,c.restDays,start,shift(start,6));
  const keys=[...new Set([shift(start,-7),...logs.map(l=>weekStart(l.date)),...c.restDays.map(weekStart)])].filter(k=>k<start).sort().reverse().slice(0,8);
  const archive=keys.map(k=>({...summarize(logs,c.restDays,k,shift(k,6)),body:physique.build(growth.events,shift(k,6),state.bodyProfile)}));
  const latest=[...logs].sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id)))[0];
  const latestDay=latest?logs.filter(l=>l.date===latest.date):[];
  const rest=c.restDays.includes(today),soft=latestDay.some(l=>l.feeling==='吃力'||l.discomfort==='有');
  const mood=rest?'rest':soft?'soft':latest&&latest.feeling==='轻松'?'light':'steady';
  const trait=TRAITS.find(t=>latest&&t.id===latest.sport)||TRAITS[0];
  const allDays=new Set(logs.map(l=>l.date)).size;
  const age=daysBetween(c.metOn,today);
  const stageRank=Math.max(c.stageRank,age>=28&&allDays>=6?2:age>=7&&allDays>=3?1:0);
  const stage=['初次同行','慢慢熟悉','有了共同回忆'][stageRank];
  const message=rest?'今天一起歇一歇。练出的体型和动作都还在。':!latest?'我是你的健身搭子。你怎么练，我就慢慢长成什么样。':soft?'上次你说有点吃力，今天一起缓一缓。肌肉不会因此缩回去。':`上次${trait.name}，你觉得${latest.feeling}。${growth.summary}`;
  return {name:'搭子',stage,stageRank,mood,trait,week,archive,rest,quiet:c.quiet,hasMemory:!!latest,hasRing:stageRank>=2,
    body:growth.current,initialBody:physique.build([],today,state.bodyProfile),previousBody:growth.previous,growthSummary:growth.summary,
    message, next:'下周回来，和上周的我比一比。',
    unread:archive.some(w=>(w.days||w.rests)&&!c.reviewSeen.includes(w.start)),
    returning:!!c.lastSeen&&daysBetween(c.lastSeen,today)>=7};
}
function feedback(entry,editing) {
  const t=TRAITS.find(t=>t.id===entry.sport)||TRAITS[0];
  const soft=entry.feeling==='吃力'||entry.discomfort==='有';
  return {title:editing?'记忆也一起改好了':'这次，我记住了',trait:t,mood:soft?'soft':entry.feeling==='轻松'?'light':'steady',
    evidence:`${model.formatDate(entry.date)} · ${t.name} · ${entry.feeling}${entry.discomfort==='有'?' · 有不适':''}`,
    message:soft?'我把步子放慢了。先照顾当下的感受，不需要再加一次。':entry.feeling==='轻松'?`我带着${t.pattern}轻轻晃了晃。轻松也值得留下。`:`${t.pattern}稳稳落下。记住这次刚刚好的感觉。`,
    note:'同一天的同种运动只留一份纹样；时长不影响成长。'};
}
function duplicate(state,entry) { return state.logs.find(l=>l.id!==entry.id&&['date','sport','minutes','feeling','discomfort'].every(k=>String(l[k])===String(entry[k]))&&(l.trainingPart||'full')===(entry.trainingPart||'full')); }
module.exports={TRAITS,validDate,shift,daysBetween,weekStart,meta,facts,summarize,view,feedback,duplicate};
