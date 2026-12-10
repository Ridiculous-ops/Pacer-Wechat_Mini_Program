// Generated from packages/core/model.js. Run npm run sync:mini.
const SPORTS=[
  {id:'walk',name:'步行',en:'WALK',mark:'↗',color:'lime'},
  {id:'run',name:'跑步',en:'RUN',mark:'⌁',color:'orange'},
  {id:'bike',name:'骑行',en:'RIDE',mark:'◒',color:'lavender'},
  {id:'strength',name:'力量',en:'LIFT',mark:'✳',color:'blue'},
  {id:'ball',name:'球类',en:'PLAY',mark:'◉',color:'pink'},
  {id:'mobility',name:'舒展',en:'RESET',mark:'〰',color:'cream'}
];
const STORAGE_KEY='budiao-mini-v1';
function emptyState(){return {version:1,logs:[],preference:'',goal:''};}
function validState(value){return value&&value.version===1&&Array.isArray(value.logs)?value:emptyState();}
function dateKey(date=new Date()){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
function fromKey(key){const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d);}
function moveDate(key,n){const date=fromKey(key);date.setDate(date.getDate()+n);return dateKey(date);}
function formatDate(key){const date=fromKey(key);return `${date.getMonth()+1}.${String(date.getDate()).padStart(2,'0')}`;}
function sport(id){return SPORTS.find(x=>x.id===id)||SPORTS[0];}
function orderedLogs(state){return [...state.logs].sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id)));}
function favoriteSport(state){const counts={};state.logs.forEach(x=>counts[x.sport]=(counts[x.sport]||0)+1);return Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]?.[0]||'';}
function averageMinutes(state){return state.logs.length?Math.round(state.logs.reduce((sum,x)=>sum+Number(x.minutes||0),0)/state.logs.length):0;}
function gentleNeeded(state){return state.preference==='温和一点'||orderedLogs(state).slice(0,3).some(x=>x.discomfort==='有');}
function suggestedMinutes(state){const recent=orderedLogs(state).slice(0,3),hard=recent.filter(x=>x.feeling==='吃力').length>=2;
  const gentle=hard||gentleNeeded(state),ready=state.preference==='逐步进阶'&&recent.length>=3&&!gentle&&recent.every(x=>x.feeling!=='吃力');
  return Math.max(10,Math.min(60,Math.round(((averageMinutes(state)||20)+(ready?5:0)-(gentle?5:0))/5)*5));}
function suggestions(state){if(!state.logs.length)return [];
  const favorite=favoriteSport(state), gentle=gentleNeeded(state), minutes=suggestedMinutes(state);
  const first=gentle&&favorite==='run'?'walk':favorite;
  const second=gentle?'mobility':state.goal==='多尝试运动'?(favorite==='bike'?'ball':'bike'):favorite==='strength'?'walk':'strength';
  return [{sport:first,title:'延续熟悉的节奏',minutes},{sport:second,title:gentle?'让身体缓一缓':'换一种方式试试',minutes:Math.max(10,minutes-5)}];
}
function lastSevenDays(state,today=dateKey()){
  return Array.from({length:7},(_,i)=>{const date=moveDate(today,i-6),minutes=state.logs.filter(x=>x.date===date).reduce((sum,x)=>sum+Number(x.minutes||0),0);return {date,minutes,weekday:['日','一','二','三','四','五','六'][fromKey(date).getDay()]};});
}
function upsertLog(state,entry){const next={...state,logs:[...state.logs]};const index=next.logs.findIndex(x=>x.id===entry.id);if(index>=0)next.logs[index]={...entry};else next.logs.push({...entry});return next;}
module.exports={SPORTS,STORAGE_KEY,emptyState,validState,dateKey,formatDate,sport,orderedLogs,favoriteSport,averageMinutes,gentleNeeded,suggestedMinutes,suggestions,lastSevenDays,upsertLog};
