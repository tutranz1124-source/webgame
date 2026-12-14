// B diagnostic: actual calibrated runs; no geometry/host acceptance or forced progress.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundCrawler as crawler} from './animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {advanceRenaissanceImpacts as impacts} from './animation/bridgebound-renaissance-impacts.mjs';
const profile='grandCrossingHammerTrial',ids=['warGauntlets','dualBlades','claws','warhammer','chainWhip','spear'];
const scenarios=[{seed:2,name:'orbit',policy:'balanced'},{seed:3,name:'reversal',policy:'survival'},{seed:5,name:'diagonal',policy:'manual'}];
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const planar=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`length ${a} vs ${b}`);
function movement(i,name){
 if(name==='orbit')return i%900<240?(i%240)*Math.PI/120:null;
 if(name==='reversal')return i%480<144?Math.floor(i/12)%2*Math.PI+Math.PI/4:null;
 return i%720<180?(Math.floor(i/45)%4)*Math.PI/2+Math.PI/4:null;
}
function check(p,s,actor){
 assert.ok(p,`sampler failed ${s.tick}/${actor.id}`);
 const f=p.frame;assert.deepEqual(f.root,[actor.position.x,0,actor.position.y]);assert.equal(f.attackId,actor.attack?.id??null);
 if(actor.attack?.phase==='contact')assert.equal(f.yaw,Math.atan2(actor.attack.heading.x,actor.attack.heading.y));
 for(const [limbs,upper,lower] of [[f.arms,16,12],[f.legs,15,16]])for(const l of limbs){
  assert.ok([...l.root,...l.joint,...l.end,...l.target].every(Number.isFinite));
  near(distance(l.root,l.joint),upper*f.scale);near(distance(l.joint,l.end),lower*f.scale);
 }
 for(const l of f.legs){assert.ok(l.target[0]>=s.bounds.minX&&l.target[0]<=s.bounds.maxX&&l.target[2]>=s.bounds.minZ&&l.target[2]<=s.bounds.maxZ&&l.target[1]>=0);}
}
const metrics=()=>({frames:0,clamps:0,armClamps:0,legClamps:0,maxState:0,maxSolved:0,maxTargetError:0,minEndpointY:0,plantedMove:0,plantedChecks:0,max:{},firstClamp:null});
function measure(m,p,old,s,actor,continuous){
 const f=p.frame;m.frames++;m.clamps+=f.unreachable;m.armClamps+=f.arms.filter(l=>l.clamped).length;m.legClamps+=f.legs.filter(l=>l.clamped).length;
 if(f.unreachable&&!m.firstClamp)m.firstClamp={tick:s.tick,actorId:actor.id,phase:f.phase,legs:f.legs};
 for(let k=0;k<4;k++){
  const l=f.legs[k],foot=p.state.feet.feet[k];m.maxTargetError=Math.max(m.maxTargetError,distance(l.target,l.end));m.minEndpointY=Math.min(m.minEndpointY,l.end[1]);
  if(!old)continue;
  const last=old.state.feet.feet[k],stateDelta=Math.hypot(foot.x-last.x,foot.z-last.z),solvedDelta=planar(l.end,old.frame.legs[k].end);
  for(const [key,value] of [['maxState',stateDelta],['maxSolved',solvedDelta]])if(value>m[key]){m[key]=value;m.max[key]={tick:s.tick,actorId:actor.id,foot:k,phase:f.phase,delta:value};}
  // No movement of a genuinely planted foot on consecutive ordinary ticks.
  if(continuous&&!old.state.feet.reduced&&!p.state.feet.reduced&&!last.step&&!foot.step&&Math.hypot(p.state.x-old.state.x,p.state.z-old.state.z)<=p.state.scale*28){m.plantedChecks++;if(stateDelta>1e-9)m.plantedMove++;}
 }
}
test('G16 continuous crawler: distinct natural trajectories, fixed IK, repeat and reset semantics',()=>{
 const rows=[];
 for(const id of ids)for(const sc of scenarios){
  const g=id==='warGauntlets',runId='g16-b-varied-'+id+'-'+sc.name,run=new BridgeboundRun(runId,sc.seed,'breach','riposte','viabilityTrial','momentumTrial','none',id,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial',profile,sc.policy);
  const row={id,...sc,tick:0,hp:100,xp:0,contacts:0,blessings:0,healed:0,damage:0,manual:0,expiry:0,repeat:0,gapReset:0,runReset:0,motionHash:2166136261,control:metrics(),continuous:metrics(),reduced:metrics()};
  let rx=null,ix=null,maps=[new Map(),new Map(),new Map()],twoAgo=new Map();
  for(let i=0;i<18000;i++){
   const prev=run.snapshot(),angle=movement(i,sc.name),skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(k=>prev.skills.some(s=>s.id===k&&s.available)):prev.weaponSkills?.find(s=>s.available)?.id;
   const input={autoEngage:angle===null,...(angle!==null?{movement:{x:Math.cos(angle),y:Math.sin(angle)}}:{}),...(skill?(g?{purchase:{runId,skillId:skill}}:{weaponPurchase:{runId,skillId:skill}}):{}),...(g&&prev.attunementAvailable?{attune:{runId,element:'fire'}}:{}),...(prev.weaponSpecialization?.available?{specialize:{runId,specialization:'resolve'}}:{})};
   const offer=prev.g16.blessings.offer;if(sc.policy==='manual'&&offer&&offer.sequence%2===1)input.blessing={runId,sequence:offer.sequence,choice:prev.player.hp<=65?'vitality':'fortitude'};
   const events=run.step(input),s=run.snapshot(),r=reactions(rx,s,events),q=impacts(ix,s,events);assert.ok(r&&!r.gap&&q&&!q.gap);rx=r.state;ix=q.state;
   const hits=events.filter(e=>e.kind==='contact'&&e.hpDamage>0),choices=events.filter(e=>e.kind==='blessingChosen');
   assert.deepEqual(q.accepted.map(e=>e.eventId),hits.map(e=>e.eventId));assert.deepEqual(q.blessings.map(e=>e.eventId),choices.map(e=>e.eventId));
   row.tick=s.tick;row.hp=s.player.hp;row.xp=s.xp;row.contacts+=hits.filter(e=>e.sourceId===0).length;row.blessings+=choices.length;row.healed+=q.blessings.reduce((n,b)=>n+b.actualHeal,0);row.damage+=hits.filter(e=>e.targetId===0).reduce((n,e)=>n+e.hpDamage,0);row.manual+=choices.filter(e=>e.source==='manual').length;row.expiry+=choices.filter(e=>e.source==='expiry').length;
   assert.equal(row.hp,100-row.damage+row.healed);
   for(const n of [s.player.position.x,s.player.position.y])row.motionHash=Math.imul(row.motionHash^Math.round(n*1000),16777619)>>>0;
   if(s.status!=='running')break;
   const next=[new Map(),new Map(),new Map()];
   for(const actor of s.creatures.filter(a=>a.species==='abyssCrawler'&&a.state==='active')){
    const base={snapshot:s,actorId:actor.id,rules,reactionState:rx,renaissanceMotion:true,renaissanceCrawlerCompactGait:true};
    for(let j=0;j<3;j++){
     const opts={...base,renaissanceCrawlerContinuousGait:j>0,reduced:j===2},old=maps[j].get(actor.id),p=crawler(old?.state,opts);check(p,s,actor);next[j].set(actor.id,p);
     measure([row.control,row.continuous,row.reduced][j],p,old,s,actor,j===1);
     if(j>0&&(s.tick%37===0||!old)){
      const repeat=crawler(p.state,opts);assert.deepEqual(repeat,p,`same tick ${id}/${sc.name}/${actor.id}/${s.tick}`);row.repeat++;
     }
     if(j===1&&s.tick%113===0&&twoAgo.has(actor.id)){
      const gap=crawler(twoAgo.get(actor.id).state,opts);check(gap,s,actor);assert.equal(gap.state.feet.group,null);assert.ok(gap.state.feet.feet.every(f=>f.step===null&&f.y===0));row.gapReset++;
     }
     if(j===1&&row.runReset===0){
      const opts2={...opts,snapshot:{...s,runId:runId+'-fresh'},reactionState:null};
      assert.deepEqual(crawler(p.state,opts2),crawler(null,opts2));row.runReset++;
     }
    }
    const a=next[0].get(actor.id).frame,b=next[1].get(actor.id).frame;assert.equal(b.yaw,a.yaw);assert.equal(b.phase,a.phase);
   }
   twoAgo=maps[1];maps=next;
  }
  rows.push(row);
 }
 console.log('G16_B_VARIED '+JSON.stringify(rows));
 mkdirSync('preview',{recursive:true});writeFileSync('preview/g16-b-crawler-varied.json',JSON.stringify(rows));
 assert.equal(rows.length,18);
 for(const id of ids)assert.equal(new Set(rows.filter(r=>r.id===id).map(r=>r.motionHash)).size,3);
 for(const r of rows){assert.ok(r.contacts>0&&r.continuous.frames>0&&r.repeat>0&&r.gapReset>0&&r.runReset===1);assert.equal(r.continuous.plantedMove,0);}
});
