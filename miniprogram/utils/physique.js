// Generated from packages/core/physique.js. Run npm run sync:mini.
// Fictional companion development, not an estimate of the user's physiology.
const bodyProfile=require('./body-profile');
const PARTS=[{id:'full',name:'全身 / 不细分'},{id:'upper',name:'胸背与手臂'},{id:'lower',name:'腿与臀'},{id:'core',name:'核心'}];
const DIMENSIONS=[
  {id:'upper',name:'肩臂',labels:['初始轮廓','肩臂初长','肩线展开','肩臂结实','宽肩有力']},
  {id:'lower',name:'腿部',labels:['初始轮廓','腿部初长','腿型成形','腿部结实','下盘有力']},
  {id:'core',name:'躯干',labels:['初始轮廓','躯干初长','腰背成形','躯干结实','核心有力']},
  {id:'stamina',name:'耐力',labels:['轻步踏地','踏步熟悉','步伐连贯','轻快步伐','从容步伐']},
  {id:'agility',name:'协调',labels:['轻步踏地','重心试探','左右换步','灵活换步','从容换步']},
  {id:'mobility',name:'舒展',labels:['轻步踏地','轻轻展臂','舒展开肩','舒展自如','从容伸展']}
];
function dimensions(event){
  if(event.sport==='strength')return event.part==='upper'?['upper']:event.part==='lower'?['lower']:event.part==='core'?['core']:['upper','lower','core'];
  return {walk:['stamina'],run:['stamina','lower'],bike:['stamina','lower'],ball:['agility'],mobility:['mobility']}[event.sport]||[];
}
function monday(key){const [y,m,d]=key.split('-').map(Number),date=new Date(Date.UTC(y,m-1,d));date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));return date.toISOString().slice(0,10);}
function validDate(key){if(typeof key!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(key))return false;const date=new Date(key+'T00:00:00Z');return !isNaN(date.getTime())&&date.toISOString().slice(0,10)===key;}
function validEvent(e,today){return e&&typeof e.id==='string'&&validDate(e.date)&&e.date<=today&&['walk','run','bike','strength','ball','mobility'].includes(e.sport);}
function ledger(state,today){
  const stored=state.companion&&state.companion.growthEvents;
  const events=Array.isArray(stored)?stored.filter(e=>validEvent(e,today)).map(e=>({...e})):[];
  const ids=new Set(events.map(e=>e.id));
  state.logs.forEach(l=>{
    if(!validEvent(l,today)||ids.has(l.id)||!Number.isFinite(Number(l.minutes))||Number(l.minutes)<1||Number(l.minutes)>300)return;
    events.push({id:l.id,date:l.date,sport:l.sport,part:PARTS.some(p=>p.id===l.trainingPart)?l.trainingPart:'full'});ids.add(l.id);
  });
  return events;
}
function build(events,end,profile){
  const dimensionsView=DIMENSIONS.map(d=>{
    const days=[...new Set(events.filter(e=>e.date<=end&&dimensions(e).includes(d.id)).map(e=>e.date))].sort();
    const weeks={};days.forEach(day=>{const key=monday(day);weeks[key]=Math.min(3,(weeks[key]||0)+1);});
    const count=Object.values(weeks).reduce((a,b)=>a+b,0);
    const tier=count>=16?4:count>=8?3:count>=3?2:count>=1?1:0;
    return {id:d.id,name:d.name,tier,label:d.labels[tier]};
  });
  const tiers={};dimensionsView.forEach(d=>tiers[d.id]=d.tier);
  const abilities=dimensionsView.slice(3),dominant=[...abilities].sort((a,b)=>b.tier-a.tier)[0];
  const pose=dominant.tier?dominant.id:'idle';
  const movement=dominant.tier?dominant.label:'轻步踏地';
  return {...tiers,dimensions:dimensionsView,pose,movement,avatar:bodyProfile.avatar(profile,tiers),
    torsoWidth:76+tiers.upper*7,armWidth:19+tiers.upper*4,legWidth:24+tiers.lower*4,
    torsoHeight:86+tiers.core*2,waistWidth:63+tiers.core*3,
    description:`肩臂：${dimensionsView[0].label}；腿部：${dimensionsView[1].label}；躯干：${dimensionsView[2].label}`};
}
function growth(state,today,previousEnd){
  const events=ledger(state,today),current=build(events,today,state.bodyProfile),previous=build(events,previousEnd,state.bodyProfile);
  const changes=current.dimensions.filter(d=>d.tier>previous[d.id]).map(d=>d.label);
  return {events,current,previous,changes,summary:changes.length?changes.join(' · '):'体型保留着，照自己的节奏继续。'};
}
function gain(before,after){return after.dimensions.filter(d=>d.tier>before[d.id]).map(d=>d.label);}
module.exports={PARTS,DIMENSIONS,dimensions,ledger,build,growth,gain};
