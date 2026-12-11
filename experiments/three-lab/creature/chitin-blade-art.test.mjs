import test from 'node:test';
import assert from 'node:assert/strict';
import {chitinBladePoint,chitinBladeTint,chitinReviewRows,chitinBladeTransform} from './chitin-blade-art.mjs';
test('crescent is elongated, nonplanar and entirely inside unit contact envelope',()=>{
 let maxX=0,maxY=0,maxZ=0;
 for(let i=0;i<=48;i++)for(let j=0;j<=96;j++){
  const t=i*Math.PI/48,a=j*Math.PI/48,d=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];
  const p=chitinBladePoint(...d),c=chitinBladeTint(...d);assert.ok(p.every(Number.isFinite)&&Math.hypot(...p)<=1);
  assert.ok(c.every(v=>v>=0&&v<=1));maxX=Math.max(maxX,Math.abs(p[0]));maxY=Math.max(maxY,Math.abs(p[1]));maxZ=Math.max(maxZ,Math.abs(p[2]));
 }assert.ok(maxX>.85&&maxX>maxZ*2&&maxY>.1&&maxY<.2);
});
test('explicit art reference preserves A7.3 trial count/radius and exact x/y mapping',()=>{
 for(let rank=1;rank<=5;rank++)for(const t of [0,.25,1,3]){
  const rows=chitinReviewRows(rank,t);assert.equal(rows.length,[2,2,3,3,4][rank-1]);
  for(const [i,row] of rows.entries()){assert.equal(row.id,i+1);assert.equal(row.radius,106+3*(rank-1));assert.equal(row.contactRadius,27);assert.ok(Math.abs(Math.hypot(row.x,row.y)-row.radius)<1e-9);
   const p=chitinBladeTransform(row);assert.deepEqual(p.position,[row.x,9,row.y]);assert.equal(p.scale,row.contactRadius);
   assert.ok(Math.abs(Math.cos(p.yaw)+Math.sin(row.angle))<1e-9);assert.ok(Math.abs(-Math.sin(p.yaw)-Math.cos(row.angle))<1e-9);
  }
  assert.deepEqual(chitinReviewRows(rank,t,true),chitinReviewRows(rank,0));
 }
 for(const bad of [0,6,1.5,NaN,'3'])assert.deepEqual(chitinReviewRows(bad,0),[]);
 assert.deepEqual(chitinReviewRows(1,-1),[]);assert.throws(()=>chitinBladeTransform({x:0,y:0,angle:0,contactRadius:0}));
});
