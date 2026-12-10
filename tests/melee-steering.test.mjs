import test from 'node:test';
import assert from 'node:assert/strict';
import {autoPilot} from '../src/core/auto-pilot.ts';
const melee={spit:0,slappy:0,bubble:0,wiring:0,shock:0,slobber:1};
const state=(extra={})=>({position:{x:600,y:600},enemies:[{id:1,hp:100,x:770,y:600}],elapsed:0,pickups:[],hostileShots:[],paused:false,defeated:false,progression:melee,...extra});
function sample(s){let min=Infinity,inside=0;for(let i=0;i<600;i++){const d=autoPilot(s);assert.ok(Math.hypot(d.x,d.y)<=1+1e-9);s.position={x:s.position.x+d.x*2.5,y:s.position.y+d.y*2.5};s.elapsed+=1/60;const distance=Math.hypot(s.position.x-s.enemies[0].x,s.position.y-s.enemies[0].y);min=Math.min(min,distance);if(distance<=78)inside++;}return {min,inside,final:Math.hypot(s.position.x-s.enemies[0].x,s.position.y-s.enemies[0].y)};}
test('melee-only reaches stationary target while keeping contact clearance',()=>{const r=sample(state());assert.ok(r.inside>300,JSON.stringify(r));assert.ok(r.min>=42,JSON.stringify(r));});
test('mixed and ranged builds retain ranged preference',()=>{for(const progression of [{...melee,spit:1},{...melee,wiring:1},{...melee,shock:1},undefined]){const r=sample(state({progression}));assert.equal(r.min,170);assert.equal(r.inside,0);}});
test('melee avoids active elite slam warning',()=>{const s=state({position:{x:600,y:600},enemies:[{id:1,hp:100,x:665,y:600,elite:{phase:'windup',remaining:1}}]});assert.ok(autoPilot(s).x<-.5);});
test('slappy-only shares melee preference',()=>{assert.ok(sample(state({progression:{...melee,slobber:0,slappy:1}})).inside>300);});
