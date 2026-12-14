import fs from 'node:fs';
const weapons=['dualBlades','claws','warhammer','chainWhip','spear'];
const [starterPath,specializationPath,out]=process.argv.slice(2);
if(!starterPath||!specializationPath||!out)throw Error('usage: node script starter.log specialization.log evidence.json');
function load(path,marker,expected,key){
 const lines=fs.readFileSync(path,'utf8').split(/\r?\n/).filter(l=>l.includes(marker+' ['));
 if(lines.length!==1)throw Error('Missing or ambiguous evidence '+marker);
 const rows=JSON.parse(lines[0].slice(lines[0].indexOf(marker)+marker.length+1));
 if(!Array.isArray(rows)||rows.length!==expected||new Set(rows.map(key)).size!==expected)throw Error('Invalid evidence matrix '+marker);
 for(const r of rows)if(!weapons.includes(r.id)||![0,1,2].includes(r.seed)||!Number.isSafeInteger(r.tick)||r.tick<1||!Number.isSafeInteger(r.xp)||r.xp<0||!Number.isFinite(r.hp)||r.hp<0||r.hp>100)throw Error('Invalid evidence row');
 return rows;
}
const starter=load(starterPath,'G15_STARTER_VIABILITY',60,r=>[r.id,r.seed,r.opening,r.order.join('/')].join(':'));
const specialization=load(specializationPath,'G15_SPECIALIZATION_TRIAL',45,r=>[r.id,r.seed,r.choice].join(':'));
const summary=weapons.map(id=>{
 const baseline=starter.filter(r=>r.id===id&&r.opening==='baseline'),trial=starter.filter(r=>r.id===id&&r.opening==='starterTrial'),mid=specialization.filter(r=>r.id===id&&r.choice!==null);
 if(baseline.length!==6||trial.length!==6||mid.length!==6)throw Error('Incomplete groups '+id);
 const first=trial.filter(r=>r.firstPoint!==null),within=first.filter(r=>r.firstPoint>=1800&&r.firstPoint<=3600);
 return {id,baselineFirst:baseline.filter(r=>r.firstPoint!==null).length,trialFirst:first.length,firstWithinTarget:within.length,firstTicks:first.map(r=>r.firstPoint),fullBuild:trial.filter(r=>r.fullBuild!==null).length,selected:mid.filter(r=>r.selected!==null).length,aliveAtCap:mid.filter(r=>r.tick===54000&&r.hp>0).length,trialSurvivalTicks:[Math.min(...trial.map(r=>r.tick)),Math.max(...trial.map(r=>r.tick))]};
});
const report={schema:1,source:'native natural simulation log markers',starterRows:starter.length,specializationRows:specialization.length,summary,openingReadiness:summary.every(r=>r.trialFirst===6)?'all sampled arms unlocked':'HOLD',specializationReadiness:summary.every(r=>r.selected===6)?'all sampled arms specialized':'HOLD',release:'HOLD: no automatic promotion; human and integrated visual review required'};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
