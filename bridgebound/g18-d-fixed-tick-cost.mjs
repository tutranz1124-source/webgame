// D-only diagnostic; never loaded by the playable entry.
import * as THREE from 'three';
import {createPinnedKnightCache} from './g18-knight-cache.mjs';
import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';
import {createG16Run} from './g16-diagnostic.mjs';
import {reforgedHostOptions} from './g18-reforged-host.mjs';
import {createReforgedImpacts} from './g18-impact-vfx.mjs';
import {createFeelImpactAccents} from './g17-feel-impacts.mjs';
import {feelFirstCamera} from './g17-feel-camera.mjs';
const check=(v,m)=>{if(!v)throw Error(m);};
const same=(a,b,m)=>check(JSON.stringify(a)===JSON.stringify(b),m);
function stats(v){
 const s=[...v].sort((a,b)=>a-b),at=p=>s[Math.ceil(p*s.length)-1];
 check(s.length&&s.every(x=>Number.isFinite(x)&&x>=0),'invalid samples');
 return {count:s.length,p50:at(.5),p95:at(.95),max:s.at(-1)};
}
export async function profileCost(){
 const cache=createPinnedKnightCache({url:new URL('./g18-local-assets/Knight.glb',import.meta.url)});
 const renderer=new THREE.WebGLRenderer({antialias:true});
 const gl=renderer.getContext(),pixel=new Uint8Array(4),results=[];
 const modes=['full','noHero','noAddedWorld','neither'];
 try{
  await cache.load();check(renderer.capabilities.isWebGL2,'WebGL2 required');
  for(const [width,height] of [[1066,520],[350,400]]){
   renderer.setSize(width,height,false);
   const camera=new THREE.PerspectiveCamera(40,width/height,1,3000);
   for(const weaponId of ['warGauntlets','dualBlades','claws']){
    let baseline=null;
    for(const arm of ['control','groundingOff','groundingOn']){
     const reforged=arm!=='control',grounding=arm==='groundingOn';
     const scene=new THREE.Scene();scene.background=new THREE.Color(0x12151b);
     const key=new THREE.DirectionalLight(0xffe0b5,2.6);key.position.set(500,180,700);
     scene.add(key,new THREE.HemisphereLight(0xdce5ff,0x514236,2.1));
     const opts={weaponId,profile:'g17OpenCrossing',runId:'g18-d-cost-'+weaponId,seed:0};
     const host=createThreeStarterReview(THREE,scene,{...opts,...(reforged?reforgedHostOptions(cache,{grounding}):{})});
     const control=createG16Run(opts),fx=reforged?createReforgedImpacts(THREE,scene,{deferDraw:true}):createFeelImpactAccents(THREE,scene);
     const phase=grounding?modes:['full'],samples=Object.fromEntries(phase.map(k=>[k,{submit:[],sync:[],calls:[],triangles:[]}]));
     const cpu=[],trace=[];let rendered=0;
     try{
      fx.update(host.snapshot(),[]);same(host.snapshot(),control.snapshot(),'initial parity');
      for(let i=0;i<480;i++){
       const intent={autoEngage:i>=60,...(i<60?{movement:{x:1,y:0}}:{}),...earnedStarterIntent(host.snapshot())};
       const start=performance.now(),events=host.step(intent),snap=host.snapshot();fx.update(snap,events);
       if(i>=120)cpu.push(performance.now()-start);
       same(events,control.step(intent),'event parity '+i);same(snap,control.snapshot(),'snapshot parity '+i);
       if(i%12!==11)continue;
       fx.flush?.();
       const f=feelFirstCamera(null,snap,camera.aspect,snap.bounds,'default');
       camera.position.set(...f.position);camera.lookAt(...f.target);camera.updateMatrixWorld(true);
       const hero=scene.getObjectByName('g18-skinned-hero'),world=scene.getObjectByName('reforged-crossing-art');
       if(reforged){const skinned=host.diagnostics().visual.warrior.skinned;check(hero?.visible&&world?.visible&&skinned.active,'missing active G18 presentation');check(!!skinned.driver.grounding===grounding,'grounding switch mismatch');}
       const order=phase.map((_,j)=>phase[(j+rendered)%phase.length]);
       for(const mode of order){
        const oldHero=hero?.visible,oldWorld=world?.visible;
        try{
         if(hero)hero.visible=mode!=='noHero'&&mode!=='neither';
         if(world)world.visible=mode!=='noAddedWorld'&&mode!=='neither';
         const begin=performance.now();renderer.render(scene,camera);const submitted=performance.now();
         // Blocking one-pixel read is a synchronization proxy, not GPU timer telemetry.
         gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
         const end=performance.now(),row=samples[mode];
         if(i>=120){row.submit.push(submitted-begin);row.sync.push(end-begin);row.calls.push(renderer.info.render.calls);row.triangles.push(renderer.info.render.triangles);}
        }finally{if(hero)hero.visible=oldHero;if(world)world.visible=oldWorld;}
       }
       check(gl.getError()===gl.NO_ERROR,'WebGL error');
       if(reforged)check(hero.visible&&world.visible,'render ablation leaked');
       trace.push({tick:snap.tick,hp:snap.player.hp,xp:snap.xp});rendered++;
       await new Promise(requestAnimationFrame);
      }
      check(cpu.length===360&&rendered===40,'sample coverage');
      if(reforged)same(trace,baseline,'matched G17/G18 checkpoints');else baseline=trace;
      const render={};for(const [mode,row] of Object.entries(samples)){
       check(row.sync.length===30,'missing render samples '+mode);
       render[mode]=Object.fromEntries(Object.entries(row).map(([k,v])=>[k,stats(v)]));
      }
      if(grounding){
       check(render.noHero.calls.p50<render.full.calls.p50,'hero ablation not effective');
       check(render.noAddedWorld.calls.p50<render.full.calls.p50,'world ablation not effective');
       check(render.neither.calls.p50<=Math.min(render.noHero.calls.p50,render.noAddedWorld.calls.p50),'combined ablation invalid');
      }
      results.push({weaponId,arm,reforged,grounding,width,height,tick:host.snapshot().tick,cpuStepAndFx:stats(cpu),render,checkpoints:trace});
     }finally{fx.dispose();host.dispose();}
     check(cache.diagnostics().active===0,'lease leak');
    }
   }
  }
  return {scope:'fixed legal ticks; software WebGL; CPU step+receipt processing excludes deferred VFX mesh preparation; synchronized readPixels wall time excludes pre-render flush and is not hardware GPU timing; ablations are not playable quality presets',results};
 }finally{renderer.dispose();cache.dispose();}
}
