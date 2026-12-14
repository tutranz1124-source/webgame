// Diagnostic browser playback; not the integrated D host or FPS benchmark.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir='preview/g17-b-feel-video';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const context=await browser.newContext({viewport:{width:960,height:682},recordVideo:{dir,size:{width:960,height:682}}});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/g17-b-feel-review.html');
 await page.waitForFunction(()=>window.g17Ready===true,{},{timeout:120000});
 await page.screenshot({path:dir+'/opening.png'});
 await page.evaluate(()=>window.g17Start());
 await page.waitForFunction(()=>window.g17Result||window.g17Error,{},{timeout:90000});
 const result=await page.evaluate(()=>({result:window.g17Result,error:window.g17Error}));
 await page.screenshot({path:dir+'/earned-end.png'});
 const video=page.video();await context.close();assert.ok(video);await video.saveAs(dir+'/matched-real-time.webm');
 writeFileSync(dir+'/manifest.json',JSON.stringify({result:result.result,error:result.error,errors,viewport:[960,682]}));
 console.log('G17_B_FEEL_WEBGL '+JSON.stringify(result.result));
 assert.deepEqual(errors,[]);assert.equal(result.error,undefined);assert.ok(result.result);
 assert.ok(result.result.wallSeconds>=25&&result.result.wallSeconds<35);
 assert.equal(result.result.lastClip,'earned');assert.equal(result.result.lastIndex,599);
 assert.ok(result.result.presented>=100,'insufficient actual displayed frames: '+result.result.presented);
}finally{await browser.close();}
