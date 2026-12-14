import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4181';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4181','--strictPort'],{stdio:'inherit'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(origin+'/bridgebound/g18-d-knight-smoke.html')).ok)break;}catch{}if(i===99)throw Error('Vite unavailable');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1100,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(origin+'/bridgebound/g18-d-knight-smoke.html');
 const report=await page.evaluate(async()=>{const {profileCost}=await import('/bridgebound/g18-d-fixed-tick-cost.mjs');return profileCost();});
 if(errors.length)throw Error(errors.join('\n'));
 await mkdir('g18-d-cost-evidence',{recursive:true});
 await writeFile('g18-d-cost-evidence/report.json',JSON.stringify(report,null,2));
 console.log('G18_D_FIXED_COST '+JSON.stringify({scope:report.scope,results:report.results.map(({checkpoints,...row})=>row)}));
}finally{await browser?.close();server.kill();}
