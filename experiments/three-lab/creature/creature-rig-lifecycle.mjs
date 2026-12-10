import {runCreatureCleanup} from './renderer-contract.mjs';
// G03.B7 — creature-owned geometry lifetime, independent of renderer pool.
// Construct before pool snapshot. reset on reuse; dispose ONLY on permanent discard.
export function createCreatureLimbRig(actor,makeLimb){
 if(!actor||!Array.isArray(actor.legs)||!Array.isArray(actor.arms)||typeof makeLimb!=='function')throw new TypeError('Invalid creature limb rig');
 const legs=[],arms=[];
 let disposed=false;
 try{
  for(let i=0;i<actor.legs.length;i++)legs.push(makeLimb(actor.root,3,'leg',i));
  for(let i=0;i<actor.arms.length;i++)arms.push(makeLimb(actor.body,4,'arm',i));
 }catch(error){
  try{runCreatureCleanup([...legs,...arms].map(limb=>()=>limb.dispose()),'Limb construction rollback failed');}
  catch(cleanup){throw new AggregateError([error,cleanup],'Limb construction and cleanup failed');}
  throw error;
 }
 const all=[...legs,...arms];
 // Legacy meshes are retained as fallback, but never rendered alongside organic skin.
 const hideLegacy=()=>{
  for(const leg of actor.legs)for(const rod of leg)rod.visible=false;
  for(const arm of actor.arms)for(let i=0;i<3;i++)arm[i].visible=false;
 };
 const reset=()=>{
  if(disposed)return false;
  runCreatureCleanup([hideLegacy,...all.map(limb=>()=>{if(typeof limb.reset==='function')limb.reset();else limb.mesh.visible=false;}),()=>{actor.gait=null;actor.feet=null;}],'Limb reset failed');
  return true;
 };
 try{reset();}catch(error){try{runCreatureCleanup(all.map(limb=>()=>limb.dispose()),'Limb initial reset rollback failed');}catch(cleanup){throw new AggregateError([error,cleanup],'Limb initial reset and cleanup failed');}throw error;}
 return {legs,arms,reset,dispose(){
  if(disposed)return false;
  disposed=true;
  runCreatureCleanup(all.map(limb=>()=>limb.dispose()),'Limb disposal failed');
  return true;
 },get disposed(){return disposed;}};
}
