import assert from 'node:assert/strict';import {chromium} from 'playwright';import {mkdir} from 'node:fs/promises';
const dir='artifacts/g15-guarded-host';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4174/bridgebound/guarded-arena-review.html');await page.locator('canvas').first().waitFor();assert.equal(await page.locator('canvas').count(),2);
 await page.locator('#auto').uncheck();await page.locator('#start').click();const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 const initial=await read();await page.locator('h1').click();await page.keyboard.down('ArrowRight');
 await page.waitForFunction(x=>{const s=JSON.parse(document.querySelector('#telemetry').textContent);return s.position.x>x+5&&s.guarded.warrior.gait?.active;},initial.position.x,{timeout:60000});await page.keyboard.up('ArrowRight');
 await page.locator('#auto').check();await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).guarded.warrior.contactFrames>0,null,{timeout:120000});
 await page.locator('#pause').click();const p=await read();await page.waitForTimeout(250);assert.deepEqual(await read(),p);assert.equal(p.weighted.cursor,p.guarded.cursor);assert.equal(p.weighted.warrior.attackId,p.guarded.warrior.attackId);assert.equal(p.guarded.warrior.motionProfile,'guarded');await page.screenshot({path:dir+'/paired-live.png'});
 await page.locator('#retry').click();assert.notEqual((await read()).runId,p.runId);assert.deepEqual(errors,[]);console.log('G15_D_GUARDED_BROWSER '+JSON.stringify({tick:p.tick,cursor:p.guarded.cursor,hp:p.hp,xp:p.xp,contacts:p.guarded.warrior.contactFrames}));
}finally{await browser.close();}
