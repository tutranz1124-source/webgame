// C31: reversible limb-only pilot, preserving existing torso/face/hands.
// D supplies actual solved leg rows (root-local), sampled arm rows (body-local),
// and eligibility; this module never reads the combat clock or grants impacts.
import {createFocusedEnemyLimbVisual} from './focused-enemy-limbs.mjs';
const point=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const chains=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(r=>Array.isArray(r)&&r.length===3&&r.every(point));
const near=(a,b)=>Math.hypot(a[0]-b.x,a[1]-b.y,a[2]-b.z)<=1e-5;
export function createFocusedEnemyLimbAdapter({THREE,actor,material}){
 const {root,body,limbRig}=actor??{};
 if(!root||!body||body.parent!==root||actor.visualKind!=='enemy'||actor.kind==='player'||!material||Array.isArray(material)||material.vertexColors===true||limbRig?.legs?.length!==4||limbRig?.arms?.length!==2||actor.legs?.length!==4||actor.arms?.length!==2)throw RangeError('Unsupported focused limb rig');
 const legs=limbRig.legs.map(l=>l.mesh),arms=limbRig.arms.map(l=>l.mesh),meshes=[...legs,...arms];
 const hands=actor.arms.map(a=>a[3]),rods=[...actor.legs.flat(),...actor.arms.flatMap(a=>a.slice(0,3))];
 if(new Set(meshes).size!==6||meshes.some((m,i)=>!m?.isMesh||m.parent!==(i<4?root:body)||m===actor.shadow||m===actor.core||m===actor.jaw||m===actor.lip||m===actor.mark||hands.includes(m)||rods.includes(m))||hands.some(h=>!h?.isMesh||h.parent!==body))throw RangeError('Invalid focused limb mesh ownership');
 let visual=null,saved=null,disposed=false;
 const v=new THREE.Vector3();
 function prepare(){
  if(saved){for(const [m,visible] of saved)m.visible=visible;saved=null;}
  visual?.reset();
 }
 function apply({enabled=false,batchSafe=false,critical=true,legs:legRows,arms:armRows}={}){
  if(disposed)throw Error('Focused limb adapter disposed');prepare();
  if(enabled!==true||batchSafe!==true||critical!==false||actor.visualKind!=='enemy'||!root.visible||!body.visible)return {mode:'legacy'};
  if(limbRig.disposed||actor.limbRig!==limbRig||limbRig.legs.some((l,i)=>l.mesh!==legs[i])||limbRig.arms.some((l,i)=>l.mesh!==arms[i])||meshes.some((m,i)=>m.parent!==(i<4?root:body)||!m.visible)||hands.some((h,i)=>actor.arms[i][3]!==h||h.parent!==body||!h.visible)||rods.some(m=>m.visible))return {mode:'legacy',reason:'changed-rig'};
  if(!chains(legRows,4)||!chains(armRows,2)||armRows.some((r,i)=>!near(r[2],hands[i].position)))return {mode:'legacy',reason:'anchors'};
  body.updateMatrix();
  if(!body.matrix.elements.every(Number.isFinite)||Math.abs(body.matrix.determinant())<1e-8)return {mode:'legacy',reason:'body-matrix'};
  const anchors={legs:legRows,arms:armRows.map(r=>r.map(p=>v.set(...p).applyMatrix4(body.matrix).toArray()))};
  if(!visual){visual=createFocusedEnemyLimbVisual({THREE,material});root.add(visual.mesh);}
  const result=visual.update(anchors,{enabled:true});
  if(result.mode!=='articulated')return {mode:'legacy',reason:'anchors'};
  saved=meshes.map(m=>[m,m.visible]);for(const [m] of saved)m.visible=false;
  return result;
 }
 return {prepare,apply,reset:prepare,dispose(){if(disposed)return;prepare();disposed=true;visual?.dispose();visual=null;}};
}
