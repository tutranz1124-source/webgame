import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const base=process.env.G15_BASE_URL??'http://127.0.0.1:4173/';
const out=process.env.G15_CAPTURE_DIR??'artifacts/g15-shell';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
  for(const [name,width,height] of [['desktop',1280,800],['portrait',360,800],['compact',320,640]]){
    const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
    try{
      await context.addInitScript(()=>{
        localStorage.setItem('g15-review-sentinel','unchanged');
        sessionStorage.setItem('g15-review-sentinel','unchanged');
      });
      const page=await context.newPage();
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      const url=new URL('bridgebound/',base);
      const response=await page.goto(url.href);
      assert.ok(response?.ok(),name+' entry');
      await page.getByRole('heading',{name:'BRIDGEBOUND',exact:true}).waitFor();
      assert.ok(await page.getByRole('button',{name:'Start run'}).isDisabled());
      assert.equal(await page.locator('canvas,iframe,script').count(),0);
      assert.equal(await page.getByRole('link',{name:'Return to Mutation Mayhem'}).getAttribute('href'),'../');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.deepEqual(await page.evaluate(()=>[Object.entries(localStorage),Object.entries(sessionStorage)]),[[['g15-review-sentinel','unchanged']],[['g15-review-sentinel','unchanged']]]);
      assert.deepEqual(errors,[]);
      await page.screenshot({path:out+'/'+name+'.png',fullPage:true});
      console.log(name+' isolated foundation shell PASS');
    }finally{await context.close();}
  }
}finally{await browser.close();}
