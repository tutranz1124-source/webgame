// G14D14: diagnostic packet for B13. Actual posed vertices, actor-root space.
// Proxies are conservative envelopes of sampled parts, not mesh collision tests.
// No contact exemptions until C/B agree on socket policy.
const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const dist=(a,b)=>Math.hypot(...sub(a,b));
export function segmentRadius(points,a,b){
 if(!points.length||!finite(a)||!finite(b)||!points.every(finite))return null;
 const d=sub(b,a),n=dot(d,d);
 return Math.max(...points.map(p=>{const t=n?Math.max(0,Math.min(1,dot(sub(p,a),d)/n)):0;return dist(p,a.map((v,i)=>v+t*d[i]));}));
}
export function sphereEnvelope(points){
 if(!points.length||!points.every(finite))return null;
 const center=[0,1,2].map(k=>(Math.min(...points.map(p=>p[k]))+Math.max(...points.map(p=>p[k])))/2);
 return {center,radius:segmentRadius(points,center,center)};
}
export function rootVertices(THREE,root,mesh){
 const p=mesh?.geometry?.attributes?.position;
 if(!p?.count||p.count>20000||!mesh.visible)return null;
 const chain=[];for(let o=mesh;o!==root;o=o.parent){if(!o||!o.visible)return null;chain.push(o);}
 const m=new THREE.Matrix4();
 for(let i=chain.length-1;i>=0;i--){const o=chain[i];m.multiply(o.matrixAutoUpdate?new THREE.Matrix4().compose(o.position,o.quaternion,o.scale):o.matrix);}
 const v=new THREE.Vector3(),points=[];
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);const row=v.toArray();if(!finite(row))return null;points.push(row);}
 return points;
}
export function armEnvelope(tube,hand,arm){
 // Four authored anchors -> eight rings; ring 2 is elbow, shared by both halves.
 if(!tube?.length||!hand?.length||tube.length%8||![arm?.root,arm?.joint,arm?.end,arm?.target].every(finite)||typeof arm.clamped!=='boolean')return null;
 const stride=tube.length/8;if(stride<6||stride>17)return null;
 const upper=segmentRadius(tube.slice(0,3*stride),arm.root,arm.joint);
 const forearm=segmentRadius(tube.slice(2*stride),arm.joint,arm.end);
 const handRadius=segmentRadius(hand,arm.end,arm.end);
 if(![upper,forearm,handRadius].every(x=>Number.isFinite(x)&&x>0&&x<=1e4))return null;
 return {upper,forearm,hand:handRadius};
}
export function inspectPosedArmPacket(THREE,actor,sample,selected,parts){
 const meta={time:sample?.time??null,paused:!!sample?.paused,accepted:selected?.accepted??[],scope:'sampled rigid parts and limb vertices only; mutation coverage incomplete; no contact exemptions'};
 const blocked=reason=>({...meta,status:'unavailable',reason,packet:null});
 if(selected?.mode!=='articulated'||sample?.arms?.length!==2)return blocked(selected?.reason??'missing-pose');
 const arms=sample.arms.map(a=>({root:a.root?.slice(),joint:a.joint?.slice(),end:a.end?.slice(),target:a.target?.slice(),clamped:a.clamped}));
 const radii=arms.map((a,i)=>{const j=1-i;return armEnvelope(rootVertices(THREE,actor.root,actor.limbRig.arms[j].mesh),rootVertices(THREE,actor.root,actor.arms[j][3]),a);});
 if(radii.some(x=>!x))return blocked('invalid-arm-envelope');
 const organs=[],omitted=[];
 for(const {id,mesh} of parts){if(!mesh?.visible)continue;const points=rootVertices(THREE,actor.root,mesh),sphere=points&&sphereEnvelope(points);
  if(!sphere||!(sphere.radius>0&&sphere.radius<=1e4)){omitted.push(id);continue;}
  organs.push({id,...sphere});
 }
 if(!organs.some(o=>o.id==='torso')||omitted.length)return {...blocked('incomplete-visible-part-envelope'),omitted};
 return {...meta,status:'sampled',packet:{arms,radii,organs,floor:0},omitted,mutationCoverage:'partial'};
}
