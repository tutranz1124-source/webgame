// D camera-only projection. G16 tick smoothing stays the reference.
import {renaissanceCamera} from './renaissance-camera.mjs';
import {readIdleShake} from './g45-idle-telemetry.mjs';
export const FEEL_CAMERA_SCALES=Object.freeze({reference:1,close:.95,default:1.14,wide:1.28});
export function feelFirstCamera(previous,s,aspect,fallback,mode='default'){
 if(!Object.hasOwn(FEEL_CAMERA_SCALES,mode))throw RangeError('Unknown camera mode');
 const baseline=renaissanceCamera(previous?.baseline??null,s,aspect,fallback),scale=FEEL_CAMERA_SCALES[mode],d=baseline.distance*scale,t=baseline.target;
 const reduced=typeof globalThis.matchMedia==='function'&&globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const shake=!reduced&&s?.status==='running'&&!s.paused&&s.idle?.endless?readIdleShake(s.runId,s.tick):null;
 const target=shake?[t[0]+shake[0],t[1]+shake[1],t[2]+shake[2]]:t;
 const position=shake?[t[0]+shake[0],t[1]+.6*d+shake[1],t[2]+.8*d+shake[2]]:[t[0],t[1]+.6*d,t[2]+.8*d];
 return {...baseline,baseline,mode,scale,distance:d,target,position};
}
// Exact visible mesh vertex projection, sampled only on paused frames.
export function measureHeroProjection(THREE,root,camera,width,height){
 if(!root?.visible||!(width>0&&height>0))return null;
 root.updateWorldMatrix(true,true);camera.updateMatrixWorld(true);
 const v=new THREE.Vector3();let loX=Infinity,loY=Infinity,hiX=-Infinity,hiY=-Infinity,vertices=0;
 root.traverseVisible(o=>{const p=o.isMesh&&o.geometry?.attributes?.position;if(!p)return;
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(camera);if(![v.x,v.y,v.z].every(Number.isFinite))throw Error('Invalid projected hero vertex');loX=Math.min(loX,v.x);hiX=Math.max(hiX,v.x);loY=Math.min(loY,v.y);hiY=Math.max(hiY,v.y);vertices++;}
 });
 if(!vertices)return null;return {vertices,widthPx:(hiX-loX)*width/2,heightPx:(hiY-loY)*height/2,inside:loX>=-1&&hiX<=1&&loY>=-1&&hiY<=1};
}
// Frustum footprint on the flat playable deck, clipped against actual bounds.
// This is visible floor area, not occlusion-tested mesh area.
export function visibleDeckArea(THREE,camera,b){
 camera.updateMatrixWorld(true);const origin=camera.getWorldPosition(new THREE.Vector3());
 let poly=[];for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const v=new THREE.Vector3(x,y,.5).unproject(camera).sub(origin);if(v.y>=-1e-9)return null;const t=-origin.y/v.y;poly.push([origin.x+v.x*t,origin.z+v.z*t]);}
 for(const [axis,edge,sign] of [[0,b.minX,1],[0,b.maxX,-1],[1,b.minZ,1],[1,b.maxZ,-1]]){
  const next=[];for(let i=0;i<poly.length;i++){const a=poly[i],q=poly[(i+1)%poly.length],ia=(a[axis]-edge)*sign>=0,iq=(q[axis]-edge)*sign>=0;if(ia)next.push(a);if(ia!==iq){const t=(edge-a[axis])/(q[axis]-a[axis]);next.push([a[0]+(q[0]-a[0])*t,a[1]+(q[1]-a[1])*t]);}}poly=next;
 }
 return Math.abs(poly.reduce((sum,a,i)=>{const q=poly[(i+1)%poly.length];return sum+a[0]*q[1]-a[1]*q[0];},0))/2;
}
