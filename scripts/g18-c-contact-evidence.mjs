import {spawn} from 'node:child_process';
import {mkdir,writeFile,unlink} from 'node:fs/promises';
import {chromium} from 'playwright';
const html='bridgebound/g18-c-contact-evidence.html';
await writeFile(html,'<!doctype html><html lang="en"><meta charset="utf-8"><title>C contact evidence</title><body style="margin:0"><script type="module" src="./g18-c-contact-evidence.mjs"></script></body></html>',{flag:'wx'});
let server,browser;
try{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4178','--strictPort'],{stdio:'inherit'});
 const url='http://127.0.0.1:4178/'+html;
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('Vite not ready');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:640,height:360}}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url);await page.waitForFunction(()=>typeof window.g18CContact==='function');
 const report=await page.evaluate(()=>window.g18CContact());
 if(errors.length)throw Error(errors.join('\n'));
 await mkdir('g18-c-contact-evidence',{recursive:true});
 const images=await page.evaluate(()=>window.g18CContactImages);
 for(const [name,data] of Object.entries(images))await writeFile('g18-c-contact-evidence/'+name+'.png',Buffer.from(data.split(',')[1],'base64'));
 await writeFile('g18-c-contact-evidence/report.json',JSON.stringify(report,null,2));
 console.log('G18_C_CONTACT '+JSON.stringify(report));
}finally{await browser?.close();server?.kill();await unlink(html);}
