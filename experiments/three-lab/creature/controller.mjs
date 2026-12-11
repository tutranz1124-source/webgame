// Render-only player creature controller. Main renderer owns scene and GPU resources.
import { creatureMorphology, morphologyDelta, MORPH_KEYS } from './morphology.mjs';
import { createBodySurface, blendBodySurfaces, bodyVisual } from './asymmetry.mjs';
import { createSocketSampler } from './sockets.mjs';
import { createNeck, poseNeck, growthProgress, neckEndpoint } from './growth.mjs';
import { organicMaterialSpec } from './materials.mjs';
import { resolveCreatureClearance, adjustExternalTip } from './clearance.mjs';

const clamp=n=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
const same=(a,b)=>!!a&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const RANK_KEYS=MORPH_KEYS;
const vec3=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
const SPRING_IDS=Object.freeze(['acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn']);
const NEUTRAL_SPRING=Object.freeze([1,1,1]);
// B owns spring sampling. C accepts only bounded, volume-preserving cosmetic
// scales for installed direct organs. Invalid or missing input is neutral.
export function acceptedOrganScale(id,motion,reduced=false){
 if(reduced||!SPRING_IDS.includes(id)||!motion||typeof motion!=='object'||!Object.hasOwn(motion,id))return NEUTRAL_SPRING;
 const row=motion[id],s=row?.scale;
 if(!Number.isFinite(row?.strain)||row.strain<0||row.strain>1||!vec3(s)||s.some(v=>v<.9||v>1.12)||Math.abs(s[0]*s[1]*s[2]-1)>1e-8||(row.strain===0&&s.some(v=>v!==1)))return NEUTRAL_SPRING;
 return s;
}
// Accept only the exact B-owned, rank-matched volume-preserving envelope.
export function acceptedHornGrowth(rank,cue,{reduced=false,quiet=false}={}){
 if(reduced||quiet||!Number.isInteger(rank)||rank<1||rank>5||cue?.rank!==rank||
    !Number.isFinite(cue.surface)||cue.surface<0||cue.surface>1||!vec3(cue.scale))return NEUTRAL_SPRING;
 const x=1-.018*cue.surface,y=1+.04*cue.surface,expected=[x,y,1/(x*y)];
 if(cue.scale.some((v,i)=>Math.abs(v-expected[i])>1e-8)||cue.surface===0)return NEUTRAL_SPRING;
 return expected;
}
function freezeTree(o) {
  if(o&&typeof o==='object'&&!Object.isFrozen(o)){
    for(const v of Object.values(o))freezeTree(v);
    Object.freeze(o);
  }
  return o;
}
function cuesFor(organ,w,fused) {
  if(organ.id==='bioelectricHorn')return [0,clamp(w.bioelectricHornRelease)];
  if(organ.id==='toxicGlands')return [0,clamp(w.toxicGlandsRelease)];
  if(organ.id==='parasiteSeeds')return [0,clamp(w.parasiteSeedsRelease)];
  if(organ.id==='acidTrail')return [0,clamp(w.acidTrailRelease)];
  if(organ.id==='neural-gland')return [clamp(fused.spitCharge),clamp(fused.spitRelease)];
  if(organ.id==='kinetic-arm')return [clamp(fused.slapCharge),clamp(fused.slapReach)];
  if(organ.id==='fortress-gut')return [clamp(fused.fortressCharge),clamp(fused.fortressRelease)];
  if(organ.id==='slobber-gland')return [clamp(w.slapCharge),clamp(w.slapReach)];
  switch(organ.neck){
    case 'gland': return [clamp(w.spitCharge),clamp(w.spitRelease)];
    case 'gut': return [clamp(w.bubbleCharge),clamp(w.bubbleRelease)];
    case 'antenna': return [clamp(w.electricCharge),clamp(w.electricRelease)];
    case 'arm': return [clamp(w.slapCharge),clamp(w.slapReach)];
  }
  throw new RangeError('Unknown organ neck');
}

