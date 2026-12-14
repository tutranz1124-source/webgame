import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
import {renderPixelRatio,setText} from './render-quality.mjs';
import {createMixedArena,mixedCameraFrame} from './mixed-arena.mjs';
const $=id=>document.getElementById(id),scene=new THREE.Scene();scene.background=new THREE.Color(0x12151b);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(renderPixelRatio('standard',devicePixelRatio));$('arena').append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(40,1,1,3000),key=new THREE.DirectionalLight(0xffe0b5,2.6);key.position.set(500,180,700);scene.add(key,new THREE.HemisphereLight(0xdce5ff,0x514236,2.1));
const arena=createMixedArena(THREE,scene,{reduced:matchMedia('(prefers-reduced-motion: reduce)').matches});
let run=null,sequence=0,selected='fire',last=null,remainder=0,raf=null,manual=false,focused=document.hasFocus(),disposed=false,faulted=false,quality='standard',dropped=0,renders=0,lastReport=null,bufferW=0,bufferH=0,bufferDpr=0;
const keys=new Set(),pointers=new Map(),vectors={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]};
function clearInput(){
 keys.clear();for(const [id,button] of pointers){if(button.hasPointerCapture(id))button.releasePointerCapture(id);}pointers.clear();
 for(const button of document.querySelectorAll('[data-move]'))button.setAttribute('aria-pressed','false');
}
function endPointer(id){const button=pointers.get(id);if(!button)return;pointers.delete(id);
 button.setAttribute('aria-pressed',String([...pointers.values()].includes(button)));
}
function canMove(){return !!run&&!manual&&focused&&!document.hidden&&!disposed&&!faulted&&run.snapshot().status==='running';}
for(const button of document.querySelectorAll('[data-move]')){
 button.addEventListener('pointerdown',e=>{if(e.button!==0||!canMove())return;e.preventDefault();
  try{button.setPointerCapture(e.pointerId);}catch{return;}pointers.set(e.pointerId,button);button.setAttribute('aria-pressed','true');});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>endPointer(e.pointerId));
}
function draw(){const s=run?.snapshot()??null,f=mixedCameraFrame(s,camera.aspect);camera.position.set(...f.position);camera.lookAt(...f.target);renderer.render(scene,camera);renders++;
 setText($('buffer'),renderer.domElement.width+' × '+renderer.domElement.height+' · '+renderer.getPixelRatio()+'×');
 setText($('render-count'),renders);setText($('dropped'),dropped.toFixed(3)+' s');
 if(!s)return;
 if(s.status!=='running')clearInput();
 $('hp-meter').max=s.player.maxHp;$('hp-meter').value=Math.max(0,s.player.hp);
 setText($('hp-label'),s.player.hp+' / '+s.player.maxHp);setText($('xp-label'),s.xp);
 setText($('run-state'),s.status==='running'?(manual?'Paused':focused&&!document.hidden?'Defending':'Focus paused'):s.status);
 const d=arena.diagnostics();setText($('stats'),'Tick '+s.tick+' · HP '+s.player.hp+' · XP '+s.xp+' · '+s.status+' · Crawlers '+d.crawlers.visible+' · Stoneback '+d.elite.live);
 const report=JSON.stringify({runId:s.runId,tick:s.tick,hp:s.player.hp,position:s.player.position,xp:s.xp,status:s.status,visual:d,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles},null,2);
 if(report!==lastReport){lastReport=report;setText($('telemetry'),report);}
}
function resize(){
 if(disposed||faulted)return;
 const w=$('arena').clientWidth,h=$('arena').clientHeight,dpr=renderPixelRatio(quality,devicePixelRatio);
 if(!w||!h||(w===bufferW&&h===bufferH&&dpr===bufferDpr))return;
 bufferW=w;bufferH=h;bufferDpr=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
 camera.aspect=w/h;camera.updateProjectionMatrix();draw();
}
$('quality').onchange=()=>{if(disposed||faulted)return;quality=$('quality').value;resize();};
const observer=new ResizeObserver(resize);observer.observe($('arena'));
function advance(){const b=run.snapshot(),skill=b.skills.find(x=>x.available);let x=0,y=0;for(const k of new Set([...keys,...[...pointers.values()].map(b=>b.dataset.move)])){x+=vectors[k][0];y+=vectors[k][1];}
 const events=run.step({movement:{x,y},autoEngage:$('auto').checked,purchase:skill?{runId:b.runId,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:b.runId,element:selected}:undefined});arena.step(run.snapshot(),events);}
function loop(now){raf=null;if(disposed||faulted)return;try{
 let dirty=false;
 if(run&&!manual&&focused&&!document.hidden){
  const raw=last===null?0:Math.max(0,(now-last)/1000),dt=Math.min(.1,raw);last=now;
  if(run.snapshot().status==='running'){
   dropped+=raw-dt;remainder+=dt;let n=0;
   while(remainder+1e-9>=R.tickSeconds&&n++<6&&run.snapshot().status==='running'){remainder=Math.max(0,remainder-R.tickSeconds);advance();dirty=true;}
  }else dirty=arena.advanceTerminal(dt);
 }else{last=null;remainder=0;}
 if(dirty)draw();
 raf=requestAnimationFrame(loop);
 }catch(e){faulted=true;clearInput();$('start').disabled=$('pause').disabled=$('retry').disabled=true;$('stats').textContent='Review stopped: '+e.message;console.error(e);}
}
function start(){if(disposed||faulted)return;arena.reset();dropped=0;run=new BridgeboundRun('mixed-review-'+(++sequence),0,'breach');selected=$('element').value;arena.step(run.snapshot(),[]);manual=false;last=null;remainder=0;clearInput();$('start').disabled=true;$('pause').disabled=false;$('pause').textContent='Pause';$('retry').disabled=false;$('element').disabled=true;draw();}
$('start').onclick=start;$('retry').onclick=start;$('pause').onclick=()=>{manual=!manual;clearInput();last=null;remainder=0;$('pause').textContent=manual?'Resume':'Pause';draw();};
window.addEventListener('keydown',e=>{if(canMove()&&Object.hasOwn(vectors,e.key)&&!['INPUT','SELECT','BUTTON'].includes(e.target?.tagName)){e.preventDefault();keys.add(e.key);}});
window.addEventListener('keyup',e=>keys.delete(e.key));window.addEventListener('resize',resize);window.addEventListener('blur',()=>{focused=false;clearInput();last=null;remainder=0;if(run&&!disposed&&!faulted)draw();});window.addEventListener('focus',()=>{focused=true;last=null;if(run&&!disposed&&!faulted)draw();});document.addEventListener('visibilitychange',()=>{clearInput();last=null;remainder=0;if(run&&!disposed&&!faulted&&!document.hidden)draw();});
window.addEventListener('pagehide',e=>{clearInput();last=null;remainder=0;if(!e.persisted){disposed=true;cancelAnimationFrame(raf);observer.disconnect();window.removeEventListener('resize',resize);arena.dispose();renderer.dispose();}});resize();raf=requestAnimationFrame(loop);
