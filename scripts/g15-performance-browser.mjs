// Controlled software-renderer comparison: identical seed, viewport and automatic engagement.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.G15_PLAYTEST_URL??'http://127.0.0.1:4175/preview/';
const out='artifacts/g15-shell';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const rows=[];
try{
 for(const mode of ['standard','light','light','standard']){
   const context=await browser.newContext({viewport:{width:1000,height:820},deviceScaleFactor:2,reducedMotion:'reduce'});
   try{
     const page=await context.newPage(),errors=[];
     page.on('pageerror',e=>errors.push(e.message));
     await page.goto(new URL('bridgebound/simulation-review.html',base).href);
     await page.locator('#arena-review canvas').waitFor();
     await page.locator('.render-controls summary').click();
     assert.equal(await page.locator('#render-quality').inputValue(),'standard');
     await page.locator('#render-quality').selectOption(mode);
     const ratio=mode==='light'?1:1.5;
     const readBuffer=()=>page.locator('#arena-review canvas').evaluate(c=>({w:c.width,h:c.height,cssW:c.clientWidth,cssH:c.clientHeight,dpr:devicePixelRatio}));
     // ResizeObserver and layout changes may finish after the select event.
     try{
       await page.waitForFunction(r=>{
         const c=document.querySelector('#arena-review canvas');
         return c&&c.clientWidth>0&&c.clientHeight>0&&Math.abs(c.width-c.clientWidth*r)<=1&&Math.abs(c.height-c.clientHeight*r)<=1;
       },ratio,{timeout:10000});
     }catch(e){console.error('G15_P2_BUFFER_MISMATCH',mode,await readBuffer());throw e;}
     const buffer=await readBuffer();
     assert.equal(buffer.dpr,2);
     assert.ok(Math.abs(buffer.w-buffer.cssW*ratio)<=1&&Math.abs(buffer.h-buffer.cssH*ratio)<=1,JSON.stringify({mode,ratio,buffer}));
     await page.locator('.render-controls summary').click();
     await page.getByRole('button',{name:'Start simulation',exact:true}).click();
     await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).tick>=120,{},{timeout:90000});
     const result=await page.evaluate(()=>new Promise((resolve,reject)=>{
       const intervals=[],read=()=>JSON.parse(document.querySelector('#telemetry').textContent);
       const start=read(),begin=performance.now();let last=null;
       function frame(t){
         if(t-begin>90000){reject(Error('bounded sample timed out'));return;}
         if(last!==null)intervals.push(t-last);last=t;
         const s=read();
         if(s.tick>=480){
           const a=intervals.sort((x,y)=>x-y);
           resolve({startTick:start.tick,endTick:s.tick,wallMs:t-begin,samples:a.length,p50:a[Math.floor((a.length-1)*.5)],p95:a[Math.floor((a.length-1)*.95)],max:a.at(-1),hp:s.hp,xp:s.xp,kills:s.kills,outgoing:s.outgoing,cursor:s.cursor,dropped:document.querySelector('#dropped-time').textContent});
         }else requestAnimationFrame(frame);
       }requestAnimationFrame(frame);
     }));
     assert.ok(result.samples>0&&Number.isFinite(result.p95)&&result.endTick>=480&&result.outgoing>0);
     // A live resolution switch must not restart or grant progression.
     await page.getByRole('button',{name:'Pause',exact:true}).click();
     const before=JSON.parse(await page.locator('#telemetry').textContent());
     await page.locator('.render-controls summary').click();
     const switched=mode==='light'?'standard':'light',switchedRatio=switched==='light'?1:1.5;
     await page.locator('#render-quality').selectOption(switched);
     await page.waitForFunction(r=>{const c=document.querySelector('#arena-review canvas');return c&&Math.abs(c.width-c.clientWidth*r)<=1&&Math.abs(c.height-c.clientHeight*r)<=1;},switchedRatio,{timeout:10000});
     const after=JSON.parse(await page.locator('#telemetry').textContent());
     assert.deepEqual(after,before);assert.deepEqual(errors,[]);
     rows.push({mode,buffer,...result});
   }finally{await context.close();}
 }
 await writeFile(out+'/performance-matched.json',JSON.stringify({softwareRenderer:true,rows},null,2));
 console.log('G15_P2_MATCHED_PERFORMANCE',JSON.stringify(rows));
}finally{await browser.close();}
