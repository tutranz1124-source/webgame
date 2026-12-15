import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createIdentityMarkers,visualArchetype} from './g37-identity-view.mjs';
import {evolvedContactVariant} from './g20-combat-cues.mjs';
import {createReforgedImpacts} from './g18-impact-vfx.mjs';
import {createG16Run} from './g16-diagnostic.mjs';
const p={x:600,y:600},bounds={minX:330,maxX:870,minZ:460,maxZ:740};
const types=['stalker','ironbound','hexcaster','stalker','ironbound','hexcaster'];
const actors=types.map((g21Variant,i)=>({id:i+1,state:'active',species:'abyssCrawler',g21Variant,position:{x:400+i*25,y:600},radius:10}));
actors.push({id:7,state:'active',species:'stoneback',g22Modifier:'champion',position:p,radius:14},{id:8,state:'active',species:'stoneback',guardian:true,position:p,radius:14});
const slots=['weapon','head','body','hands','feet','ring','amulet'].map((slot,i)=>({slot,id:i+1}));
const items=slots.map(({slot,id})=>({slot,id,rarity:id%6}));
const snapshot={runId:'visual',tick:30,status:'running',weaponId:'warGauntlets',bounds,player:{position:p},creatures:actors,idle:{endless:true,loot:{slots,items}},contentProgression:{evolution:{id:'flameMonk'}},expedition:{region:{id:'forge'}},ultimate:{primedUntil:100}};
test('archetype identity has stable precedence and bounded instanced presentation',()=>{
 assert.equal(visualArchetype(actors[7]),'guardian');assert.equal(visualArchetype(actors[6]),'champion');assert.equal(visualArchetype(actors[1]),'ironbound');
 const scene=new T.Scene(),fx=createIdentityMarkers(T,scene),before=JSON.stringify(snapshot);
 fx.update(snapshot);const d=fx.diagnostics();assert.ok(d.visible);assert.ok(d.counts.spike>0&&d.counts.plate>0&&d.counts.gem>0&&d.counts.ring>0);
 const group=scene.children[0],meshes=group.children.slice();assert.equal(meshes.length,4);assert.ok(meshes.every(m=>m.isInstancedMesh));
 const versions=meshes.map(m=>m.instanceMatrix.version);fx.update(snapshot);assert.deepEqual(meshes.map(m=>m.instanceMatrix.version),versions);
 for(let tick=31;tick<120;tick++){fx.update({...snapshot,tick,weaponId:['warGauntlets','dualBlades','claws'][tick%3]});const d=fx.diagnostics();for(const [id,n] of Object.entries(d.counts))assert.ok(n<=d.capacity[id]);}
 assert.deepEqual(group.children,meshes);assert.equal(JSON.stringify(snapshot),before);
 fx.update(snapshot,false);assert.equal(fx.diagnostics().visible,false);assert.ok(meshes.every(m=>m.count===0));
 fx.update({...snapshot,idle:{endless:false}},true);assert.equal(fx.diagnostics().visible,false);
 fx.dispose();fx.dispose();assert.equal(scene.children.length,0);
});
test('ultimate palette is selected only on real positive hero contacts and legacy cue remains intact',()=>{
 const e={kind:'contact',sourceId:0,targetId:1,hpDamage:12,result:'hit',g23Ultimate:true,g23DamageBonus:10};
 for(const [weaponId,style] of [['warGauntlets','earthshatter'],['dualBlades','astralSever'],['claws','nightfall']]){
  const s={combatEvolution:{profile:'g20'},weaponId};
  assert.equal(evolvedContactVariant(s,e,[],true),style);assert.equal(evolvedContactVariant(s,e,[]),'ultimate');
  assert.equal(evolvedContactVariant(s,{...e,hpDamage:0},[],true),null);assert.equal(evolvedContactVariant(s,{...e,sourceId:2},[],true),null);
  const scene=new T.Scene(),fx=createReforgedImpacts(T,scene,{identity:true});
  fx.update({...s,tick:0,status:'running',runId:'vfx'},[]);
  const hit={...e,runId:'vfx',tick:1,eventId:1,attackId:1,windowId:0,definitionId:'gauntletStraight',targetPosition:p,direction:{x:1,y:0}};
  fx.update({...s,tick:1,status:'running',runId:'vfx'},[hit]);assert.equal(fx.diagnostics().rows[0].style,style);
  fx.update({...s,tick:1,status:'running',runId:'vfx'},[hit]);assert.equal(fx.diagnostics().accepted,1);fx.dispose();
 }
});
test('actual simulation snapshots and checkpoint remain byte-identical with visual markers enabled',()=>{
 const opts={runId:'g37',seed:0,weaponId:'warGauntlets',profile:'g17OpenCrossing',playtestFeel:true,combatEvolution:true,contentProgression:true,expeditionContent:true,idleProgression:true,camp:{materials:20,attackRank:0,hpRank:0,goldRank:0},endless:true};
 const a=createG16Run(opts),b=createG16Run(opts),scene=new T.Scene(),fx=createIdentityMarkers(T,scene,{reduced:true});
 try{for(let i=0;i<1800;i++){const input={autoEngage:true,...(i===0?{idle:{runId:opts.runId,loot:{craft:'weapon'}}}:{})};assert.deepEqual(a.step(input),b.step(input));if(i%6===0)fx.update(a.snapshot());}
 assert.deepEqual(a.checkpoint(),b.checkpoint());assert.ok(a.snapshot().xp>0);}finally{fx.dispose();}
});
