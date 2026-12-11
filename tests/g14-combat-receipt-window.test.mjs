import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STEP} from '../src/core/feasibility.ts';
import {COMBAT_RECEIPT_LIMIT,readCombatReceiptWindow} from '../src/core/combat-receipt-window.ts';
import {newCharger} from '../src/core/encounters.ts';
const zero={x:0,y:0};
const start=()=>{const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,starterWeapon:'pistonFist',cosmeticOnlyGold:true,pauseOnLevelUp:false},false,true,false);s.spawnTimer=1000;s.setPause('start',false);return s;};
test('bounded receipt window detects eviction and invalid cursors without returning stale reactions',()=>{
 const n=COMBAT_RECEIPT_LIMIT,history=Array.from({length:n},(_,i)=>Object.freeze({id:i+3}));
 const empty=readCombatReceiptWindow([],0);assert.deepEqual(empty,{oldestId:null,latestId:0,gap:false,receipts:[]});
 for(const bad of [0,1,-1,NaN,Infinity,1.5,n+3]){
  const w=readCombatReceiptWindow(history,n+2,bad);assert.equal(w.gap,true);assert.deepEqual(w.receipts,[]);
 }
 const first=readCombatReceiptWindow(history,n+2,2);assert.equal(first.oldestId,3);assert.equal(first.receipts.length,n);assert.equal(first.gap,false);
 assert.ok(Object.isFrozen(first)&&Object.isFrozen(first.receipts));assert.deepEqual(readCombatReceiptWindow(history,n+2,n+2).receipts,[]);
});
test('ordinary and impact history overflow cannot replay old reactions; legacy drain is independent',()=>{
 const s=start(),e={id:940,x:620,y:600,hp:1e9};s.enemies=[e];const n=COMBAT_RECEIPT_LIMIT;
 // Force a controlled accepted-contact fixture; not a natural survivability run.
 for(let i=0;i<n+2;i++){s.hp=s.progression.maxHp;s.hurtTimer=0;s.advance(STEP,zero);}
 const legacy=s.drainImpacts();assert.equal(legacy.length,n);assert.deepEqual(s.drainImpacts(),[]);
 const a=s.enemyContactReceiptWindow(0),b=s.impactReceiptWindow(0);
 for(const w of [a,b]){assert.equal(w.gap,true);assert.deepEqual(w.receipts,[]);assert.ok(w.latestId>n);}
 assert.equal(a.latestId,n+2);assert.equal(a.oldestId,3);
 const c=s.enemyContactReceiptWindow(a.oldestId-1);assert.equal(c.receipts.length,n);assert.equal(c.gap,false);
 const p=s.impactReceiptWindow(b.oldestId-1);assert.equal(p.receipts.length,n);
 assert.deepEqual(p.receipts,legacy);assert.ok(p.receipts.every(Object.isFrozen));
 // Mutation of a legacy drained object cannot alter immutable journal history.
 const saved=p.receipts[0].amount;legacy[0].amount=-100;assert.equal(s.impactReceiptWindow(b.oldestId-1).receipts[0].amount,saved);
 assert.deepEqual(s.enemyContactReceipts(),c.receipts);assert.deepEqual(s.enemyContactReceiptWindow(a.latestId).receipts,[]);
 assert.deepEqual(s.impactReceiptWindow(b.latestId).receipts,[]);
 s.hp=s.progression.maxHp;s.hurtTimer=0;s.advance(STEP,zero);
 const next=s.enemyContactReceiptWindow(a.latestId);assert.equal(next.gap,false);assert.equal(next.receipts.length,1);
 assert.equal(next.receipts[0].id,a.latestId+1);assert.ok(s.impactReceiptWindow(b.latestId).receipts.some(i=>i.id===next.receipts[0].impactId));
 assert.deepEqual(start().impactReceiptWindow(),{oldestId:null,latestId:0,gap:false,receipts:[]});
});
test('special attack window supports independent readers and matches positive HP impact after drain',()=>{
 const s=start(),e={id:941,x:700,y:600,hp:10000,charger:newCharger()};s.enemies=[e];
 for(let i=0;i<240&&!s.enemyAttackDamageReceipts().length;i++)s.advance(STEP,zero);
 const w=s.enemyAttackDamageReceiptWindow();assert.equal(w.gap,false);assert.equal(w.latestId,1);assert.equal(w.oldestId,1);assert.equal(w.receipts.length,1);
 const [q]=w.receipts;const drained=s.drainImpacts();assert.ok(drained.some(i=>i.id===q.impactId));
 assert.ok(s.impactReceiptWindow().receipts.some(i=>i.id===q.impactId&&i.target===-1));
 assert.deepEqual(s.enemyAttackDamageReceiptWindow(),w);assert.deepEqual(s.enemyAttackDamageReceiptWindow(w.latestId).receipts,[]);
 assert.equal(s.enemyAttackDamageReceiptWindow(2).gap,true);assert.deepEqual(s.enemyContactReceiptWindow().receipts,[]);
});
