import {spawn} from 'node:child_process';
import {writeFile,unlink} from 'node:fs/promises';
import {chromium} from 'playwright';
const html='bridgebound/g18-c-curated-review.html';
await writeFile(html,'<!doctype html><meta charset="utf-8"><body><script type="module" src="./g18-c-curated-review.mjs"></script></body>',{flag:'wx'});
let browser,server;
try{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4178','--strictPort'],{stdio:'inherit'});
 const url='http://127.0.0.1:4178/'+html;
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('Vite not ready');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url);await page.waitForFunction(()=>typeof window.g18CuratedReview==='function');
 const report=await page.evaluate(()=>window.g18CuratedReview());if(errors.length)throw Error(errors.join('\n'));
 console.log('G18_C_CURATED_WEBGL '+JSON.stringify(report));
 await writeFile('bridgebound/g18-local-assets/curated-webgl-report.json',JSON.stringify(report,null,2));
}finally{await browser?.close();server?.kill();await unlink(html);}
