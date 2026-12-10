// G03.B13 — render-only connected mutation tissue and Slobber fusion morph.
export function sampleMutationAttachments(previous,input){
 const {attack,arms,fusion,reduced=false,defeated=false,reset=false}=input;
 const time=Number.isFinite(input.time)?input.time:0;
 // G09B3: only the externally owned Slobber gland rank dimensions.
 const rankMode=input.slobberRank!==undefined;
 const rank=Number.isSafeInteger(input.slobberRank)&&input.slobberRank>0&&input.slobberRank<=5?input.slobberRank:null;
 const fused=attack.gland.attachment==='dominant-hand';
 const old=reset||!previous||time<previous.time?null:previous;
 const clamp=v=>Math.max(0,Math.min(1,v));
 const mix=(a,b,w)=>w===0?a.slice():w===1?b.slice():a.map((v,i)=>v+(b[i]-v)*w);
 let started=fused?old?.started??null:null,originScale=fused?old?.originScale??null:null;
 if(fused&&old&&!old.fused&&(!rankMode||old.glandVisible!==false)){started=time;originScale=old.glandScale.slice();}
 if(reduced||defeated){started=null;originScale=null;}
 const progress=fused?(started===null?1:clamp((time-started)/.68)):0;
 if(progress===1){started=null;originScale=null;}
 const k=progress*progress*(3-2*progress);
 const hand=arms[1],bodySocket=[10,21,5];
 const handSocket=[hand.end[0],hand.end[1]+hand.handRadius*.85,hand.end[2]];
 const glandPosition=mix(bodySocket,handSocket,k);
 // Retarget rank contribution only, before the existing migration blend.
 // Current attack/secondary multipliers remain immediate, not filtered.
 let rankTrack=null,visualRank=rank;
 if(fused&&rank!==null&&!reduced&&!defeated){
  const track=old?.rankTrack;
  const at=q=>{const u=clamp((time-q.born)/.18);return q.from+(q.to-q.from)*u*u*(3-2*u);};
  if(old?.fused&&track&&time-old.time<=.25){
   rankTrack=track.to===rank?track:{from:at(track),to:rank,born:time};
   visualRank=at(rankTrack);
  }else rankTrack={from:rank,to:rank,born:time};
 }
 const rankDelta=rank!==null&&visualRank!==null?visualRank-rank:0;
 const gain=i=>Number.isFinite(input.glandRankScale?.[i])?input.glandRankScale[i]:1;
 const targetScale=fused?attack.gland.scale.map((v,i)=>v+rankDelta*(i===0?.35:.30)*gain(i)):attack.gland.scale.slice();
 const glandScale=originScale?mix(originScale,targetScale,k):targetScale;
 const armPoint=hand.start.map((v,i)=>(1-k)**2*v+2*(1-k)*k*hand.middle[i]+k*k*hand.end[i]);
 const root=mix([6,22,2],armPoint,k);
 const tether=(visible,start,end,radius,tension=0)=>{
  const middle=mix(start,end,.5);middle[1]-=Math.min(1.2,Math.hypot(...end.map((v,i)=>v-start[i]))*.08);
  return {visible,points:[start.slice(),middle,end.slice()],radiusScale:radius,tension};
 };
 const tethers={gland:tether(attack.gland.visible,root,glandPosition,.48+.12*k,hand.tension),gut:tether(attack.gut.visible,[-4,22,0],fusion.center,.65,attack.shockCharge)};
 for(const [i,key] of ['antennaLeft','antennaRight'].entries()){
  const side=i===0?-1:1;
  const tip=fusion.fused?fusion.tips[i]:{start:[side*4,34,0],end:[side*attack.antenna.spread,attack.antenna.height,0],width:1.5};
  tethers[key]=tether(attack.antenna.visible,tip.start,tip.end,tip.width/3,.25*attack.shockCharge);
 }
 return {state:{time,fused,started,originScale,glandScale:glandScale.slice(),...(rankMode?{glandVisible:attack.gland.visible}:{}),...(rankTrack?{rankTrack:Object.freeze(rankTrack)}:{})},progress,glandPosition,glandScale,tethers};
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
