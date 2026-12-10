// Generated from packages/core/health.js. Run npm run sync:mini.
// Provider-independent staging only; no native SDK or network access here.
const model = require('./model');
const PROVIDERS = [
  {id:'healthkit',name:'Apple 健康',platform:'ios',status:'planned'},
  {id:'health-connect',name:'Health Connect',platform:'android',status:'planned'},
  {id:'huawei',name:'华为运动健康',platform:'all',status:'planned'},
  {id:'garmin',name:'Garmin Connect',platform:'all',status:'planned'}
];
function normalize(raw, now = Date.now()) {
  if (!raw || !PROVIDERS.some(p=>p.id===raw.provider) || typeof raw.externalId!=='string' || !raw.externalId ||
      typeof raw.origin!=='string' || !raw.origin || !model.SPORTS.some(s=>s.id===raw.sport)) return null;
  const start=Date.parse(raw.start), end=Date.parse(raw.end);
  if (!Number.isFinite(start)||!Number.isFinite(end)||start>=end||end>now) return null;
  const minutes = Math.round((end-start)/60000);
  if (minutes < 1 || minutes > 300) return null;
  return {key:JSON.stringify([raw.provider,raw.origin,raw.externalId]), provider:raw.provider,
    externalId:raw.externalId,origin:raw.origin,sport:raw.sport,start,end,minutes,
    date:model.dateKey(new Date(start)),status:'pending'};
}
function stage(existing, incoming, logs=[], now=Date.now()) {
  const rows=[...existing],seen=new Set(rows.map(x=>x.key));
  logs.forEach(l=>{if(l.healthSource)seen.add(l.healthSource.key);});
  for(const raw of incoming) {
    const row=normalize(raw,now); if(!row||seen.has(row.key))continue;
    // Different sources / manual entry may describe the same exercise. Never auto-merge.
    row.possibleDuplicate=rows.some(x=>x.sport===row.sport&&Math.max(x.start,row.start)<Math.min(x.end,row.end)) ||
      logs.some(l=>l.sport===row.sport&&l.date===row.date);
    rows.push(row);seen.add(row.key);
  }
  return rows;
}
// Device data never invents effort, discomfort or strength body part.
function toDraft(row) {
  return {id:'health:'+row.key,date:row.date,sport:row.sport,minutes:String(row.minutes),
    feeling:'',discomfort:'',trainingPart:'full',healthSource:{key:row.key,provider:row.provider,
      origin:row.origin,externalId:row.externalId,start:row.start,end:row.end}};
}
module.exports={PROVIDERS,normalize,stage,toDraft};
