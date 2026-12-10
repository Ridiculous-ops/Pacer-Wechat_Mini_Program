// Generated from packages/core/onboarding.js. Run npm run sync:mini.
const bodyProfile=require('./body-profile');
const GOALS=['养成习惯','增强体能','多尝试运动'];
function needed(state){return !state.onboarding&&!state.logs.length&&!state.bodyProfile&&!state.bodyPromptDismissed;}
function draft(){return {...bodyProfile.draft(),goal:''};}
function finish(state,input,today,skip=false){
  if(skip)return {state:{...state,onboarding:{version:1,status:'skipped',date:today},bodyPromptDismissed:true}};
  const result=bodyProfile.validate(input,today);
  if(result.error)return result;
  if(input.goal&&!GOALS.includes(input.goal))return {error:'请选择一个运动方向，或先留空'};
  return {state:{...state,bodyProfile:result.profile,goal:input.goal||state.goal,
    bodyPromptDismissed:true,onboarding:{version:1,status:'completed',date:today}}};
}
module.exports={GOALS,needed,draft,finish};
