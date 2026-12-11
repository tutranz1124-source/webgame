// D36: optional cosmetic wrist orientation. No IK, timing or collision changes.
import {pistonWristAlignment} from '../creature/hero-render-frame.mjs';
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const same=(a,b)=>vec(a,4)&&vec(b,4)&&a.every((v,i)=>Math.abs(v-b[i])<1e-10);
export function orientedPistonFloorBottom(box,center,scale,matrix,q){
 if(!box||!vec(center,3)||!vec(scale,3)||scale.some(v=>v<=0)||!vec(q,4)||Math.abs(Math.hypot(...q)-1)>1e-6)return null;
 const e=matrix?.elements;if(!e||e.length!==16||!Array.from(e).every(Number.isFinite))return null;
 const axes=['x','y','z'];if(!axes.every(k=>Number.isFinite(box.min?.[k])&&Number.isFinite(box.max?.[k])&&box.min[k]<=box.max[k]))return null;
 const [x,y,z,w]=q;
 const columns=[[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w)],[2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)],[2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]];
 const row=[e[1],e[5],e[9]],dot=v=>v.reduce((n,k,i)=>n+k*row[i],0);
 return dot(center)+e[13]+columns.reduce((sum,v,i)=>{const k=dot(v)*scale[i];return sum+k*(k>=0?box.min[axes[i]]:box.max[axes[i]]);},0);
}
export function createPistonWristHost(hand){
 let saved=null,applied=null;
 const prepare=()=>{if(saved&&same(hand.quaternion.toArray(),applied))hand.quaternion.set(...saved);saved=null;applied=null;};
 return {prepare,reset:prepare,propose({enabled,arm,geometry,bodyMatrix}){
  if(!enabled||!arm||!geometry?.boundingBox)return {mode:'disabled'};
  const center=hand.position.toArray(),scale=hand.scale.toArray(),base=hand.quaternion.toArray();
  if(!vec(center,3)||!vec(arm.end,3)||!center.every((v,i)=>Math.abs(v-arm.end[i])<1e-7)||!same(base,[0,0,0,1]))return {mode:'pose-unavailable'};
  const q=pistonWristAlignment(arm.middle,arm.end);if(!q)return {mode:'pose-unavailable'};
  const bottom=orientedPistonFloorBottom(geometry.boundingBox,center,scale,bodyMatrix,q);
  if(!Number.isFinite(bottom)||bottom< -1e-6)return {mode:'floor-fallback',bottom};
  return {mode:'aligned',quaternion:q,bottom,elbow:arm.middle.slice(),wrist:center.slice()};
 },apply(row){if(row?.mode!=='aligned'||!vec(row.quaternion,4))return false;const base=hand.quaternion.toArray();if(!same(base,[0,0,0,1]))return false;saved=base.slice();applied=row.quaternion.slice();hand.quaternion.set(...applied);return true;}};
}
