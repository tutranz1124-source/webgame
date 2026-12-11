import test from 'node:test';
import assert from 'node:assert/strict';
import {createPistonWristHost,orientedPistonFloorBottom} from './piston-wrist-host.mjs';
const matrix={elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]};
const box={min:{x:-1,y:-2,z:-1},max:{x:1,y:2,z:1}};
test('oriented box floor is conservative and rejects invalid data',()=>{
 assert.equal(orientedPistonFloorBottom(box,[0,3,0],[1,1,1],matrix,[0,0,0,1]),1);
 const q=[0,0,Math.SQRT1_2,Math.SQRT1_2];assert.ok(Math.abs(orientedPistonFloorBottom(box,[0,3,0],[1,1,1],matrix,q)-2)<1e-12);
 assert.equal(orientedPistonFloorBottom(box,[0,3,0],[1,0,1],matrix,q),null);
});
test('only accepted wrist pose rotates and prepare restores without changing endpoints',()=>{
 let q=[0,0,0,1];const hand={position:{toArray:()=>[0,3,0]},scale:{toArray:()=>[1,1,1]},quaternion:{toArray:()=>q.slice(),set:(...v)=>{q=v;}}};
 const host=createPistonWristHost(hand),input={enabled:true,arm:{middle:[1,3,0],end:[0,3,0]},geometry:{boundingBox:box},bodyMatrix:matrix};
 const row=host.propose(input);assert.equal(row.mode,'aligned');assert.deepEqual(q,[0,0,0,1]);assert.equal(host.apply(row),true);assert.deepEqual(q,row.quaternion);host.prepare();assert.deepEqual(q,[0,0,0,1]);
 assert.equal(host.propose({...input,enabled:false}).mode,'disabled');
 assert.equal(host.propose({...input,arm:{middle:[1,3,0],end:[0,4,0]}}).mode,'pose-unavailable');
 const low={elements:matrix.elements.slice()};low.elements[13]=-3;assert.equal(host.propose({...input,bodyMatrix:low}).mode,'floor-fallback');
 host.apply(row);q=[0,1,0,0];host.reset();assert.deepEqual(q,[0,1,0,0]);
});
