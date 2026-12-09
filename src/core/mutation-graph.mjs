// Canonical mutation graph: pure, immutable, and independent of rendering.
const recipe=(id,inputs,result,name,gate)=>Object.freeze({recipe:id,inputs:Object.freeze(inputs),result,name,experimental:gate!=='standard',gate});
export const FUSION_CATALOG=Object.freeze([
 recipe('shock-bubbles',['bubble','wiring'],'shock','Shock Bubbles','standard'),
 recipe('slobber-slapper',['spit','slappy'],'slobber','Slobber Slapper','slobber'),
 recipe('neural-venom',['spit','wiring'],'neural','Neural Venom','neural'),
 recipe('kinetic-slam',['slappy','speed'],'kinetic','Kinetic Slam','passive'),
 recipe('living-fortress',['bubble','health'],'fortress','Living Fortress','passive')
]);
export const WEAPONS=Object.freeze(['spit','slappy','bubble','wiring','shock','slobber','neural','kinetic','fortress']);
export const PASSIVES=Object.freeze(['speed','health']);
export const MAX_ACTIVE_WEAPONS=4;
const rank=(r,id)=>r[id]??0;
export function recipeEnabled(recipe,slobber=false,neural=false,passive=false){return recipe.gate==='standard'||recipe.gate==='slobber'&&slobber===true||recipe.gate==='neural'&&neural===true||recipe.gate==='passive'&&passive===true;}
export function activeWeaponSlots(r){return WEAPONS.filter(id=>rank(r,id)>0).length;}
export function weaponAvailable(r,id){return (WEAPONS.includes(id)||PASSIVES.includes(id))&&!FUSION_CATALOG.some(q=>rank(r,q.result)>0&&q.inputs.includes(id));}
export function validFusionBuild(r){
 if(!r||!['spit','slappy','bubble','wiring','shock'].every(id=>Number.isInteger(r[id]))||!WEAPONS.every(id=>Number.isInteger(rank(r,id))&&rank(r,id)>=0&&rank(r,id)<=5)||!PASSIVES.every(id=>Number.isInteger(rank(r,id))&&rank(r,id)>=0&&rank(r,id)<=3)||activeWeaponSlots(r)>MAX_ACTIVE_WEAPONS)return false;
 const consumed=new Set();
 for(const q of FUSION_CATALOG){
  if(rank(r,q.result)===0)continue;
  for(const id of q.inputs){if(rank(r,id)>0||consumed.has(id))return false;consumed.add(id);}
 }
 return true;
}
export function transferFusionRank(a,b){
 if(![a,b].every(n=>Number.isInteger(n)&&n>=3&&n<=5))return null;
 return Math.min(3,1+Math.min(a,b)-3+Math.floor(Math.abs(a-b)/2));
}
export function resolveFusion(r,a,b,slobber=false,neural=false,passive=false){
 const q=FUSION_CATALOG.find(q=>recipeEnabled(q,slobber,neural,passive)&&((q.inputs[0]===a&&q.inputs[1]===b)||(q.inputs[1]===a&&q.inputs[0]===b)));
 if(!q||!validFusionBuild(r)||rank(r,q.result)!==0)return null;
 const [first,second]=q.inputs,resultRank=transferFusionRank(r[first],r[second]);
 if(resultRank===null||!weaponAvailable(r,first)||!weaponAvailable(r,second))return null;
 const next={...r,[first]:0,[second]:0,[q.result]:resultRank};
 // Progression class fields are enumerable; explicitly preserve rank fields for accessor-based callers.
 for(const id of WEAPONS)if(id!==first&&id!==second&&id!==q.result)next[id]=rank(r,id);
 if(!validFusionBuild(next))return null;
 const slotsBefore=activeWeaponSlots(r);
 return Object.freeze({recipe:q.recipe,inputs:Object.freeze(q.inputs.map(id=>Object.freeze({id,rank:r[id]}))),result:Object.freeze({id:q.result,rank:resultRank}),slotsBefore,slotsAfter:activeWeaponSlots(next)});
}
export function sameFusion(a,b){
 return a.recipe===b.recipe&&a.inputs.length===b.inputs.length&&a.inputs.every((input,i)=>input.id===b.inputs[i]?.id&&input.rank===b.inputs[i]?.rank)&&a.result.id===b.result.id&&a.result.rank===b.result.rank&&a.slotsBefore===b.slotsBefore&&a.slotsAfter===b.slotsAfter;
}
