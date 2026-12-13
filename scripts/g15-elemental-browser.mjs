import assert from 'node:assert/strict';import {chromium} from 'playwright';
const element=process.env.G15_REVIEW_ELEMENT??'fire';
assert.ok(['fire','earth'].includes(element));
const isFire=element==='fire',signatureName=isFire?'inferno-fist':'seismic-fist';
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
 const earned=await read();assert.equal(earned.guidance.stage,'attune');assert.ok(earned.xp>=360);assert.equal(earned.element,null);
 if(!isFire){
  await page.getByRole('button',{name:'Learn Iron Guard',exact:true}).click();
  await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).skills.some(k=>k.id==='ironGuard'&&k.owned));
 }
 await (isFire?fire:earth).click();
 await page.waitForFunction(element=>{const t=JSON.parse(document.querySelector('#telemetry').textContent);return t.element===element&&t.visual?.warrior.element===element&&(element==='fire'?t.secondary>0:t.wardHits>0);},element,{timeout:180000});
 const actual=await read();assert.ok(actual.visual.crawlers.jawFrames>0);assert.ok(await fire.isDisabled());assert.ok(await earth.isDisabled());
 await page.screenshot({path:'artifacts/g15-shell/earned-'+element+'-live.png',fullPage:true});
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).visual.elemental.instances>0,{},{timeout:90000});
 await page.screenshot({path:'artifacts/g15-shell/earned-'+element+'-impact.png',fullPage:true});
 const mastery=page.getByRole('button',{name:'Learn Resonant Impact',exact:true});
 await mastery.waitFor({state:'visible'});
 await page.waitForFunction(()=>!document.querySelector('button[aria-label="Learn Resonant Impact"]').disabled,{},{timeout:180000});
 // Fire deliberately banks points without Iron Guard; guidance is optional,
 // so its recommendation remains Guard while mastery is legally available.
 const beforeMastery=await read();
 assert.equal(beforeMastery.guidance.stage,isFire?'guard':'mastery');
 assert.equal(beforeMastery.skills.find(k=>k.id==='ironGuard').owned,!isFire);
 assert.equal(beforeMastery.guidance.skillId,isFire?'ironGuard':'resonantImpact');
 assert.ok(await mastery.isEnabled());
 await mastery.click();
 await page.waitForFunction(()=>{const t=JSON.parse(document.querySelector('#telemetry').textContent);return t.signature?.unlocked&&t.signatureReleases>0&&t.visual.signature.releases>0;},{},{timeout:90000});
 const released=await read();assert.ok(released.signatureDamage>0);assert.ok(await page.locator('#signature-hud').isVisible());
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).visual.signature.active>0,{},{timeout:90000});
 await page.screenshot({path:'artifacts/g15-shell/earned-'+signatureName+'.png',fullPage:true});
 console.log('G15_D15_LIVE_SIGNATURE',element,released.signatureReleases,released.signatureDamage);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Restart simulation'}).click();
 const fresh=await read();assert.notEqual(fresh.runId,actual.runId);assert.equal(fresh.element,null);assert.equal(fresh.secondary,0);assert.equal(fresh.signature,null);assert.equal(fresh.signatureReleases,0);assert.equal(fresh.visual.signature.instances,0);assert.equal(fresh.visual.warrior.element,null);assert.equal(fresh.visual.elemental.instances,0);
 await page.getByRole('button',{name:'Pause',exact:true}).click();assert.deepEqual(errors,[]);
 console.log('G15_D15_LIVE_ELEMENT',element,actual);
}finally{await browser.close();}
