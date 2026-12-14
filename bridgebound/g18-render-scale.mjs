// D visual-only adaptive resolution. Standard preset remains native; no simulation clock changes.
export function createAdaptiveRenderScale({min=.65,max=1,targetMs=33.4,windowSize=24}={}){
 if(!Number.isFinite(min)||!Number.isFinite(max)||min<=0||min>max||max>1||!Number.isFinite(targetMs)||targetMs<=0||!Number.isSafeInteger(windowSize)||windowSize<8)throw RangeError('Invalid adaptive scale configuration');
 let scale=max,rows=[],fast=0,changes=0,lastP90=null;
 function reset(){scale=max;rows=[];fast=changes=0;lastP90=null;}
 function sample(ms){
  if(!Number.isFinite(ms)||ms<0)return false;
  rows.push(ms);if(rows.length<windowSize)return false;
  const sorted=rows.sort((a,b)=>a-b);rows=[];lastP90=sorted[Math.ceil(sorted.length*.9)-1];
  let next=scale;
  if(lastP90>targetMs*1.25){fast=0;next=Math.max(min,Math.round((scale-.1)*100)/100);}
  else if(lastP90<targetMs*.68){if(++fast>=5){next=Math.min(max,Math.round((scale+.05)*100)/100);fast=0;}}
  else fast=0;
  if(next===scale)return false;scale=next;changes++;return true;
 }
 return {sample,reset,value:()=>scale,diagnostics:()=>({scale,lastP90,changes,windowSize,targetMs})};
}
