// Real UI: natural stationary defeat, frozen summary and retry, no injected HP/XP.
import assert from 'node:assert/strict';import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('bridgebound/simulation-review.html',process.env.G15_DEV_URL??'http://127.0.0.1:4174/').href);
 const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 assert.equal(await page.locator('#run-result').isVisible(),false);
 await page.getByRole('button',{name:'Start simulation',exact:true}).click();
 await page.getByLabel('Automatic engagement').uncheck();
 // Freeze immediately after the natural defeat receipt, in the same browser poll.
 // A18 leaves terminal gameplay immutable; D21 separately suspends cosmetic time.
 await page.waitForFunction(()=>{
   const el=document.querySelector('#telemetry');if(!el.textContent)return false;
   const t=JSON.parse(el.textContent);if(!t.result)return false;
   window.dispatchEvent(new Event('blur'));return true;
 },{},{timeout:240000});
 const terminal=await read(),r=terminal.result;
 assert.ok(terminal.visual.fatal.needsTerminalFrame,'natural terminal pose still animating at blur');
 await page.waitForTimeout(500);
 assert.deepEqual(await read(),terminal,'synthetic blur freezes terminal presentation and result');
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 assert.equal(terminal.hp,0);assert.equal(r.runId,terminal.runId);assert.equal(r.tick,terminal.tick);
 assert.equal(r.cursor,terminal.cursor);assert.equal(r.kills,terminal.kills);assert.equal(r.xp,terminal.xp);assert.ok(r.taken>0);assert.equal(r.totalDamage,r.dealt+r.secondary+r.signatureDamage);assert.equal(r.blocked,r.guard+r.ward);
 assert.ok(await page.locator('#run-result').isVisible());
 assert.equal(await page.locator('#result-time').textContent(),r.time);
 for(const k of ['kills','level','xp','dealt','totalDamage','taken','blocked','guard','ward','secondary','signatureDamage','signatureReleases'])assert.equal(await page.locator('#result-'+k).textContent(),String(r[k]));
 assert.ok(await page.getByRole('button',{name:'Pause',exact:true}).isDisabled());
 assert.equal(await page.locator('.skill-card button:not(:disabled)').count(),0);
 assert.equal(terminal.visual.fatal.heroCaptured,1);
 await page.waitForFunction(()=>{const t=JSON.parse(document.querySelector('#telemetry').textContent);return t.visual.fatal.rows.some(r=>r.actorId===0&&r.finished)&&!t.visual.fatal.needsTerminalFrame;},{},{timeout:15000});
 const settled=await read();
 const {visual:oldVisual,...oldCore}=terminal,{visual:newVisual,...newCore}=settled;
 assert.deepEqual(newCore,oldCore);assert.equal(newVisual.fatal.visible,1);
 assert.ok(Math.abs(newVisual.fatal.rows[0].floor)<1e-5);
 await page.waitForTimeout(500);assert.deepEqual(await read(),settled);
 const viewport=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,arena:document.querySelector('#arena-review').getBoundingClientRect().height}));
 assert.ok(viewport.scroll<=viewport.width&&viewport.arena>=300);
 await page.screenshot({path:'artifacts/g15-shell/terminal-result-portrait.png',fullPage:true});
 await page.getByRole('button',{name:'Try again',exact:true}).click();
 const fresh=await read();assert.notEqual(fresh.runId,terminal.runId);assert.equal(fresh.hp,100);assert.equal(fresh.xp,0);assert.equal(fresh.result,null);assert.equal(fresh.purchases,0);assert.equal(fresh.visual.fatal.visible,0);assert.equal(fresh.visual.fatal.captured,0);
 assert.equal(await page.locator('#run-result').isVisible(),false);assert.ok(await page.getByLabel('Automatic engagement').isChecked());
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 assert.deepEqual(errors,[]);
 console.log('G15_D11_TERMINAL_BROWSER',r);
}finally{await browser.close();}
