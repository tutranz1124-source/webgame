// G14D8: root-local two-leg renderer. Reuses existing leg skin meshes.
// Body-local face, arms and organs are lifted together, not reparented.
// This pilot does not adopt upright arm/face art or change hitboxes.
import {createHumanoidPartGeometry,HUMANOID_PALETTE,HUMANOID_JOINTS} from '../creature/hero-humanoid-study.mjs';
export function humanoidBipedEnabled(params,liveTorso,jointReview){
 return liveTorso===true&&jointReview===true&&params.get('humanoidBiped')==='1';
}
const valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
export function createHumanoidBipedHost({THREE,actor,unit,palette=HUMANOID_PALETTE}){
 const legs=actor.limbRig.legs;
 if(legs.length!==4)throw new RangeError('Expected four legacy player legs');
 const geometry=createHumanoidPartGeometry(unit,'boot');
 let material=null,disposed=false,latest=null;const boots=[];
 try{
  material=new THREE.MeshStandardMaterial({color:palette.shadow,roughness:.63});
  for(let i=0;i<2;i++){const boot=new THREE.Mesh(geometry,material);boot.scale.set(3.9,HUMANOID_JOINTS.footY,6.2);boot.visible=false;actor.root.add(boot);boots.push(boot);}
 }catch(e){for(const boot of boots)actor.root.remove(boot);geometry.dispose();material?.dispose();throw e;}
 return {pose(sample,options,talons=null){
  if(disposed)throw new Error('Biped host disposed');
  if(!sample?.legs||sample.legs.length!==2||sample.legs.some(q=>![q.root,q.joint,q.end].every(valid))||!Number.isFinite(sample.body?.y))throw new RangeError('Invalid solved biped frame');
  const body=actor.body,originalY=body.position.y;
  body.position.y=sample.body.y;body.rotation.set(sample.body.pitch,0,sample.body.roll);body.scale.set(...sample.body.scale);body.updateMatrix();
  const anchors=sample.legs.map((q,i)=>{
   const row=[q.root,q.joint,q.end];legs[i].update(row,{...options,stretch:q.stretch});
   // The ankle is already elevated by 2.4. Do not add a second vertical offset.
   boots[i].position.set(q.end[0],q.end[1],q.end[2]+1.4);const art=talons?.footArt(q.end,boots[i].scale.y);boots[i].geometry=art?.clear?art.geometry:geometry;boots[i].material=art?.clear?art.material:material;boots[i].visible=true;return row;
  });
  for(let i=2;i<legs.length;i++)legs[i].mesh.visible=false;
  latest={time:sample.time,paused:sample.paused,bodyLift:body.position.y-originalY,bodyY:body.position.y,
   visibleLegs:legs.filter(l=>l.mesh.visible).length,visibleBoots:boots.filter(b=>b.visible).length,
   ankles:sample.legs.map(q=>q.end.slice()),bootCenters:boots.map(b=>b.position.toArray()),
   floorBottoms:boots.map(b=>b.position.y+(b.geometry.boundingBox?.min.y??-1)*b.scale.y),...(talons?{footModes:boots.map(b=>b.geometry===geometry?'boot':'talon')}:{}),clampedLegs:sample.legs.filter(q=>q.clamped).length};
  return anchors;
 },footMeshes(){return boots.slice();},snapshot(){return latest;},reset(){latest=null;for(const b of boots){b.visible=false;b.geometry=geometry;b.material=material;}},
 dispose(){if(disposed)return;disposed=true;for(const b of boots)actor.root.remove(b);geometry.dispose();material.dispose();latest=null;}};
}
