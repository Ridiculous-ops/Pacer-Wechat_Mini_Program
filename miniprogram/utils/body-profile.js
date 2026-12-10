// Generated from packages/core/body-profile.js. Run npm run sync:mini.
// Visual proportions only: no BMI, body-fat, muscle-mass or health inference.
const SHAPES=[{id:'slim',name:'窄长轮廓',cell:0},{id:'regular',name:'中等轮廓',cell:1},{id:'rounded',name:'圆润轮廓',cell:2}];
const FIELDS=[
  {id:'height',name:'身高',unit:'cm',min:100,max:230,hint:'赤脚站直测量；支持 100–230 cm'},
  {id:'weight',name:'体重',unit:'kg',min:25,max:250,hint:'使用最近一次测量即可；支持 25–250 kg'},
  {id:'shoulder',name:'肩宽',unit:'cm',min:20,max:80,hint:'左右肩端之间的直线宽度，不是肩围'},
  {id:'waist',name:'腰围',unit:'cm',min:40,max:180,hint:'自然站立，软尺水平绕腰一周，不勒紧'},
  {id:'arm',name:'上臂围',unit:'cm',min:10,max:80,hint:'手臂自然放松，测上臂较粗处一周'},
  {id:'thigh',name:'大腿围',unit:'cm',min:20,max:120,hint:'自然站立，测大腿较粗处一周'}
];
const ADJUSTMENTS=[{id:'shoulder',name:'肩线'},{id:'waist',name:'腰身'},{id:'arm',name:'手臂'},{id:'leg',name:'腿部'}];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function draft(profile){const p=profile||{},measurements=p.measurements||{},adjustments=p.adjustments||{};
  const out={shape:SHAPES.some(s=>s.id===p.shape)?p.shape:'regular',adjustments:{}};
  FIELDS.forEach(f=>out[f.id]=Number.isFinite(measurements[f.id])?String(measurements[f.id]):'');
  ADJUSTMENTS.forEach(f=>out.adjustments[f.id]=Number.isFinite(adjustments[f.id])?clamp(Math.round(adjustments[f.id]),-15,15):0);
  return out;
}
function validate(input,today){
  const d=input||{},measurements={},adjustments={};
  if(!SHAPES.some(s=>s.id===d.shape))return {error:'请选择一个初始轮廓'};
  for(const f of FIELDS){const raw=String(d[f.id]===undefined?'':d[f.id]).trim();if(!raw)continue;
    const value=Number(raw);if(!/^\d+(\.\d{1,2})?$/.test(raw)||!Number.isFinite(value)||value<f.min||value>f.max)return {error:`${f.name}请输入 ${f.min}–${f.max} ${f.unit}，或留空`};
    measurements[f.id]=Math.round(value*10)/10;
  }
  if(['shoulder','waist','arm','thigh'].some(k=>measurements[k])&&!measurements.height)return {error:'补充围度时，请先填身高用于比例参考'};
  ADJUSTMENTS.forEach(f=>{const n=Number((d.adjustments||{})[f.id]);adjustments[f.id]=Number.isFinite(n)?clamp(Math.round(n),-15,15):0;});
  return {profile:{version:1,shape:d.shape,measurements,adjustments,updatedOn:today}};
}
function clean(profile){if(!profile||profile.version!==1)return null;return validate(draft(profile),profile.updatedOn||'').profile||null;}
function avatar(profile,tiers={}){
  const p=clean(profile),m=p?p.measurements:{},a=p?p.adjustments:{},h=m.height||170;
  const ratio=(value,reference)=>value?clamp(value/h/reference,.87,1.13):1;
  const tweak=k=>1+(a[k]||0)/100;
  const shoulder=clamp(ratio(m.shoulder,.25)*tweak('shoulder')+(tiers.upper||0)*.035,.78,1.34);
  const arm=clamp(ratio(m.arm,.18)*tweak('arm')+(tiers.upper||0)*.04,.78,1.36);
  return {cell:SHAPES.find(s=>s.id===(p?p.shape:'regular')).cell,
    shoulder:Math.round(shoulder*1000)/1000,arm:Math.round(arm*1000)/1000,
    waist:clamp(ratio(m.waist,.47)*tweak('waist')+(tiers.core||0)*.015,.78,1.3),
    leg:clamp(ratio(m.thigh,.32)*tweak('leg')+(tiers.lower||0)*.04,.78,1.36),
    height:clamp(h/170,.90,1.08)};
}
function preview(input){const validated=validate(input,'');return avatar(validated.profile||{version:1,shape:input.shape,measurements:{},adjustments:input.adjustments});}
module.exports={SHAPES,FIELDS,ADJUSTMENTS,draft,validate,clean,avatar,preview};
