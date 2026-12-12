import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const base=process.env.G15_BASE_URL??'http://127.0.0.1:4173/';
const out=process.env.G15_CAPTURE_DIR??'artifacts/g15-shell';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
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
      await page.locator('#equipment-canvas[data-state=ready] canvas').waitFor();
      const canvas=page.locator('#equipment-canvas canvas');
      const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
      await settle();
      assert.ok(await page.getByRole('button',{name:'Start run'}).isDisabled());
      assert.equal(await page.locator('canvas').count(),1);
      assert.equal(await page.getByRole('link',{name:'Return to Mutation Mayhem'}).getAttribute('href'),'../');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await page.screenshot({path:out+'/'+name+'-front.png',fullPage:true});
      const front=await canvas.screenshot();
      await page.getByRole('button',{name:'Rotate right'}).click();
      await settle();
      const side=await canvas.screenshot();
      assert.notDeepEqual(front,side,'actual orbit changes rendered pixels');
      await page.screenshot({path:out+'/'+name+'-orbit.png',fullPage:true});
      await page.getByRole('button',{name:'Front',exact:true}).click();
      await settle();
      assert.deepEqual(await page.evaluate(()=>[Object.entries(localStorage),Object.entries(sessionStorage)]),[[['g15-review-sentinel','unchanged']],[['g15-review-sentinel','unchanged']]]);
      assert.deepEqual(errors,[]);
      console.log(name+' actual equipment preview PASS');
    }finally{await context.close();}
  }
  const context=await browser.newContext({viewport:{width:360,height:800}});
  try{
    await context.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(String(type).startsWith('webgl'))return null;
        return original.call(this,type,...args);
      };
    });
    const page=await context.newPage();
    await page.goto(new URL('bridgebound/',base).href);
    await page.locator('#equipment-canvas[data-state=unavailable]').waitFor({state:'attached'});
    assert.ok(await page.getByRole('button',{name:'Start run'}).isDisabled());
    assert.ok(await page.locator('#equipment-status').textContent().then(s=>s.includes('unavailable')));
    assert.equal(await page.locator('canvas').count(),0);
    await page.screenshot({path:out+'/webgl-unavailable.png',fullPage:true});
  }finally{await context.close();}
}finally{await browser.close();}
