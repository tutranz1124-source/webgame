import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile,mkdir} from 'node:fs/promises';
const base=process.env.G15_PLAYTEST_URL??'http://127.0.0.1:4175/preview/';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const c=await browser.newContext({acceptDownloads:true,viewport:{width:390,height:844},reducedMotion:'reduce'});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(new URL('bridgebound/simulation-review.html',base).href);
 await p.locator('.playtest-report summary').click();assert.ok(await p.locator('#report-export').isDisabled());
 await p.getByRole('button',{name:'Start simulation',exact:true}).click();
 await p.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).outgoing>0,{},{timeout:90000});
 await p.getByRole('button',{name:'Pause',exact:true}).click();
 const before=JSON.parse(await p.locator('#telemetry').textContent());
 await p.locator('#report-notes').fill('Synthetic acceptance note');
 const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#report-export').click()]);
 const out='artifacts/g15-shell';await mkdir(out,{recursive:true});await dl.saveAs(out+'/playtest-report.json');
 const data=JSON.parse(await readFile(out+'/playtest-report.json','utf8'));
 assert.equal(data.tick,before.tick);assert.equal(data.cursor,before.cursor);assert.equal(data.hp,before.hp);assert.equal(data.xp,before.xp);
 assert.equal(data.notes,'Synthetic acceptance note');assert.ok(data.milestones.firstHit&&data.damage.direct>0);
 assert.deepEqual(JSON.parse(await p.locator('#telemetry').textContent()),before);
 assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
 p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Restart simulation',exact:true}).click();
 assert.equal(await p.locator('#report-notes').inputValue(),'');assert.deepEqual(errors,[]);
 await c.close();
}finally{await browser.close();}
