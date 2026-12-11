import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STEP} from '../src/core/feasibility.ts';
const start=(starterWeapon='pistonFist')=>{
 const s=new VisualCombat(false,new GoldWallet(0),false,false,{pistonFist:true,returningSpine:true,sporeMortar:true,reactiveCarapace:true,starterWeapon,selectableStartersOnly:true,cosmeticOnlyGold:true,pauseOnLevelUp:false});
 s.setPause('start',false);s.spawnTimer=1000;return s;
};
const actor=(s,id,dx,hp=1000)=>({id,x:s.position.x+dx,y:s.position.y,hp});
const assertEmpty=p=>{for(const key of ['pistonReceipts','spineReceipts','mortarReceipts','carapaceReceipts'])assert.deepEqual(p[key],[]);};
const legacy=s=>({time:s.elapsed,paused:s.paused,terminal:!!s.runResult||s.defeated||s.runPhase==='settlement',progression:Object.fromEntries(['pistonFist','returningSpine','sporeMortar','reactiveCarapace'].map(k=>[k,s.progression[k]])),attacks:s.playerAttackSnapshots,spine:s.returningSpineSnapshot,mortar:s.sporeMortarSnapshot,pistonReceipts:s.drainPistonCues(),spineReceipts:s.drainSpineCues(),mortarReceipts:s.drainMortarCues(),carapaceReceipts:s.drainCarapaceCues()});
test('actual fixed-step Piston and Spine transfer matches separate legacy consumers without modifying combat',()=>{
 for(const id of ['pistonFist','returningSpine']){
  const a=start(id),b=start(id),rows=[];
  for(const s of [a,b])s.enemies=[actor(s,100,50)];
  for(let i=0;i<180;i++){
   a.advance(STEP,{x:0,y:0});b.advance(STEP,{x:0,y:0});
   const p=a.drainArsenalPresentation();assert.deepEqual(p,legacy(b));
   assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.progression)&&Object.isFrozen(p.attacks));
   for(const key of ['pistonReceipts','spineReceipts','mortarReceipts','carapaceReceipts']){
    assert.ok(Object.isFrozen(p[key]));for(const cue of p[key])assert.ok(Object.isFrozen(cue));
   }
   rows.push(...p.pistonReceipts,...p.spineReceipts);assertEmpty(a.drainArsenalPresentation());
   assert.deepEqual(a.runStats,b.runStats);assert.deepEqual(a.combatContributions,b.combatContributions);
   assert.deepEqual(a.drainImpacts(),b.drainImpacts());
  }
  assert.ok(rows.length>0);
  if(id==='returningSpine'){for(const phase of ['launch','turn','hit','catch'])assert.ok(rows.some(q=>q.phase===phase),phase);}
  else assert.ok(rows.some(q=>q.target.hpDamage===32));
 }
});
test('four simultaneous installed weapons expose accepted current-run receipts and projectile snapshots once',()=>{
 const s=start();Object.assign(s.progression,{returningSpine:1,sporeMortar:1,reactiveCarapace:1});
 assert.equal(s.progression.activeSlots,4);
 const e=actor(s,100,50);s.enemies=[e];
 s.updatePistonFist();s.updateReturningSpine(STEP);s.updateSporeMortar();s.hurtPlayer(8,e,'contact','contact',e);
 const p=s.drainArsenalPresentation();
 assert.deepEqual(p.progression,{pistonFist:1,returningSpine:1,sporeMortar:1,reactiveCarapace:1});
 for(const key of ['pistonReceipts','spineReceipts','mortarReceipts','carapaceReceipts']){
  assert.equal(p[key].length,1);assert.ok(p.attacks.some(a=>a.id===p[key][0].attackId));
 }
 assert.equal(p.spine.attackId,p.spineReceipts[0].attackId);assert.equal(p.mortar.attackId,p.mortarReceipts[0].attackId);
 assert.ok(Object.isFrozen(p.spine)&&Object.isFrozen(p.mortar));assert.equal(s.drainImpacts().length,3);
 const again=s.drainArsenalPresentation();assertEmpty(again);assert.deepEqual(again.attacks,p.attacks);
 assert.deepEqual(s.drainPistonCues(),[]);assert.deepEqual(s.drainSpineCues(),[]);assert.deepEqual(s.drainMortarCues(),[]);assert.deepEqual(s.drainCarapaceCues(),[]);
});
test('pause preserves simulation snapshots; terminal packet clears active visual state, new instances have no queued receipts',()=>{
 const s=start('returningSpine');s.enemies=[actor(s,100,50)];s.updateReturningSpine(STEP);
 const p=s.drainArsenalPresentation();assert.ok(p.spine);assert.equal(p.terminal,false);
 s.setPause('manual',true);s.advance(STEP,{x:1,y:0});const held=s.drainArsenalPresentation();
 assert.equal(held.paused,true);assert.equal(held.time,p.time);assert.deepEqual(held.spine,p.spine);assert.deepEqual(held.attacks,p.attacks);assertEmpty(held);
 s.setPause('manual',false);s.abandonRun();const end=s.drainArsenalPresentation();
 assert.equal(end.terminal,true);assert.deepEqual(end.attacks,[]);assert.equal(end.spine,null);assert.equal(end.mortar,null);assertEmpty(end);
 const fresh=start('returningSpine').drainArsenalPresentation();assert.equal(fresh.terminal,false);assert.equal(fresh.time,0);assert.deepEqual(fresh.attacks,[]);assertEmpty(fresh);
 assert.equal(p.spine.rank,1);assert.equal(p.spineReceipts[0].phase,'launch');
});

