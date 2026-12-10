// G11B3: additive enemy accents from accepted attack identity only.
// These are actor-local transforms, not warnings, projectiles or hit authority.
const finite=Number.isFinite;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const unit=v=>clamp(v,0,1);
const shapes=Object.freeze({
 charger:Object.freeze({kind:'biter',wind:[-.45,-.045,0,.025,-.04,.015,1,-.5,-1],release:[-.2,.045,0,-.025,-.025,.05,-.5,-.75,1.5]}),
 shooter:Object.freeze({kind:'intern',wind:[.25,-.04,0,-.025,.035,-.01,-.7,1,.5],release:[-.4,-.065,0,.035,-.045,.01,1,.75,-1.5]}),
 elite:Object.freeze({kind:'reject',wind:[-.5,-.035,0,.035,-.05,.015,1,1,-.5],release:[-.65,.045,0,.04,-.065,.025,.6,-1,1]}),
 toxic:Object.freeze({kind:'toxic',wind:[-.25,-.025,0,.03,.025,.03,.5,.75,0],release:[.25,.045,0,.045,-.045,.045,.75,-.5,0]}),
 exploder:Object.freeze({kind:'exploder',wind:[-.7,-.055,0,.10,.055,.10,1.5,1.5,0]}),
 controller:Object.freeze({kind:'enemy',wind:[.35,-.04,0,-.025,.055,-.02,-1,1.5,.5],active:[.18,-.025,0,-.015,.035,-.015,-.5,1,.25]})
});
export function applyEnemyChoreography(base,{kind,act={},time,reduced=false}={}){
 const s=act.attackSnapshot;
 if(reduced||act.emerging||!s||!Object.hasOwn(shapes,s.kind)||!finite(time)||!Number.isSafeInteger(s.id)||s.id<0||!Number.isSafeInteger(s.actorId)||s.actorId<0||!finite(s.startedAt)||s.startedAt<0||s.startedAt>time||!finite(s.progress)||s.progress<0||s.progress>1)return base;
 const spec=shapes[s.kind];
 if(kind!==spec.kind&&!(s.kind==='exploder'&&kind==='enemy'))return base;
 let v,weight;
 const u=unit(s.progress);
 if(s.phase==='anticipation'&&act.phase==='windup'&&s.releasedAt===undefined){
  v=spec.wind;weight=u*u*(3-2*u);
 }else if(s.kind==='controller'&&s.phase==='active'&&act.phase==='control-active'){
  // Sustained zone posture, not a second cast or a damage tick.
  v=spec.active;weight=1;
 }else if((s.kind==='charger'&&s.phase==='active'&&act.phase==='charge'||s.phase==='recovery'&&act.phase==='recovery')&&finite(s.releasedAt)&&s.releasedAt>=s.startedAt&&s.releasedAt<=time){
  if(s.kind==='shooter'&&(!Number.isSafeInteger(s.projectileId)||s.projectileId<0))return base;
  v=spec.release;weight=(1-u)**2;
 }
 if(!v||!weight)return base;
 const [y,pitch,roll,x,sy,z,spread,lift,forward]=v.map(n=>n*weight);
 return {...base,bodyY:clamp(base.bodyY+y,-6,4),pitch:clamp(base.pitch+pitch,-.48,.48),roll:clamp(base.roll+roll,-.20,.20),
  core:base.core.map((n,i)=>clamp(n*(1+[x,sy,z][i]),.72,1.42)),
  armSpread:clamp(base.armSpread+spread,-6,10),armLift:clamp(base.armLift+lift,-5,9),armForward:clamp(base.armForward+forward,-6,12)};
}
