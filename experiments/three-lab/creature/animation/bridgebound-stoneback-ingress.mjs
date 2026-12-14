// G15B19: heavy ingress pose intent. C owns actual grips, rig, clearance and IK.
// The visual root is not the reserved landing position or a combat collider.
const int=n=>Number.isSafeInteger(n)&&n>=0;
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const mix=(a,b,u)=>a+(b-a)*u;
export function sampleStonebackIngressPath(stage,u,entry,{reduced=false}={}){
 if(!['climb','crest','land','retract'].includes(stage)||!Number.isFinite(u)||u<0||u>1||
 ![entry?.landing?.x,entry?.landing?.y,entry?.edgeZ].every(Number.isFinite)||
 !['north','south'].includes(entry.side))return null;
 const outward=entry.side==='north'?-1:1,{x,y:z}=entry.landing,edge=entry.edgeZ;
 if((z-edge)*outward>=0)return null;
 const outside=edge+outward*18;
 let visualStage=stage,t=u;
 if(stage==='retract'){
  // Reverse the same path from the fully landed pose; no extra stage or timer.
  const v=1-u;
  if(v>=.8){visualStage='land';t=(v-.8)/.2;}else if(v>=.4){visualStage='crest';t=(v-.4)/.4;}else{visualStage='climb';t=v/.4;}
 }
 let root,brace,pull,leftReach,rightReach,kneeLift,pitch;
 if(visualStage==='climb'){
  const rise=smooth(t),stride=Math.sin(2*Math.PI*t);
  root=[x,mix(-42,-18,rise),outside];
  brace=.65+.35*rise;pull=rise;
  leftReach=.7+.3*rise+.25*Math.max(0,stride)*(1-rise);
  rightReach=.7+.3*rise+.25*Math.max(0,-stride)*(1-rise);
  kneeLift=.5*Math.sin(Math.PI*t)**2;pitch=.22;
 }else if(visualStage==='crest'){
  const lift=smooth(t*2),cross=smooth(t*2-1);
  root=[x,mix(-18,0,lift),mix(outside,z,cross)];
  brace=1-.35*cross;pull=1-cross;
  leftReach=rightReach=1-cross;kneeLift=.6*Math.sin(Math.PI*t)**2;
  pitch=.22*(1-cross);
 }else{
  root=[x,0,z];brace=.65*(1-smooth(t));pull=leftReach=rightReach=kneeLift=pitch=0;
 }
 const gain=reduced?.45:1;
 return {root,yaw:outward<0?0:Math.PI,visualStage,brace:brace*gain,pull:pull*gain,leftReach:leftReach*gain,
 rightReach:rightReach*gain,kneeLift:kneeLift*gain,pitch:pitch*gain};
}
export function sampleBridgeboundStonebackIngress(snapshot,actorId,entry,rules,{reduced=false}={}){
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||snapshot.status!=='running'||
 typeof snapshot.runId!=='string'||!snapshot.runId||!int(snapshot.tick)||!Array.isArray(snapshot.creatures)||!int(actorId)||actorId===0)return null;
 const a=snapshot.creatures.find(c=>c.id===actorId),b=snapshot.bounds;
 if(a?.species!=='stoneback'||!['climb','crest','land','retract'].includes(a.state)||a.targetable!==false||
 a.attack!==null||!Number.isFinite(a.hp)||a.hp<=0||!int(a.anchor)||a.anchor>5||entry?.index!==a.anchor||
 entry.side!==(a.anchor<3?'north':'south')||!int(a.stageTick)||!int(a.stageDuration)||a.stageDuration===0||
 a.stageDuration!==rules?.[a.state]||![b?.minX,b?.maxX,b?.minZ,b?.maxZ].every(Number.isFinite)||
 entry.edgeZ!==(entry.side==='north'?b.minZ:b.maxZ)||entry.landing?.x!==a.position?.x||entry.landing?.y!==a.position?.y||
 a.position.x<b.minX||a.position.x>b.maxX||a.position.y<b.minZ||a.position.y>b.maxZ)return null;
 const age=snapshot.tick-a.stageTick;if(age<0||age>=a.stageDuration)return null;
 const progress=age/a.stageDuration,pose=sampleStonebackIngressPath(a.state,progress,entry,{reduced});
 if(!pose)return null;
 return {runId:snapshot.runId,actorId,tick:snapshot.tick,anchor:a.anchor,state:a.state,progress,
 reservedLanding:[a.position.x,0,a.position.y],...pose};
}
