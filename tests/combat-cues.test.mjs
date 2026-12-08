import test from 'node:test';
import assert from 'node:assert/strict';
import { CombatFeedback, cueProgress, cueParticle, CUE_LIFE } from '../src/render/combat-feedback.ts';
const snap=(elapsed,enemies=[],hp=100,maxHp=100)=>({elapsed,enemies,hp,progression:{maxHp},position:{x:600,y:600},shots:[]});
const e=(hp)=>({id:7,x:700,y:600,hp,charger:{}});
test('net HP loss, hit flash, death cue and no duplicate on unchanged snapshot',()=>{const f=new CombatFeedback();f.observe(snap(0,[e(48)]));f.observe(snap(.1,[e(28)]));assert.equal(f.cues[0].amount,20);assert.ok(f.flash(7,.1)>.99);f.observe(snap(.2,[]));assert.equal(f.cues[1].amount,28);assert.equal(f.cues[1].dead,true);assert.equal(f.cues[1].kind,'biter');assert.equal(f.flash(7,.2),0);f.observe(snap(.2,[]));assert.equal(f.cues.length,2);});
test('health scaling is not damage, real player HP loss is',()=>{const f=new CombatFeedback();f.observe(snap(0,[],60));f.observe(snap(.1,[],45,75));assert.equal(f.cues.length,0);f.observe(snap(.2,[],33,75));assert.equal(f.cues[0].amount,12);assert.equal(f.cues[0].hurt,true);});
test('cue capacity, active-clock expiry and restart reset',()=>{const f=new CombatFeedback();f.observe(snap(0,Array.from({length:40},(_,id)=>({id,x:0,y:0,hp:20}))));f.observe(snap(.1));assert.equal(f.cues.length,32);f.observe(snap(.1));assert.equal(f.cues.length,32);f.observe(snap(.1+CUE_LIFE+.01));assert.equal(f.cues.length,0);f.observe(snap(0));assert.equal(f.cues.length,0);});
test('particles are deterministic, finite and bounded',()=>{const a=cueParticle(2,9,.3,0);assert.deepEqual(a,cueParticle(2,9,.3,0));assert.ok(Math.hypot(a.x,a.y)<42);assert.equal(cueProgress(0,1),0);assert.equal(cueProgress(5,0),1);assert.equal(cueParticle(0,1,2,0).alpha,0);});
