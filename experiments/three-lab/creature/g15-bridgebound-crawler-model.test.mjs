import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
test('G15 crawler consumes world-space solved rows once for either bridge side',()=>{
 const scene=new THREE.Scene(),crawler=createBridgeboundCrawler(THREE,mergeGeometries);scene.add(crawler.root);
 const v=new THREE.Vector3();
 try{
  for(const scale of [.55,.65,.8])for(const yaw of [0,Math.PI])for(const pitch of [0,.3]){
   const root=[485,-31,yaw===0?517:683],s=yaw===0?1:-1;
   const row=i=>({root:[root[0]+s*i*scale,root[1]+17*scale,root[2]+s*scale],joint:[root[0]+s*i*scale,root[1]+10*scale,root[2]+s*8*scale],end:[root[0]+s*i*scale,root[1]+3*scale,root[2]+s*18*scale]});
   const f={root,scale,yaw,pitch,arms:[row(6),row(-6)],legs:[row(8),row(-8),row(4),row(-4)]},before=JSON.stringify(f);
   assert.equal(crawler.update(f),true);crawler.root.updateMatrixWorld(true);
   for(const [kind,list] of [['arm',f.arms],['leg',f.legs]])for(let i=0;i<list.length;i++){
    const end=crawler.root.getObjectByName('crawler-'+kind+'-'+i+'-end');
    assert.ok(end.getWorldPosition(v).distanceTo(new THREE.Vector3(...list[i].end))<1e-5);
    const direction=new THREE.Vector3(...list[i].joint).sub(new THREE.Vector3(...list[i].end)).normalize();
    const axis=new THREE.Vector3(0,1,0).applyQuaternion(end.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(axis.distanceTo(direction)<1e-5);
    const attr=end.geometry.attributes.position,origin=end.getWorldPosition(new THREE.Vector3());
    for(let j=0;j<attr.count;j++)assert.ok(v.fromBufferAttribute(attr,j).applyMatrix4(end.matrixWorld).sub(origin).dot(direction)>=-1e-5);
    const joint=crawler.root.getObjectByName('crawler-'+kind+'-'+i+'-joint');
    assert.ok(joint.getWorldPosition(v).distanceTo(new THREE.Vector3(...list[i].joint))<1e-5);
   }
   assert.equal(JSON.stringify(f),before);assert.equal(crawler.root.scale.x,scale);
  }
  assert.equal(crawler.update(null),false);assert.equal(crawler.root.visible,false);
 }finally{crawler.dispose();crawler.dispose();}
 assert.equal(scene.children.length,0);assert.throws(()=>crawler.update(null),/disposed/);
});

test('G15 crawler distal segments taper to solved tip and dorsal pigment is finite and nonuniform',()=>{
 const crawler=createBridgeboundCrawler(THREE,mergeGeometries);
 try{
  const lower=crawler.root.getObjectByName('crawler-leg-0-lower'),p=lower.geometry.attributes.position;
  let tips=0,base=0;
  for(let i=0;i<p.count;i++){
   const y=p.getY(i),radius=Math.hypot(p.getX(i),p.getZ(i));assert.ok(Number.isFinite(radius)&&y>=-.500001&&y<=.500001);
   if(y>.49999){tips++;assert.ok(radius<1e-6);}
   if(y<-.49999)base=Math.max(base,radius);
  }
  assert.ok(tips>0&&base>.99);
  const core=crawler.root.getObjectByName('crawler-core'),color=core.geometry.attributes.color;
  assert.equal(core.material.vertexColors,true);assert.equal(color.count,core.geometry.attributes.position.count);
  let min=Infinity,max=-Infinity;
  for(let i=0;i<color.count;i++){const v=color.getX(i);assert.ok(Number.isFinite(v)&&v>=0&&v<=1);min=Math.min(min,v);max=Math.max(max,v);}
  assert.ok(max-min>.04);
 }finally{crawler.dispose();}
});
