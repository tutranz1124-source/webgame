import {previewFixtures,sampleFixture,seekFixture} from './preview-fixtures.mjs';
export const CROWD_COUNTS=Object.freeze([1,12,24,36]);
export function crowdLayout(count){
 if(!CROWD_COUNTS.includes(count))throw new RangeError('Invalid diagnostic actor count');
 const points=[[0,0]];
 for(let ring=1;points.length<count;ring++){
  for(let z=-ring;z<=ring&&points.length<count;z++)for(let x=-ring;x<=ring&&points.length<count;x++){
   if(Math.max(Math.abs(x),Math.abs(z))===ring)points.push([x*92,z*92]);
  }
 }
 return points;
}
// Synthetic diagnostic workload. Not gameplay spawning, culling or production pool.
export function createPreviewCrowd(primary,count,createRig){
 const idle=previewFixtures().filter(f=>['enemy','biter','intern','reject'].includes(f.kind)&&f.mode==='idle');
 const actors=[];let disposed=false;
 const dispose=()=>{if(disposed)return;disposed=true;const errors=[];for(const actor of actors)try{actor.rig.dispose();}catch(e){errors.push(e);}if(errors.length)throw new AggregateError(errors,'Crowd cleanup failed');};
 try{
  for(const [i,[x,z]] of crowdLayout(count).entries()){
   const fixture=i===0?primary:idle[(i-1)%idle.length],rig=createRig(fixture.kind,fixture);
   const actor={rig,fixture,x,z,sample:null};actors.push(actor);rig.root.position.set(x,0,z);
  }
 }catch(e){try{dispose();}catch(cleanup){throw new AggregateError([e,cleanup],'Crowd construction failed');}throw e;}
 const check=()=>{if(disposed)throw Error('Crowd disposed');};
 return {get count(){return actors.length;},get primary(){return actors[0].sample;},
  seek(time,reduced){check();for(const a of actors)a.sample=seekFixture(a.fixture,time,reduced);},
  step(time,reduced){check();for(const a of actors)a.sample=sampleFixture(a.sample,a.fixture,time,reduced);},
  update({reduced=false,accents=true,allowLow=false,projectedPixels=()=>Infinity}={}){
   check();let high=0,low=0;
   for(const a of actors){const detail=a.rig.update(a.sample,{reduced,accents,allowLow,critical:a.fixture.mode!=='idle',projectedPixels:projectedPixels(a.fixture.kind,a.x,a.z)});if(detail==='low')low++;else high++;}
   return {high,low};
  },dispose};
}
