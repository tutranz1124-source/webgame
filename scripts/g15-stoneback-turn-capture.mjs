import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-stoneback-turn',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-stoneback-turn-gallery.html');
 await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(let i=0;i<6;i++)for(const variant of ['classic','turn']){
  const r=await page.evaluate(([i,v])=>window.drawTurn(i,v),[i,variant]);assert.equal(r.index,i);assert.equal(r.variant,variant);assert.ok(r.min[1]>=-1e-5);assert.ok(r.drawCalls>0&&r.drawCalls<40);
  const name=variant+'-'+i,png=await page.locator('canvas').screenshot({path:out+'/'+name+'.png'});rows.push({...r,name,hash:createHash('sha256').update(png).digest('hex')});
 }
 assert.deepEqual(errors,[]);assert.equal(rows.length,12);let changed=0;
 for(let i=0;i<6;i++){const a=rows[i*2],b=rows[i*2+1];for(const k of ['tick','actorId','root','phase','attackId'])assert.deepEqual(a[k],b[k]);if(a.hash!==b.hash)changed++;if(i>0)assert.equal(b.tick,rows[(i-1)*2+1].tick+1);}
 assert.ok(changed>0);console.log('G15_C_TURN_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
