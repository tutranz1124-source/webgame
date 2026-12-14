import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {sampleBridgeboundGauntletFrame as gauntlet} from './animation/bridgebound-gauntlet-frame.mjs';
import {sampleArsenalKinematics as arsenal} from './animation/bridgebound-arsenal-kinematics.mjs';
import {sampleBridgeboundCrawler as crawler} from './animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {advanceRenaissanceImpacts as impact} from './animation/bridgebound-renaissance-impacts.mjs';
import {captureBridgeboundDeaths as deaths} from './animation/bridgebound-death.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const norm=(v)=>Math.hypot(...v),dist=(a,b)=>norm(a.map((x,i)=>x-b[i]));
const pose=(previous,args)=>args.snapshot.weaponId==='warGauntlets'?gauntlet(previous,{...args,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true,guardedGait:true}):arsenal(previous,args);
test('G16 motion candidate vs accepted G15 on six actual A30 rank-one runs',()=>{
 const rows=[],sequences=[];
 for(const id of Object.keys(roster)){
  const runId='g16-motion-'+id,run=new BridgeboundRun(runId,0,'breach','classic','baseline','baseline','none',id),control=new BridgeboundRun(runId,0,'breach','classic','baseline','baseline','none',id);
  let old=null,next=null,muted=null,rx=null,ix=null,enemyOld=new Map(),enemyNext=new Map(),lastFrames=[],ring=[],contactClip=false,hitClip=false;
  const stats={id,frames:0,moving:0,contacts:0,reactions:0,crawlerFrames:0,crawlerContacts:0,paired:0,deathCaptures:0,baseGrip:0,newGrip:0,baseClamps:0,newClamps:0,enemyBaseClamps:0,enemyNewClamps:0,enemyArmClamps:0,enemyLegClamps:0,maxFootStep:0,deadlineCorrections:0,modes:{}};
  for(let i=0;i<18000;i++){
   const input=i<120?{autoEngage:false,movement:{x:Math.cos(Math.floor(i/30)*Math.PI/2),y:Math.sin(Math.floor(i/30)*Math.PI/2)}}:{autoEngage:true};
   const before=run.snapshot(),events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const r=reactions(rx,s,events),p=impact(ix,s,events);assert.ok(r&&p&&!r.gap&&!p.gap);rx=r.state;ix=p.state;
   const positive=events.filter(e=>e.kind==='contact'&&e.hpDamage>0);assert.deepEqual(p.accepted.map(v=>v.eventId),positive.map(v=>v.eventId));stats.paired+=p.accepted.length;
   const fatal=deaths(before,s,events,lastFrames);stats.deathCaptures+=fatal.length;
   if(s.status!=='running')break;
   const args={snapshot:s,roster,rules,joints,anchors,reactionState:rx};
   const a=pose(old,args),b=pose(next,{...args,renaissanceMotion:true}),m=pose(muted,{...args,renaissanceMotion:true,reduced:true});assert.ok(a&&b&&m,JSON.stringify({id,tick:s.tick,attack:s.player.attack}));
   const f=b.frame,loc=f.locomotion;
   stats.frames++;stats.moving+=Number(loc.moving);stats.modes[loc.mode]=(stats.modes[loc.mode]??0)+1;stats.deadlineCorrections+=Number(loc.deadlineCorrection);
   stats.baseGrip=Math.max(stats.baseGrip,a.frame.gripCorrection??0);stats.newGrip=Math.max(stats.newGrip,f.gripCorrection??0);
   stats.baseClamps+=a.frame.legs.filter(v=>v.clamped).length;stats.newClamps+=f.legs.filter(v=>v.clamped).length;
   stats.reactions+=Number(f.reactionEventId!==null);
   for(const q of [a.frame,f,m.frame]){
    assert.equal(q.attackId,s.player.attack?.id??null);assert.equal(q.windowId,s.player.attack?.windowId??null);
    assert.ok([...q.arms,...q.legs].every(l=>[...l.root,...l.joint,...l.end].every(Number.isFinite)));
    if(q.rigidGap)assert.ok(Math.abs(dist(q.sockets.right.position,q.sockets.left.position)-q.rigidGap)<1e-8);
    if(q.root)assert.deepEqual(q.root,[s.player.position.x,0,s.player.position.y]);
   }
   if(s.player.attack?.phase==='contact'){assert.equal(f.heading,Math.atan2(s.player.attack.heading.x,s.player.attack.heading.y));assert.equal(f.reactionEventId,null);stats.contacts++;}
   const feet=b.state.kinematics.feet;
   for(const foot of feet.feet)assert.ok(foot.x>=s.bounds.minX&&foot.x<=s.bounds.maxX&&foot.z>=s.bounds.minZ&&foot.z<=s.bounds.maxZ);
   if(next&&!feet.resetReason){const prev=next.kinematics.feet.feet,steps=feet.feet.map((v,i)=>Math.hypot(v.x-prev[i].x,v.z-prev[i].z));stats.maxFootStep=Math.max(stats.maxFootStep,...steps);assert.ok(steps.every(v=>v<=6+1e-8));assert.ok(steps.filter(v=>v>1e-8).length<=1);}
   const enemies=[],newOld=new Map(),newNext=new Map();
   for(const actor of s.creatures.filter(a=>a.species==='abyssCrawler'&&a.state==='active')){
    const params={snapshot:s,actorId:actor.id,rules,reactionState:rx},x=crawler(enemyOld.get(actor.id),params),y=crawler(enemyNext.get(actor.id),{...params,renaissanceMotion:true});assert.ok(x&&y);
    assert.deepEqual(y.frame.root,[actor.position.x,0,actor.position.y]);assert.equal(y.frame.attackId,actor.attack?.id??null);
    if(actor.attack?.phase==='contact'){assert.equal(y.frame.yaw,Math.atan2(actor.attack.heading.x,actor.attack.heading.y));stats.crawlerContacts++;}
    stats.crawlerFrames++;stats.enemyBaseClamps+=x.frame.unreachable;stats.enemyNewClamps+=y.frame.unreachable;stats.enemyArmClamps+=y.frame.arms.filter(l=>l.clamped).length;stats.enemyLegClamps+=y.frame.legs.filter(l=>l.clamped).length;
    newOld.set(actor.id,x.state);newNext.set(actor.id,y.state);enemies.push({actorId:actor.id,frame:y.frame});
   }
   enemyOld=newOld;enemyNext=newNext;lastFrames=[{actorId:0,frame:f},...enemies];
   // Consecutive source-linked frames for C/D render review; not screenshots.
   ring.push({tick:s.tick,position:s.player.position,events,old:a.frame,new:f,enemies:enemies.slice(0,2)});if(ring.length>8)ring.shift();
   if(i===64)sequences.push({id,stage:'circle-turn',frames:ring.slice()});
   if(!contactClip&&s.player.attack?.phase==='contact'){sequences.push({id,stage:'contact',frames:ring.slice()});contactClip=true;}
   if(!hitClip&&positive.some(e=>e.targetId===0)){sequences.push({id,stage:'incoming-hit',frames:ring.slice()});hitClip=true;}
   if(i===42){run.setPaused(true);control.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(pose(b.state,{...args,snapshot:run.snapshot(),renaissanceMotion:true}).frame,f);run.setPaused(false);control.setPaused(false);}
   old=a.state;next=b.state;muted=m.state;
  }
  assert.ok(stats.frames>0&&stats.moving>0&&stats.contacts>0&&stats.crawlerFrames>0&&stats.paired>0,JSON.stringify(stats));assert.ok(stats.enemyNewClamps<=stats.enemyBaseClamps,JSON.stringify(stats));rows.push(stats);
 }
 console.log('G16_B_RENAISSANCE '+JSON.stringify(rows));
 if(process.env.G16_MOTION_EVIDENCE){mkdirSync(dirname(process.env.G16_MOTION_EVIDENCE),{recursive:true});writeFileSync(process.env.G16_MOTION_EVIDENCE,JSON.stringify({scope:'actual G15 A30, not G16 arena/balance',rows,sequences}));}
});
