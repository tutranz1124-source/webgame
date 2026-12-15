import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createG16Run} from './g16-diagnostic.mjs';
import {IdleProgression} from './g16-pins/a/src/core/bridgebound-idle.ts';
import {IdleLoot,LOOT_AFFIXES} from './g16-pins/a/src/core/bridgebound-loot.ts';
import {G23Identity} from './g16-pins/a/src/core/bridgebound-g23.ts';
import {createCheckpointStore,CHECKPOINT_KEY} from './g30-checkpoint-store.mjs';
import {evolvedContactVariant} from './g20-combat-cues.mjs';
const camp={materials:20,attackRank:1,hpRank:1,goldRank:0},opts={runId:'checkpoint-run',seed:0,weaponId:'warGauntlets',profile:'g17OpenCrossing',playtestFeel:true,combatEvolution:true,contentProgression:true,expeditionContent:true,idleProgression:true,camp,endless:true},noop=()=>{};
const clone=x=>JSON.parse(JSON.stringify(x));
function resume(cp){return createG16Run({...opts,runId:cp.runId,seed:cp.seed,weaponId:cp.weaponId,policy:cp.policy,camp:cp.camp,loadout:cp.loadout,checkpoint:cp});}
test('extended progression crosses stage 50, guardian gates repeat, legacy caps unchanged',()=>{
 const p=new IdleProgression(100,0,camp,true),old=new IdleProgression(100,0,camp);let tick=0,actor=0;
 assert.equal(old.maxStage(),50);assert.equal(p.maxStage(),200);
 while(p.currentStage()<151){
  const stage=p.currentStage(),quota=p.quota();assert.equal(p.guardianGate(),stage%50===0);
  for(let i=0;i<quota;i++)p.onKill(++tick,++actor,stage,false,0,n=>n,noop);
  if(stage%5===0){assert.equal(p.currentStage(),stage);assert.ok(p.bossDue(tick));p.onKill(++tick,++actor,stage,true,0,n=>n,noop);}
  assert.equal(p.currentStage(),stage+1);
 }
 assert.ok(p.enemyHp(36,151,false)>p.enemyHp(36,50,false));
 assert.equal(p.snapshot(tick,0).cleared,150);
});
test('checkpoint round-trip preserves actual progression, gold, gear and content; fresh receipts',()=>{
 for(const weaponId of ['warGauntlets','dualBlades','claws']){
  const r=createG16Run({...opts,weaponId});
  r.step({idle:{runId:opts.runId,loot:{craft:'weapon'}},autoEngage:true});
  for(let i=0;i<4200;i++)r.step({autoEngage:true});
  const s=r.snapshot(),cp=clone(r.checkpoint()),restored=resume(cp),n=restored.snapshot();
  assert.equal(n.tick,s.tick);assert.equal(n.xp,s.xp);assert.equal(n.kills,s.kills);assert.equal(n.player.hp,s.player.hp);assert.equal(n.player.maxHp,s.player.maxHp);
  assert.deepEqual(n.idle,s.idle);assert.deepEqual(restored.checkpoint(),cp);
  assert.equal(n.creatures.length,0);assert.equal(n.checkpointRestored,true);
  let cursor=0;for(let j=0;j<500;j++){const events=restored.step({autoEngage:true});for(const e of events)assert.equal(e.eventId,++cursor);}
  assert.ok(cursor>0);assert.ok(restored.snapshot().player.hp<=restored.snapshot().player.maxHp);
 }
});
test('restore rejects corrupt currency, item ownership, rank budget and mismatched identity',()=>{
 const r=createG16Run(opts);r.step({idle:{runId:opts.runId,loot:{craft:'weapon'}}});const cp=r.checkpoint();
 for(const mutate of [x=>x.idle.gold=-1,x=>x.idle.loot.equipped.weapon=999,x=>x.idle.skills={annihilation:3},x=>x.xp=1,x=>x.version=2,x=>x.hp=999999,x=>x.content.evolution='venomReaper']){
  const bad=clone(cp);mutate(bad);assert.throws(()=>resume(bad),/checkpoint/i);
 }
 assert.throws(()=>createG16Run({...opts,weaponId:'claws',checkpoint:cp}),/identity/);
});
test('legendary gear affixes contribute to actual equipped stats and survive restore',()=>{
 const l=new IdleLoot(9,0,true);l.command({autoSalvage:false},50,noop);
 for(let id=1;id<=300;id++)l.onKill(id,50,true,noop);
 const s=l.snapshot(),affixed=s.items.filter(i=>i.affix);assert.ok(affixed.length);
 const item=affixed[0];l.command({equip:item.id},50,noop);
 const affix=LOOT_AFFIXES[item.affix];assert.ok(l.stat(affix.stat)>=affix.value);
 const fresh=new IdleLoot(9,0,true);fresh.restore(clone(l.checkpoint()),50);
 assert.deepEqual(fresh.snapshot(),l.snapshot());
});
test('ultimate spends earned charge, locks attacks and heals once',()=>{
 const u=new G23Identity('citadel','dualBlades'),p={x:600,y:600},b={minX:330,maxX:870,minZ:460,maxZ:740};
 for(let i=1;i<=20;i++){u.contact(i,p,b,false);u.contact(i,p,b,false);}
 assert.equal(u.snapshot(1,p,b,true).ultimate.charge,100);u.advance(360,noop);assert.ok(u.choose('renewal',noop));assert.ok(u.prime(1,noop));assert.equal(u.prime(1,noop),false);
 const a=u.commit(2,21,noop);assert.equal(a.bonus,18);assert.equal(a.second,10);assert.equal(a.heal,12);assert.equal(u.commit(3,22,noop),undefined);
 let healed=0;u.kill(21,true,a.heal,n=>healed+=n);u.kill(21,true,a.heal,n=>healed+=n);assert.equal(healed,12);
 assert.equal(u.snapshot(3,p,b,true).ultimate.charge,0);
 assert.equal(evolvedContactVariant({combatEvolution:{profile:'g20'}},{kind:'contact',sourceId:0,targetId:2,hpDamage:10,result:'hit',g23Ultimate:true,g23DamageBonus:18},[]),'ultimate');
});
test('actual extended run emits committed ultimate and positive receipt',()=>{
 const run=createG16Run(opts);let committed=0,hit=0;
 for(let i=0;i<18000;i++){for(const e of run.step({autoEngage:true})){if(e.kind==='g23UltimateCommitted')committed++;if(e.kind==='contact'&&e.g23Ultimate&&e.hpDamage>0&&e.g23DamageBonus>0)hit++;}if(committed&&hit)break;}
 assert.ok(committed&&hit);assert.ok(run.snapshot().ultimate.charge<=100);
});
test('local checkpoint store preserves corrupt input and detects competing writes',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const cp=createG16Run(opts).checkpoint(),a=createCheckpointStore(storage);assert.ok(a.save(cp));
 const b=createCheckpointStore(storage);assert.deepEqual(b.read().checkpoint,cp);assert.ok(b.save({...cp,tick:1}));
 assert.equal(a.save(cp),false);assert.equal(a.read().blocked,true);assert.equal(a.discard(),false);
 data.set(CHECKPOINT_KEY,'{invalid');const c=createCheckpointStore(storage);assert.equal(c.save(cp),false);assert.equal(data.get(CHECKPOINT_KEY),'{invalid');assert.ok(c.discard());assert.ok(c.save(cp));
});

