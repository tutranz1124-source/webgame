import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL as catalog,weaponSkillRules} from '../../../src/core/bridgebound-weapon-skills.ts';
import {sampleArsenalKinematics as sample} from './animation/bridgebound-arsenal-kinematics.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function addTarget(run,id,p){run.actors.push({id,species:'abyssCrawler',hp:36,position:{x:p.player.position.x+30,y:p.player.position.y},state:'active',stageTick:0,queuedTick:0,anchor:null,attempts:1,attack:null,staggerUntil:100000,staggerUsed:false,burn:null,preferredAnchor:null,siegeOrderId:null,role:'pursuer',flankSign:1,readySince:null});}
test('controlled earned-XP A30 skill commitments drive exact animation windows and fixed grips',()=>{
 const rows=[];
 for(const id of Object.keys(catalog)){
  const runId='skill-pose-'+id,run=new BridgeboundRun(runId,0,'breach','classic','baseline','baseline','none',id,'skillTrial'),control=new BridgeboundRun(runId,0,'breach','classic','baseline','baseline','none',id,'skillTrial');
  // Identical controlled encounter as A30 owner test. No XP/points granted.
  run.nextSpawnTick=control.nextSpawnTick=100000;
  let serial=1,prev=null,muted=null,earned=0,spent=0,cursor=0;const owned=new Set(),committed=new Map(),stats={id,frames:0,first:0,second:0,bleed:0,guardReady:0,shortened:0,fullBuildStarts:0,maxCorrection:0};
  for(let i=0;i<18000;i++){
   const p=run.snapshot();if(!p.creatures.length){addTarget(run,serial,p);addTarget(control,serial++,p);}
   const n=p.weaponSkills.find(s=>s.available),input={autoEngage:true,...(n?{weaponPurchase:{runId,skillId:n.id}}:{})};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   for(const e of events){
    assert.equal(e.eventId,++cursor);
    if(e.kind==='kill')earned+=e.xp;
    if(e.kind==='weaponSkillPurchased'){owned.add(e.skillId);spent+=e.cost;}
    if(e.kind==='attackStarted'&&e.sourceId===0){assert.deepEqual(e.attack.weaponSkills,weaponSkillRules(id,owned));committed.set(e.attack.id,e.attack);if(owned.size===3)stats.fullBuildStarts++;if(e.attack.endTick-e.attack.startTick<roster[id].duration)stats.shortened++;}
    if(e.kind==='bleedDamage')stats.bleed+=e.hpDamage;
   }
   assert.equal(s.xp,earned);assert.equal(s.availableSkillPoints,s.earnedSkillPoints-spent);assert.equal(s.status,'running');
   const args={snapshot:s,roster,rules,joints,anchors,skillChoreography:true},a=sample(prev,args),b=sample(muted,{...args,reduced:true});assert.ok(a&&b,JSON.stringify({id,tick:s.tick,attack:s.player.attack}));stats.frames++;
   if(s.player.guardUntil>s.tick)stats.guardReady++;
   for(const f of [a.frame,b.frame]){
    assert.deepEqual(f.root,[s.player.position.x,0,s.player.position.y]);
    assert.equal(f.attackId,s.player.attack?.id??null);assert.equal(f.windowId,s.player.attack?.windowId??null);
    for(const arm of f.arms){assert.equal(arm.stretch,1);assert.equal(arm.clamped,false);}
    if(f.rigidGap)assert.ok(Math.abs(dist(f.sockets.right.position,f.sockets.left.position)-f.rigidGap)<1e-8);
    if(f.contact)assert.equal(f.heading,Math.atan2(s.player.attack.heading.x,s.player.attack.heading.y));
   }
   stats.maxCorrection=Math.max(stats.maxCorrection,a.frame.gripCorrection);
   for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0)){const c=committed.get(e.attackId);assert.ok(c);assert.equal(e.tick,c.windows[e.windowId].tick);assert.equal(a.frame.attackId,e.attackId);assert.equal(a.frame.windowId,e.windowId);assert.equal(a.frame.contact,true);stats[e.windowId?'second':'first']++;}
   prev=a.state;muted=b.state;
   if(owned.size===3&&earned>=480&&stats.fullBuildStarts>0)break;
  }
  assert.equal(owned.size,3,id);assert.ok(earned>=480&&stats.fullBuildStarts>0&&stats.first>0,id);
  if(id==='claws'||id==='spear')assert.ok(stats.second>0,id);
  if(id==='claws')assert.ok(stats.bleed>0,id);
  if(id==='dualBlades'||id==='warhammer')assert.ok(stats.shortened>0,id);
  if(id==='warhammer'||id==='spear')assert.ok(stats.guardReady>0,id);
  rows.push(stats);
 }
 console.log('G15_B_ARSENAL_SKILL_ANIMATION '+JSON.stringify(rows));
});
