import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../src/core/bridgebound-weapon-roster.ts';
// Match C's exact rank-one steady replay, not A's earned-progression balance probe.
const rows=[],summary=[],earned=process.argv.includes('--earned');
const profiles=earned?['grandCrossing','grandCrossingHammerTrial']:['grandCrossing'];
for(const profile of profiles)for(const id of Object.keys(roster)){
 const g=id==='warGauntlets',runId='c-g16-'+id+'-0'+(earned?'-earned':'');
 const run=earned?new BridgeboundRun(runId,0,'breach','riposte','viabilityTrial','momentumTrial','none',id,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial',profile,'balanced'):new BridgeboundRun(runId,0,'steady','classic','baseline','baseline','none',id,'none','baseline','none',profile,'balanced');
 const attacks=new Map(),contacts=[];
 for(let i=0;i<18000&&run.snapshot().status==='running';i++){
  let input=i<240?{autoEngage:false,movement:{x:Math.cos(Math.floor(i/60)*Math.PI/2),y:Math.sin(Math.floor(i/60)*Math.PI/2)}}:{autoEngage:true};
  const prior=run.snapshot();
  if(earned){const skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(k=>prior.skills.some(s=>s.id===k&&s.available)):prior.weaponSkills?.find(s=>s.available)?.id;
   input={autoEngage:true,...(skill?(g?{purchase:{runId,skillId:skill}}:{weaponPurchase:{runId,skillId:skill}}):{}),...(g&&prior.attunementAvailable?{attune:{runId,element:'fire'}}:{}),...(prior.weaponSpecialization?.available?{specialize:{runId,specialization:'resolve'}}:{})};}
  const es=run.step(input);
  for(const e of es){
   if(e.kind==='attackStarted'&&e.sourceId===0)attacks.set(e.attack.id,e.attack);
   if(e.kind!=='contact'||e.sourceId!==0||e.hpDamage<=0)continue;
   const a=attacks.get(e.attackId);assert.ok(a);assert.equal(e.tick,a.windows.find(w=>w.windowId===e.windowId).tick);
   const dx=e.targetPosition.x-e.sourcePosition.x,dy=e.targetPosition.y-e.sourcePosition.y;
   const forward=dx*a.heading.x+dy*a.heading.y,lateral=dx*a.heading.y-dy*a.heading.x,distance=Math.hypot(dx,dy);
   const cosine=distance?forward/distance:1,arcCos=a.weaponSkills?.arcCos??roster[id].arcCos;
   assert.ok(distance<=e.g16.reach+1e-7);assert.ok(cosine>=arcCos-1e-7);
   assert.ok(Math.abs(Math.hypot(a.heading.x,a.heading.y)-1)<1e-7);
   if(distance>0)assert.ok(Math.hypot(e.direction.x-dx/distance,e.direction.y-dy/distance)<1e-7);
   contacts.push({id,profile,runId:e.runId,tick:e.tick,eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,targetId:e.targetId,primaryId:a.targetId,isPrimary:a.targetId===e.targetId,sourcePosition:e.sourcePosition,targetPosition:e.targetPosition,heading:a.heading,direction:e.direction,forward,lateral,distance,reach:e.g16.reach,arcCos,committedDamage:a.windows.find(w=>w.windowId===e.windowId).damage,lockedWeaponSkills:a.weaponSkills??null,angleDeg:Math.atan2(lateral,forward)*180/Math.PI,hpDamage:e.hpDamage});
  }
 }
 rows.push(...contacts);
 const end=run.snapshot();
 summary.push({id,profile,hits:contacts.length,tick:end.tick,status:end.status,hp:end.player.hp,xp:end.xp,second:contacts.filter(x=>x.windowId===1).length,arcHalfDeg:Math.acos(roster[id].arcCos)*180/Math.PI,secondary:contacts.filter(x=>!x.isPrimary).length,behind:contacts.filter(x=>x.forward<0).length,offAxis45:contacts.filter(x=>Math.abs(x.angleDeg)>45).length,range80:contacts.filter(x=>x.distance>.8*x.reach).length,maxAbsAngle:Math.max(0,...contacts.map(x=>Math.abs(x.angleDeg))),maxDistance:Math.max(0,...contacts.map(x=>x.distance)),maxLateral:Math.max(0,...contacts.map(x=>Math.abs(x.lateral))),minForward:Math.min(0,...contacts.map(x=>x.forward))});
}
if(earned){
 const old=summary.filter(s=>s.profile==='grandCrossing'),calibrated=summary.filter(s=>s.profile==='grandCrossingHammerTrial');
 assert.deepEqual(old.map(s=>s.hits),[239,258,258,129,255,258],'exact C earned replay counts');
 assert.deepEqual(old.map(s=>s.hp),[86,82,81,91,81,81]);
 for(const s of summary)assert.equal(s.tick,18000);
 for(const id of Object.keys(roster).filter(id=>id!=='warhammer')){
  const before=rows.filter(r=>r.id===id&&r.profile==='grandCrossing');
  const after=rows.filter(r=>r.id===id&&r.profile==='grandCrossingHammerTrial').map(r=>({...r,profile:'grandCrossing'}));
  assert.deepEqual(before,after,id+' exact non-hammer contact parity');
 }
 const extremes=summary.map(({id,profile})=>{
  const rs=rows.filter(r=>r.id===id&&r.profile===profile);
  return {id,profile,largestAngle:rs.reduce((a,b)=>Math.abs(a.angleDeg)>Math.abs(b.angleDeg)?a:b),largestLateral:rs.reduce((a,b)=>Math.abs(a.lateral)>Math.abs(b.lateral)?a:b),longest:rs.reduce((a,b)=>a.distance>b.distance?a:b)};
 });
 const report={schema:1,scope:'exact C earned seed0, paired original/calibrated core; geometry receipt metadata only',rows,summary,extremes};
 mkdirSync('preview',{recursive:true});writeFileSync('preview/g16-a-earned-contact-envelope.json',JSON.stringify(report,null,2)+'\n');
 console.log('G16_A_EARNED_CONTACT_ENVELOPE',JSON.stringify({rows:rows.length,summary,extremes:extremes.filter(x=>['warhammer','chainWhip','spear'].includes(x.id)).map(x=>({...x,largestAngle:{tick:x.largestAngle.tick,eventId:x.largestAngle.eventId,angle:x.largestAngle.angleDeg,secondary:!x.largestAngle.isPrimary},largestLateral:{tick:x.largestLateral.tick,eventId:x.largestLateral.eventId,lateral:x.largestLateral.lateral,windowId:x.largestLateral.windowId},longest:{tick:x.longest.tick,eventId:x.longest.eventId,distance:x.longest.distance,windowId:x.longest.windowId}}))}));
}else{
const expected=[53,46,46,22,30,29];assert.deepEqual(summary.map(s=>s.hits),expected,'exact C native rank-one replay receipt counts');
const hammer=rows.find(x=>x.id==='warhammer'&&x.tick===240&&x.eventId===11&&x.attackId===1&&x.targetId===1);
const whip=rows.find(x=>x.id==='chainWhip'&&x.tick===1239&&x.eventId===116&&x.attackId===25&&x.targetId===5);
assert.ok(hammer&&whip,'C worst-contact identity must join exactly');
const report={schema:1,scope:'authoritative center reach and angle only; no mesh/sweep/animation assertion',rows,summary,cWorst:[hammer,whip]};
mkdirSync('preview',{recursive:true});writeFileSync('preview/g16-a-contact-envelope.json',JSON.stringify(report,null,2)+'\n');
console.log('G16_A_CONTACT_ENVELOPE',JSON.stringify({rows:rows.length,summary,cWorst:report.cWorst}));
}
