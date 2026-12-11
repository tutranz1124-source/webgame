import {tagMutationArtPart} from './mutation-art-identity.mjs';
import {surfaceFrame} from './appendage-art.mjs';
import {anatomyProfile} from '../anatomy.mjs';
const nominalCore=anatomyProfile('player').core.slice();
// Passive details remain cosmetic. Body-local dorsal details and root-local
// leg bands are attached to actual posed geometry, never gameplay hitboxes.
const unit=v=>{const n=Math.hypot(...v);return n>1e-8?v.map(x=>x/n):[0,1,0];};
export function passiveLayout(body,surface,scale,center,legs=[],specializations={}){
 const out=[];
 const add=(id,shape,material,d,dimensions)=>{
  const frame=surfaceFrame(surface.sculpt,d,scale,center),p=frame.root,axis=frame.normal;
  out.push({id,shape,material,parent:'body',position:p,axis,scale:dimensions});
 };
 for(let i=0;i<body.skinPlates;i++)add('plate-'+i,'plate','plate',[(i-1)*.40,.36+i*.13,-1],[3.7,1.3,3]);
 for(let i=0;i<body.nerveRidges;i++)add('nerve-'+i,'ridge','gland',[(i-1)*.38,-.38,-1],[1.5,.8,3.7]);
 // Installed tissue, never an inferred active shield or heal.
 const thick=specializations.membrane==='thick-membrane',quick=specializations.membrane==='quick-membrane';
 for(let i=0;i<(body.membraneLayers??0);i++)add('membrane-'+i,'plate','bubble',[-.78+.12*i,-.20+(quick?.36:.27)*i,-.65],thick?[4.8,1.35,3.7]:quick?[3.5,.48,3.6]:[4.1,.75,3.2]);
 const deep=specializations.regeneration==='deep-recovery',fast=specializations.regeneration==='fast-recovery';
 for(let i=0;i<(body.regenNodes??0);i++)add('regen-'+i,'node','gland',[.74,-.42+(fast?.40:deep?.18:.23)*i,-.60],deep?[2.4,1.9,2.4]:fast?[1.3,.9,1.3]:[1.8,1.3,1.8]);
 // A7.7 installed tissue only: short paired ventrolateral ridges rather
 // than another melee organ, orbit blade, dorsal Bone spike or bleed marker.
 // Keep positions of earlier pairs on upgrade; use existing posed surface.
 const serrated=Number.isInteger(body.serratedRidges)&&body.serratedRidges>=1&&body.serratedRidges<=3?body.serratedRidges:0;
 const serrationDirections=[[.96,-.46,.36],[1,-.43,-.04],[.92,-.42,-.44]];
 for(let i=0;i<serrated;i++)for(const side of [-1,1]){
  const d=serrationDirections[i];
  add('serrated-'+i+'-'+(side<0?'left':'right'),'spur','ivory',[d[0]*side,d[1],d[2]],[.72,1.45+.18*i,.95]);
 }
 // A7.8 installed tissue only. Learning and mitigation are core state;
 // these permanent ventral panels never depict an active shield or pulse.
 const adaptive=Number.isInteger(body.adaptivePanels)&&body.adaptivePanels>=1&&body.adaptivePanels<=3?body.adaptivePanels:0;
 const panelDirections=[[.26,-.66,.82],[.48,-.79,.42],[.36,-.93,.08]];
 // Taper successive ventral rows; compact torso poses reduce footprints
 // without moving roots or changing earlier rows on a passive rank upgrade.
 const panelSizes=[[2.1,.95,2.35],[1.85,.85,2.05],[1.55,.75,1.75]];
 const compact=Math.min(1,...scale.map((v,i)=>v/nominalCore[i]));
 for(let i=0;i<adaptive;i++)for(const side of [-1,1]){
  const d=panelDirections[i];
  add('adaptive-'+i+'-'+(side<0?'left':'right'),'plate','adaptive',[d[0]*side,d[1],d[2]],panelSizes[i].map(v=>v*compact));
 }
 for(let i=0;i<legs.length;i++){
  const [hip,knee,foot]=legs[i];if(!hip||!knee||!foot)continue;
  for(let j=0;j<body.legBands;j++){
   const a=j===0?hip:knee,b=j===0?knee:foot,t=j===0?.58:j===1?.23:.62;
   out.push({id:'band-'+i+'-'+j,shape:'band',material:'plate',parent:'root',
    position:a.map((v,k)=>v+(b[k]-v)*t),axis:unit(b.map((v,k)=>v-a[k])),
    scale:[j===0?2.65:2.05,.75,j===0?2.65:2.05]});
  }
 }
 return out;
}
export function createPassiveRig({THREE,actor,geometryBank,bank}){
 const nodes=new Map(),axis=new THREE.Vector3(0,1,0),normal=new THREE.Vector3();
 const parentFor=d=>d.parent==='root'?actor.root:actor.body;
 function remove(id){const n=nodes.get(id);n.parent.remove(n.mesh);nodes.delete(id);}
 return {update(layout,cues){
  const wanted=new Set(layout.map(d=>d.id));
  for(const id of nodes.keys())if(!wanted.has(id))remove(id);
  for(const d of layout){
   let n=nodes.get(d.id);
   if(!n){const parent=parentFor(d),mesh=new THREE.Mesh(geometryBank.get(d.shape),bank.get('player',d.material,cues));tagMutationArtPart(mesh,'passive',d.id,'surface');parent.add(mesh);n={parent,mesh};nodes.set(d.id,n);}
   const m=n.mesh;m.position.set(...d.position);m.scale.set(...d.scale);
   m.quaternion.setFromUnitVectors(axis,normal.set(...d.axis));
   m.material=bank.get('player',d.material,cues);
  }
 },reset(){for(const id of nodes.keys())remove(id);},get size(){return nodes.size;}};
}
