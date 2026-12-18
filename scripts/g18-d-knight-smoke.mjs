import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4178','--strictPort'],{stdio:'inherit'});
let browser;
try{
 const url='http://127.0.0.1:4178/bridgebound/g18-d-knight-smoke.html';
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('Vite not ready');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:640,height:360}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url);await page.waitForFunction(()=>typeof window.g18Smoke==='function');
 const ticks=process.env.G18_FULL==='1'?18000:600;
 const report=await page.evaluate(ticks=>window.g18Smoke({ticks}),ticks);
 if(errors.length)throw Error(errors.join('\n'));
 await mkdir('g18-d-evidence',{recursive:true});
 const images=await page.evaluate(()=>window.g18Images);
 for(const [id,data] of Object.entries(images))await writeFile('g18-d-evidence/'+id+'.png',Buffer.from(data.split(',')[1],'base64'));
 await writeFile('g18-d-evidence/report.json',JSON.stringify(report,null,2));
 console.log('G18_D_SKINNED_SMOKE '+JSON.stringify(report));
 const playable=await browser.newPage({viewport:{width:1100,height:800}});playable.on('pageerror',e=>errors.push(String(e)));
 await playable.goto('http://127.0.0.1:4178/bridgebound/g18-reforged-review.html');
 await playable.locator('#start').click({timeout:30000});
 await playable.waitForFunction(()=>{try{const r=JSON.parse(document.querySelector('#telemetry').textContent);return r.tick>=60&&r.visual.warrior.skinned.active;}catch{return false;}},{},{timeout:30000});
 await playable.screenshot({path:'g18-d-evidence/playable.png'});
 await playable.locator('#pause').click();
 await playable.locator('#setup > summary').click();await playable.locator('#starter').selectOption('dualBlades');await playable.locator('#setup > summary').click();await playable.locator('#retry').click();
 await playable.waitForFunction(()=>{try{const r=JSON.parse(document.querySelector('#telemetry').textContent);return r.weaponId==='dualBlades'&&r.tick>=60&&r.visual.warrior.skinned.active;}catch{return false;}},{},{timeout:30000});
 await playable.screenshot({path:'g18-d-evidence/playable-dual.png'});
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser?.close();server.kill();}
