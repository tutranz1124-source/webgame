// C renderer verification of exact B varied gait trajectories. No hero pose
// sampling or repeated B repeat/reset tests; measure actual mesh vertices.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundCrawler as crawler} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
import {crawlerFootMetrics} from './bridgebound-crawler-foot-metrics.mjs';
const expected=[["warGauntlets",2,82,1280,225,12,1264034285,20564,0,9.516663670052575,9.002601637045188,2.6448731713941296],["warGauntlets",3,88,1290,237,12,2641839645,13520,0,9.229137737645893,8.278011841597053,2.6448773554838083],["warGauntlets",5,74,1280,225,11,1789151290,18496,1,9.276405685680873,8.186102371453428,2.6448632825631577],["dualBlades",2,84,1280,253,12,1665866392,18009,0,9.15305544301494,8.282390218718293,2.6447215182783954],["dualBlades",3,92,1290,257,12,2240342214,14483,0,9.686015594015133,8.278033817881296,2.644877442811633],["dualBlades",5,67,1290,257,11,1528444289,16924,1,9.561972942767248,7.7412998345287845,2.64437550301385],["claws",2,81,1280,255,12,1052936286,14111,0,9.831792682190066,8.888267024307133,2.6448761898723725],["claws",3,76,1290,257,12,2362598174,11330,0,9.463952329531642,7.810853741533676,2.644870257991082],["claws",5,73,1300,257,11,3342132046,13536,1,9.581060025500996,7.7429369543158915,2.644783599321591],["warhammer",2,79,1280,141,12,1601234034,19549,0,10.03631157140623,8.814418748432868,2.64487716021758],["warhammer",3,96,1300,141,12,2520430457,12350,0,9.3673236321697,7.926072493270689,2.6447606750128503],["warhammer",5,79,1280,140,11,2886136802,17017,0,9.45376437897224,9.220165478609532,2.6448410317492805],["chainWhip",2,78,1260,251,12,3822946864,23245,1,19.126909318680205,8.463764238631564,2.6448686299149107],["chainWhip",3,82,1290,256,12,3333735212,17975,0,9.826379377740151,7.74875717743151,2.6448254074082005],["chainWhip",5,83,1270,253,11,3351956208,20269,0,9.294814354290526,7.826020439228174,2.6443548880378223],["spear",2,82,1280,253,12,3049240604,21006,0,9.719212604143895,7.898776053786989,2.6447234150973173],["spear",3,100,1300,258,12,2745095966,11360,0,9.378993577231652,7.925672576702616,2.6448478309405314],["spear",5,76,1280,254,11,2077938563,20953,1,9.155512225486351,7.9338711744170425,2.644145804410239]];
const scenarios={2:['orbit','balanced'],3:['reversal','survival'],5:['diagonal','manual']};
function movement(i,name){
 if(name==='orbit')return i%900<240?(i%240)*Math.PI/120:null;
 if(name==='reversal')return i%480<144?Math.floor(i/12)%2*Math.PI+Math.PI/4:null;
 return i%720<180?(Math.floor(i/45)%4)*Math.PI/2+Math.PI/4:null;
}
const fresh=()=>({frames:0,samples:0,clamps:0,minFloor:Infinity,maxOverhang:0,penetrationFrames:0,overhangFrames:0,groundedSoles:0,maxSolved:0,maxTargetError:0});
test('exact B36bfea3 varied trajectories: compact, continuous and reduced actual mesh soles',()=>{
 const out=[];
 for(const [id,seed,hp,xp,contacts,blessings,hash,frames,clamps,...maxima] of expected){
  const [name,policy]=scenarios[seed],g=id==='warGauntlets',runId='g16-b-varied-'+id+'-'+name;
  const run=new BridgeboundRun(runId,seed,'breach','riposte','viabilityTrial','momentumTrial','none',id,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial','grandCrossingHammerTrial',policy);
  const rigs=[0,1,2].map(()=>createBridgeboundCrawler(THREE,mergeGeometries)),metrics=[fresh(),fresh(),fresh()];
  let maps=rigs.map(()=>new Map()),rx=null,motionHash=2166136261,hitCount=0,choiceCount=0;
  try{
   for(let i=0;i<18000;i++){
    const prior=run.snapshot(),angle=movement(i,name),skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(k=>prior.skills.some(s=>s.id===k&&s.available)):prior.weaponSkills?.find(s=>s.available)?.id;
    const input={autoEngage:angle===null,...(angle!==null?{movement:{x:Math.cos(angle),y:Math.sin(angle)}}:{}),...(skill?(g?{purchase:{runId,skillId:skill}}:{weaponPurchase:{runId,skillId:skill}}):{}),...(g&&prior.attunementAvailable?{attune:{runId,element:'fire'}}:{}),...(prior.weaponSpecialization?.available?{specialize:{runId,specialization:'resolve'}}:{})};
    const offer=prior.g16.blessings.offer;if(policy==='manual'&&offer&&offer.sequence%2===1)input.blessing={runId,sequence:offer.sequence,choice:prior.player.hp<=65?'vitality':'fortitude'};
    const events=run.step(input),s=run.snapshot(),r=reactions(rx,s,events);assert.ok(r&&!r.gap);rx=r.state;
    hitCount+=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0).length;choiceCount+=events.filter(e=>e.kind==='blessingChosen').length;
    for(const n of [s.player.position.x,s.player.position.y])motionHash=Math.imul(motionHash^Math.round(n*1000),16777619)>>>0;
    assert.equal(s.status,'running');const next=rigs.map(()=>new Map());
    for(const actor of s.creatures.filter(a=>a.species==='abyssCrawler'&&a.state==='active')){
     const opts={snapshot:s,actorId:actor.id,rules,reactionState:rx,renaissanceMotion:true,renaissanceCrawlerCompactGait:true};
     const poses=rigs.map((_,j)=>crawler(maps[j].get(actor.id)?.state,{...opts,renaissanceCrawlerContinuousGait:j>0,reduced:j===2}));
     assert.ok(poses.every(Boolean));let focus=s.tick%30===0||poses.some(p=>p.frame.unreachable);
     for(let j=0;j<3;j++){
      const p=poses[j],f=p.frame,m=metrics[j],old=maps[j].get(actor.id)?.frame;next[j].set(actor.id,p);m.frames++;m.clamps+=f.unreachable;
      assert.deepEqual(f.root,[actor.position.x,0,actor.position.y]);assert.equal(f.attackId,actor.attack?.id??null);assert.equal(f.phase,poses[0].frame.phase);
      for(let k=0;k<4;k++){const l=f.legs[k];m.maxTargetError=Math.max(m.maxTargetError,Math.hypot(...l.end.map((n,d)=>n-l.target[d])));
       if(old){const d=Math.hypot(l.end[0]-old.legs[k].end[0],l.end[2]-old.legs[k].end[2]);if(d>m.maxSolved){m.maxSolved=d;focus=true;}}
      }
     }
     if(focus)for(let j=0;j<3;j++){
      const rig=rigs[j],m=metrics[j];assert.ok(rig.update(poses[j].frame));const sole=crawlerFootMetrics(THREE,rig.root,s.bounds);
      m.samples++;m.minFloor=Math.min(m.minFloor,sole.minY);m.maxOverhang=Math.max(m.maxOverhang,sole.overhang);m.penetrationFrames+=Number(sole.minY< -1e-5);m.overhangFrames+=Number(sole.overhang>1e-5);m.groundedSoles+=sole.grounded;
     }
    }
    maps=next;
   }
   const end=run.snapshot();assert.equal(end.tick,18000);assert.equal(end.player.hp,hp);assert.equal(end.xp,xp);assert.equal(hitCount,contacts);assert.equal(choiceCount,blessings);assert.equal(motionHash,hash);
   assert.deepEqual(metrics.map(m=>m.frames),[frames,frames,frames]);assert.deepEqual(metrics.map(m=>m.clamps),[clamps,0,0]);assert.ok(metrics.every(m=>m.samples===metrics[0].samples&&m.samples>0));
   for(let j=0;j<3;j++)assert.ok(Math.abs(metrics[j].maxSolved-maxima[j])<1e-6);
   out.push({id,seed,name,policy,hp,xp,contacts,blessings,motionHash,compact:metrics[0],continuous:metrics[1],reduced:metrics[2]});
  }finally{rigs.forEach(r=>r.dispose());}
 }
 assert.equal(out.length,18);for(const row of out)console.log('G16_C_VARIED_SOLES '+JSON.stringify(row));
});
