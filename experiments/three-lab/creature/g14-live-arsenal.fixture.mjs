import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {membraneCapacity} from '../../../src/core/evolution.ts';
import {sampleStarterMotion as sample} from './animation/starter-motion.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
// Controlled actual core calls; no synthetic attack snapshots or receipts.
// Direct clock/rank setup is diagnostic, not a complete gameplay run.
const start=(starterWeapon,evolution=false)=>{
 const s=new VisualCombat(false,new GoldWallet(17),false,false,{sporeMortar:true,reactiveCarapace:true,starterWeapon,pauseOnLevelUp:false,cosmeticOnlyGold:true},false,evolution);
 s.setPause('start',false);return s;
};
const enemy=(id,x=650,y=600,hp=100,extra={})=>({id,x,y,hp,...extra});
const contact=(s,e,damage=8)=>s.hurtPlayer(damage,e,'contact','contact',e);
const input=(s,carapaceCue=null)=>({enabled:true,time:s.elapsed,heading:0,progression:s.progression,attacks:s.playerAttackSnapshots,carapaceCue});
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}});
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
const gait={moving:true,swing:.8},combatLoad=.4,gaitBlend={enabled:true,gait,combatLoad};
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function solve(s,cue=null){
 const i=input(s,cue),m=map({posture,visual,gaitBlend,starterInput:i});
 const k=sampleHumanoidKinematics(null,{...posture,x:s.position.x,z:s.position.y,heading:0,time:s.elapsed,world:1800,gait,combatLoad,handTargets:m.handTargets});
 assert.equal(k.pose.unreachable,0);
 for(let j=0;j<2;j++)if(m.handTargets[j])assert.ok(gap(k.pose.arms[j].end,m.handTargets[j])<1e-8);
 assert.deepEqual(map({posture,visual,gaitBlend,starterInput:i,reduced:true}).handTargets,[null,null]);
}
const direction=(pose,cue)=>{
 assert.equal(pose.id,cue.attackId);
 assert.ok(Math.abs(pose.dx-Math.cos(cue.angle))<1e-8);
 assert.ok(Math.abs(pose.dz-Math.sin(cue.angle))<1e-8);
};
test('actual Mortar launch poses once, expires before fixed ground detonation',()=>{
 for(const [dx,dy] of [[50,0],[0,50],[-50,0],[0,-50]]){
  const s=start('sporeMortar'),a=enemy(1,s.position.x+dx,s.position.y+dy);s.enemies=[a];
  s.updateSporeMortar();const [launch]=s.drainMortarCues(),f=s.sporeMortarSnapshot;
  assert.equal(launch.phase,'launch');assert.equal(launch.attackId,f.attackId);
  const before=JSON.stringify(s.playerAttackSnapshots);
  direction(sample(input(s)).mortar,launch);assert.equal(a.hp,100);
  solve(s);assert.equal(JSON.stringify(s.playerAttackSnapshots),before);
  s.elapsed=.15;assert.ok(sample(input(s)).mortar.weight>0&&sample(input(s)).mortar.weight<1);solve(s);
  s.elapsed=.30;assert.equal(sample(input(s)).mortar,undefined);assert.equal(a.hp,100);
  s.elapsed=.65;s.updateSporeMortar();const [detonate]=s.drainMortarCues();
  assert.equal(detonate.phase,'detonate');assert.equal(detonate.attackId,launch.attackId);
  assert.equal(a.hp,76);assert.equal(sample(input(s)).mortar,undefined);
  assert.deepEqual(s.drainMortarCues(),[]);assert.equal(s.sporeMortarStats.detonations,1);
 }
});
test('actual Carapace contacts match receipts, headings and shield-only targets',()=>{
 for(const [dx,dy] of [[15,0],[0,15],[-15,0],[0,-15]])for(const shield of [false,true]){
  const s=start('reactiveCarapace'),a=enemy(1,s.position.x+dx,s.position.y+dy,100,shield?{shield:{sourceId:999,hp:100,expiresAt:10}}:{});
  s.enemies=[a];const hp=s.hp;contact(s,a);const [c]=s.drainCarapaceCues(),impacts=s.drainImpacts();
  assert.equal(s.hp,hp-8);assert.equal(c.incomingHpDamage,8);assert.equal(c.incomingImpactId,impacts[0].id);
  assert.equal(c.target.hpDamage,shield?0:34);assert.equal(c.target.impactId,shield?null:impacts[1].id);
  assert.equal(sample(input(s)).carapace,undefined);
  direction(sample(input(s,c)).carapace,c);solve(s,c);assert.equal(a.hp,shield?100:66);
  s.elapsed=.14;assert.ok(sample(input(s,c)).carapace.weight>0&&sample(input(s,c)).carapace.weight<1);solve(s,c);
  s.elapsed=.28;assert.equal(sample(input(s,c)).carapace,undefined);
  assert.deepEqual(s.drainCarapaceCues(),[]);assert.equal(s.reactiveCarapaceStats.strikes,1);
 }
});
test('actual blocked, absorbed, noncontact and lethal hits produce no retaliation pose',()=>{
 for(const mode of ['absorb','invulnerable','shooter','spoof','lethal']){
  const s=start('reactiveCarapace',mode==='absorb'),a=enemy(1,615);s.enemies=[a];
  if(mode==='absorb'){s.progression.membrane=3;s.membraneState={value:membraneCapacity(3),delay:0};}
  if(mode==='invulnerable')s.hurtTimer=1;
  if(mode==='lethal')s.hp=1;
  const before=s.hp;
  if(mode==='shooter')s.hurtPlayer(8,a,'blast','shooter',a);
  else contact(s,mode==='spoof'?{...a}:a);
  if(mode==='absorb'||mode==='invulnerable')assert.equal(s.hp,before);
  if(mode==='lethal')assert.equal(s.defeated,true);
  assert.equal(a.hp,100);assert.deepEqual(s.drainCarapaceCues(),[]);
  assert.equal(sample(input(s)).carapace,undefined);
 }
});
test('actual overlapping attacks preserve priority, pause, expiry and terminal suppression',()=>{
 const s=start('sporeMortar'),a=enemy(1,650),b=enemy(2,615);s.enemies=[a,b];
 s.progression.reactiveCarapace=1;s.updateSporeMortar();
 const first=sample(input(s));assert.equal(first.arms[0].weight,1);assert.equal(first.arms[1].weight,1);
 contact(s,b);const [c]=s.drainCarapaceCues();const both=sample(input(s,c));
 assert.equal(both.carapace.id,c.attackId);assert.deepEqual(both.arms,first.arms);solve(s,c);
 const at=s.elapsed;s.setPause('manual',true);s.advance(1/60,{x:0,y:0});assert.equal(s.elapsed,at);
 assert.deepEqual(sample(input(s,c)),both);s.setPause('manual',false);
 s.elapsed=.14;solve(s,c);
 s.elapsed=.28;const last=sample(input(s,c));assert.equal(last.carapace,undefined);assert.ok(last.mortar.weight>0);
 s.abandonRun();assert.deepEqual(s.playerAttackSnapshots,[]);assert.equal(sample(input(s,c)).mortar,undefined);assert.equal(sample(input(s,c)).carapace,undefined);
});