test('real Guardian at stage 50 advances to 51 instead of terminal, and at 200 terminates',()=>{
 for(const stage of [50,200]){
  const cp=clone(createG16Run(opts).checkpoint());
  cp.xp=cp.idle.xp=1000000;cp.idle.stage=stage;cp.idle.cleared=stage-1;cp.idle.progress=12;cp.idle.preset='manual';
  cp.idle.workshop={attack:40,vitality:40,defense:40,regen:40,art:40};cp.hp=1000;
  const run=resume(cp);let guardian=false,cleared=false;
  for(let i=0;i<30000;i++){
   const events=run.step({autoEngage:true});
   for(const e of events){if(e.kind==='guardianBreach')guardian=true;if(e.kind==='idleStage'&&e.cleared===stage)cleared=true;}
   if(cleared)break;
  }
  assert.ok(guardian,'guardian spawn '+stage);assert.ok(cleared,'guardian clear '+stage);
  const s=run.snapshot();assert.equal(s.status,stage===200?'victory':'running');assert.equal(s.idle.stage,stage===200?200:51);
  if(stage===200)assert.equal(run.checkpoint(),null);else assert.equal(resume(clone(run.checkpoint())).snapshot().idle.stage,51);
 }
});

test('all three actual presentation hosts resume at nonzero tick with fresh receipt stream',async()=>{
 const THREE=await import('three'),{createThreeStarterReview}=await import('./g16-three-starter.mjs');
 for(const weaponId of ['warGauntlets','dualBlades','claws']){
  const core=createG16Run({...opts,weaponId});
  for(let i=0;i<900;i++)core.step({autoEngage:true});
  const cp=clone(core.checkpoint()),scene=new THREE.Scene(),host=createThreeStarterReview(THREE,scene,{...opts,weaponId,policy:cp.policy,loadout:cp.loadout,checkpoint:cp});
  try{
   assert.equal(host.snapshot().tick,cp.tick);assert.equal(host.snapshot().checkpointRestored,true);
   let cursor=0;for(let i=0;i<600;i++)for(const e of host.step({autoEngage:true}))assert.equal(e.eventId,++cursor);
   assert.ok(cursor>0);assert.equal(host.diagnostics().faulted,false);assert.equal(host.snapshot().tick,cp.tick+600);
  }finally{host.dispose();}
 }
});

