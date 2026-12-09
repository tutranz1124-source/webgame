import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {previewFixtures} from './preview-fixtures.mjs';
import {createPreviewCrowd} from './preview-crowd.mjs';
import {createWarningFootprint} from './warning-footprint.mjs';
import {normalizeCreatureWarning} from './renderer-contract.mjs';
import {createPreviewRig} from './preview-rig.mjs';
import {summarizeCreatureBudget} from './visual-polish.mjs';
import {createBudgetRecorder} from './diagnostic-evidence.mjs';
import {parseCaptureQuery} from './capture-matrix.mjs';
const $=id=>document.getElementById(id);
function boot(){
 const stage=$('stage'),scene=new THREE.Scene();scene.background=new THREE.Color(0x263934);
 const camera=new THREE.PerspectiveCamera(42,1,1,2000);
 const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;stage.append(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xe4f8df,0x55464c,2.1));
 const light=new THREE.DirectionalLight(0xffe5bc,2.8);light.position.set(-100,200,150);scene.add(light);
 const rim=new THREE.DirectionalLight(0x83c9c2,1.4);rim.position.set(100,80,-150);scene.add(rim);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.MeshStandardMaterial({color:0x40534e,roughness:.95}));floor.rotation.x=-Math.PI/2;scene.add(floor);
 const grid=new THREE.GridHelper(400,40,0x6b7c71,0x52675e);grid.position.y=.12;scene.add(grid);
 const warning=createWarningFootprint(THREE,scene);
 const fixtures=previewFixtures();for(const f of fixtures){const o=document.createElement('option');o.value=f.id;o.textContent=f.id;$('fixture').append(o);}
 const initial=parseCaptureQuery(location.search,fixtures);
 $('fixture').value=initial.fixture;$('count').value=String(initial.actors);$('angle').value=String(initial.angle);$('distance').value=String(initial.distance);$('reduced').checked=initial.reduced;$('accents').checked=initial.accents;$('lod').checked=initial.lod;
 let fixture=fixtures[0],crowd=null,time=initial.time,playing=false,prev=null,accumulator=0,frameId=0,closed=false,lost=false,rows=[],lastReport=0,benchmark=null;
 const reduced=()=>$('reduced').checked;
 const cancelBenchmark=reason=>{benchmark?.cancel(reason);};
 const config=()=>({fixture:fixture.id,actors:crowd.count,reduced:reduced(),accents:$('accents').checked,lod:$('lod').checked,angle:Number($('angle').value),distance:Number($('distance').value),width:stage.clientWidth,height:stage.clientHeight,pixelRatio:renderer.getPixelRatio(),threeRevision:THREE.REVISION,playing,startedAt:new Date().toISOString()});
 const seek=t=>{time=Math.max(0,Math.min(3,t));crowd.seek(time,reduced());accumulator=0;$('time').value=String(time);$('time-label').textContent=time.toFixed(2)+' s';};
 const changeRig=()=>{cancelBenchmark('fixture or crowd changed');crowd?.dispose();crowd=null;fixture=fixtures.find(x=>x.id===$('fixture').value)||fixtures[0];crowd=createPreviewCrowd(fixture,Number($('count').value),kind=>createPreviewRig(THREE,mergeGeometries,scene,kind,{adaptive:$('lod').checked}));rows=[];seek(time);};
 const resize=()=>{cancelBenchmark('viewport resized');const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
 const observer=new ResizeObserver(resize);observer.observe(stage);resize();changeRig();
 const pose=()=>{
  const angle=Number($('angle').value)*Math.PI/180,d=Number($('distance').value);
  camera.position.set(Math.sin(angle)*d,d*.56+25,Math.cos(angle)*d);camera.lookAt(0,25,0);
  const pixels=(kind,x,z)=>stage.clientHeight*(['reject','professor','overseer'].includes(kind)?100:kind==='gloopChild'?44:65)/(2*Math.tan(camera.fov*Math.PI/360)*Math.hypot(camera.position.x-x,camera.position.y-25,camera.position.z-z));
  const begin=performance.now(),detail=crowd.update({reduced:reduced(),accents:$('accents').checked,projectedPixels:pixels,allowLow:$('lod').checked});
  warning.update(normalizeCreatureWarning({x:0,y:0},crowd.primary.warning));
  const poseMs=performance.now()-begin,submitStart=performance.now();renderer.render(scene,camera);return {detail,poseMs,submitMs:performance.now()-submitStart};
 };
 function frame(now){
  if(closed||lost)return;
  const frameMs=prev===null?0:now-prev;prev=now;
  const sampleStart=performance.now();
  if(playing&&!document.hidden){
   accumulator+=Math.min(.1,Math.max(0,frameMs/1000));
   while(accumulator>=1/60){accumulator-=1/60;if(time+1/60>3){seek(0);break;}time+=1/60;crowd.step(time,reduced());}
   $('time').value=String(time);$('time-label').textContent=time.toFixed(2)+' s';
  }
  const sampleMs=performance.now()-sampleStart,p=pose(),info=renderer.info;
  const row={poseMs:p.poseMs,sampleMs,submitMs:p.submitMs,frameMs,drawCalls:info.render.calls,triangles:info.render.triangles,geometries:info.memory.geometries};
  if(benchmark?.status==='recording'&&!document.hidden&&frameMs>0)benchmark.record(row);
  if(benchmark){const b=benchmark.progress;$('benchmark-status').textContent=benchmark.status+' · warmup '+b.warmup+' · samples '+b.samples+'/'+b.target+' · invalid '+b.invalid;$('export').disabled=benchmark.status==='recording';}
  if(frameMs>0&&frameMs<250&&!document.hidden){rows.push({poseMs:p.poseMs,frameMs,drawCalls:info.render.calls,triangles:info.render.triangles,geometries:info.memory.geometries});if(rows.length>180)rows.shift();}
  if(now-lastReport>500){lastReport=now;const m=summarizeCreatureBudget(rows);$('metrics').textContent='Actors: '+crowd.count+' · high '+p.detail.high+' / low '+p.detail.low+'\nSamples: '+m.count+'\nPose p95: '+(m.poseP95?.toFixed(2)??'—')+' ms\nFrame p95: '+(m.frameP95?.toFixed(2)??'—')+' ms\nObserved FPS: '+(m.fps?.toFixed(1)??'—')+'\nDraw calls: '+(m.drawCalls??'—')+'\nTriangles: '+(m.triangles??'—')+'\nRenderer geometries: '+(m.geometries??'—');}
  frameId=requestAnimationFrame(frame);
 }
 function on(id,event,fn){$(id).addEventListener(event,fn);}
 on('fixture','change',()=>{time=0;changeRig();});
 on('time','input',()=>{cancelBenchmark('seek changed');playing=false;$('play').textContent='Play';seek(Number($('time').value));});
 on('restart','click',()=>{cancelBenchmark('time reset');seek(0);});
 on('play','click',()=>{cancelBenchmark('play state changed');playing=!playing;$('play').textContent=playing?'Pause':'Play';});
 on('reduced','change',()=>{cancelBenchmark('reduced motion changed');rows=[];seek(time);});on('lod','change',changeRig);
 on('count','change',()=>{$('distance').value=Number($('count').value)===1?'160':'820';changeRig();});
 for(const id of ['angle','distance','accents'])on(id,'input',()=>{cancelBenchmark(id+' changed');rows=[];});
 on('benchmark','click',()=>{if(closed||lost||document.hidden)return;playing=true;$('play').textContent='Pause';seek(0);prev=null;benchmark=createBudgetRecorder(config());$('export').disabled=true;});
 on('export','click',()=>{if(!benchmark||benchmark.status==='recording')return;const url=URL.createObjectURL(new Blob([JSON.stringify(benchmark.report(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='creature-budget-'+benchmark.report().config.actors+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 document.addEventListener('visibilitychange',()=>{prev=null;accumulator=0;if(document.hidden)cancelBenchmark('document hidden');});
 on('capture','click',()=>{if(closed||lost)return;cancelBenchmark('screenshot capture');pose();const filename=fixture.id+'-'+crowd.count+'-'+time.toFixed(2)+'.png';renderer.domElement.toBlob(blob=>{if(!blob||closed)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;cancelBenchmark('WebGL context lost');cancelAnimationFrame(frameId);$('error').textContent='WebGL context lost. Reload the preview.';});
 const close=()=>{if(closed)return;cancelBenchmark('page closed');closed=true;cancelAnimationFrame(frameId);observer.disconnect();crowd?.dispose();floor.geometry.dispose();floor.material.dispose();grid.geometry.dispose();grid.material.dispose();warning.dispose();renderer.dispose();};
 window.addEventListener('pagehide',close,{once:true});window.addEventListener('pageshow',e=>{if(e.persisted&&closed)location.reload();});frameId=requestAnimationFrame(frame);
}
try{boot();}catch(e){$('error').textContent='Preview startup failed: '+String(e?.message||e);}
