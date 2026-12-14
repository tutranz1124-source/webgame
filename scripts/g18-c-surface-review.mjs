import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4187','--strictPort'],{stdio:'inherit'});
let browser;
try{
 const url='http://127.0.0.1:4187/bridgebound/g18-c-surface-review.html';
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('Vite not ready');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url);await page.waitForFunction(()=>typeof window.g18SurfaceReview==='function');
 const report=await page.evaluate(()=>window.g18SurfaceReview());if(errors.length||!report.webgl2)throw Error(errors.join('\n')||'WebGL2 unavailable');
 console.log('G18_C_SURFACE '+JSON.stringify(report));
}finally{await browser?.close();server.kill();}