// Convert Branch 2 body-local endpoints into a socket-style frame.
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a,f=[0,1,0])=>{const d=Math.hypot(...a);return d>1e-8?a.map(v=>v/d):f.slice();};
const smooth=v=>{const u=clamp(v);return u*u*(3-2*u);};
const mix=(a,b,k)=>k===0?a.slice():k===1?b.slice():a.map((v,i)=>v+(b[i]-v)*k);
const toBody=(frame,p)=>frame.position.map((v,i)=>v+frame.x[i]*p[0]+frame.y[i]*p[1]+frame.z[i]*p[2]);
function externalFrame(start,end){
 const d=end.map((v,i)=>v-start[i]),length=Math.hypot(...d),y=norm(d);
 const ref=Math.abs(y[0])<.9?[1,0,0]:[0,0,1],z=norm(cross(ref,y)),x=norm(cross(y,z));
 return {frame:{position:start.slice(),surfacePosition:start.slice(),x,y,z},length};
}
// sync() before torso geometry/scale updates; pose() after final posed core scale.
// No internal clock or simulation writes. Reset on a new simulation/run.
// Returned neck buffers are borrowed, mutable storage; consume before next pose.
export function createCreatureController({growthDuration=.65,bodyDuration=0,heroDetail=false,heroForm='classic',heroTorsoStudy='baseline'}={}) {
  if(!Number.isFinite(growthDuration)||growthDuration<0)throw new RangeError('Invalid growth duration');
  if(!Number.isFinite(bodyDuration)||bodyDuration<0)throw new RangeError('Invalid body duration');
  let current=null,surface=null,time=-Infinity,bodyTrack=null;
  const nodes=new Map(),samplers=new Map(),frames=new Map(),migrations=new Map(),shapeTransitions=new Map();
  let lastVisual=new Map();
  let lastScale=null,lastCenter=null,lastClearance=null;
  const invalidate=()=>{samplers.clear();frames.clear();lastScale=lastCenter=lastClearance=null;};
  function advanceSurface(elapsed,reduced){
    if(!bodyTrack)return;
    const k=growthProgress(elapsed,bodyTrack.born,bodyDuration,reduced);
    if(k===bodyTrack.last)return;
    const next=blendBodySurfaces(bodyTrack.from,bodyTrack.to,k);bodyTrack.last=k;
    if(next!==surface){surface=next;invalidate();}
    if(k>=1)bodyTrack=null;
  }
  const synced=delta=>({plan:current,surface,delta,bodyVisual:bodyVisual(current,surface)});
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
      advanceSurface(elapsed,reduced);return synced(null);
    }
    const next=freezeTree(creatureMorphology(progression));
    const nextSurface=createBodySurface(next.ranks,{heroDetail,heroForm,heroTorsoStudy});
    advanceSurface(elapsed,reduced);
    const initial=current===null;
    const delta=morphologyDelta(current||creatureMorphology({}),next);
    // Capture the last actually posed source organ before its ID is retired.
    // Snapshot-only callers without presentation data keep the old growth path.
    const carry=(from,to)=>{const a=lastVisual.get(from);if(a)migrations.set(to,a);};
    if(current&&!current.ranks.slobber&&next.ranks.slobber&&current.ranks.spit)carry('spit','slobber-gland');
    if(current&&!current.ranks.acid&&next.ranks.acid&&current.ranks.bubble)carry('bubble','acid-gut');
    if(current&&!current.ranks.shock&&next.ranks.shock){
      if(current.ranks.bubble)carry('bubble','shock-gut');
      if(current.ranks.wiring){carry('wiring-left','shock-left');carry('wiring-right','shock-right');}
    }
    // Shape-only transitions use the accepted rank change clock; they never
    // replace the attachment/IK transform or allocate renderer resources here.
    for(const organ of next.organs){
      const source=current?.organs.find(o=>o.id===organ.id||(organ.id==='slobber-arm'&&o.id==='slappy'));
      if(source&&source.shape!==organ.shape)shapeTransitions.set(organ.id,{from:source.shape,born:elapsed});
    }
    for(const id of delta.removed){nodes.delete(id);migrations.delete(id);shapeTransitions.delete(id);}
    for(const organ of next.organs){
      if(!nodes.has(organ.id))nodes.set(organ.id,{neck:createNeck(),born:elapsed,complete:initial||reduced||growthDuration===0,last:null});
    }
    if(reduced)for(const node of nodes.values())node.complete=true;
    if(!initial&&!reduced&&bodyDuration>0&&surface.key!==nextSurface.key){bodyTrack={from:surface,to:nextSurface,born:elapsed,last:0};}
    else{surface=nextSurface;bodyTrack=null;}
    current=next;time=elapsed;invalidate();
    return synced(delta);
  }
  function pose({elapsed,coreScale,center=[0,24,0],weapon={},organMotion,localGrowth,quiet=false,fusionResponse,hit=0,reduced=false,protectedBounds,shockProgress,attachment,fusion,acidMorph}){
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
    if(current.ranks.slobber){const a=attachment?.tethers?.gland;if(!a||!vec3(a.points?.[0])||!vec3(attachment.glandPosition)||!vec3(attachment.glandScale)||attachment.glandScale.some(v=>v<=0))throw new RangeError('Slobber requires accepted presentation attachment');}
    if(fusion?.fused&&(!vec3(fusion.center)||!Array.isArray(fusion.tips)||fusion.tips.length!==2||fusion.tips.some(v=>!v||!vec3(v.start)||!vec3(v.end))))throw new RangeError('Invalid fusion attachment');
    let geometryChanged=!same(lastScale,coreScale)||!same(lastCenter,center);
    if(geometryChanged){frames.clear();lastScale=coreScale.slice();lastCenter=center.slice();}
    const custom=protectedBounds!==undefined&&protectedBounds!==null;
    const face=protectedBounds??(current.organs.length?[['eyeLeft',5],['eyeRight',4],['jaw',7]].map(([id,radius])=>({id,radius,center:frameFor(id,coreScale,center,0).position})):[]);
    const organs=[];let gutCenter=null;
    for(const organ of current.organs){
      const node=nodes.get(organ.id);
      const [charge,release]=reduced?[0,0]:cuesFor(organ,weapon,fusionResponse?.cues??{});
      // B6 pulse is a distinct accepted cosmetic receipt, not shield break.
      // Keep the existing vertical break response and add only bounded lateral swell.
      const fortressPulse=!reduced&&organ.id==='fortress-gut'?clamp(fusionResponse?.cues?.fortressPulse):0;
      const shock=organ.id.startsWith('shock-'),external=shock&&Number.isFinite(shockProgress);
      const old=migrations.get(organ.id),acid=organ.id==='acid-gut'&&Number.isFinite(acidMorph?.progress),morph=old&&(organ.id==='slobber-gland'||(shock&&fusion?.fused)||acid);
      const k=morph?(reduced?1:smooth(organ.id==='slobber-gland'?attachment.progress:acid?acidMorph.progress:fusion.progress)):1;
      const g=organ.id==='slobber-gland'||morph?1:node.complete?1:external?growthProgress(clamp(shockProgress),0,1,reduced):growthProgress(elapsed,node.born,growthDuration,reduced);
      if(g>=1)node.complete=true;
      const flex=release-charge*.45,size=organ.neckSize;
      const pulse=1+charge*.12+release*.08;
      const rawScale=organ.id==='slobber-gland'?attachment.glandScale.slice():organ.scale.map((v,i)=>v*Math.sqrt(g)*(i===1?pulse:1+charge*.06+fortressPulse*.10));
      const castScale=acceptedOrganScale(organ.id,organMotion,reduced);
      // Cast deformation wins while active; do not multiply two local pulses.
      // The chosen scale enters existing clearance/cache invalidation.
      const springScale=heroDetail===true&&organ.id==='bioelectricHorn'&&castScale.every(v=>v===1)
       ?acceptedHornGrowth(organ.rank,localGrowth?.bioelectricHorn,{reduced,quiet}):castScale;
      const deformed=springScale===NEUTRAL_SPRING?rawScale:rawScale.map((v,i)=>v*springScale[i]);
      const scale=morph?mix(old.scale,deformed,k):deformed;
      const allowed=organ.id==='slobber-gland'?['hand1']:[];
      let target=null,externalShift=0;
      const attach=(start,end)=>{const a=g>0?adjustExternalTip(end,Math.max(...scale),face,{ignore:allowed}):{position:end,shift:0};externalShift=a.shift;return externalFrame(start,a.position);};
      if(organ.id==='slobber-gland'){
        const start=attachment.tethers.gland.points[0],end=attachment.glandPosition;
        target=attach(morph?mix(old.root,start,k):start,morph?mix(old.end,end,k):end);
      }
      if((organ.id==='shock-gut'||acid)&&morph&&k<1){
        const base=frameFor(organ.socket,coreScale,center),end=toBody(base,neckEndpoint(organ.neck,{growth:g,flex,size}));
        // Keep the current torso socket root; move the distal center continuously.
        target=attach(base.position,mix(old.end,end,k));
      }
      if(fusion?.fused&&gutCenter&&(organ.id==='shock-left'||organ.id==='shock-right')){
        const p=fusion.tips[organ.id==='shock-left'?0:1],f=smooth(fusion.progress),delta=gutCenter.map((v,i)=>(v-fusion.center[i])*f);
        const start=p.start.map((v,i)=>v+delta[i]),end=p.end.map((v,i)=>v+delta[i]);
        target=attach(morph?mix(old.root,start,k):start,morph?mix(old.end,end,k):end);
      }
      const length=target?.length,prev=node.last,dirty=!prev||prev.g!==g||prev.flex!==flex||prev.size!==size||prev.length!==length;
      if(dirty){poseNeck(node.neck,organ.neck,{growth:g,flex,size,straightLength:length});node.last={g,flex,size,length};}
      if(dirty||node.charge!==charge||node.release!==release||node.fortressPulse!==fortressPulse||!same(node.springScale,springScale))geometryChanged=true;
      node.charge=charge;node.release=release;node.fortressPulse=fortressPulse;node.springScale=springScale.slice();
      const frame=target?.frame??frameFor(organ.socket,coreScale,center);
      if(target)geometryChanged=true;
      if(organ.id==='shock-gut')gutCenter=toBody(frame,node.neck.tip);
      if(morph&&k>=1)migrations.delete(organ.id);
      const materialCues={charge:Math.max(charge,release,fortressPulse),hit,reduced};
      const transition=shapeTransitions.get(organ.id),shapeProgress=transition?growthProgress(elapsed,transition.born,.32,reduced):1;
      if(shapeProgress>=1)shapeTransitions.delete(organ.id);
      const shapeMorph=morph&&k<1?{from:old.shape,progress:k}:transition&&shapeProgress<1?{from:transition.from,progress:shapeProgress}:null;
      organs.push({id:organ.id,descriptor:organ,frame,neck:node.neck,neckDirty:dirty,growth:g,visible:g>0,
        // Shoulder is only a connector; existing arm IK owns distal fist.
        anchorMode:organ.neck==='arm'?'existing-arm-ik':'neck-tip',
        allowProtected:allowed,externalShift,scale,shapeMorph,material:organicMaterialSpec('player',organ.material,materialCues),
        collar:organicMaterialSpec('player','skin',{hit,reduced}),materialCues});
    }
    // Default proxies use the same sculpt, but actual posed face/IK bounds can override.
    let clearance;
    if(!custom&&!geometryChanged&&lastClearance)clearance=lastClearance;
    else{
      clearance=freezeTree(resolveCreatureClearance(organs,{protectedBounds:face}));
    }
    // Custom bounds may change in place. Never reuse their results.
    lastClearance=custom?null:clearance;
    lastVisual=new Map();
    for(const o of organs)if(o.visible&&['spit','bubble','wiring-left','wiring-right'].includes(o.id)){
      const l=clearance.layouts.find(x=>x.id===o.id);
      lastVisual.set(o.id,{root:o.frame.position.slice(),end:toBody(o.frame,o.neck.tip),scale:l.coreScale.slice(),shape:o.descriptor.shape});
    }
    time=elapsed;
    return {organs,clearance,skin:organicMaterialSpec('player','skin',{hit,reduced})};
  }
  function reset(){current=null;surface=null;bodyTrack=null;time=-Infinity;nodes.clear();migrations.clear();shapeTransitions.clear();lastVisual.clear();invalidate();}
  return Object.freeze({sync,pose,reset});
}
