// Same browser, quality, input and viewport for published G19 vs opt-in G20.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,readdir,stat,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright';

const seconds=Number(process.env.G20_SECONDS??60),repetitions=Number(process.env.G20_REPETITIONS??3);
assert.ok(Number.isInteger(seconds)&&seconds>0&&seconds<=300&&Number.isInteger(repetitions)&&repetitions>0);
const starters=['warGauntlets','dualBlades','claws'],weapons=process.env.G20_WEAPON?[process.env.G20_WEAPON]:starters;
assert.ok(weapons.every(weapon=>starters.includes(weapon)));
const viewports={desktop:{width:1100,height:800},portrait:{width:390,height:844}};
const shapes=process.env.G20_VIEWPORT?[process.env.G20_VIEWPORT]:Object.keys(viewports);
assert.ok(shapes.every(shape=>Object.hasOwn(viewports,shape)));
const builds={g19:{port:4187,dir:resolve('bench/g19')},g20:{port:4188,dir:resolve('bench/g20')}};
const route='/bridgebound/g18-reforged-review.html';
const results=[],servers=[];
let browser;

function distribution(samples){
 const sorted=[...samples].sort((a,b)=>a-b),at=p=>sorted[Math.ceil(p*sorted.length)-1];
 return {samples:sorted.length,p50:at(.5),p95:at(.95),p99:at(.99),worst:sorted.at(-1),stalls50ms:samples.filter(ms=>ms>=50).length};
}
async function totalBytes(dir){
 let bytes=0;
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const path=join(dir,entry.name);
  bytes+=entry.isDirectory()?await totalBytes(path):(await stat(path)).size;
 }
 return bytes;
}
async function launchBuild(build){
 build.origin='http://127.0.0.1:'+build.port;
 // Both immutable output directories are served concurrently from one checkout.
 servers.push(spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--config','vite.g18.config.mjs','--outDir',build.dir,'--host','127.0.0.1','--port',String(build.port),'--strictPort','--bypass-lock'],{stdio:'inherit'}));
 for(let i=0;i<100;i++){
  try{if((await fetch(build.origin+route)).ok)return;}catch{}
  await new Promise(r=>setTimeout(r,200));
 }
 throw Error('Built preview unavailable: '+build.dir);
}
async function play(arm,weapon,shape,rep){
 const viewport=viewports[shape],context=await browser.newContext({viewport,deviceScaleFactor:1});
 try{
  const page=await context.newPage(),errors=[],external=[],build=builds[arm];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',request=>{const url=new URL(request.url());if(url.protocol==='http:'||url.protocol==='https:'){if(url.origin!==build.origin)external.push(url.href);}});
  await page.goto(build.origin+route+(arm==='g20'?'?g20=1':'?feel=1'));
  await page.bringToFront();
  await page.locator('#starter').selectOption(weapon);
  await page.locator('#quality').selectOption('standard');
  await page.locator('#start').click({timeout:30000});
  await page.waitForFunction(()=>{
   try{const s=JSON.parse(document.querySelector('#telemetry').textContent);return s.tick>=120&&s.visual.warrior.skinned.active;}catch{return false;}
  },{},{timeout:60000});
  const measurement=await page.evaluate(seconds=>new Promise(resolve=>{
   const telemetry=document.querySelector('#telemetry');let previousText=null,parsed;
   const read=()=>{
    const raw=telemetry.textContent;
    if(raw!==previousText){parsed=JSON.parse(raw);previousText=raw;}
    return parsed;
   };
   const first=read(),samples=[],start=performance.now();
   let last=null,previousTick=first.tick,stalledGait=0,maxActors=0,maxParticles=0,previousGait=null;
   function sample(now){
    const s=read();
    if(last!==null&&s.status==='running')samples.push(now-last);
    last=now;
    if(s.tick!==previousTick){
     const d=s.visual.warrior.skinned.driver;
     const phase=d?.mode==='loop'?d.stridePhase:null;
     // Compare consecutive active ticks only, since telemetry can skip poses.
     if(s.tick===previousTick+1&&phase!=null&&previousGait?.phase===phase&&previousGait.clip===d.clip)stalledGait++;
     previousGait=phase==null?null:{phase,clip:d.clip};
     previousTick=s.tick;
     maxActors=Math.max(maxActors,s.visual.crawlers.visible+s.visual.elite.live);
     maxParticles=Math.max(maxParticles,s.feedback.particles??0);
    }
    if(s.tick-first.tick>=seconds*60||s.status!=='running'||performance.now()-start>(seconds*4+30)*1000){
     resolve({first,last:s,samples,wallMs:performance.now()-start,maxActors,maxParticles,stalledGait});
    }else requestAnimationFrame(sample);
   }
   requestAnimationFrame(sample);
  }),seconds);
  const {first,last,samples,wallMs,maxActors,maxParticles,stalledGait}=measurement;
  assert.ok(samples.length>5,[arm,weapon,shape].join('/')+': insufficient RAF coverage');
  assert.equal(last.weaponId,weapon);assert.equal(last.graphics.preset,'standard');
  assert.equal(last.visual.warrior.skinned.visualScale,.60);
  assert.equal(first.combatEvolution?.profile,arm==='g20'?'g20':undefined);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  const net=await page.evaluate(()=>performance.getEntriesByType('resource').map(({transferSize,encodedBodySize})=>({transferSize,encodedBodySize})));
  return {arm,weapon,shape,rep,wallMs,maxActors,maxParticles,stalledGait,firstTick:first.tick,lastTick:last.tick,status:last.status,
   reachedDuration:last.tick-first.tick>=seconds*60,raf:distribution(samples),submit:last.performance.cpuSubmitMs,graphics:last.graphics,
   buildBytes:build.bytes,transferBytes:net.reduce((n,r)=>n+r.transferSize,0),encodedBytes:net.reduce((n,r)=>n+r.encodedBodySize,0),
   hp:last.hp,xp:last.xp,kills:last.metrics.kills,firstPointTick:last.metrics.firstPointTick,damageOut:last.metrics.damageOut,damageIn:last.metrics.damageIn,
   purchases:last.metrics.purchases,earned:(last.weaponSkills??[]).filter(skill=>skill.owned).map(skill=>skill.id)};
 }finally{await context.close();}
}

try{
 for(const build of Object.values(builds)){build.bytes=await totalBytes(build.dir);await launchBuild(build);}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const pairs=[];
 for(const shape of shapes)for(const weapon of weapons)for(let rep=0;rep<repetitions;rep++){
  const arms=rep%2?['g20','g19']:['g19','g20'],pair={};
  for(const arm of arms){pair[arm]=await play(arm,weapon,shape,rep);results.push(pair[arm]);}
  assert.deepEqual(pair.g19.graphics,pair.g20.graphics);
  const comparable=pair.g19.reachedDuration&&pair.g20.reachedDuration;
  pairs.push({shape,weapon,rep,comparable,p95Ratio:comparable?pair.g20.raf.p95/pair.g19.raf.p95:null});
 }
 const budgetMet=pairs.every(p=>p.comparable&&p.p95Ratio<=1.20);
 const report={seconds,repetitions,scope:'SwiftShader browser RAF wall time. Early death or timed-out active segments are not frame-budget passes.',budgetMet,pairs,results};
 await mkdir('g20-benchmark',{recursive:true});
 await writeFile('g20-benchmark/browser.json',JSON.stringify(report,null,2));
 console.log('G20_BROWSER_BENCH '+JSON.stringify(report));
}finally{await browser?.close();for(const server of servers)server.kill();}
