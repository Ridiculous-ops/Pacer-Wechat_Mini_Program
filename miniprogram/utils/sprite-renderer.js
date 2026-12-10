// Generated from packages/core/sprite-renderer.js. Run npm run sync:mini.
// Shared by native Canvas 2D and the local HTML preview; no network or frame loop.
const ASSET='/assets/partner-midnight-atlas.png';
function interpolate(y,anchors){for(let i=1;i<anchors.length;i++){const [to,value]=anchors[i], [from,previous]=anchors[i-1];if(y<=to)return previous+(value-previous)*(y-from)/(to-from);}return anchors[anchors.length-1][1];}
function paint(ctx,image,width,height,avatar={}){
  ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=false;
  const cell=Math.max(0,Math.min(2,Number(avatar.cell)||0)),sw=image.width/3,sh=image.height;
  const factor=Math.min(width*.94/sw,height*.88/sh)*(avatar.height||1),dh=sh*factor,dy=height*.97-dh;
  const upper=((avatar.shoulder||1)*.65+(avatar.arm||1)*.35);
  const anchors=[[0,1],[.29,1],[.34,upper],[.43,upper],[.49,avatar.waist||1],[.60,avatar.waist||1],[.67,avatar.leg||1],[.87,avatar.leg||1],[.93,1],[1,1]];
  // Draw horizontal strips once on changes, smoothly joining shoulders, waist and legs.
  for(let sy=0;sy<sh;sy+=4){const strip=Math.min(4,sh-sy),scale=interpolate((sy+strip/2)/sh,anchors),dw=sw*factor*scale;
    const y0=Math.round(dy+sy*factor),y1=Math.round(dy+(sy+strip)*factor);
    if(y1>y0)ctx.drawImage(image,cell*sw,sy,sw,strip,Math.round((width-dw)/2),y0,Math.round(dw),y1-y0);
  }
}
module.exports={ASSET,paint,interpolate};
