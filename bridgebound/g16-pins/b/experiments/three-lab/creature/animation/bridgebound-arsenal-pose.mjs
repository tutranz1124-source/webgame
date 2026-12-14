// A29 rank-one choreography candidate. Target sockets are NOT solved wrists.
// Root-local +X right, +Y up, +Z forward; art-local +Y weapon axis.
import {FEEL_FIRST_IDS,feelFirstArsenalKeys,feelFirstArsenalBody} from './bridgebound-feel-first.mjs';
import {renaissanceContract,matchesCommittedSkillRules} from './bridgebound-renaissance-contract.mjs';
import {sampleBridgeboundGauntletFrame} from './bridgebound-gauntlet-frame.mjs';
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const mix=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u);
const unit=(yaw,elevation)=>[Math.sin(yaw)*Math.cos(elevation),Math.sin(elevation),Math.cos(yaw)*Math.cos(elevation)];
const quat=d=>{const q=[d[2],0,-d[0],1+d[1]],n=Math.hypot(...q);return n<1e-8?[1,0,0,0]:q.map(x=>x/n);};
const socket=(position,yaw,elevation)=>({position,quaternion:quat(unit(yaw,elevation))});
// Four keys: neutral, anticipation, contact, follow-through.
// Single/pair keys are [right X,Y,Z,yaw,elevation,left X,Y,Z,yaw,elevation].
// Two-hand keys are [grip midpoint X,Y,Z,axis yaw,elevation].
const profiles={
 dualBlades:{id:'bladeCrossCut',keys:[[13,34,10,.5,.5,-13,34,10,-.5,.5],[19,38,1,1.9,.45,-19,38,1,-1.9,.45],[8,38,21,-.8,.1,-8,38,21,.8,.1],[-2,32,15,-1.8,.25,2,32,15,1.8,.25]],body:[-.035,.09,.055]},
 claws:{id:'clawRake',keys:[[13,34,10,.1,.1,-13,34,10,-.1,.1],[17,41,4,.45,.6,-14,37,8,-.15,.3],[8,38,23,-.4,-.15,-9,38,19,.4,-.15],[9,28,14,-.6,-.6,-11,31,13,.5,-.3]],body:[-.02,.07,.04]},
 warhammer:{id:'hammerCrush',gap:9,keys:[[0,34,12,-1.2,.5],[0,48,3,-1.3,1.1],[0,28,22,-1.4,-.35],[0,25,15,-1.6,-.55]],body:[-.12,.16,.10]},
 chainWhip:{id:'chainArcLash',keys:[[13,33,10,.8,.3,-13,34,10,0,0],[19,39,1,2.1,.45,-13,36,11,0,0],[12,36,22,-.25,.05,-12,35,12,0,0],[6,31,13,-1.8,-.15,-13,34,10,0,0]],body:[-.045,.08,.045]},
 spear:{id:'spearThrust',gap:14,keys:[[0,35,10,-.9,.12],[0,36,3,-1.05,.15],[0,39,20,-.55,.06],[0,36,15,-.65,.1]],body:[-.04,.10,.055]}
};
const finitePoint=p=>[p?.x,p?.y].every(Number.isFinite);
// Validate only locked A30 rules, never current owned nodes or mutable catalog state.
function committedRules(a,w,enabled,variants=null){
 if(a.weaponSkills===undefined)return enabled?null:{...w,secondDamage:0,secondContact:0};
 if(!enabled)return null;
 const r=a.weaponSkills,id=w.id;
 if(!['damage','reach','maxTargets','duration','secondDamage','secondContact','guard'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)||
 !Number.isFinite(r.arcCos)||typeof r.bleed!=='boolean'||typeof r.interrupt!=='boolean')return null;
 if(variants!==null)return matchesCommittedSkillRules(r,variants)?{...w,...r}:null;
 // Exact A30 domains: future starter/specialization balance must be separately reviewed.
 const allowed={
 dualBlades:{damage:[w.damage],reach:[w.reach],arc:[w.arcCos],cap:[2,3],duration:[w.duration,w.duration-6,w.duration-12],second:[0],guard:[0]},
 claws:{damage:[w.damage],reach:[w.reach,w.reach+4],arc:[w.arcCos],cap:[1],duration:[w.duration,w.duration+24],second:[0,10],guard:[0]},
 warhammer:{damage:[w.damage,w.damage+8],reach:[w.reach],arc:[w.arcCos],cap:[3],duration:[w.duration,w.duration-10],second:[0],guard:[0,4,6]},
 chainWhip:{damage:[w.damage],reach:[w.reach,w.reach+8],arc:[w.arcCos,0],cap:[3],duration:[w.duration],second:[0],guard:[0]},
 spear:{damage:[w.damage],reach:[w.reach,w.reach+6],arc:[w.arcCos],cap:[1],duration:[w.duration,w.duration+24],second:[0,12],guard:[0,5]}
 }[id];
 if(!allowed||!allowed.damage.includes(r.damage)||!allowed.reach.includes(r.reach)||!allowed.arc.includes(r.arcCos)||!allowed.cap.includes(r.maxTargets)||!allowed.duration.includes(r.duration)||!allowed.second.includes(r.secondDamage)||!allowed.guard.includes(r.guard)||
 r.secondContact!==(r.secondDamage?w.windup+w.followThrough+8:0)||
 ((id==='claws'||id==='spear')&&r.duration!==w.duration+(r.secondDamage?24:0))||
 (id==='warhammer'&&(r.duration===w.duration-10)!==(r.guard===6))||
 (r.bleed&&(id!=='claws'||r.reach!==w.reach+4))||(r.interrupt&&(id!=='chainWhip'||r.reach!==w.reach+8))||(id==='spear'&&r.guard>0&&r.reach!==w.reach+6))return null;
 return {...w,...r};
}
function sampleWindow(s,w,skillChoreography=false,variants=null){
 const a=s.player.attack,t=s.tick,enabled=skillChoreography&&s.weaponTrial?.progressionEnabled===true;
 if(!a)return {phase:'guard',from:0,to:0,u:0,attackId:null,windowId:null,heading:null,combo:false};
 const r=committedRules(a,w,enabled,variants);if(!r)return null;
 const evolved=s.combatEvolution?.profile==='g20';
 const mastery=a.g20Mastery,expectedMastery=w.id==='dualBlades'?'bladeDance':w.id==='claws'?'predatorFrenzy':null;
 if(mastery&&(!evolved||mastery.id!==expectedMastery||typeof mastery.empowered!=='boolean'))return null;
 const firstBonus=evolved&&mastery?.empowered?((mastery.id==='predatorFrenzy'?4:0)+(a.g20Specialization==='assault'?4:0)):0;
 const earthExtra=evolved&&a.element==='earth'?(s.balanceProfile&&s.balanceProfile!=='baseline'?0:11):0;
 if(a.weaponId!==s.weaponId||a.definitionId!==w.attackId||a.hand!==null||a.doubleStrike!==false||(!evolved?a.element!==null:![null,'fire','earth'].includes(a.element))||a.counterLeadTicks!==0||
 ![a.id,a.startTick,a.contactTick,a.endTick].every(Number.isSafeInteger)||a.id<=0||a.startTick<0||
 a.endTick!==a.startTick+r.duration+earthExtra||t<a.startTick||t>=a.endTick||
 !finitePoint(a.heading)||Math.abs(Math.hypot(a.heading.x,a.heading.y)-1)>1e-5)return null;
 const combo=r.secondDamage>0,first=a.startTick+w.windup,second=combo?a.startTick+r.secondContact:null;
 if(!Array.isArray(a.windows)||a.windows.length!==(combo?2:1))return null;
 for(let i=0;i<a.windows.length;i++){
  const v=a.windows[i];if(v?.windowId!==i||v.tick!==(i?second:first)||v.damage!==(i?r.secondDamage:r.damage+firstBonus)||v.hand!==null)return null;
 }
 const windowId=combo&&t>first+w.followThrough?1:0,contact=windowId?second:first,start=windowId?first+w.followThrough+1:a.startTick,wind=contact-start,follow=w.followThrough;
 if(a.windowId!==windowId||a.contactTick!==contact||wind<2||a.endTick<=contact+follow+1)return null;
 const age=t-start,phase=t<contact?'windup':t===contact?'contact':t<=contact+follow?'followThrough':'recovery';
 if(a.phase!==phase||a.phaseStartTick!==(phase==='windup'?start:phase==='contact'?contact:phase==='followThrough'?contact+1:contact+follow+1))return null;
 const load=Math.max(1,Math.floor(wind*(s.weaponId==='warhammer'?.72:s.weaponId==='claws'?.42:.55)));
 let from,to,u;
 if(age<=load){from=0;to=1;u=age/load;}
 else if(age<=wind){from=1;to=2;u=(age-load)/(wind-load);}
 else if(age<=wind+follow){
  // First contact returns to the same guard key before the actual next windup.
  if(combo&&!windowId){const half=Math.floor(follow/2);if(age-wind<=half){from=2;to=3;u=(age-wind)/half;}else{from=3;to=0;u=(age-wind-half)/(follow-half);}}
  else{from=2;to=3;u=(age-wind)/follow;}
 }else{from=3;to=0;u=(age-wind-follow)/(a.endTick-1-contact-follow);}
 return {phase,from,to,u,attackId:a.id,windowId,heading:Math.atan2(a.heading.x,a.heading.y),combo};
}
function chain(key){
 const pts=[[0,5.65,0]];
 for(let i=0;i<12;i++){
  const angle=key*(i+1)/12,previous=pts.at(-1);
  pts.push([previous[0]+3.1*Math.sin(angle),previous[1]+3.1*Math.cos(angle),0]);
 }
 return pts;
}
export function sampleArsenalGripIntent(snapshot,roster,{idleHeading=0,reduced=false,skillChoreography=false,gripRefinement=false,g16SkillVariants=null,feelFirst=false}={}){
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||snapshot.status!=='running'||typeof snapshot.runId!=='string'||
 !Number.isSafeInteger(snapshot.tick)||snapshot.tick<0||!finitePoint(snapshot.player?.position)||!Number.isFinite(idleHeading)||typeof reduced!=='boolean'||typeof skillChoreography!=='boolean'||typeof gripRefinement!=='boolean'||
 !Object.hasOwn(profiles,snapshot.weaponId)||!roster||!Object.hasOwn(roster,snapshot.weaponId))return null;
 const p=profiles[snapshot.weaponId],w=roster[snapshot.weaponId];
 if(w.id!==snapshot.weaponId||w.attackId!==p.id||![w.windup,w.followThrough,w.duration].every(Number.isSafeInteger)||w.windup<2||w.followThrough<1||w.duration<=w.windup+w.followThrough+1)return null;
 if(g16SkillVariants!==null&&(!renaissanceContract(snapshot)||!skillChoreography||!Array.isArray(g16SkillVariants)))return null;
 if(typeof feelFirst!=='boolean'||feelFirst&&(!gripRefinement||!FEEL_FIRST_IDS.includes(snapshot.weaponId)))return null;
 const q=sampleWindow(snapshot,w,skillChoreography,g16SkillVariants);if(!q)return null;
 // Second claw rake mirrors the active-side bias; second spear thrust uses a
 // tighter retraction and a slightly longer extension, same rigid axis.
 const authored=feelFirst&&q.phase!=='contact'?feelFirstArsenalKeys(snapshot.weaponId,p.keys,q.windowId===1):gripRefinement&&snapshot.weaponId==='warhammer'?[[0,37,11,-1.2,.5],[0,47,3,-1.3,1.1],[0,34,18,-1.4,-.35],[0,32,13,-1.6,-.55]]:p.keys;
 const keys=q.windowId===1?authored.map((v,i)=>{
  if(i===0)return v;
  if(snapshot.weaponId==='claws')return [-v[5],v[6],v[7],-v[8],v[9],-v[0],v[1],v[2],-v[3],v[4]];
  if(snapshot.weaponId==='spear')return [v[0],v[1],v[2]+(i===1?-1:i===2?2:0),v[3],v[4]];
  return v;
 }):authored;
 // Canonical combo endpoints: guard/contact keys are identical across windows.
 const u=smooth(q.u),k=q.combo&&u===1?keys[q.to]:q.combo&&u===0?keys[q.from]:mix(keys[q.from],keys[q.to],u);
 let sockets;
 if(p.gap){
  const axis=unit(k[3],k[4]),center=k.slice(0,3),right=center.map((x,i)=>x-axis[i]*p.gap/2),left=center.map((x,i)=>x+axis[i]*p.gap/2),rotation=quat(axis);
  sockets={right:{position:right,quaternion:rotation},left:{position:left,quaternion:[...rotation]}};
 }else sockets={right:socket(k.slice(0,3),k[3],k[4]),left:socket(k.slice(5,8),k[8],k[9])};
 const gain=reduced?.35:1,bodyKeys=[0,...p.body],pitch=(q.combo&&u===1?bodyKeys[q.to]:q.combo&&u===0?bodyKeys[q.from]:bodyKeys[q.from]+(bodyKeys[q.to]-bodyKeys[q.from])*u)*gain;
 const feelBody=feelFirst?feelFirstArsenalBody(snapshot.weaponId,q,reduced):null;
 const bends=[.65,-.72,.04,.8];
 const chainPoints=snapshot.weaponId==='chainWhip'?chain(bends[q.from]+(bends[q.to]-bends[q.from])*u):null;
 return {runId:snapshot.runId,tick:snapshot.tick,weaponId:snapshot.weaponId,attackId:q.attackId,windowId:q.windowId,phase:q.phase,contact:q.phase==='contact',
  root:[snapshot.player.position.x,0,snapshot.player.position.y],heading:q.heading??idleHeading,bodyPitch:pitch,...(feelBody?{feelBody}:{}),targetSockets:sockets,chainPoints,...(skillChoreography?{combo:q.combo,skillChoreography:true}:{})};
}
// Six-way dispatch. Gauntlets retain the existing actual IK frame, other
// five expose intent only until C validates solved wrist bases/clearance.
export function sampleBridgeboundArsenal(previous,args){
 const s=args?.snapshot;
 if(s?.weaponId==='warGauntlets'){
  const q=sampleBridgeboundGauntletFrame(previous,args);
  return q?{kind:'solvedGauntlet',...q}:null;
 }
 const frame=sampleArsenalGripIntent(s,args?.roster,args);
 return frame?{kind:'gripIntent',state:null,frame}:null;
}
