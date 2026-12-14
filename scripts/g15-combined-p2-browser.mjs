import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile,mkdir} from 'node:fs/promises';
const base=process.env.G15_PLAYTEST_URL??'http://127.0.0.1:4175/preview/';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const c=await browser.newContext({acceptDownloads:true,viewport:{width:1000,height:820},reducedMotion:'reduce'});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(new URL('bridgebound/simulation-review.html?art=abyssForged',base).href);
 await p.locator('#investment-plan').selectOption('technique');await p.locator('#investment-element').selectOption('earth');
 await p.getByRole('button',{name:'Start simulation',exact:true}).click();
 const read=()=>p.locator('#telemetry').textContent().then(JSON.parse);
 await p.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).skills.some(s=>s.id==='doubleStrike'&&s.owned),null,{timeout:180000});
 await p.getByRole('button',{name:'Pause',exact:true}).click();
 const s=await read();assert.equal(s.visual.warrior.artProfile,'abyssForged');assert.equal(s.balanceProfile,'baseline');assert.equal(s.investment.plan,'technique');assert.ok(s.xp>=120);
 await p.getByRole('button',{name:'Stop automatic investment',exact:true}).click();const stopped=await read();assert.equal(stopped.investment,null);assert.equal(stopped.tick,s.tick);
 await p.locator('.playtest-report summary').click();await p.locator('#report-notes').fill('Combined opt-in acceptance');
 const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#report-export').click()]);
 const dir='artifacts/g15-shell';await mkdir(dir,{recursive:true});await dl.saveAs(dir+'/combined-p2-report.json');
 const report=JSON.parse(await readFile(dir+'/combined-p2-report.json','utf8'));
 assert.equal(report.tick,stopped.tick);assert.equal(report.cursor,stopped.cursor);assert.equal(report.environment.artProfile,'abyssForged');assert.equal(report.investment.initial.plan,'technique');assert.equal(report.investment.initial.element,'earth');assert.equal(report.investment.active,null);assert.ok(report.purchases.some(x=>x.skillId==='doubleStrike'));assert.deepEqual(await read(),stopped);
 p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Restart simulation',exact:true}).click();
 const retry=await read();assert.notEqual(retry.runId,s.runId);assert.equal(retry.investment,null);assert.equal(retry.visual.warrior.artProfile,'abyssForged');assert.equal(await p.locator('#report-notes').inputValue(),'');
 assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);assert.deepEqual(errors,[]);
 console.log('G15_D_COMBINED_P2 '+JSON.stringify({tick:report.tick,xp:report.xp,appearance:report.environment.artProfile,manualRetry:true}));await c.close();
}finally{await browser.close();}
