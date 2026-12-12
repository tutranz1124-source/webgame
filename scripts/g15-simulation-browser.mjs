import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:360,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('bridgebound/simulation-review.html',process.env.G15_DEV_URL??'http://127.0.0.1:4174/').href);
 const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 await page.waitForTimeout(300);
 assert.equal(await page.locator('#state').textContent(),'Not started');
 await page.getByRole('button',{name:'Start simulation'}).click();
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).tick>=100);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 const paused=await read();await page.waitForTimeout(400);
 assert.equal((await read()).tick,paused.tick);
 await page.getByRole('button',{name:'Resume'}).click();
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).outgoing>0,{},{timeout:20000});
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).incoming>0,{},{timeout:20000});
 assert.ok((await read()).admitted>0);
 const previous=await read();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Restart simulation'}).click();
 const restarted=await read();
 assert.notEqual(restarted.runId,previous.runId);assert.equal(restarted.xp,0);assert.equal(restarted.hp,100);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 assert.deepEqual(errors,[]);
 console.log('Actual G15 simulation browser host PASS',previous);
}finally{await browser.close();}
