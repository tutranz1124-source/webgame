import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4178','--strictPort'],{stdio:'inherit'});
let browser;
try{
 const url='http://127.0.0.1:4178/bridgebound/g18-c-art-review.html';
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('Vite not ready');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url);await page.waitForFunction(()=>typeof window.g18CReview==='function');
 const report=await page.evaluate(()=>window.g18CReview());if(errors.length)throw Error(errors.join('\n'));
 await mkdir('g18-c-evidence',{recursive:true});
 const images=await page.evaluate(()=>window.g18CImages);
 for(const [id,data] of Object.entries(images))await writeFile('g18-c-evidence/'+id+'.png',Buffer.from(data.split(',')[1],'base64'));
 await writeFile('g18-c-evidence/report.json',JSON.stringify(report,null,2));
 console.log('G18_C_ART '+JSON.stringify(report));
}finally{await browser?.close();server.kill();}
