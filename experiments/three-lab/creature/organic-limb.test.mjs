import test from 'node:test';
import assert from 'node:assert/strict';
import {limbTopology,sampleOrganicLimb,createOrganicLimb} from './organic-limb.mjs';
function verify(limbTopology,sampleOrganicLimb,createOrganicLimb,check){
 const top=limbTopology(3),anchors=[[0,16,0],[8,7,0],[14,0,2]];
 const pose=sampleOrganicLimb(top,anchors,{type:'leg',floor:0});
 const end=(top.rings-1)*top.sides*3;
 check('leg topology',top.rings===5&&top.indices.length===192&&Math.max(...top.indices)<40);
 check('arm topology',limbTopology(4).rings===8);
 check('exact start and end anchors',anchors[0].every((v,i)=>pose.positions[i]===v)&&anchors[2].every((v,i)=>pose.positions[end+i]===v));
 check('floor contact',pose.positions.every((v,i)=>i%3!==1||v>=0));
 check('finite and unit normals',pose.normals.every(Number.isFinite)&&Array.from({length:pose.normals.length/3},(_,i)=>Math.hypot(...pose.normals.slice(i*3,i*3+3))).every(x=>Math.abs(x-1)<1e-6));
 check('all repeated anchors finite',sampleOrganicLimb(top,[[0,0,0],[0,0,0],[0,0,0]]).positions.every(Number.isFinite));
 check('reversed limb finite',sampleOrganicLimb(top,[[0,0,0],[0,5,0],[0,0,0]]).normals.every(Number.isFinite));
 check('deterministic',pose.positions.every((v,i)=>v===sampleOrganicLimb(top,anchors,{type:'leg',floor:0}).positions[i]));
 const before=sampleOrganicLimb(top,anchors,{type:'leg',tension:0}),after=sampleOrganicLimb(top,anchors,{type:'leg',tension:1});
 check('tension changes muscle radius',before.positions.some((x,i)=>x!==after.positions[i]));
 check('reduced motion suppresses tension',before.positions.every((x,i)=>x===sampleOrganicLimb(top,anchors,{type:'leg',tension:1,reduced:true}).positions[i]));
 const out=new Float32Array(pose.positions.length),norm=new Float32Array(out.length);
 check('buffers reused',sampleOrganicLimb(top,anchors,{},out,norm).positions===out);
 // Verify first nondegenerate triangle has outward winding relative to its radial normal.
 let outward=true,count=0;
 for(let i=0;i<top.indices.length;i+=3){
  const [a,b,c]=Array.from(top.indices.slice(i,i+3),k=>k*3),p=pose.positions;
  const ab=[0,1,2].map(k=>p[b+k]-p[a+k]),ac=[0,1,2].map(k=>p[c+k]-p[a+k]);
  const normal=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
  if(Math.hypot(...normal)<1e-7)continue;
  const dot=normal.reduce((s,v,k)=>s+v*(pose.normals[a+k]+pose.normals[b+k]+pose.normals[c+k]),0);
  if(dot< -1e-6)outward=false;count++;
 }
 check('outward triangle winding',outward&&count>0);
 let rejected=false;try{sampleOrganicLimb(top,[[NaN,0,0],anchors[1],anchors[2]]);}catch{rejected=true;}check('invalid anchors rejected',rejected);
 let disposals=0,removals=0,updates=0;
 class Geometry{setAttribute(){}setIndex(){}computeBoundingSphere(){updates++;}dispose(){disposals++;}}
 class Attribute{constructor(a){this.array=a;}setUsage(){return this;}}
 class Mesh{constructor(g,m){this.geometry=g;this.material=m;}}
 const material={},parent={add(){},remove(){removals++;}};
 const limb=createOrganicLimb({BufferGeometry:Geometry,BufferAttribute:Attribute,Mesh,DynamicDrawUsage:1},parent,material,3);
 check('initial invisible',limb.mesh.visible===false);
 limb.update(anchors,{type:'leg',floor:0});
 check('adapter updates bounds and shows mesh',limb.mesh.visible&&updates===1);
 limb.dispose();limb.dispose();
 check('disposal is idempotent; shared material retained',disposals===1&&removals===1&&limb.mesh.material===material);
}
verify(limbTopology,sampleOrganicLimb,createOrganicLimb,(name,ok)=>test(name,()=>assert.ok(ok)));

test('two-anchor limb has nonzero skin radius',()=>{
 const topology=limbTopology(2),pose=sampleOrganicLimb(topology,[[0,0,0],[0,9,0]]);
 assert.ok(topology.rings===4&&pose.positions.some((v,i)=>i%3===0&&Math.abs(v)>.1)&&pose.positions.every(Number.isFinite));
});

test('angular cache preserves legacy topology output',()=>{
 for(const sides of [6,8,12,16]){
  const t=limbTopology(4,sides),{cosines,sines,...legacy}=t,p=[[1,22,0],[5,15,3],[8,10,-2],[15,6,4]];
  assert.ok(cosines.length===sides&&sines.length===sides);
  const a=sampleOrganicLimb(t,p,{radiusScale:.6,tension:.8}),b=sampleOrganicLimb(legacy,p,{radiusScale:.6,tension:.8});
  assert.ok(a.positions.every((v,i)=>Object.is(v,b.positions[i]))&&a.normals.every((v,i)=>Object.is(v,b.normals[i])));
 }
});
test('angular samples stay unchanged across repeated deformation',()=>{
 const t=limbTopology(3),before=Array.from(t.cosines);
 for(let i=0;i<100;i++)sampleOrganicLimb(t,[[0,12,0],[Math.sin(i),6,2],[3,0,0]],{type:'leg',floor:0});
 assert.ok(before.every((v,i)=>Object.is(v,t.cosines[i])));
});