test('confirmed paused Piston abandonment followed by a default starter creates a clean arsenal packet',()=>{
 const wallet=new GoldWallet(0);
 const common={cosmeticOnlyGold:true,pauseOnLevelUp:false};
 const create=options=>{const s=new VisualCombat(true,wallet,false,false,{...common,...options},true,true,true);s.setPause('start',false);s.spawnTimer=1000;return s;};
 const old=create({pistonFist:true,starterWeapon:'pistonFist',selectableStartersOnly:true});
 old.enemies=[actor(old,99601,58,500)];
 let accepted;
 for(let i=0;i<180&&!accepted;i++){
  old.advance(STEP,{x:0,y:0});
  accepted=old.drainArsenalPresentation().pistonReceipts.find(r=>r.target.hpDamage>0);
 }
 assert.ok(accepted,'actual Piston receipt before restart');
 assert.equal(old.progression.pistonFist,1);assert.equal(old.progression.spit,0);
 old.setPause('manual',true);
 const held=old.drainArsenalPresentation();
 assert.equal(held.paused,true);assertEmpty(held);
 assert.equal(old.abandonRun(),true,'confirmed abandonment must work while manually paused');
 const terminal=old.drainArsenalPresentation();
 assert.equal(terminal.terminal,true);assert.deepEqual(terminal.attacks,[]);assertEmpty(terminal);
 const fresh=create({});
 const initial=fresh.drainArsenalPresentation();
 assert.equal(fresh.progression.spit,1);assert.equal(fresh.progression.pistonFist,0);
 assert.equal(fresh.progression.pistonFistEnabled,false);
 assert.equal(fresh.progression.activeSlots,1);
 assert.deepEqual(initial.progression,{pistonFist:0,returningSpine:0,sporeMortar:0,reactiveCarapace:0});
 assert.equal(initial.time,0);assert.equal(initial.paused,false);assert.equal(initial.terminal,false);
 assert.deepEqual(initial.attacks,[]);assert.equal(initial.spine,null);assert.equal(initial.mortar,null);assertEmpty(initial);
 fresh.enemies=[actor(fresh,99601,58,500)];
 for(let i=0;i<180;i++){fresh.advance(STEP,{x:0,y:0});assertEmpty(fresh.drainArsenalPresentation());}
 assert.equal(fresh.progression.pistonFist,0);assert.equal(wallet.balance,0);
 assert.equal(old.drainArsenalPresentation().terminal,true);
});
