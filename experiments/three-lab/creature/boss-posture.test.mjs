import test from 'node:test';
import assert from 'node:assert/strict';
import {bossFormWeight,sampleBossAccent,composeBossPosture} from './animation/boss-accent.mjs';
import {sampleBossDetails} from './run-combat-details.mjs';
import {enemyPersonality,enemyArmOffsets} from './enemy-personality.mjs';
import {enemyAct} from '../motion.mjs';
const approach=Object.freeze({phase:'approach',wind:0,recovery:0,warning:null});
const wind=Object.freeze({phase:'windup',wind:.8,recovery:0,warning:Object.freeze({kind:'lane',attackKind:'inspection',x:1,z:2,endX:5,endZ:9,radius:24,progress:.8})});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
test('matching C track weight is the only interpolated form value; invalid or stale falls back',()=>{
 for(const w of [0,.2,1,1.9,2])assert.equal(bossFormWeight(3,{tier:3,weight:w}),w);
 for(const m of [null,{tier:2,weight:.3},{tier:3,weight:NaN}])assert.equal(bossFormWeight(3,m),2);
 assert.equal(bossFormWeight(3,{tier:3,weight:100}),2);assert.equal(bossFormWeight(1,{tier:1,weight:-1}),0);assert.equal(bossFormWeight(4,{tier:4,weight:2}),0);
});
test('form start matches old tier, completion matches target and both detail and crest share weight',()=>{
 const before=sampleBossAccent({act:approach,tier:1}),start=sampleBossAccent({act:approach,tier:3,metamorph:{tier:3,weight:0}});
 assert.deepEqual(start,before);
 assert.deepEqual(sampleBossAccent({act:approach,tier:3,metamorph:{tier:3,weight:2}}),sampleBossAccent({act:approach,tier:3}));
 for(let i=0;i<=120;i++){const weight=i/60,m={tier:3,weight},a=sampleBossAccent({act:approach,tier:3,metamorph:m}),d=sampleBossDetails({tier:3},approach,false,m);near(a.crestScale,1+.06*weight);near(d.cranialScale,1+.045*weight);near(d.tintStrength,.13*weight);}
});
test('attack phase and locked attack tier are not eased with cosmetic tier',()=>{
 const m={tier:3,weight:0},base=sampleBossAccent({act:wind,tier:1}),trans=sampleBossAccent({act:wind,tier:3,metamorph:m});
 assert.deepEqual(base,trans);
 const d=sampleBossDetails({tier:3,attackTier:2},wind,false,m),end=sampleBossDetails({tier:3,attackTier:2},wind,false,{tier:3,weight:2});
 near(d.crestScale,1+.15*.8);assert.equal(d.eyeOpen,end.eyeOpen);assert.equal(wind.warning.radius,24);
});
test('body and arm composition is bounded additive and does not mutate existing enemy pose or warnings',()=>{
 const base=enemyPersonality('reject',wind,{moving:false}),before=JSON.stringify(base),warning=JSON.stringify(wind);
 const accent=sampleBossAccent({act:wind,tier:3,metamorph:{tier:3,weight:1.2},stage:'containment'});
 const p=composeBossPosture(base,accent);
 assert.ok(p.bodyY<base.bodyY&&p.armLift>base.armLift);
 assert.ok(Math.abs(p.pitch-base.pitch)<=.1&&Math.abs(p.roll-base.roll)<=.06+1e-9);
 for(const k of ['core','jaw','armSpread','armForward','armSwing','handScale','tension'])assert.deepEqual(p[k],base[k]);
 assert.equal(JSON.stringify(base),before);assert.equal(JSON.stringify(wind),warning);
 assert.ok(Number.isFinite(enemyArmOffsets(p,1).y));
 assert.equal(composeBossPosture(base,{body:{y:NaN,pitch:0,roll:0},armLift:0}),base);
});
test('reduced, emergence and death neutralize accents; reduced details settle accepted form',()=>{
 const base=enemyPersonality('reject',wind,{},true),m={tier:3,weight:0};
 for(const extra of [{reduced:true},{defeated:true},{act:{...wind,emerging:true}}])assert.equal(composeBossPosture(base,sampleBossAccent({act:wind,tier:3,metamorph:m,...extra})),base);
 assert.deepEqual(sampleBossDetails({tier:3},wind,true,m),sampleBossDetails({tier:3},wind,true));
});
test('enemyAct optional track adds only cosmetic pose, preserving exact warning footprint',()=>{
 const e={id:7,x:20,y:20,hp:100,elite:{phase:'windup',remaining:.65},boss:{tier:2,laneEnd:{x:100,y:200}}};
 const rules={elite:{windup:1.3,recovery:1.8,radius:84},spawn:.45};
 const warning={id:7,kind:'inspection',x:20,y:20,endX:100,endY:200,radius:24,progress:.5};
 const legacy=enemyAct(e,1,rules,900,warning),p=enemyAct(e,1,rules,900,warning,null,{bossAccent:true,tier:3,metamorph:{tier:3,weight:.4}});
 const {bossPose,...rest}=p;assert.deepEqual(rest,legacy);assert.deepEqual(bossPose,sampleBossAccent({act:legacy,tier:3,metamorph:{tier:3,weight:.4}}));
 assert.equal(rest.warning.radius,24);assert.equal(rest.warning.endZ,200);
});
