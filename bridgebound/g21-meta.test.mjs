import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createG21Profile,emptyProfile,normalizeProfile,PROFILE_KEY,runReward} from './g21-profile.mjs';
import {G21Progression} from './g16-pins/a/src/core/bridgebound-g21.ts';
import {g21Loadout,g21IncomingBonus} from './g16-pins/a/src/core/bridgebound-g21-meta.ts';
import {createG16Run} from './g16-diagnostic.mjs';
const storage=(initial)=>{const m=new Map(initial?[[PROFILE_KEY,initial]]:[]);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const terminal={runId:'run-one',status:'victory',weaponId:'warGauntlets',tick:32401,kills:100,xp:1000,contentProgression:{objectivesCompleted:4,loadout:{charm:'none',contract:'peril'},evolution:{id:'flameMonk'}}};
test('terminal rewards, duplicate claim, reload, shop and collection',()=>{
 const disk=storage(),a=createG21Profile(disk);assert.equal(runReward(terminal),71);
 assert.equal(a.claim({...terminal,status:'running'}).accepted,false);
 assert.equal(a.claim({...terminal,contentProgression:null}).accepted,false);
 assert.deepEqual(a.claim(terminal,['hexcaster','guardian','hexcaster','fake']),{accepted:true,reward:71});
 assert.equal(a.claim(terminal).accepted,false);
 const b=createG21Profile(disk);assert.equal(b.claim(terminal).accepted,false);assert.equal(b.read().shards,71);
 assert.deepEqual(b.read().bestiary,['hexcaster','guardian']);assert.deepEqual(b.read().evolutions,['flameMonk']);
 assert.equal(b.read().wins,1);assert.equal(b.equip('ember','peril'),false);
 assert.equal(b.unlock('ember'),true);assert.equal(b.unlock('ember'),false);assert.equal(b.read().shards,56);
 assert.ok(b.equip('ember','relentless'));assert.equal(createG21Profile(disk).read().charm,'ember');
 assert.equal(b.equip('ember','bad'),false);assert.equal(b.read().contract,'relentless');
});
test('corrupt and unavailable storage fail to session-only without overwriting original',()=>{
 const disk=storage('{broken'),p=createG21Profile(disk);assert.equal(p.read().persistent,false);
 assert.ok(p.claim(terminal).accepted);assert.equal(disk.getItem(PROFILE_KEY),'{broken');
 const failing={getItem:()=>null,setItem:()=>{throw Error('quota');}},q=createG21Profile(failing);
 assert.ok(q.claim(terminal).accepted);assert.equal(q.read().persistent,false);assert.equal(q.read().shards,71);
 const n=normalizeProfile({...emptyProfile(),shards:-1,charm:'ember',unlocked:['fake','none'],contract:'fake',wins:9,runs:2});
 assert.equal(n.shards,0);assert.equal(n.charm,'none');assert.equal(n.contract,'standard');assert.equal(n.wins,2);
 assert.deepEqual(n.unlocked,['none']);
});
test('charms are immutable run-local sidegrades; difficulty bonus is bounded and explicit',()=>{
 assert.throws(()=>g21Loadout({charm:'fake',contract:'standard'}),/Invalid/);
 const make=charm=>new G21Progression(0,'warGauntlets',{charm,contract:'peril'}),use=(s,id)=>s.use(1,id,()=>{});
 const w=make('wayfarer');use(w,'dash');use(w,'brace');assert.equal(w.snapshot(1,true).abilities[0].readyTick,211);assert.equal(w.brace(2,20),5);
 const s=make('sentinel');use(s,'dash');use(s,'brace');assert.equal(s.snapshot(1,true).abilities[0].readyTick,271);assert.equal(s.brace(2,20),8);
 const e=make('ember');use(e,'weaponArt');assert.equal(e.commit(2).firstBonus,13);assert.equal(e.snapshot(2,true).abilities[2].readyTick,1021);
 const p=make('pilgrim');use(p,'weaponArt');assert.equal(p.commit(2).firstBonus,8);assert.equal(p.recoveryBonus(),3);
 assert.equal(g21IncomingBonus(20,'peril'),4);assert.equal(g21IncomingBonus(20,'relentless'),7);
 const input={charm:'ember',contract:'peril'},x=new G21Progression(0,'claws',input);input.charm='none';assert.equal(x.snapshot(0,true).loadout.charm,'ember');
});
test('later objectives require distinct checkpoints and kills while inside; bounded relic rewards',()=>{
 const s=new G21Progression(0,'warGauntlets'),events=[],bounds={minX:330,maxX:870,minZ:460,maxZ:740},center={x:600,y:600};
 const step=(tick,kills,p=center)=>s.advance(tick,0,kills,p,bounds,e=>events.push(e),()=>{});
 for(const due of [720,2700,5400,9000]){step(due,0);step(due+1800,0);}
 step(12600,0);let o=s.snapshot(12600,true).objective;assert.equal(o.kind,'pilgrimage');
 step(12601,0,o.position);let next=s.snapshot(12601,true).objective;assert.equal(next.progress,1);assert.notDeepEqual(next.position,o.position);
 step(12602,0,o.position);assert.equal(s.snapshot(12602,true).objective.progress,1);
 step(12603,0,next.position);assert.equal(s.snapshot(12603,true).relics.pilgrimage,1);assert.equal(s.snapshot(12603,true).objectivesCompleted,1);
 step(16200,0);o=s.snapshot(16200,true).objective;assert.equal(o.kind,'lastStand');
 step(16201,2,center);assert.equal(s.snapshot(16201,true).objective.progress,0);
 step(16202,3,o.position);assert.equal(s.snapshot(16202,true).objective.progress,1);
 step(16203,5,o.position);assert.equal(s.snapshot(16203,true).relics.lastStand,1);assert.equal(s.snapshot(16203,true).objectivesCompleted,2);
 s.use(16204,'dash',()=>{});assert.equal(s.snapshot(16204,true).abilities[0].readyTick,16204+225);
 s.use(16204,'brace',()=>{});assert.equal(s.brace(16205,20),7);
});
test('actual combat locks loadout and contract damage bonus; legacy G20 has no meta profile',()=>{
 const options={runId:'contract',seed:0,profile:'g17OpenCrossing',playtestFeel:true,combatEvolution:true};
 assert.equal(createG16Run(options).snapshot().contentProgression,undefined);
 const run=createG16Run({...options,contentProgression:true,loadout:{charm:'sentinel',contract:'relentless'}});
 let found=false;for(let i=0;i<3600;i++){const s=run.snapshot();if(s.status!=='running')break;
  const events=run.step({autoEngage:true});
  for(const e of events)if(e.kind==='contact'&&e.targetId===0&&e.hpDamage>0){assert.ok(e.g21ContractBonus>0);found=true;}
  if(found)break;
 }
 assert.ok(found,'no actual incoming contract damage');assert.deepEqual(run.snapshot().contentProgression.loadout,{charm:'sentinel',contract:'relentless'});
});
