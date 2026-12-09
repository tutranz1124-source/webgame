import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {previewFixtures,sampleFixture,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
import {summarizeCreatureBudget} from './visual-polish.mjs';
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
 const warning=new THREE.Mesh(new THREE.RingGeometry(.94,1,64),new THREE.MeshBasicMaterial({color:0xf2aa77,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));warning.rotation.x=-Math.PI/2;warning.visible=false;scene.add(warning);
 const fixtures=previewFixtures();for(const f of fixtures){const o=document.createElement('option');o.value=f.id;o.textContent=f.id;$('fixture').append(o);}
 let fixture=fixtures[0],rig=null,sample=null,time=0,playing=false,prev=null,accumulator=0,frameId=0,closed=false,lost=false,rows=[],lastReport=0;
 const reduced=()=>$('reduced').checked;
 const seek=t=>{time=Math.max(0,Math.min(3,t));sample=seekFixture(fixture,time,reduced());accumulator=0;$('time').value=String(time);$('time-label').textContent=time.toFixed(2)+' s';};
 const changeRig=()=>{rig?.dispose();rig=null;fixture=fixtures.find(x=>x.id===$('fixture').value)||fixtures[0];rig=createPreviewRig(THREE,mergeGeometries,scene,fixture.kind,{adaptive:$('lod').checked});rows=[];seek(time);};
 const resize=()=>{const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
 const observer=new ResizeObserver(resize);observer.observe(stage);resize();changeRig();
 const pose=()=>{
  const angle=Number($('angle').value)*Math.PI/180,d=Number($('distance').value);
  camera.position.set(Math.sin(angle)*d,d*.56+25,Math.cos(angle)*d);camera.lookAt(0,25,0);
  const pixels=stage.clientHeight*(fixture.kind==='reject'||fixture.kind==='professor'?100:65)/(2*Math.tan(camera.fov*Math.PI/360)*camera.position.distanceTo(new THREE.Vector3(0,25,0)));
  const begin=performance.now(),detail=rig.update(sample,{reduced:reduced(),accents:$('accents').checked,projectedPixels:pixels,critical:fixture.mode!=='idle',allowLow:$('lod').checked});
  const w=sample.warning;warning.visible=!!w;if(w){warning.position.set(w.x,.5,w.z);warning.scale.set(w.radius,w.radius,1);warning.material.opacity=.45+.5*w.progress;}
  const poseMs=performance.now()-begin;renderer.render(scene,camera);return {detail,poseMs};
 };
 function frame(now){
  if(closed||lost)return;
  const frameMs=prev===null?0:now-prev;prev=now;
  if(playing&&!document.hidden){
   accumulator+=Math.min(.1,Math.max(0,frameMs/1000));
   while(accumulator>=1/60){accumulator-=1/60;if(time+1/60>3){seek(0);break;}time+=1/60;sample=sampleFixture(sample,fixture,time,reduced());}
   $('time').value=String(time);$('time-label').textContent=time.toFixed(2)+' s';
  }
  const p=pose(),info=renderer.info;
  if(frameMs>0&&frameMs<250&&!document.hidden){rows.push({poseMs:p.poseMs,frameMs,drawCalls:info.render.calls,triangles:info.render.triangles,geometries:info.memory.geometries});if(rows.length>180)rows.shift();}
  if(now-lastReport>500){lastReport=now;const m=summarizeCreatureBudget(rows);$('metrics').textContent='Single fixture · '+p.detail+'\nSamples: '+m.count+'\nPose p95: '+(m.poseP95?.toFixed(2)??'—')+' ms\nFrame p95: '+(m.frameP95?.toFixed(2)??'—')+' ms\nObserved FPS: '+(m.fps?.toFixed(1)??'—')+'\nDraw calls: '+(m.drawCalls??'—')+'\nTriangles: '+(m.triangles??'—')+'\nRenderer geometries: '+(m.geometries??'—');}
  frameId=requestAnimationFrame(frame);
 }
 function on(id,event,fn){$(id).addEventListener(event,fn);}
 on('fixture','change',()=>{time=0;changeRig();});
 on('time','input',()=>{playing=false;$('play').textContent='Play';seek(Number($('time').value));});
 on('restart','click',()=>seek(0));
 on('play','click',()=>{playing=!playing;$('play').textContent=playing?'Pause':'Play';});
 on('reduced','change',()=>seek(time));on('lod','change',changeRig);
 on('capture','click',()=>{if(closed||lost)return;pose();renderer.domElement.toBlob(blob=>{if(!blob||closed)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=fixture.id+'-'+time.toFixed(2)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;cancelAnimationFrame(frameId);$('error').textContent='WebGL context lost. Reload the preview.';});
 const close=()=>{if(closed)return;closed=true;cancelAnimationFrame(frameId);observer.disconnect();rig?.dispose();floor.geometry.dispose();floor.material.dispose();grid.geometry.dispose();grid.material.dispose();warning.geometry.dispose();warning.material.dispose();renderer.dispose();};
 window.addEventListener('pagehide',close,{once:true});frameId=requestAnimationFrame(frame);
}
try{boot();}catch(e){$('error').textContent='Preview startup failed: '+String(e?.message||e);}
