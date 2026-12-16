// G18 presentation boundary: consumes frozen G17 snapshots and complete event batches.
// No gameplay import, simulation step, damage, collision, timers or renderer dependency.
const finitePoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const point=p=>{if(!finitePoint(p))throw new TypeError('Invalid authoritative point');return Object.freeze({x:p.x,y:p.y});};
const unit=p=>{const n=Math.hypot(p.x,p.y);return n>1e-9?point({x:p.x/n,y:p.y/n}):null;};
const clamp01=x=>Math.max(0,Math.min(1,x));
const clone=value=>structuredClone(value);
const freezeDeep=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const v of Object.values(value))freezeDeep(v);Object.freeze(value);}return value;};
// Reuse only detached frozen plain-data values from the preceding frame.
// No global cache or source-object identity assumption: snapshot() recreates anchors and windows.
function sameData(a,b){
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 const arrays=Array.isArray(a);
 if(arrays!==Array.isArray(b))return false;
 if(arrays&&a.length!==b.length)return false;
 if(!arrays&&(Object.getPrototypeOf(a)!==Object.prototype||Object.getPrototypeOf(b)!==Object.prototype))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameData(a[k],b[k]));
}
const retained=(previous,value)=>previous&&Object.isFrozen(previous)&&sameData(previous,value)?previous:clone(value);
function attackFrame(a,tick,previous){
 if(!a)return null;
 const w=a.windows.find(w=>w.windowId===a.windowId);
 if(!w||w.tick!==a.contactTick||a.endTick<=a.startTick||tick<a.startTick)throw new RangeError('Invalid authoritative attack window');
 const phaseElapsedTicks=Math.max(0,tick-a.phaseStartTick);
 const phaseProgress=a.phase==='contact'?1:a.phase==='windup'?clamp01(phaseElapsedTicks/Math.max(1,a.contactTick-a.phaseStartTick)):a.phase==='recovery'?clamp01(phaseElapsedTicks/Math.max(1,a.endTick-a.phaseStartTick)):null;
 return freezeDeep({id:a.id,definitionId:a.definitionId,targetId:a.targetId,heading:point(a.heading),hand:a.hand,
  phase:a.phase,windowId:a.windowId,startTick:a.startTick,contactTick:a.contactTick,endTick:a.endTick,phaseStartTick:a.phaseStartTick,phaseElapsedTicks,phaseProgress,
  attackProgress:clamp01((tick-a.startTick)/(a.endTick-a.startTick)),windows:retained(previous?.windows,a.windows),
  modifiers:{doubleStrike:a.doubleStrike,element:a.element,resonant:a.resonant,counterLeadTicks:a.counterLeadTicks,counterOriginEventId:a.counterOriginEventId,weaponSkills:retained(previous?.modifiers.weaponSkills,a.weaponSkills??null),reach:a.g16Reach??null,fury:a.g16Fury===true}});
}
function actorFrame(actor,tick,previous,stopped){
 const velocity=point(stopped?{x:0,y:0}:actor.motion?.velocity??{x:0,y:0});
 const attack=attackFrame(actor.attack,tick,previous?.attack);
 // Facing is a presentation suggestion, not a new gameplay state. Attack heading wins.
 const facing=attack?unit(attack.heading):unit(velocity);
 return freezeDeep({id:actor.id,position:point(actor.position),velocity,facing:facing??previous?.facing??null,
  speed:Math.hypot(velocity.x,velocity.y),hp:actor.hp,maxHp:actor.maxHp,attack,
  state:actor.state??'active',species:actor.species??null,stageTick:actor.stageTick??null,stageDuration:actor.stageDuration??null,
  guarding:actor.guarding===true,warding:actor.warding===true,staggerUntil:actor.staggerUntil??null});
}
export function createReforgedPresentation(snapshot){
 if(snapshot?.g16?.profile!=='g17OpenCrossing'||(snapshot.tick!==0&&!(snapshot.checkpointRestored===true&&snapshot.idle?.endless===true&&Number.isSafeInteger(snapshot.tick)&&snapshot.tick>0)))throw new RangeError('G18 requires a fresh G17 Open Crossing run');
 return advance(null,snapshot,[]);
}
// Each call must receive the complete batch from exactly one simulation step, not a filtered
// contact list. For pause/unpause or repeated rendering, use the same snapshot tick and [].
export function advanceReforgedPresentation(previous,snapshot,events){
 if(!previous)throw new TypeError('Initialize presentation from tick zero');
 return advance(previous,snapshot,events);
}
function advance(previous,snapshot,events){
 if(snapshot?.g16?.profile!=='g17OpenCrossing'||!Number.isSafeInteger(snapshot.tick)||snapshot.tick<0||!Array.isArray(events))throw new TypeError('Invalid G17 snapshot or event batch');
 if(previous&&(snapshot.runId!==previous.runId||snapshot.weaponId!==previous.weaponId||snapshot.tick<previous.tick||snapshot.tick>previous.tick+1))throw new RangeError('Run/tick discontinuity; reset on restart');
 if(previous&&snapshot.tick===previous.tick&&events.length)throw new RangeError('Repeated tick cannot deliver new receipts');
 let cursor=previous?.cursor??0;
 for(const e of events){
  if(e.runId!==snapshot.runId||e.tick!==snapshot.tick||e.eventId!==cursor+1)throw new RangeError('Incomplete, duplicate or foreign authoritative event batch');
  cursor=e.eventId;
 }
 const stopped=snapshot.paused||snapshot.status!=='running';
 const oldActors=new Map(previous?.actors.map(a=>[a.id,a])??[]);
 const hero=actorFrame(snapshot.player,snapshot.tick,previous?.hero,stopped);
 const actors=snapshot.creatures.map(a=>actorFrame(a,snapshot.tick,oldActors.get(a.id),stopped));
 // Preserve exact receipt source/target anchors, including off-axis secondary hits.
 // A miss is still a receipt but is not a positive impact. No inferred mesh collision.
 const detached=freezeDeep(clone(events));
 const receipts=[],interruptions=[],terminal=[];
 for(const e of detached){
  if(e.kind==='contact')receipts.push(freezeDeep({...e,positiveImpact:e.hpDamage>0&&(e.result==='hit'||e.result==='fatal')}));
  else if(e.kind==='attackInterrupted')interruptions.push(e);
  else if(e.kind==='defeat'||e.kind==='victory')terminal.push(e);
 }
 return freezeDeep({version:1,runId:snapshot.runId,tick:snapshot.tick,cursor,weaponId:snapshot.weaponId,paused:snapshot.paused,status:snapshot.status,
  bounds:retained(previous?.bounds,snapshot.bounds),anchors:retained(previous?.anchors,snapshot.g16.anchors),hero,actors,receipts,
  interruptions,terminal,events:detached});
}
