import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {g16WeaponSkillRules} from '../src/core/bridgebound-g16.ts';
import {WEAPON_SKILL_TRIAL} from '../src/core/bridgebound-weapon-skills.ts';
const [p2,mixed,b]=process.argv.slice(2);
assert.ok(p2&&mixed&&b,'three exact detached worktrees required');
const load=(root,path)=>import(pathToFileURL(resolve(root,path)).href);
const {createRunHost}=await load(p2,'bridgebound/run-host.mjs');
const {planBridgeboundInvestment}=await load(p2,'src/core/bridgebound-investment.ts');
const {BridgeboundRun:Mixed}=await load(mixed,'src/core/bridgebound.ts');
const {buildRenaissanceSkillVariants,matchesCommittedSkillRules}=await load(b,'experiments/three-lab/creature/animation/bridgebound-renaissance-contract.mjs');
const limit=18000;
function recorder(){
 let cursor=0,xp=0,received=0,heal=0,first=null,purchases=0,outgoing=0,choices=0,last=null;
 const milestones={};
 return {observe(s,events){
  for(const e of events){
   assert.equal(e.runId,s.runId);assert.equal(e.tick,s.tick);assert.equal(e.eventId,++cursor);
   if(e.kind==='kill')xp+=e.xp;
   if(e.kind==='contact'&&e.targetId===0)received+=e.hpDamage;
   if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0)outgoing++;
   if(e.kind==='skillPurchased')purchases++;
   if(e.kind==='blessingChosen'){heal+=e.actualHeal;choices++;}
  }
  assert.equal(s.xp,xp);assert.equal(s.player.hp,100-received+heal);
  if(s.earnedSkillPoints>0&&first===null)first=s.tick;
  // Some early published snapshots omit earnedSkillPoints.
  if(first===null&&s.xp>=120)first=s.tick;
  if([3600,7200,18000].includes(s.tick))milestones[s.tick]={hp:s.player.hp,xp:s.xp};
  last=s;
 },result(){assert.ok(last);return {tick:last.tick,status:last.status,hp:last.player.hp,xp,first,purchases,outgoing,received,heal,choices,bounds:last.bounds,milestones};}};
}
function runP2(seed,policy){
 const r=recorder();let fault=null;
 const host=createRunHost({onStep:r.observe,onError:e=>{fault=e;}});
 host.start(seed,{scheduleFrames:false,investment:policy==='technique'?{plan:'technique',element:'fire'}:null});
 while(host.snapshot().tick<limit&&host.snapshot().status==='running'){assert.equal(host.advance(1/60),1);if(fault)throw fault;}
 assert.equal(host.diagnostics().faulted,false);const row=r.result();host.dispose();return row;
}
function runCore(seed,scenario,kind){
 const run=kind==='published'?new Mixed('mixed-'+seed,seed,'breach'):new BridgeboundRun('g16-'+seed,seed,scenario==='mixed'?'breach':'steady','classic','baseline','baseline','none','warGauntlets','none','baseline','none','grandCrossing','balanced');
 const r=recorder();
 for(let i=0;i<limit&&run.snapshot().status==='running';i++){
  const s=run.snapshot();let input={movement:{x:0,y:0},autoEngage:true};
  if(scenario==='mixed'){
   const skill=s.skills.find(x=>x.available);
   if(skill)input.purchase={runId:s.runId,skillId:skill.id};
   if(s.attunementAvailable)input.attune={runId:s.runId,element:'fire'};
  }else if(scenario==='technique')input=planBridgeboundInvestment(s,{runId:s.runId,plan:'technique',element:'fire'},input);
  const es=run.step(input);r.observe(run.snapshot(),es);
 }
 return r.result();
}
const rows=[];
for(const scenario of ['off','technique','mixed'])for(let seed=0;seed<10;seed++){
 rows.push({scenario,seed,kind:'published',...(scenario==='mixed'?runCore(seed,scenario,'published'):runP2(seed,scenario))});
 rows.push({scenario,seed,kind:'g16',...runCore(seed,scenario,'g16')});
}
assert.equal(rows.length,60);
const compatibility=[];
for(const id of Object.keys(WEAPON_SKILL_TRIAL)){
 const profile='grandCrossingHammerTrial';
 const variants=buildRenaissanceSkillVariants({weaponId:id,catalog:WEAPON_SKILL_TRIAL,ruleFactory:(id,owned,opening,specialization)=>g16WeaponSkillRules(id,owned,opening,specialization,profile),opening:'midgameTrial',specializationProfile:'specializationTrial'});
 assert.ok(variants?.length);
 const run=new BridgeboundRun('compat-'+id,0,'breach','riposte','viabilityTrial','momentumTrial','none',id,'skillTrial','midgameTrial','specializationTrial',profile,'balanced');
 let starts=0;
 for(let i=0;i<limit&&run.snapshot().status==='running';i++){
  const s=run.snapshot(),skill=s.weaponSkills.find(x=>x.available);
  const es=run.step({autoEngage:true,...(skill?{weaponPurchase:{runId:s.runId,skillId:skill.id}}:{}),...(s.weaponSpecialization.available?{specialize:{runId:s.runId,specialization:'resolve'}}:{})});
  for(const e of es)if(e.kind==='attackStarted'&&e.sourceId===0){assert.ok(matchesCommittedSkillRules(e.attack.weaponSkills,variants),id+' historical variant mismatch');starts++;}
 }
 assert.ok(starts>0);compatibility.push({id,starts,variants:variants.length,tick:run.snapshot().tick,hp:run.snapshot().player.hp});
}
const summary=['off','technique','mixed'].map(scenario=>({scenario,arms:['published','g16'].map(kind=>{
 const rs=rows.filter(r=>r.scenario===scenario&&r.kind===kind);
 return {kind,first:rs.filter(r=>r.first!==null).length,survive120:rs.filter(r=>r.milestones[7200]?.hp>0).length,survive300:rs.filter(r=>r.milestones[18000]?.hp>0).length,meanXp:rs.reduce((s,r)=>s+r.xp,0)/10,meanReceived:rs.reduce((s,r)=>s+r.received,0)/10,meanHeal:rs.reduce((s,r)=>s+r.heal,0)/10,hp:rs.map(r=>r.hp)};
})}));
mkdirSync('preview',{recursive:true});
writeFileSync('preview/g16-a-published-comparison.json',JSON.stringify({schema:1,scope:'exact published source core and P2 fixed-step native host; Mixed reproduces actual input policy; no browser, human input or renderer; G16 isolates profile with matched baseline settings',rows,summary,compatibility},null,2)+'\n');
console.log('G16_A_PUBLISHED_COMPARISON',JSON.stringify({rows:rows.length,summary,compatibility}));
