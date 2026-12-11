// G14D13: sampled actual mesh vertices in actor-root coordinates, no pose writes.
// This is floor and joint-center evidence, NOT a mesh intersection test.
import {prepareHumanoidRenderFrame} from '../creature/hero-render-frame.mjs';
export function humanoidJointDeformationEnabled(params,biped,liveArms){
 return !!biped&&liveArms===true&&params.get('humanoidJointDeformation')==='1';
}
export function inspectVertexFloor(THREE,root,mesh){
 if(!mesh?.visible||!mesh.geometry?.attributes?.position)return null;
 // Compose existing local matrices without changing the actor's transform.
 const chain=[];for(let n=mesh;n!==root;n=n.parent){if(!n)return null;chain.push(n);}
 const matrix=new THREE.Matrix4();
 for(let i=chain.length-1;i>=0;i--){const o=chain[i];if(!o.visible)return null;const local=o.matrixAutoUpdate?new THREE.Matrix4().compose(o.position,o.quaternion,o.scale):o.matrix;matrix.multiply(local);}
 const p=mesh.geometry.attributes.position,e=matrix.elements;let min=Infinity;
 for(let i=0;i<p.count;i++)min=Math.min(min,e[1]*p.getX(i)+e[5]*p.getY(i)+e[9]*p.getZ(i)+e[13]);
 return {vertices:p.count,minY:Number.isFinite(min)?min:null};
}
export function jointRingError(mesh,expected,rings,ring=2){
 const p=mesh?.geometry?.attributes?.position;
 if(!p||!mesh.visible||p.count%rings!==0)return null;
 const stride=p.count/rings,sides=mesh.geometry.attributes.uv?stride-1:stride;
 if(sides<6||sides>16||!expected||ring>=rings)return null;
 const c=[0,0,0];for(let i=0;i<sides;i++){const j=ring*stride+i;c[0]+=p.getX(j)/sides;c[1]+=p.getY(j)/sides;c[2]+=p.getZ(j)/sides;}
 return Math.hypot(...c.map((v,i)=>v-expected[i]));
}
export function inspectLiveHumanoidMesh(THREE,actor,sample,selected,boots){
 const packet=prepareHumanoidRenderFrame(sample,{bodyOffset:[actor.body.position.x,actor.body.position.z],dominantHandAttached:selected?.reason==='attachment'});
 const legs=actor.limbRig.legs.slice(0,2).map((l,i)=>({jointError:jointRingError(l.mesh,sample.legs[i].joint,5),floor:inspectVertexFloor(THREE,actor.root,l.mesh)}));
 const arms=actor.limbRig.arms.map((l,i)=>({jointError:selected?.mode==='articulated'&&packet.status==='ready'?jointRingError(l.mesh,packet.arms[i].middle,8):null,floor:inspectVertexFloor(THREE,actor.root,l.mesh)}));
 const feet=boots.map(o=>inspectVertexFloor(THREE,actor.root,o)),hands=actor.arms.map(a=>inspectVertexFloor(THREE,actor.root,a[3]));
 const rows=[...legs.map(x=>x.floor),...arms.map(x=>x.floor),...feet,...hands],valid=rows.every(x=>x&&Number.isFinite(x.minY));
 return {time:sample.time,paused:sample.paused,mode:selected?.mode??'legacy',packetStatus:packet.status,legs,arms,feet,hands,valid,minimumY:valid?Math.min(...rows.map(x=>x.minY)):null,penetratingParts:rows.filter(x=>x&&x.minY< -1e-5).length};
}
