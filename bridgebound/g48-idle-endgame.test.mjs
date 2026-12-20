import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {IdleLoot} from './g16-pins/a/src/core/bridgebound-loot.ts';
import {ExpeditionBounties} from './g16-pins/a/src/core/bridgebound-bounties.ts';
import {WeaponChain} from './g16-pins/a/src/core/bridgebound-g42-chain.ts';
import {createCombatIdentityMarkers} from './g37-combat-identity-view.mjs';

const noop=()=>{},p={x:600,y:600};

test('G48 5-piece Overdrive sets double set bonus and salvageUnlocked preserves equipped/locked gear',()=>{
 const l=new IdleLoot(7,0,true);
 const items=['weapon','head','body','hands','feet'].map((slot,i)=>({id:i+1,slot,rarity:4,stage:40,rank:0,affix:i<4?'fierce':'stout'}));
 const extra=[{id:6,slot:'ring',rarity:2,stage:10,rank:0},{id:7,slot:'amulet',rarity:3,stage:10,rank:0}];
 l.restore({nextId:8,materials:100,items:[...items,...extra],equipped:{weapon:1,head:2,body:3,hands:4,feet:5},locked:[7],autoEquip:false,autoSalvage:false,drops:7},40);
 const before=l.stat('attack');
 assert.equal(l.snapshot().sets.find(s=>s.id==='assault').overdrive,false);
 l.command({reforge:{id:5,affix:'arcane'}},40,noop);
 const warborn=l.snapshot().sets.find(s=>s.id==='assault');
 assert.equal(warborn.pieces,5);assert.equal(warborn.overdrive,true);assert.equal(warborn.value,24);
 assert.equal(l.stat('attack'),before+12);

 const salvaged=[];
 l.command({salvageUnlocked:true},40,e=>{if(e.kind==='lootSalvaged')salvaged.push(e.itemId);});
 assert.deepEqual(salvaged,[6],'only unequipped unlocked items are batch-salvaged');
 assert.ok(l.snapshot().items.some(i=>i.id===7),'locked item survives batch salvage');
 assert.equal(l.snapshot().items.length,6);
});

test('G48 Frenzy Rush contract pays bonus materials and migrates legacy 3-track checkpoints',()=>{
 const b=new ExpeditionBounties(),rewards=[];
 b.choose('frenzy',noop);
 for(let i=0;i<15;i++)b.kill(10,false,noop,(g,m)=>rewards.push([g,m]));
 assert.deepEqual(rewards,[[80,10]]);
 const migrated=new ExpeditionBounties();
 migrated.restore({active:'hunt',tracks:{hunt:{tier:1,progress:4},siege:{tier:0,progress:1},expedition:{tier:0,progress:2}}});
 assert.equal(migrated.snapshot().options.find(o=>o.id==='frenzy').tier,0);
 assert.equal(migrated.snapshot().options.find(o=>o.id==='hunt').progress,4);
});

test('G48 WeaponChain escalates through Chain Surge on consecutive finishers and drives 3D Hero Overdrive Aura',()=>{
 const w=new WeaponChain('warGauntlets');
 const first=[w.strike(1,1,1,50,false,false,0,0,0),w.strike(2,2,1,50,false,false,0,0,0),w.strike(3,3,1,50,false,false,0,0,0)];
 assert.equal(first[2],14);assert.equal(w.snapshot(4).surge,1);
 const second=[w.strike(10,4,1,50,false,false,0,0,0),w.strike(11,5,1,50,false,false,0,0,0),w.strike(12,6,1,50,false,false,0,0,0)];
 assert.equal(second[2],16);assert.equal(w.snapshot(13).surge,2);
 const third=[w.strike(20,7,1,50,false,false,0,0,0),w.strike(21,8,1,50,false,false,0,0,0),w.strike(22,9,1,50,false,false,0,0,0)];
 assert.equal(third[2],19);assert.equal(w.snapshot(23).surge,3);
 assert.equal(w.snapshot(300).surge,0,'surge expires cleanly when combo drops');

 const scene=new THREE.Scene(),markers=createCombatIdentityMarkers(THREE,scene);
 markers.update({runId:'g48',status:'running',tick:23,kills:3,player:{position:p},creatures:[],bossMechanics:[],weaponChain:w.snapshot(23),idle:{endless:true,loot:{items:[]}}});
 const aura=scene.getObjectByName('g48-hero-overdrive-aura');
 assert.ok(aura.visible);assert.equal(aura.material.color.getHex(),0xf06bff);
 markers.dispose();assert.equal(scene.children.length,0);
});
