import test from 'node:test';import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
import {deriveRunHud,createRunHud} from './run-hud.mjs';
test('HUD projects actual run state, ordered receipt cursor, XP remainder, reset and pause',()=>{
 const nodes=new Map(),doc={getElementById(id){if(!nodes.has(id))nodes.set(id,{textContent:'',max:0,value:0});return nodes.get(id);}};
 const hud=createRunHud(doc,R),run=new BridgeboundRun('hud',0);
 hud.render(null);assert.equal(hud.diagnostics(),null);
 let hits=0,kills=0;
 for(let i=0;i<3600;i++){
   const events=run.step(),s=run.snapshot();hud.consume(s,events);hud.render(s);
   const d=hud.diagnostics();assert.equal(d.hp,s.player.hp);assert.equal(d.xp,s.xp);assert.equal(d.level,s.level);assert.equal(d.levelXp,s.xp%R.xpPerLevel);assert.equal(d.kills,s.kills);
   assert.equal(d.active,s.creatures.filter(a=>a.state==='active').length);assert.equal(nodes.get('hud-health').value,s.player.hp);
   hud.consume(s,events);hud.render(s);assert.deepEqual(hud.diagnostics(),d);
   hits+=events.filter(e=>e.kind==='contact'&&e.hpDamage>0).length;kills+=events.filter(e=>e.kind==='kill').length;
   if(i===150){run.setPaused(true);hud.render(run.snapshot());assert.deepEqual(hud.diagnostics(),d);run.setPaused(false);}
   if(s.status==='defeat')break;
 }
 assert.ok(hits>0&&kills>0);
 const fresh=new BridgeboundRun('fresh',0).snapshot();hud.render(fresh);assert.equal(hud.diagnostics().cursor,0);assert.equal(hud.diagnostics().xp,0);assert.equal(hud.diagnostics().time,'00:00');
 assert.equal(deriveRunHud(null,R),null);
});
