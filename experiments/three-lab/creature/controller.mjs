// Render-only player creature controller. Main renderer owns scene and GPU resources.
import { creatureMorphology, morphologyDelta } from './morphology.mjs';
import { createBodySurface } from './asymmetry.mjs';
import { createSocketSampler } from './sockets.mjs';
import { createNeck, poseNeck, growthProgress } from './growth.mjs';
import { organicMaterialSpec } from './materials.mjs';
import { resolveCreatureClearance } from './clearance.mjs';

const clamp=n=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
const same=(a,b)=>!!a&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const RANK_KEYS=['spit','slappy','bubble','wiring','shock','speed','health','attack'];
const vec3=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
function freezeTree(o) {
  if(o&&typeof o==='object'&&!Object.isFrozen(o)){
    for(const v of Object.values(o))freezeTree(v);
    Object.freeze(o);
  }
  return o;
}
function cuesFor(organ,w) {
  switch(organ.neck){
    case 'gland': return [clamp(w.spitCharge),clamp(w.spitRelease)];
    case 'gut': return [clamp(w.bubbleCharge),clamp(w.bubbleRelease)];
    case 'antenna': return [clamp(w.electricCharge),clamp(w.electricRelease)];
    case 'arm': return [clamp(w.slapCharge),clamp(w.slapReach)];
  }
  throw new RangeError('Unknown organ neck');
}

// sync() before torso geometry/scale updates; pose() after final posed core scale.
// No internal clock or simulation writes. Reset on a new simulation/run.
// Returned neck buffers are borrowed, mutable storage; consume before next pose.
export function createCreatureController({growthDuration=.65}={}) {
  if(!Number.isFinite(growthDuration)||growthDuration<0)throw new RangeError('Invalid growth duration');
  let current=null,surface=null,time=-Infinity;
  const nodes=new Map(),samplers=new Map(),frames=new Map();
  let lastScale=null,lastCenter=null,lastClearance=null;
  const invalidate=()=>{samplers.clear();frames.clear();lastScale=lastCenter=lastClearance=null;};
  function frameFor(name,scale,center,inset=.75){
    if(!samplers.has(name))samplers.set(name,createSocketSampler('player',name,surface.sculpt));
    const key=name+':'+inset;
    if(!frames.has(key))frames.set(key,freezeTree(samplers.get(name)(scale,{center,inset})));
    return frames.get(key);
  }
  function checkTime(t){
    if(!Number.isFinite(t)||t<0||t<time)throw new RangeError('Invalid or reversed simulation time; reset on restart');
  }
  function sync(progression,elapsed,{reduced=false}={}){
    checkTime(elapsed);
    // The current plan is validated and frozen; an exact rank match needs no rebuild.
    if(current&&progression&&typeof progression==='object'&&!Array.isArray(progression)&&RANK_KEYS.every(k=>(progression[k]===undefined?0:progression[k])===current.ranks[k])){
      time=elapsed;
      if(reduced)for(const node of nodes.values())node.complete=true;
      return {plan:current,surface,delta:null};
    }
    const next=freezeTree(creatureMorphology(progression));
    const nextSurface=createBodySurface(next.ranks);
    if(surface&&surface.key===nextSurface.key){
      time=elapsed;
      if(reduced)for(const node of nodes.values())node.complete=true;
      return {plan:current,surface,delta:null};
    }
    const initial=current===null;
    const delta=morphologyDelta(current||creatureMorphology({}),next);
    for(const id of delta.removed)nodes.delete(id);
    for(const organ of next.organs){
      if(!nodes.has(organ.id))nodes.set(organ.id,{neck:createNeck(),born:elapsed,complete:initial||reduced||growthDuration===0,last:null});
    }
    if(reduced)for(const node of nodes.values())node.complete=true;
    current=next;surface=nextSurface;time=elapsed;invalidate();
    return {plan:current,surface,delta};
  }
  function pose({elapsed,coreScale,center=[0,24,0],weapon={},hit=0,reduced=false,protectedBounds,shockProgress}){
    if(!current)throw new Error('Sync progression before posing');
    checkTime(elapsed);
    if(!vec3(coreScale)||coreScale.some(v=>v<=0)||!vec3(center)||!weapon||typeof weapon!=='object')throw new RangeError('Invalid pose input');
    // Validate external bounds before mutating growth/buffers.
    if(protectedBounds!==undefined&&protectedBounds!==null){
      if(!Array.isArray(protectedBounds))throw new RangeError('Invalid protected bounds');
      const ids=new Set();
      for(const b of protectedBounds){
        if(!b||typeof b.id!=='string'||!vec3(b.center)||!Number.isFinite(b.radius)||b.radius<0||ids.has(b.id))throw new RangeError('Invalid protected bound');
        ids.add(b.id);
      }
    }
    let geometryChanged=!same(lastScale,coreScale)||!same(lastCenter,center);
    if(geometryChanged){frames.clear();lastScale=coreScale.slice();lastCenter=center.slice();}
    const organs=[];
    for(const organ of current.organs){
      const node=nodes.get(organ.id);
      const [charge,release]=reduced?[0,0]:cuesFor(organ,weapon);
      const external=organ.id.startsWith('shock-')&&Number.isFinite(shockProgress);
      const g=node.complete?1:external?growthProgress(clamp(shockProgress),0,1,reduced):growthProgress(elapsed,node.born,growthDuration,reduced);
      if(g>=1)node.complete=true;
      const flex=release-charge*.45,size=organ.neckSize;
      const prev=node.last,dirty=!prev||prev.g!==g||prev.flex!==flex||prev.size!==size;
      if(dirty){poseNeck(node.neck,organ.neck,{growth:g,flex,size});node.last={g,flex,size};}
      if(dirty||node.charge!==charge||node.release!==release)geometryChanged=true;
      node.charge=charge;node.release=release;
      const frame=frameFor(organ.socket,coreScale,center);
      const pulse=1+charge*.12+release*.08;
      const scale=organ.scale.map((v,i)=>v*Math.sqrt(g)*(i===1?pulse:1+charge*.06));
      const materialCues={charge:Math.max(charge,release),hit,reduced};
      organs.push({id:organ.id,descriptor:organ,frame,neck:node.neck,neckDirty:dirty,growth:g,visible:g>0,
        // Shoulder is only a connector; existing arm IK owns distal fist.
        anchorMode:organ.neck==='arm'?'existing-arm-ik':'neck-tip',
        scale,material:organicMaterialSpec('player',organ.material,materialCues),
        collar:organicMaterialSpec('player','skin',{hit,reduced}),materialCues});
    }
    // Default proxies use the same sculpt, but actual posed face/IK bounds can override.
    const custom=protectedBounds!==undefined&&protectedBounds!==null;
    let clearance;
    if(!custom&&!geometryChanged&&lastClearance)clearance=lastClearance;
    else{
      const face=protectedBounds??(organs.length?[['eyeLeft',5],['eyeRight',4],['jaw',7]].map(([id,radius])=>({id,radius,center:frameFor(id,coreScale,center,0).position})):[]);
      clearance=freezeTree(resolveCreatureClearance(organs,{protectedBounds:face}));
    }
    // Custom bounds may change in place. Never reuse their results.
    lastClearance=custom?null:clearance;
    time=elapsed;
    return {organs,clearance,skin:organicMaterialSpec('player','skin',{hit,reduced})};
  }
  function reset(){current=null;surface=null;time=-Infinity;nodes.clear();invalidate();}
  return Object.freeze({sync,pose,reset});
}
