import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-warrior-attack-turn',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const element of ['fire','earth']){
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/bridgebound-warrior-attack-turn-gallery.html?element='+element);
 await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(let i=0;i<6;i++)for(const variant of ['base','bounded','compact']){
  const {canvas,...r}=await page.evaluate(([i,v])=>window.drawFeet(i,v),[i,variant]);assert.equal(r.index,i);assert.equal(r.variant,variant);assert.ok(r.drawCalls>0&&r.drawCalls<45);assert.ok(canvas.startsWith('data:image/png;base64,'));
  const png=Buffer.from(canvas.split(',')[1],'base64');await writeFile(out+'/'+[element,i,variant].join('-')+'.png',png);rows.push({...r,hash:createHash('sha256').update(png).digest('hex')});
 }
 assert.deepEqual(errors,[]);await page.close();
}
assert.equal(rows.length,36);for(let i=0;i<rows.length;i+=3){
 const [a,b,c]=rows.slice(i,i+3);
 for(const k of ['index','tick','root','attackId','phase','drawCalls','triangles']){assert.deepEqual(a[k],b[k]);assert.deepEqual(b[k],c[k]);}
 for(const k of ['heading','boots'])assert.deepEqual(b[k],c[k]);
 if(a.index>0)assert.equal(a.tick,rows[i-3].tick+1);
 assert.notEqual(b.hash,c.hash);
}
for(const e of ['fire','earth'])assert.ok(rows.some((r,i)=>i%3===1&&r.element===e&&r.hash!==rows[i-1].hash));
console.log('G15_C_ATTACK_BOOT_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
