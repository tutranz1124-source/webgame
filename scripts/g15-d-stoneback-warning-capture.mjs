import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const dir='preview/g15-d-stoneback-warning';await mkdir(dir,{recursive:true});const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:{width:980,height:700}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:4173/bridgebound/stoneback-warning-review.html');await p.waitForFunction(()=>document.body.dataset.ready==='true');
 const a=await p.evaluate(()=>window.drawWarning('windup'));assert.ok(a.warnings.some(w=>w.attackId===a.attackId));await p.locator('canvas').screenshot({path:dir+'/windup.png'});
 const b=await p.evaluate(()=>window.drawWarning('contact'));assert.equal(b.attackId,a.attackId);assert.ok(!b.warnings.some(w=>w.attackId===a.attackId));assert.equal(b.tick,a.warnings.find(w=>w.attackId===a.attackId).contactTick);await p.locator('canvas').screenshot({path:dir+'/contact.png'});
 assert.ok(await p.evaluate(()=>window.finish()));assert.deepEqual(errors,[]);await writeFile(dir+'/manifest.json',JSON.stringify({a,b},null,2));console.log('G15_D_STONEBACK_WARNING_WEBGL '+JSON.stringify({a,b}));
}finally{await browser.close();}
