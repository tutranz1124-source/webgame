import test from 'node:test';
import assert from 'node:assert/strict';
import { CombatFeedback } from '../src/render/combat-feedback.ts';
const snap=(elapsed,enemies=[],shots=[],hp=100)=>({elapsed,enemies,shots,hp,position:{x:20,y:30}});
test('observed hits and kills emit finite presentation effects',()=>{const f=new CombatFeedback();f.observe(snap(0,[{id:1,x:2,y:3,hp:20}]));f.observe(snap(.1,[{id:1,x:3,y:4,hp:10}],[{id:2}]));assert.equal(f.impacts.length,1);assert.ok(f.recoil(.1)>.9);f.observe(snap(.2,[],[],92));assert.equal(f.impacts.length,3);f.observe(snap(.2,[],[],92));assert.equal(f.impacts.length,3);f.observe(snap(.5));assert.equal(f.impacts.length,0);});
test('effect cap and reset',()=>{const f=new CombatFeedback();f.observe(snap(0,Array.from({length:40},(_,id)=>({id,x:0,y:0,hp:20}))));f.observe(snap(.1));assert.equal(f.impacts.length,32);f.reset();assert.equal(f.impacts.length,0);f.observe(snap(0));assert.equal(f.recoil(0),0);});
