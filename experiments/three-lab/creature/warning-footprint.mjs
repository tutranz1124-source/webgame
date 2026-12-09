import {runCreatureCleanup} from './renderer-contract.mjs';
// Convex capsule/circle outline from authoritative world-space warning descriptors.
export const WARNING_POINTS=34;
export function warningPolygon(w){
 if(!w||!['circle','lane'].includes(w.kind)||![w.x,w.z,w.radius].every(Number.isFinite)||w.radius<=0)return null;
 const x=w.x,z=w.z,r=w.radius;
 if(w.kind==='lane'&&![w.endX,w.endZ].every(Number.isFinite))return null;
 const ex=w.kind==='lane'?w.endX:x,ez=w.kind==='lane'?w.endZ:z,dx=ex-x,dz=ez-z;
 if(Math.hypot(dx,dz)<1e-9)return Array.from({length:WARNING_POINTS},(_,i)=>{const a=i*2*Math.PI/WARNING_POINTS;return [x+r*Math.cos(a),z+r*Math.sin(a)];});
 const a=Math.atan2(dz,dx),out=[];
 for(let i=0;i<=16;i++){const angle=a-Math.PI/2+i*Math.PI/16;out.push([ex+r*Math.cos(angle),ez+r*Math.sin(angle)]);}
 for(let i=0;i<=16;i++){const angle=a+Math.PI/2+i*Math.PI/16;out.push([x+r*Math.cos(angle),z+r*Math.sin(angle)]);}
 return out;
}
export function createWarningFootprint(THREE,parent){
 const geo=new THREE.BufferGeometry(),positions=new Float32Array(WARNING_POINTS*3),indices=[];
 for(let i=1;i<WARNING_POINTS-1;i++)indices.push(0,i,i+1);
 const attr=new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage);
 geo.setAttribute('position',attr);geo.setIndex(indices);
 const material=new THREE.MeshBasicMaterial({color:0xf2aa77,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false});
 const mesh=new THREE.Mesh(geo,material);mesh.visible=false;parent.add(mesh);
 let disposed=false;
 return {mesh,reset(){if(disposed)return false;mesh.visible=false;return true;},update(w){if(disposed)throw Error('Warning footprint disposed');const points=warningPolygon(w);mesh.visible=!!points;if(!points)return;
  for(let i=0;i<points.length;i++){positions[i*3]=points[i][0];positions[i*3+1]=.5;positions[i*3+2]=points[i][1];}
  attr.needsUpdate=true;geo.computeBoundingSphere();material.color.setHex(w.style==='spawn'?0xd5ddb4:0xf2aa77);material.opacity=.18+.32*Math.max(0,Math.min(1,Number.isFinite(w.progress)?w.progress:0));
 },dispose(){if(disposed)return;disposed=true;runCreatureCleanup([()=>parent.remove(mesh),()=>geo.dispose(),()=>material.dispose()],'Warning footprint disposal failed');}};
}
