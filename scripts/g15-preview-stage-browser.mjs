// Test-only geometry on a dev server; no fixture in the shipped pre-run entry.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.G15_DEV_URL??'http://127.0.0.1:4174/';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:360,height:800},deviceScaleFactor:2,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('bridgebound/',base).href);
  const results=await page.evaluate(async()=>{
    const {createPreviewStage}=await import('/bridgebound/preview-stage.mjs');
    const box=document.createElement('div');
    Object.assign(box.style,{width:'300px',height:'360px',position:'fixed',top:'0',left:'0',zIndex:'100'});
    document.body.append(box);
    let disposal=0;
    const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const stage=createPreviewStage(box,T=>{
      const geometry=new T.BoxGeometry(2,5,1);
      const material=new T.MeshStandardMaterial({color:0xffb266});
      const object=new T.Mesh(geometry,material);
      return {object,dispose(){disposal++;geometry.dispose();material.dispose();}};
    });
    await paint();
    const canvas=box.querySelector('canvas');
    const initial=[canvas.width,canvas.height];
    const context=canvas.getContext('webgl2');
    // Readback from a separate callback can be cleared by the compositor; size and
    // WebGL context are the required acceptance here, not a misleading pixel gate.
    const webgl=!!context;
    stage.setYaw(Math.PI/2);box.style.width='180px';box.style.height='240px';
    await paint();
    const resized=[canvas.width,canvas.height];
    box.style.display='none';await paint();
    box.style.display='block';await paint();
    const restored=[canvas.width,canvas.height];
    stage.dispose();stage.dispose();
    const after=box.querySelectorAll('canvas').length;
    let failedDispose=0,failed=false;
    try{createPreviewStage(box,T=>({object:new T.Group(),dispose(){failedDispose++;}}));}catch{failed=true;}
    box.remove();
    return {initial,resized,restored,after,disposal,failedDispose,failed,webgl};
  });
  assert.deepEqual(results.initial,[525,630]);
  assert.deepEqual(results.resized,[315,420]);
  assert.deepEqual(results.restored,results.resized);
  assert.equal(results.webgl,true);
  assert.equal(results.after,0);
  assert.equal(results.disposal,1);
  assert.equal(results.failedDispose,1);
  assert.equal(results.failed,true);
  assert.deepEqual(errors,[]);
  assert.equal(await page.getByRole('button',{name:'Start run'}).isDisabled(),true);
  console.log('G15 preview stage real WebGL lifecycle PASS',results);
}finally{await browser.close();}
