import {spawn} from 'node:child_process';
import {mkdir,writeFile,unlink} from 'node:fs/promises';
import {chromium} from 'playwright';
const html='bridgebound/g18-c-hero-scale-review.html',out='g18-c-hero-scale-review';
await writeFile(html,'<!doctype html><html lang="en"><meta charset="utf-8"><title>C scale evidence</title><body style="margin:0"><script type="module" src="./g18-c-hero-scale-review.mjs"></script></body></html>',{flag:'wx'});
let server,browser;
const assert=(x,m)=>{if(!x)throw Error(m);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const positiveGap=e=>Math.max(0,e.receiptHandToTargetRadiusXZ??Math.min(...e.weaponTriangleToTargetRadiusXZ));
const contactStats=r=>{
 const primary=r.contacts.filter(e=>e.primaryTarget),gaps=primary.map(positiveGap);
 return {count:primary.length,positive:gaps.filter(x=>x>1e-5).length,mean:gaps.reduce((a,b)=>a+b,0)/gaps.length,worst:Math.max(...gaps)};
};
const receipt=e=>Object.fromEntries(['tick','eventId','targetId','attackId','windowId','result','targetPosition','targetRadius','targetSpecies','primaryTarget','primaryTargetId','receiptHand','receiptDirection','sourcePosition'].map(k=>[k,e[k]]));
const sole=r=>Math.min(...Object.values(r.byPose).map(p=>p.lowestSole.min.value));
const grip=r=>Math.max(...Object.values(r.byPose).flatMap(p=>[p.leftGripGap.max.value,p.rightGripGap.max.value]));
try{
 await mkdir(out,{recursive:true});
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4178','--strictPort'],{stdio:'inherit'});
 const url='http://127.0.0.1:4178/'+html;
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('Vite not ready');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const arms=[];
 for(const scale of [1,.9]){
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors=[];
  try{
   page.on('pageerror',e=>errors.push(String(e)));await page.goto(url);await page.waitForFunction(()=>typeof window.g18CContact==='function');
   const report=await page.evaluate(s=>window.g18CContact(s),scale);assert(!errors.length,errors.join('\n'));
   const label=scale===1?'control':'smaller';const images=await page.evaluate(()=>window.g18CContactImages);
   await mkdir(out+'/'+label,{recursive:true});
   for(const [name,data] of Object.entries(images))await writeFile(out+'/'+label+'/'+name+'.png',Buffer.from(data.split(',')[1],'base64'));
   await writeFile(out+'/'+label+'/report.json',JSON.stringify(report,null,2));arms.push(report.reports);
  }finally{await page.close();}
 }
 const checks=[];
 for(let i=0;i<arms[0].length;i++){
  const a=arms[0][i],b=arms[1][i];assert(a.weaponId===b.weaponId,'weapon ordering');
  assert(same(a.contacts.map(receipt),b.contacts.map(receipt)),'receipt identities changed '+a.weaponId);
  assert(Math.abs(b.bodyHeight/a.bodyHeight-.9)<1e-8,'scale mismatch '+a.weaponId);
  assert(a.ticks===b.ticks&&a.samples===b.samples&&same(a.vertices,b.vertices),'coverage mismatch '+a.weaponId);
  const before=contactStats(a),after=contactStats(b),soleBefore=sole(a),soleAfter=sole(b),gripBefore=grip(a),gripAfter=grip(b);
  // No contact regression, with only numerical noise tolerance; sole bound permits .02 host units numerical/pose variation.
  const contactPass=after.positive<=before.positive&&after.mean<=before.mean+1e-5&&after.worst<=before.worst+1e-5;
  const solePass=soleAfter>=soleBefore-.02,gripPass=gripAfter<=gripBefore+1e-5;
  checks.push({weapon:a.weaponId,before,after,bodyHeightBefore:a.bodyHeight,bodyHeightAfter:b.bodyHeight,soleBefore,soleAfter,gripBefore,gripAfter,contactPass,solePass,gripPass});
 }
 assert(checks.length===3,'missing starter coverage');
 const report={checks,pass:checks.every(c=>c.contactPass&&c.solePass&&c.gripPass),scope:'Visual projected contact proxy, matched deterministic receipts, not 3D collision or human approval.'};
 await writeFile(out+'/comparison.json',JSON.stringify(report,null,2));console.log('G18_C_HERO_SCALE '+JSON.stringify(report));
 assert(report.pass,'smaller hero rejected by contact, grounding or grip gate');
}finally{await browser?.close();server?.kill();await unlink(html);}
