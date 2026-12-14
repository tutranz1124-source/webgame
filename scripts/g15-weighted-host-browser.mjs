import assert from 'node:assert/strict';import {chromium} from 'playwright';import {mkdir,readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const out='artifacts/g15-shell';await mkdir(out,{recursive:true});
try{
 const c=await browser.newContext({acceptDownloads:true,viewport:{width:1000,height:820},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const base=process.env.G15_PLAYTEST_URL??'http://127.0.0.1:4175/preview/',url=new URL('bridgebound/simulation-review.html',base);
 await p.goto(url.href);assert.equal(await p.locator('#motion-current').textContent(),'Classic');
 await p.locator('#art-forged').click();await p.locator('#motion-weighted').click();
 assert.equal(await p.locator('#art-current').textContent(),'Abyss Forged (review)');assert.equal(await p.locator('#motion-current').textContent(),'Weighted (review)');
 await p.getByRole('button',{name:'Start simulation',exact:true}).click();await p.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).outgoing>0,null,{timeout:90000});
 await p.getByRole('button',{name:'Pause',exact:true}).click();const read=()=>p.locator('#telemetry').textContent().then(JSON.parse),s=await read();
 assert.equal(s.visual.warrior.motionProfile,'weighted');assert.equal(s.visual.warrior.bootProfile,'compact');assert.ok(s.visual.warrior.locomotion);assert.ok(await p.locator('#motion-choices').isHidden());
 await p.locator('#arena-review canvas').screenshot({path:out+'/weighted-host.png'});await p.locator('.playtest-report summary').click();
 const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#report-export').click()]);await dl.saveAs(out+'/weighted-host.json');const data=JSON.parse(await readFile(out+'/weighted-host.json','utf8'));assert.equal(data.environment.motionProfile,'weighted');assert.equal(data.tick,s.tick);
 p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Restart simulation',exact:true}).click();const r=await read();assert.notEqual(r.runId,s.runId);assert.equal(r.visual.warrior.motionProfile,'weighted');assert.equal(r.investment,null);
 assert.deepEqual(errors,[]);await c.close();
}finally{await browser.close();}
