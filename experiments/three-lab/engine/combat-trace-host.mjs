// D30: bounded, read-only live presentation trace. Never drains core queues.
export function combatTraceEnabled(params,bridge,profile,fixture=false){return (bridge===true||fixture===true)&&profile===true&&params.get('combatTrace')==='1';}
export function traceTargets(enemies,position,active,limit=6){
 const impacted=new Set(active.filter(e=>e.target>=0).map(e=>e.target));
 return new Set(enemies.filter(e=>e.hp>0).sort((a,b)=>Number(impacted.has(b.id))-Number(impacted.has(a.id))||Math.hypot(a.x-position.x,a.y-position.y)-Math.hypot(b.x-position.x,b.y-position.y)||a.id-b.id).slice(0,limit).map(e=>e.id));
}
export function traceActor(actor,target,hp,events,act=null){
 const v=node=>node.position.toArray();
 return {target,hp,visible:actor.root.visible,kind:actor.visualKind,position:v(actor.root),heading:actor.root.rotation.y,
  body:v(actor.body),rotation:actor.body.rotation.toArray().slice(0,3),coreScale:actor.core.scale.toArray(),
  hands:actor.arms.map(a=>v(a[3])),gait:{moving:!!actor.gait?.moving,phase:actor.gait?.phase??0,lift:actor.gait?.lift??0},
  phase:act?.phase??null,attackId:act?.attackSnapshot?.id??null,warning:!!actor.warning?.root.visible,
  impactIds:events.map(e=>e.id),choreography:actor.contactChoreography??null,focusedLimbs:actor.focusedLimbEvidence??null,velocity:actor.velocityEvidence??null,combatLayer:actor.layerEvidence??null};
}
export function createCombatTrace(){
 let rows=[],last=-Infinity;
 return {due(time,fresh){return Number.isFinite(time)&&time>last&&(fresh.length>0||time-last>=1/30-1e-7);},
  append(row){if(!Number.isFinite(row.time)||row.time<=last)return false;last=row.time;rows.push(row);if(rows.length>90)rows.shift();return true;},
  snapshot(){return rows.slice();},reset(){rows=[];last=-Infinity;}};
}
