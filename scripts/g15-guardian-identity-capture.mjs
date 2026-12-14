import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-guardian-identity',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const reduced of [false,true])for(const profile of ['classic','guardianForged']){
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-guardian-rig-gallery.html?reduced='+Number(reduced)+'&art='+profile);
 await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(const name of ['heavy','quick','death-0','death-12','death-27','death-54','death-83']){
 const {canvas,...r}=await page.evaluate(n=>window.drawGuardian(n),name);assert.equal(r.profile,profile);assert.ok(r.draws>0&&r.draws<=40&&r.triangles<6000&&r.minY>=-1e-5);const png=Buffer.from(canvas.split(',')[1],'base64');assert.ok(png.length>1000);await writeFile(out+'/'+[Number(reduced),profile,name].join('-')+'.png',png);rows.push({...r,hash:createHash('sha256').update(png).digest('hex')});
 }assert.deepEqual(errors,[]);await page.close();
}
assert.equal(rows.length,28);for(let i of [0,14])for(let j=0;j<7;j++){const a=rows[i+j],b=rows[i+j+7];for(const k of ['name','tick','actorId','eventId','killEventId','fade','draws','triangles'])assert.equal(a[k],b[k]);if(a.name!=='death-83')assert.notEqual(a.hash,b.hash);}
console.log('G15_C_GUARDIAN_IDENTITY_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
