// G15B05: art-only world-space crawler ingress targets; no admission authority.
import {solveTwoLink} from '../../ik.mjs';
export function sampleBridgeboundIngress(snapshot,actorId,entry,{scale=.65,reduced=false}={}){
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||typeof snapshot.runId!=='string'||!snapshot.runId||!Number.isSafeInteger(snapshot.tick)||!Array.isArray(snapshot.creatures)||!Number.isFinite(scale)||scale<.55||scale>.8)return null;
 const a=snapshot.creatures.find(c=>c.id===actorId);
 if(!a||a.state==='queued'||a.state==='active'||a.hp<=0||snapshot.status!=='running')return null;
 if(!['climb','crest','land','retract'].includes(a.state)||a.targetable!==false||a.attack!==null||a.anchor!==entry?.index||
 !Number.isSafeInteger(a.stageTick)||!Number.isSafeInteger(a.stageDuration)||a.stageDuration<=0||!Number.isSafeInteger(a.anchor))return null;
 const {x,edgeZ,outward,landing,lip,grips}=entry;
 const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 if(![x,edgeZ,landing?.x,landing?.y,a.position?.x,a.position?.y].every(Number.isFinite)||
 ![-1,1].includes(outward)||entry.side!==(outward<0?'north':'south')||landing.x!==x||landing.x!==a.position.x||landing.y!==a.position.y||(landing.y-edgeZ)*outward>=0||
 !vec(lip)||lip[0]!==x||lip[2]!==edgeZ||lip[1]>=0||!Array.isArray(grips)||grips.length!==3||grips.some((g,i)=>!vec(g)||g[0]!==x||g[1]>=(i?grips[i-1][1]:lip[1])||(g[2]-edgeZ)*outward<0))return null;
 const age=snapshot.tick-a.stageTick;
 if(age<0||age>=a.stageDuration)return null;
 const progress=age/a.stageDuration,sm=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t,lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
 // Candidate art dimensions, based on existing ordinary enemy sockets.
 // World Y up; root yaw faces the deck. No gameplay position is changed.
 const yaw=outward<0?0:Math.PI,sign=-outward,wallZ=edgeZ+outward*20*scale;
 const pitch0=.30,shoulderY=25*scale*Math.cos(pitch0);
 // C04 lip ledge spans 0..3 units outward. Contact its top surface.
 const lipContact=[lip[0],lip[1],lip[2]+outward*1.5];
 const hold=[grips[2],grips[1],grips[0],lipContact];
 const top=lip[1]-shoulderY+1,ground=[x,0,landing.y];
 const poseAt=(stage,u)=>{
  let root,pitch,handTargets,footTargets;
  const world=(root,v,pitch)=>{
   const [lx,ly,lz]=v.map(n=>n*scale),c=Math.cos(pitch),s=Math.sin(pitch);
   return [root[0]+sign*lx,root[1]+c*ly-s*lz,root[2]+sign*(s*ly+c*lz)];
  };
  const neutralHands=(root,pitch)=>[1,-1].map(side=>world(root,[side*16,15,4],pitch));
  const neutralFeet=root=>[1,-1,1,-1].map((side,i)=>[root[0]+sign*side*16*scale,root[1],root[2]+sign*(5-Math.floor(i/2)*8)*scale]);
  const wallFeet=root=>[1,-1,1,-1].map((side,i)=>[x+sign*side*8*scale,root[1]+(i<2?10:3)*scale,edgeZ+outward*2]);
  const holdAt=(side,i,u)=>{
   // Six alternating reaches, one hand stays fixed during each move.
   const phase=Math.min(6,u*6),moves=Math.floor(phase),part=phase-moves;
   const done=Math.floor((moves+(i===0?1:0))/2),next=Math.min(3,done+1);
   const t=moves<6&&moves%2===i?sm(part):0;
   const h=lerp(hold[Math.min(3,done)],hold[next],t);
   h[0]+=sign*side*6;h[2]+=outward*(reduced?0:2*Math.sin(Math.PI*t));
   return h;
  };
  if(stage==='climb'){
   handTargets=[holdAt(1,0,u),holdAt(-1,1,u)];
   const y=(handTargets[0][1]+handTargets[1][1])/2-shoulderY+1;
   root=[x,y,wallZ];pitch=pitch0;footTargets=wallFeet(root);
  }else if(stage==='crest'){
   // Rise while outside, then traverse onto the deck.
   const lift=sm(Math.min(1,u*2)),cross=sm(Math.max(0,u*2-1));
   root=[x,mix(top,0,lift),mix(wallZ,landing.y,cross)];
   pitch=mix(pitch0,0,lift);
   const start=[1,-1].map(side=>[x+sign*side*6,lipContact[1],lipContact[2]]);
   const free=neutralHands(root,pitch);
   handTargets=start.map((h,i)=>lerp(h,free[i],lift));
   const old=wallFeet([x,top,wallZ]),feet=neutralFeet(root);
   footTargets=old.map((f,i)=>lerp(f,feet[i],lift));
  }else{
   root=ground.slice();pitch=(reduced?.035:.10)*Math.sin(Math.PI*u);
   handTargets=neutralHands(root,pitch);footTargets=neutralFeet(root);
  }
  const solve=(v,target,side,arm)=>{
   const rootJoint=world(root,v,pitch);
   // Blend outward elbow support near the lip, without changing reach.
   const lipBlend=arm?sm(Math.max(0,Math.min(1,(target[1]-grips[0][1])/(lip[1]-grips[0][1]))))*sm(Math.max(0,Math.min(1,-root[1]/Math.max(1,-top)))):0;
   const pole=[sign*side,0,-sign*(.35+3*lipBlend)];
   const q=solveTwoLink(rootJoint,target,pole,(arm?16:15)*scale,(arm?12:16)*scale,1);
   return {root:rootJoint,joint:q.knee,end:q.foot,target,clamped:q.clamped};
  };
  const arms=[1,-1].map((side,i)=>solve([side*9,25,1],handTargets[i],side,true));
  const legs=[1,-1,1,-1].map((side,i)=>solve([side*6,17,5-Math.floor(i/2)*8],footTargets[i],side,false));
  return {root,pitch,arms,legs,unreachable:[...arms,...legs].filter(q=>q.clamped).length};
 };
 let visualStage=a.state,u=progress;
 if(a.state==='retract'){
  // Reverse the authored path; the core owns requeue/abort timing.
  const t=1-progress;
  if(t>=.5){visualStage='crest';u=(t-.5)*2;}
  else{visualStage='climb';u=t*2;}
 }
 return {runId:snapshot.runId,actorId,anchor:a.anchor,state:a.state,progress,visualStage,yaw,scale,...poseAt(visualStage,u)};
}
