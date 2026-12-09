import test from 'node:test';
import assert from 'node:assert/strict';
import {projectPoint} from '../src/render/projection.ts';
import {liftedVertex,blockFaces,wallBlock,machineBlock,propOpacity} from '../src/render/world-depth.ts';
test('height extrusion preserves projected horizontal location',()=>{const p=liftedVertex(400,300,58),a=projectPoint(p.x,p.y),b=projectPoint(400,300,58);assert.ok(Math.abs(a.x-b.x)<1e-9&&Math.abs(a.y-b.y)<1e-9);});
test('block faces share exact vertices and grounded front edge',()=>{const b={x0:0,y0:20,x1:100,y1:60,h:14},f=blockFaces(b);assert.deepEqual(f.top[3],f.front[0]);assert.deepEqual(f.top[2],f.front[1]);assert.deepEqual(f.side[1],f.front[0]);assert.deepEqual(f.front[2],{x:100,y:60});});
test('wall thickness and cutaway height preserve world bounds',()=>{const n=wallBlock({x:112.5,y:23,w:225,angle:0},1800),s=wallBlock({x:112.5,y:1777,w:225,angle:Math.PI},1800),w=wallBlock({x:23,y:112.5,w:225,angle:-Math.PI/2},1800);assert.equal(n.h,58);assert.equal(s.h,18);assert.equal(n.y1-n.y0,24);assert.equal(w.x1-w.x0,24);assert.ok(n.x0>=0&&s.y1<=1800);});
test('machine plinth and fade are grounded and local to player',()=>{const p={x:900,y:325,w:174,h:174},b=machineBlock(p);assert.ok(b.y0<p.y&&b.y1>p.y&&b.h===14);assert.equal(propOpacity(p,900,300),.48);assert.equal(propOpacity(p,900,400),1);assert.equal(propOpacity(p,1100,300),1);});
