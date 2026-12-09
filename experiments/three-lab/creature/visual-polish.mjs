// G03.B30–B34: cosmetic detail composition, no simulation writes.
import {creatureSurfaceTint} from './creature-presentation.mjs';
import {creatureVariation} from './creature-details.mjs';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function organicVertexColor(x,y,z,kind,id=0){
 const base=creatureSurfaceTint(x,y,z,kind);
 if(![x,y,z].every(Number.isFinite))return base;
 const vein=Math.pow(Math.max(0,Math.cos(11*x+5*Math.sin(7*y)+4*z)),18);
 const grain=.96+.04*Math.sin(31*x-19*y+17*z);
 const tint=creatureVariation(kind,id).tint;
 return base.map((v,i)=>clamp(v*grain*tint[i]*(1-vein*(i===0?.08:.14)),0,1));
}
export function silhouetteScale(kind,id=0){
 const a=creatureVariation(kind,id).asymmetry;
 return ['player','professor','overseer'].includes(kind)?[1,1,1]:[1+a*.35,1-a*.22,1+a*.18];
}
export function sampleDetailGrowth(previous,details,time,reduced=false,reset=false){
 const t=Number.isFinite(time)?time:0,old=reset||!previous||t<previous.time?null:previous;
 const tracks={},slots={};
 for(const [key,slot] of Object.entries(details.slots)){
  const start=old?.tracks[key]?.start??(old?t:null);
  const u=reduced||start===null?1:clamp((t-start)/.45,0,1);
  const k=u*u*(3-2*u);
  tracks[key]={start:u===1?null:start,settled:u===1};
  if(old?.tracks[key]?.settled){tracks[key]={start:null,settled:true};slots[key]=slot;continue;}
  slots[key]={center:slot.center.slice(),scale:slot.scale.map(v=>v*Math.max(.01,k))};
 }
 return {state:{time:t,tracks},details:{...details,slots}};
}
export function fusionSynergy(visual,progression={},reduced=false){
 const active=!(progression.acid>0)&&progression.shock>0&&progression.slobber>0&&visual?.fusion?.fused&&visual?.attack?.gland?.visible;
 if(!active)return {active:false,energy:0,anchors:[]};
 const energy=reduced||visual.death.active||visual.terminal.active?0:clamp(visual.attack.shockCharge*.65+visual.arms[1].tension*.35,0,1);
 return {active:true,energy,anchors:[visual.fusion.center.slice(),visual.arms[1].middle.slice(),visual.glandPosition.slice()]};
}
export function summarizeCreatureBudget(samples){
 const clean=samples.filter(s=>Number.isFinite(s.poseMs)&&s.poseMs>=0&&Number.isFinite(s.frameMs)&&s.frameMs>0);
 if(!clean.length)return {count:0,poseP95:null,frameP95:null,fps:null,drawCalls:null,triangles:null,geometries:null};
 const p95=key=>clean.map(s=>s[key]).sort((a,b)=>a-b)[Math.ceil(clean.length*.95)-1];
 const avg=clean.reduce((s,x)=>s+x.frameMs,0)/clean.length;
 const last=clean.at(-1),value=k=>Number.isFinite(last[k])?last[k]:null;
 return {count:clean.length,poseP95:p95('poseMs'),frameP95:p95('frameMs'),fps:1000/avg,drawCalls:value('drawCalls'),triangles:value('triangles'),geometries:value('geometries')};
}
