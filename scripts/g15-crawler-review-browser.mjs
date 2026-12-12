// Review-only real WebGL capture; no production entry or B05 activation.
import assert from 'node:assert/strict';import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700}});
 await page.goto(new URL('bridgebound/',process.env.G15_DEV_URL??'http://127.0.0.1:4174/').href);
 const captures=await page.evaluate(async()=>{
   const THREE=await import('/node_modules/three/build/three.module.js');
   const {BridgeboundRun,BRIDGEBOUND_V1:R,BRIDGEBOUND_ANCHORS}=await import('/src/core/bridgebound.ts');
   const {createBridgeboundStoneBridge}=await import('/experiments/three-lab/world/bridgebound-stone-bridge.mjs');
   const {createCrawlerIngressPresentation}=await import('/bridgebound/crawler-ingress-presentation.mjs');
   const {sampleBridgeboundIngress}=await import('/bridgebound/owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs');
   document.body.replaceChildren();const scene=new THREE.Scene();scene.background=new THREE.Color(0x181b21);
   const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(980,700);document.body.append(renderer.domElement);
   scene.add(new THREE.HemisphereLight(0xe1ecff,0x544333,2.6));
   const light=new THREE.DirectionalLight(0xffd9b0,3);light.position.set(550,120,440);scene.add(light,light.target);light.target.position.set(600,0,530);
   const stone=createBridgeboundStoneBridge(THREE,scene,R.bounds,BRIDGEBOUND_ANCHORS),view=createCrawlerIngressPresentation(THREE,scene,stone.layout,sampleBridgeboundIngress);
   const run=new BridgeboundRun('actual-review',1),camera=new THREE.PerspectiveCamera(40,980/700,1,1000);
   camera.position.set(660,48,425);camera.lookAt(600,-12,530);
   const samples=[];
   for(let i=0;i<96;i++){
    run.step({autoEngage:false});const s=run.snapshot();view.update(s);
    if([25,70,90].includes(s.tick)){
      renderer.render(scene,camera);
      samples.push({tick:s.tick,state:s.creatures[0].state,visible:view.diagnostics().visible,png:renderer.domElement.toDataURL('image/png')});
    }
   }
   view.dispose();stone.dispose();renderer.dispose();renderer.forceContextLoss();
   return samples;
 });
 const {writeFile}=await import('node:fs/promises');
 assert.deepEqual(captures.map(s=>s.state),['climb','crest','land']);
 assert.ok(captures.every(s=>s.visible===1));
 assert.equal(new Set(captures.map(s=>s.png)).size,3);
 for(const s of captures)await writeFile('artifacts/g15-shell/crawler-review-'+s.state+'.png',Buffer.from(s.png.split(',')[1],'base64'));
 console.log('G15 review-only crawler actual ingress captures PASS',captures.map(({png,...s})=>s));
}finally{await browser.close();}
