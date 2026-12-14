// B-owned gate: compare primary projected contact proxies, not collision.
import {readFile} from 'node:fs/promises';
const [baseline,candidate]=await Promise.all(process.argv.slice(2).map(async p=>JSON.parse(await readFile(p,'utf8'))));
const assert=(v,m)=>{if(!v)throw Error(m);};
const group=c=>c.pose;
const stats=rows=>{
 const gaps=rows.map(c=>Math.max(0,Math.min(...c.weaponTriangleToTargetRadiusXZ)));
 return {count:gaps.length,positive:gaps.filter(x=>x>1e-7).length,mean:gaps.reduce((a,b)=>a+b,0)/gaps.length,worst:Math.max(...gaps)};
};
const output=[];
for(const b of baseline.reports){
 const a=candidate.reports.find(x=>x.weaponId===b.weaponId);
 assert(a&&a.ticks===b.ticks&&a.contacts.length===b.contacts.length,'coverage changed');
 const keys=['tick','eventId','targetId','attackId','windowId','result','primaryTarget','targetPosition','sourcePosition','receiptDirection','receiptHand','targetRadius'];
 for(let i=0;i<b.contacts.length;i++){
  const x=b.contacts[i],y=a.contacts[i];
  assert(keys.every(k=>JSON.stringify(x[k])===JSON.stringify(y[k])),'authoritative contact changed '+b.weaponId+' '+i);
  assert(x.pose===y.pose,'clip identity changed');
  if(b.weaponId!=='claws'||!x.pose.endsWith('Punch_B')||!x.primaryTarget){
   assert(x.weaponTriangleToTargetRadiusXZ.every((v,j)=>Math.abs(v-y.weaponTriangleToTargetRadiusXZ[j])<1e-5),'unrelated projected contact changed '+b.weaponId+' '+i);
  }
 }
 for(const pose of new Set(b.contacts.filter(x=>x.primaryTarget).map(group))){
  const before=stats(b.contacts.filter(x=>x.primaryTarget&&group(x)===pose));
  const after=stats(a.contacts.filter(x=>x.primaryTarget&&group(x)===pose));
  output.push({weapon:b.weaponId,pose,before,after});
 }
}
console.log('G18_B_CLAW_CONTACT '+JSON.stringify(output));
const left=output.find(x=>x.weapon==='claws'&&x.pose.endsWith('Punch_B'));
assert(left&&left.before.count===48,'missing measured left-variant coverage');
assert(left.after.mean<left.before.mean*.75&&left.after.worst<left.before.worst&&left.after.positive<left.before.positive,'candidate did not improve left contact distribution');
