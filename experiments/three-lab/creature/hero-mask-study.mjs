// G14C7: compact predatory face, without changing head/neck joints or blink clock.
import {humanoidExtremitiesEnabled} from './hero-extremity-study.mjs';
import {HUMANOID_PALETTE} from './hero-humanoid-study.mjs';
export function humanoidMaskEnabled(options={}){
 return humanoidExtremitiesEnabled(options)&&options.heroHumanoidMask==='predator';
}
const freeze=Object.freeze;
export const HUMANOID_MASK=freeze({
 eyes:freeze([freeze([-3.25,2.5,5.0]),freeze([3.15,2.15,5.15])]),
 jaw:freeze([.12,-3.65,5.8]),lip:freeze([.12,-3.65,5.45]),
 socketScale:freeze([.87,.76,.76]),eyeScale:freeze([.66,.43,.53]),
 jawFactor:freeze([.72,.56,.68]),eyeDepth:.15,
});
const bell=(v,c,w)=>Math.exp(-(((v-c)/w)**2));
export function humanoidMaskPoint(x,y,z){
 const front=Math.max(0,z),back=Math.max(0,-z),w=1-y*y,cheek=bell(y,-.10,.32),brow=bell(y,.34,.19);
 const orbit=bell(Math.abs(x),.42,.22),ridge=bell(x,0,.18);
 return [x*(1-.21*Math.max(0,-y)*w+.10*cheek*w),
 y*(1+.055*back*w),z*(1-.11*back*w-.16*front*orbit*bell(y,.26,.24))+
 front*front*(.105*brow*orbit+.07*cheek*orbit+.085*ridge*bell(y,.03,.38))];
}
export function humanoidMaskPigment(x,y,z){
 const f=Math.max(0,z),orb=bell(Math.abs(x),.42,.24)*bell(y,.27,.24);
 const cheek=bell(Math.abs(x),.48,.27)*bell(y,-.14,.32);
 const crest=bell(x,0,.23)*bell(y,.57,.40);
 return {shadow:Math.min(1,f*f*orb*.88),ventral:Math.min(1,f*f*(.73*cheek+.55*crest)),ridge:Math.min(1,f*f*bell(y,.43,.12)*bell(Math.abs(x),.44,.30)*.62)};
}
export function createHumanoidMaskGeometry(THREE,unit){
 const g=unit.clone();
 try{
  const p=g.attributes.position,colors=new Float32Array(p.count*3);
  const skin=new THREE.Color(HUMANOID_PALETTE.skin),shadow=new THREE.Color(HUMANOID_PALETTE.shadow),ventral=new THREE.Color(HUMANOID_PALETTE.ventral),ridge=new THREE.Color(HUMANOID_PALETTE.armor);
  const color=new THREE.Color();
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=humanoidMaskPigment(x,y,z);
   p.setXYZ(i,...humanoidMaskPoint(x,y,z));color.copy(skin).lerp(ventral,q.ventral).lerp(ridge,q.ridge).lerp(shadow,q.shadow);
   colors.set([color.r,color.g,color.b],i*3);
  }
  p.needsUpdate=true;g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
 }catch(e){g.dispose();throw e;}
}
