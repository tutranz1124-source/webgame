import assert from 'node:assert/strict';import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1000,height:820}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('bridgebound/simulation-review.html',process.env.G15_DEV_URL??'http://127.0.0.1:4174/').href);
 const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 const fire=page.getByRole('button',{name:'Attune Fire',exact:true}),earth=page.getByRole('button',{name:'Attune Earth',exact:true});
 assert.ok(await fire.isDisabled());assert.ok(await earth.isDisabled());
 await page.getByRole('button',{name:'Start simulation',exact:true}).click();
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).availableSkillPoints>0,{},{timeout:120000});
 await page.getByRole('button',{name:'Learn Double Strike',exact:true}).click();
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).attunementAvailable,{},{timeout:240000});
 const earned=await read();assert.ok(earned.xp>=360);assert.equal(earned.element,null);
 await fire.click();
 await page.waitForFunction(()=>{const t=JSON.parse(document.querySelector('#telemetry').textContent);return t.element==='fire'&&t.visual?.warrior.element==='fire'&&t.secondary>0;},{},{timeout:90000});
 const actual=await read();assert.ok(actual.visual.crawlers.jawFrames>0);assert.ok(await fire.isDisabled());assert.ok(await earth.isDisabled());
 await page.screenshot({path:'artifacts/g15-shell/earned-fire-live.png',fullPage:true});
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).visual.elemental.instances>0,{},{timeout:90000});
 await page.screenshot({path:'artifacts/g15-shell/earned-fire-impact.png',fullPage:true});
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Restart simulation'}).click();
 const fresh=await read();assert.notEqual(fresh.runId,actual.runId);assert.equal(fresh.element,null);assert.equal(fresh.secondary,0);assert.equal(fresh.visual.warrior.element,null);assert.equal(fresh.visual.elemental.instances,0);
 await page.getByRole('button',{name:'Pause',exact:true}).click();assert.deepEqual(errors,[]);
 console.log('G15_D12_BROWSER',actual);
}finally{await browser.close();}