test('farm lower cleared stage preserves frontier, skips repeat clear reward and restores policy',()=>{
 const p=new IdleProgression(100,0,camp,true),events=[];let tick=0,id=0;
 const emit=e=>events.push(e);
 for(let i=0;i<4;i++)p.onKill(++tick,++id,1,false,30,n=>n,emit);
 assert.equal(p.frontierStage(),2);const gold=p.snapshot(tick,0).gold;
 p.command({runId:'r',farmStage:1,skillPolicy:'economy'},0,emit);
 assert.equal(p.currentStage(),1);assert.equal(p.frontierStage(),2);
 for(let i=0;i<20;i++)p.onKill(++tick,++id,1,false,1000,n=>n,emit);
 assert.equal(p.snapshot(tick,0).cleared,1);assert.equal(events.filter(e=>e.kind==='idleStage').length,1);
 assert.ok(p.snapshot(tick,0).gold>gold);assert.equal(p.bossDue(tick),false);
 p.autoLearn(120,p.earnedPoints(),emit);assert.equal(p.skillRank('prospect'),1);
 const restored=new IdleProgression(100,0,camp,true);restored.restore(clone(p.checkpoint()),tick);
 assert.equal(restored.currentStage(),1);assert.equal(restored.frontierStage(),2);assert.equal(restored.snapshot(tick,0).skillPolicy,'economy');
 restored.command({runId:'r',farmStage:99},0,emit);assert.equal(restored.currentStage(),1);
 restored.command({runId:'r',push:true},0,emit);assert.equal(restored.currentStage(),2);
 assert.equal(restored.snapshot(tick,0).farmStage,null);
 const before=restored.spentPoints();restored.autoLearn(240,0,emit);assert.equal(restored.spentPoints(),before);
 const legacy=new IdleProgression(100,0,camp,false);legacy.command({runId:'r',skillPolicy:'combat',farmStage:1},0,emit);
 assert.equal(legacy.snapshot(0,0).skillPolicy,undefined);
});
