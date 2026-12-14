// A29 rank-one choreography candidate. Target sockets are NOT solved wrists.
// Root-local +X right, +Y up, +Z forward; art-local +Y weapon axis.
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
function sampleWindow(s,w){
 const a=s.player.attack,t=s.tick;
 if(!a)return {phase:'guard',from:0,to:0,u:0,attackId:null,heading:null};
 if(a.weaponId!==s.weaponId||a.definitionId!==w.attackId||a.hand!==null||a.doubleStrike!==false||a.element!==null||a.counterLeadTicks!==0||
 ![a.id,a.startTick,a.contactTick,a.endTick].every(Number.isSafeInteger)||a.id<=0||a.startTick<0||
 a.contactTick!==a.startTick+w.windup||a.endTick!==a.startTick+w.duration||t<a.startTick||t>=a.endTick||
 a.windowId!==0||a.windows?.length!==1||a.windows[0].windowId!==0||a.windows[0].tick!==a.contactTick||a.windows[0].damage!==w.damage||a.windows[0].hand!==null||
 !finitePoint(a.heading)||Math.abs(Math.hypot(a.heading.x,a.heading.y)-1)>1e-5)return null;
 const age=t-a.startTick,wind=w.windup,follow=w.followThrough;
 const phase=age<wind?'windup':age===wind?'contact':age<=wind+follow?'followThrough':'recovery';
 if(a.phase!==phase||a.phaseStartTick!==(phase==='windup'?a.startTick:phase==='contact'?a.contactTick:phase==='followThrough'?a.contactTick+1:a.contactTick+follow+1))return null;
 const load=Math.max(1,Math.floor(wind*(s.weaponId==='warhammer'?.72:s.weaponId==='claws'?.42:.55)));
 let from,to,u;
 if(age<=load){from=0;to=1;u=age/load;}
 else if(age<=wind){from=1;to=2;u=(age-load)/(wind-load);}
 else if(age<=wind+follow){from=2;to=3;u=(age-wind)/follow;}
 else{from=3;to=0;u=(age-wind-follow)/(w.duration-1-wind-follow);}
 return {phase,from,to,u,attackId:a.id,heading:Math.atan2(a.heading.x,a.heading.y)};
}
function chain(key){
 const bends=[.65,-.72,.04,.8],pts=[[0,5.65,0]];
 for(let i=0;i<12;i++){
  const angle=key*(i+1)/12,previous=pts.at(-1);
  pts.push([previous[0]+3.1*Math.sin(angle),previous[1]+3.1*Math.cos(angle),0]);
 }
 return pts;
}
export function sampleArsenalGripIntent(snapshot,roster,{idleHeading=0,reduced=false}={}){
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||snapshot.status!=='running'||typeof snapshot.runId!=='string'||
 !Number.isSafeInteger(snapshot.tick)||snapshot.tick<0||!finitePoint(snapshot.player?.position)||!Number.isFinite(idleHeading)||typeof reduced!=='boolean'||
 !Object.hasOwn(profiles,snapshot.weaponId)||!roster||!Object.hasOwn(roster,snapshot.weaponId))return null;
 const p=profiles[snapshot.weaponId],w=roster[snapshot.weaponId];
 if(w.id!==snapshot.weaponId||w.attackId!==p.id||![w.windup,w.followThrough,w.duration].every(Number.isSafeInteger)||w.windup<2||w.followThrough<1||w.duration<=w.windup+w.followThrough+1)return null;
 const q=sampleWindow(snapshot,w);if(!q)return null;
 const u=smooth(q.u),k=mix(p.keys[q.from],p.keys[q.to],u);
 let sockets;
 if(p.gap){
  const axis=unit(k[3],k[4]),center=k.slice(0,3),right=center.map((x,i)=>x-axis[i]*p.gap/2),left=center.map((x,i)=>x+axis[i]*p.gap/2),rotation=quat(axis);
  sockets={right:{position:right,quaternion:rotation},left:{position:left,quaternion:[...rotation]}};
 }else sockets={right:socket(k.slice(0,3),k[3],k[4]),left:socket(k.slice(5,8),k[8],k[9])};
 const gain=reduced?.35:1,bodyKeys=[0,...p.body],pitch=(bodyKeys[q.from]+(bodyKeys[q.to]-bodyKeys[q.from])*u)*gain;
 const bends=[.65,-.72,.04,.8];
 const chainPoints=snapshot.weaponId==='chainWhip'?chain(bends[q.from]+(bends[q.to]-bends[q.from])*u):null;
 return {runId:snapshot.runId,tick:snapshot.tick,weaponId:snapshot.weaponId,attackId:q.attackId,windowId:q.attackId===null?null:0,phase:q.phase,contact:q.phase==='contact',
  root:[snapshot.player.position.x,0,snapshot.player.position.y],heading:q.heading??idleHeading,bodyPitch:pitch,targetSockets:sockets,chainPoints};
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
