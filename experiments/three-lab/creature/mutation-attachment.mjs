// G03.B13 — render-only connected mutation tissue and Slobber fusion morph.
export function sampleMutationAttachments(previous,input){
 const {attack,arms,fusion,reduced=false,defeated=false,reset=false}=input;
 const time=Number.isFinite(input.time)?input.time:0;
 const fused=attack.gland.attachment==='dominant-hand';
 const old=reset||!previous||time<previous.time?null:previous;
 const clamp=v=>Math.max(0,Math.min(1,v));
 const mix=(a,b,w)=>w===0?a.slice():w===1?b.slice():a.map((v,i)=>v+(b[i]-v)*w);
 let started=fused?old?.started??null:null,originScale=fused?old?.originScale??null:null;
 if(fused&&old&&!old.fused){started=time;originScale=old.glandScale.slice();}
 if(reduced||defeated){started=null;originScale=null;}
 const progress=fused?(started===null?1:clamp((time-started)/.68)):0;
 if(progress===1){started=null;originScale=null;}
 const k=progress*progress*(3-2*progress);
 const hand=arms[1],bodySocket=[10,21,5];
 const handSocket=[hand.end[0],hand.end[1]+hand.handRadius*.85,hand.end[2]];
 const glandPosition=mix(bodySocket,handSocket,k);
 const glandScale=originScale?mix(originScale,attack.gland.scale,k):attack.gland.scale.slice();
 const armPoint=hand.start.map((v,i)=>(1-k)**2*v+2*(1-k)*k*hand.middle[i]+k*k*hand.end[i]);
 const root=mix([6,22,2],armPoint,k);
 const tether=(visible,start,end,radius,tension=0)=>{
  const middle=mix(start,end,.5);middle[1]-=Math.min(1.2,Math.hypot(...end.map((v,i)=>v-start[i]))*.08);
  return {visible,points:[start.slice(),middle,end.slice()],radiusScale:radius,tension};
 };
 const neural=!!attack.antenna.neural;
 let neuralStarted=neural?old?.neuralStarted??null:null;
 if(neural&&old&&!old.neural)neuralStarted=time;
 if(reduced||defeated)neuralStarted=null;
 const neuralProgress=!neural?0:neuralStarted===null?1:clamp((time-neuralStarted)/.7);
 if(neuralProgress===1)neuralStarted=null;
 const nk=neuralProgress*neuralProgress*(3-2*neuralProgress);
 const antennaTips=[];
 const tethers={gland:tether(attack.gland.visible,root,glandPosition,.48+.12*k,hand.tension),gut:tether(attack.gut.visible,[-4,22,0],fusion.center,.65,attack.shockCharge)};
 for(const [i,key] of ['antennaLeft','antennaRight'].entries()){
  const side=i===0?-1:1;
  const tip=fusion.fused?fusion.tips[i]:{start:[side*4,34,0],end:[side*attack.antenna.spread,attack.antenna.height,0],width:1.5};
  const end=neural?mix(tip.end,[glandPosition[0]+side*5,glandPosition[1]+5,glandPosition[2]+2],nk):tip.end;
  const start=neural?mix(tip.start,[glandPosition[0],glandPosition[1],glandPosition[2]],nk):tip.start;
  antennaTips.push(end);
  tethers[key]=tether(attack.antenna.visible,start,end,tip.width/3,.25*attack.shockCharge);
 }
 return {state:{time,fused,started,originScale,glandScale:glandScale.slice(),neural,neuralStarted},progress,neuralProgress,antennaTips,glandPosition,glandScale,tethers};
}

export function createMutationAttachmentRig(actor,makeLimb){
 if(actor?.kind!=='player'||typeof makeLimb!=='function')throw new TypeError('Player attachment rig required');
 const keys=['gland','gut','antennaLeft','antennaRight'],limbs={};
 let disposed=false;
 try{for(const key of keys)limbs[key]=makeLimb(actor.body,3,key);}
 catch(error){for(const limb of Object.values(limbs))limb.dispose();throw error;}
 return {update(attachment,reduced=false){
  if(disposed)throw new Error('Mutation attachment rig disposed');
  for(const key of keys){
   const limb=limbs[key],p=attachment.tethers[key];
   if(p.visible)limb.update(p.points,{type:'arm',kind:'player',radiusScale:p.radiusScale,tension:p.tension,reduced});
   else limb.mesh.visible=false;
  }
  for(const [rod] of actor.antennae)rod.visible=false;
 },reset(){if(disposed)return false;for(const limb of Object.values(limbs))limb.mesh.visible=false;return true;},
 dispose(){if(disposed)return false;disposed=true;for(const limb of Object.values(limbs))limb.dispose();return true;}};
}
