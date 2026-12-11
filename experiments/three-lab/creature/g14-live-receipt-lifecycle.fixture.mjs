import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {sampleStarterReceiptMotion as step} from './animation/starter-receipt-motion.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
import {inspectHumanoidArmClearance as inspect} from './animation/humanoid-arm-clearance.mjs';
// A15 actual core, B15 exact modules. Controlled calls/clock and rank fixtures
// are not complete runs, and the clearance proxies are not live mesh data.
const start=(starterWeapon='spit',opts={})=>{
 const s=new VisualCombat(false,new GoldWallet(0),false,false,{pistonFist:true,returningSpine:true,sporeMortar:true,reactiveCarapace:true,starterWeapon,selectableStartersOnly:true,pauseOnLevelUp:false,cosmeticOnlyGold:true,...opts});
 s.setPause('start',false);s.spawnTimer=1000;return s;
};
const enemy=(s,id,dx=15,dy=0,hp=100,extra={})=>({id,x:s.position.x+dx,y:s.position.y+dy,hp,...extra});
const contact=(s,e)=>s.hurtPlayer(8,e,'contact','contact',e);
const input=(s,runId,receipts=[],patch={})=>({runId,time:s.elapsed,enabled:true,heading:0,progression:s.progression,attacks:s.playerAttackSnapshots,receipts,paused:s.paused,terminal:!!s.defeated||!!s.runResult,carapaceGuardStudy:true,...patch});
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}});
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
const gait={moving:true,swing:.8},combatLoad=.4,gaitBlend={enabled:true,gait,combatLoad};
const radii=[{upper:1,forearm:1,hand:2},{upper:1,forearm:1,hand:2}],organs=[{id:'head-study',center:[0,49,1],radius:7},{id:'torso-study',center:[0,34,0],radius:8}];
function pose(s,i,out){
 const m=map({posture,visual,gaitBlend,clearanceStudy:true,starterInput:{...i,carapaceCue:out.state.cue},reduced:!!i.reduced,quiet:!!i.quiet,defeated:!!i.terminal});
 const k=sampleHumanoidKinematics(null,{...posture,x:s.position.x,z:s.position.y,heading:0,time:s.elapsed,world:1800,gait,combatLoad,handTargets:m.handTargets});
 assert.equal(k.pose.unreachable,0);
 for(let j=0;j<2;j++)if(m.handTargets[j])assert.ok(Math.hypot(...k.pose.arms[j].end.map((v,n)=>v-m.handTargets[j][n]))<1e-8);
 if(m.starterMotion)assert.deepEqual(m.starterMotion,out.motion);
 return inspect({arms:k.pose.arms,radii,organs});
}
function earn(){
 const s=start('spit',{pistonFist:false,returningSpine:false,sporeMortar:false});
 Object.assign(s.progression,{spit:5,slappy:5,bubble:5,attack:3,speed:3,health:3});
 s.progression.addXp(s.progression.threshold);
 const o=s.progression.offer;assert.ok(o.choices.some(q=>q.id==='reactiveCarapace'));
 assert.ok(s.choose(o.id,'reactiveCarapace'));assert.equal(s.progression.reactiveCarapace,1);
 return s;
}
test('earned supplementary Carapace receipt survives actual fixed-step frames without redelivery',()=>{
 assert.throws(()=>start('reactiveCarapace'),RangeError);
 const s=earn(),e=enemy(s,100,10,0,1000);s.enemies=[e];const hp=s.hp;
 // Actual normal enemy update produces the incoming contact.
 s.advance(1/60,{x:0,y:0});
 const receipts=s.drainCarapaceCues();assert.equal(receipts.length,1);
 const c=receipts[0];assert.ok(s.hp<hp);assert.equal(c.target.id,e.id);
 const first=input(s,'earned',receipts),out=step(null,first);
 assert.equal(out.motion.carapace.id,c.attackId);assert.equal(out.state.high,c.id);pose(s,first,out);
 s.enemies=[];let state=out.state,seen=0;
 for(let j=0;j<20;j++){
  s.advance(1/60,{x:0,y:0});const i=input(s,'earned',s.drainCarapaceCues()),n=step(state,i);state=n.state;
  if(n.motion.carapace){seen++;assert.equal(n.motion.carapace.id,c.attackId);pose(s,i,n);}
 }
 assert.ok(seen>0);assert.equal(state.cue,null);
 assert.equal(step(state,input(s,'earned',[c])).motion.carapace,undefined);
 assert.equal(s.reactiveCarapaceStats.strikes,1);assert.equal(s.gold,0);
});
test('actual shield-only accepted receipt stays immutable through pause and duplicate delivery',()=>{
 const s=start('sporeMortar');s.progression.reactiveCarapace=1;
 const e=enemy(s,1,15,0,100,{shield:{sourceId:999,hp:100,expiresAt:10}});s.enemies=[e];contact(s,e);
 const [c]=s.drainCarapaceCues();assert.equal(c.target.hpDamage,0);assert.equal(c.target.impactId,null);
 const a=step(null,input(s,'shield',[c]));assert.equal(a.motion.carapace.id,c.attackId);
 const t=s.elapsed;s.setPause('manual',true);s.advance(1/60,{x:0,y:0});assert.equal(s.elapsed,t);
 const b=step(a.state,input(s,'shield',[c]));assert.deepEqual(b.motion,a.motion);assert.deepEqual(b.state,a.state);
 s.setPause('manual',false);s.elapsed=.14;
 const i=input(s,'shield'),n=step(b.state,i);assert.ok(n.motion.carapace.weight<1);pose(s,i,n);
 const muted=step(n.state,input(s,'shield',[],{reduced:true}));assert.equal(muted.state.cue,null);
 assert.equal(step(muted.state,input(s,'shield',[c])).motion.carapace,undefined);
 assert.equal(s.reactiveCarapaceStats.strikes,1);assert.equal(e.hp,100);
});
test('staggered actual four-weapon releases retain accepted IDs and independent recovery',()=>{
 const s=start('pistonFist');Object.assign(s.progression,{returningSpine:1,sporeMortar:1,reactiveCarapace:1});
 const a=enemy(s,1,-50,0,500),b=enemy(s,2,0,50,500),c=enemy(s,3,50,0,500),d=enemy(s,4,0,-15,500);
 let state=null,frames=0,flags=0;const ids={};
 for(let j=0;j<=75;j++){
  s.elapsed=j/100;
  if(j===0){s.enemies=[a];s.updatePistonFist();ids.piston=s.drainPistonCues()[0].attackId;}
  if(j===7){s.enemies=[b];s.updateReturningSpine(1/60);ids.spine=s.drainSpineCues()[0].attackId;}
  if(j===13){s.enemies=[c];s.updateSporeMortar();ids.mortar=s.drainMortarCues()[0].attackId;}
  if(j===19){s.enemies=[d];contact(s,d);}
  const i=input(s,'stagger',s.drainCarapaceCues());if(i.receipts.length)ids.carapace=i.receipts[0].attackId;
  const out=step(state,i);state=out.state;
  for(const key of ['piston','spine','mortar','carapace'])if(out.motion[key])assert.equal(out.motion[key].id,ids[key]);
  if(j===20)for(const key of ['piston','spine','mortar','carapace'])assert.ok(out.motion[key]);
  if(j===19)assert.equal(state.cue.attackId,ids.carapace);
  if(j===48)assert.equal(out.motion.carapace,undefined);
  flags+=Number(pose(s,i,out).status==='proxy-blocked');frames++;
 }
 assert.equal(new Set(Object.values(ids)).size,4);assert.equal(frames,76);
 assert.equal(state.cue,null);assert.equal(s.reactiveCarapaceStats.strikes,1);
 console.log('G14_B16_ACTUAL_STAGGER '+JSON.stringify({frames,flags,ids}));
});
test('terminal and run token isolate actual reused attack and receipt IDs',()=>{
 const a=start('sporeMortar');a.progression.reactiveCarapace=1;
 const e=enemy(a,1);a.enemies=[e];contact(a,e);const [c]=a.drainCarapaceCues(),x=step(null,input(a,'old',[c]));
 a.abandonRun();const end=step(x.state,input(a,'old'));assert.equal(end.state.terminal,true);assert.equal(end.motion.carapace,undefined);
 const b=start('sporeMortar');b.progression.reactiveCarapace=1;const f=enemy(b,1);b.enemies=[f];contact(b,f);const [d]=b.drainCarapaceCues();
 assert.equal(d.id,c.id);assert.equal(d.attackId,c.attackId);
 assert.equal(step(end.state,input(b,'old',[d])).motion.carapace,undefined);
 const fresh=step(end.state,input(b,'new'));assert.equal(fresh.state.high,0);assert.equal(fresh.motion.carapace,undefined);
 assert.equal(step(fresh.state,input(b,'new',[d])).motion.carapace.id,d.attackId);
});
