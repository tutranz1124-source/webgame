// Independent acceptance guard for the frozen G18 combined host.
// The reference values come from native CI 49249856257, full-scale control arm.
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const expected=Object.freeze({
 warGauntlets:{count:94,positive:0,mean:0,worst:0,sole:-.044779849923409,samples:1286},
 dualBlades:{count:93,positive:40,mean:.21262175754588203,worst:1.396101475530708,sole:-.04461279467496124,samples:1285},
 claws:{count:94,positive:30,mean:.7569002727200589,worst:4.378996909757408,sole:-.044394892625268384,samples:1270}
});
const report=JSON.parse(await readFile('g18-c-contact-evidence/report.json','utf8'));
assert.equal(report.reports.length,3);
const seen=new Set(),checks=[];
for(const row of report.reports){
 const id=row.weaponId,ref=expected[id];assert(ref&&!seen.has(id),'unknown or duplicate starter');seen.add(id);
 assert.equal(row.ticks,7200);assert.equal(row.samples,ref.samples);
 assert.equal(row.contacts.length,94);
 assert.equal(new Set(row.contacts.map(x=>x.eventId)).size,94);
 const primary=row.contacts.filter(x=>x.primaryTarget);
 const gaps=primary.map(x=>x.receiptHandToTargetRadiusXZ??Math.min(...x.weaponTriangleToTargetRadiusXZ));
 assert(gaps.every(Number.isFinite),'nonfinite gap');
 const positive=gaps.filter(x=>x>1e-5),mean=gaps.reduce((s,x)=>s+Math.max(0,x),0)/gaps.length,worst=Math.max(0,...gaps);
 const poses=Object.values(row.byPose);
 const sole=Math.min(...poses.map(p=>p.lowestSole.min.value));
 const grip=Math.max(...poses.flatMap(p=>[p.leftGripGap.max.value,p.rightGripGap.max.value]));
 assert([mean,worst,sole,grip].every(Number.isFinite),'nonfinite envelope');
 const pass=primary.length===ref.count&&positive.length<=ref.positive&&mean<=ref.mean+1e-5&&worst<=ref.worst+1e-5&&sole>=ref.sole-.02&&grip<=1e-5;
 checks.push({id,primary:primary.length,positive:positive.length,mean,worst,sole,grip,pass});
}
const result={checks,pass:checks.every(x=>x.pass),scope:'Frozen full-scale projected visual contact non-regression; not a physical hit or human visual gate.'};
await writeFile('g18-c-contact-evidence/combined-gate.json',JSON.stringify(result,null,2));
console.log('G18_C_COMBINED_GATE '+JSON.stringify(result));
assert(result.pass,'combined host regressed frozen contact/grounding/grip reference');
