import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../src/core/bridgebound-weapon-roster.ts';
// Match C's exact rank-one steady replay, not A's earned-progression balance probe.
const rows=[],summary=[];
for(const id of Object.keys(roster)){
 const run=new BridgeboundRun('c-g16-'+id+'-0',0,'steady','classic','baseline','baseline','none',id,'none','baseline','none','grandCrossing','balanced');
 const attacks=new Map(),contacts=[];
 for(let i=0;i<18000&&run.snapshot().status==='running';i++){
  const input=i<240?{autoEngage:false,movement:{x:Math.cos(Math.floor(i/60)*Math.PI/2),y:Math.sin(Math.floor(i/60)*Math.PI/2)}}:{autoEngage:true};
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
   contacts.push({id,runId:e.runId,tick:e.tick,eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,targetId:e.targetId,primaryId:a.targetId,isPrimary:a.targetId===e.targetId,sourcePosition:e.sourcePosition,targetPosition:e.targetPosition,heading:a.heading,direction:e.direction,forward,lateral,distance,reach:e.g16.reach,arcCos,angleDeg:Math.atan2(lateral,forward)*180/Math.PI,hpDamage:e.hpDamage});
  }
 }
 rows.push(...contacts);
 const end=run.snapshot();
 summary.push({id,hits:contacts.length,tick:end.tick,status:end.status,arcHalfDeg:Math.acos(roster[id].arcCos)*180/Math.PI,secondary:contacts.filter(x=>!x.isPrimary).length,behind:contacts.filter(x=>x.forward<0).length,offAxis45:contacts.filter(x=>Math.abs(x.angleDeg)>45).length,range80:contacts.filter(x=>x.distance>.8*x.reach).length,maxAbsAngle:Math.max(0,...contacts.map(x=>Math.abs(x.angleDeg))),maxDistance:Math.max(0,...contacts.map(x=>x.distance))});
}
const expected=[53,46,46,22,30,29];assert.deepEqual(summary.map(s=>s.hits),expected,'exact C native rank-one replay receipt counts');
const hammer=rows.find(x=>x.id==='warhammer'&&x.tick===240&&x.eventId===11&&x.attackId===1&&x.targetId===1);
const whip=rows.find(x=>x.id==='chainWhip'&&x.tick===1239&&x.eventId===116&&x.attackId===25&&x.targetId===5);
assert.ok(hammer&&whip,'C worst-contact identity must join exactly');
const report={schema:1,scope:'authoritative center reach and angle only; no mesh/sweep/animation assertion',rows,summary,cWorst:[hammer,whip]};
mkdirSync('preview',{recursive:true});writeFileSync('preview/g16-a-contact-envelope.json',JSON.stringify(report,null,2)+'\n');
console.log('G16_A_CONTACT_ENVELOPE',JSON.stringify({rows:rows.length,summary,cWorst:report.cWorst}));
