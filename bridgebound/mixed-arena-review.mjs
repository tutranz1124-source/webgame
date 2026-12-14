import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
import {createMixedArena,mixedCameraFrame} from './mixed-arena.mjs';
const $=id=>document.getElementById(id),scene=new THREE.Scene();scene.background=new THREE.Color(0x12151b);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));$('arena').append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(40,1,1,3000),key=new THREE.DirectionalLight(0xffe0b5,2.6);key.position.set(500,180,700);scene.add(key,new THREE.HemisphereLight(0xdce5ff,0x514236,2.1));
const arena=createMixedArena(THREE,scene,{reduced:matchMedia('(prefers-reduced-motion: reduce)').matches});
let run=null,sequence=0,selected='fire',last=null,remainder=0,raf=null,manual=false,focused=document.hasFocus(),disposed=false;
const keys=new Set(),vectors={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]};
function draw(){const s=run?.snapshot()??null,f=mixedCameraFrame(s,camera.aspect);camera.position.set(...f.position);camera.lookAt(...f.target);renderer.render(scene,camera);if(!s)return;
 const d=arena.diagnostics();$('stats').textContent='Tick '+s.tick+' · HP '+s.player.hp+' · XP '+s.xp+' · '+s.status+' · Crawlers '+d.crawlers.visible+' · Stoneback '+d.elite.live;
 $('telemetry').textContent=JSON.stringify({runId:s.runId,tick:s.tick,hp:s.player.hp,xp:s.xp,status:s.status,visual:d,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles},null,2);
}
function resize(){const w=$('arena').clientWidth,h=$('arena').clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw();}
const observer=new ResizeObserver(resize);observer.observe($('arena'));
function advance(){const b=run.snapshot(),skill=b.skills.find(x=>x.available);let x=0,y=0;for(const k of keys){x+=vectors[k][0];y+=vectors[k][1];}
 const events=run.step({movement:{x,y},autoEngage:$('auto').checked,purchase:skill?{runId:b.runId,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:b.runId,element:selected}:undefined});arena.step(run.snapshot(),events);}
function loop(now){raf=null;if(disposed)return;try{
 if(run&&!manual&&focused&&!document.hidden){const dt=last===null?0:Math.min(.1,(now-last)/1000);last=now;
  if(run.snapshot().status==='running'){remainder+=dt;let n=0;while(remainder+1e-9>=R.tickSeconds&&n++<6&&run.snapshot().status==='running'){remainder=Math.max(0,remainder-R.tickSeconds);advance();}}else arena.advanceTerminal(dt);
 }else{last=null;remainder=0;}draw();raf=requestAnimationFrame(loop);
 }catch(e){$('stats').textContent='Review stopped: '+e.message;console.error(e);}
}
function start(){arena.reset();run=new BridgeboundRun('mixed-review-'+(++sequence),0,'breach');selected=$('element').value;arena.step(run.snapshot(),[]);manual=false;last=null;remainder=0;keys.clear();$('start').disabled=true;$('pause').disabled=false;$('pause').textContent='Pause';$('retry').disabled=false;$('element').disabled=true;draw();}
$('start').onclick=start;$('retry').onclick=start;$('pause').onclick=()=>{manual=!manual;keys.clear();last=null;remainder=0;$('pause').textContent=manual?'Resume':'Pause';draw();};
window.addEventListener('keydown',e=>{if(Object.hasOwn(vectors,e.key)&&!['INPUT','SELECT','BUTTON'].includes(e.target?.tagName)){e.preventDefault();keys.add(e.key);}});
window.addEventListener('keyup',e=>keys.delete(e.key));window.addEventListener('blur',()=>{focused=false;keys.clear();last=null;remainder=0;});window.addEventListener('focus',()=>{focused=true;last=null;});document.addEventListener('visibilitychange',()=>{keys.clear();last=null;remainder=0;});
window.addEventListener('pagehide',e=>{keys.clear();last=null;remainder=0;if(!e.persisted){disposed=true;cancelAnimationFrame(raf);observer.disconnect();arena.dispose();renderer.dispose();}});resize();raf=requestAnimationFrame(loop);
