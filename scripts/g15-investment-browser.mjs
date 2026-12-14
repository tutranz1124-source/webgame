import assert from 'node:assert/strict';import {chromium} from 'playwright';
const base=process.env.G15_PLAYTEST_URL??'http://127.0.0.1:4175/preview/';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('bridgebound/simulation-review.html',base).href);
 assert.equal(await page.locator('#investment-plan').inputValue(),'off');assert.ok(await page.locator('#investment-element').isDisabled());
 await page.locator('#investment-plan').selectOption('technique');
 await page.locator('#investment-element').selectOption('fire');
 await page.getByRole('button',{name:'Start simulation',exact:true}).click();
 const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 assert.equal((await read()).investment.plan,'technique');
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).skills.some(s=>s.id==='doubleStrike'&&s.owned),null,{timeout:180000});
 const before=await read();assert.ok(before.xp>=120&&before.purchases===1);
 await page.getByRole('button',{name:'Stop automatic investment',exact:true}).click();
 assert.equal((await read()).investment,null);
 assert.ok(await page.locator('#investment-stop').isHidden());
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Restart simulation',exact:true}).click();
 const fresh=await read();assert.notEqual(fresh.runId,before.runId);assert.equal(fresh.investment,null);assert.equal(fresh.balanceProfile,'baseline');assert.deepEqual(errors,[]);
 console.log('G15_D_INVESTMENT_BROWSER',JSON.stringify({earnedXP:before.xp,purchases:before.purchases,manualRetry:true}));
}finally{await browser.close();}
