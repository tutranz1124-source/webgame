import {creatureVariation} from './creature-details.mjs';
const fixed=new Set(['player','professor','overseer']);
export function geneticVisualProfile(kind,id){
 // No random state, new geometry/material, gameplay stat or persistent identity.
 if(fixed.has(kind))return {eye:[1,1],jaw:1,leg:1,arm:1};
 const v=creatureVariation(kind,id),a=v.tint.map(x=>Math.max(-1,Math.min(1,(x-1)/.06)));
 return {eye:[1+.05*a[0],1+.05*a[1]],jaw:1+.04*a[2],leg:1+.06*a[1],arm:1+.06*a[0]};
}
export function applyGeneticEyes(rig,profile){
 // Scale the eye and its socket together; all actors keep their species eye count.
 for(let i=0;i<rig.eyeRigs.length;i++){
  const k=profile.eye[i%2],r=rig.eyePupils[i].radius;
  const eye=rig.eyeRigs[i];eye.scale.set(k,eye.scale.y*k,k);
  rig.eyeSockets[i].scale.set(r*1.22*k,r*1.18*k,r*.86*k);
 }
}
