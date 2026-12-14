import {BridgeboundRun,BRIDGEBOUND_V1 as R,BRIDGEBOUND_ANCHORS as anchors} from '../src/core/bridgebound.ts';
import {createGuardedArena} from './guarded-arena-host.mjs';
const $=id=>document.getElementById(id);
const views=[];let run=null,sequence=0,raf=null,last=null,acc=0,paused=false,focused=document.hasFocus(),disposed=false,faulted=false,element='fire';
const keys=new Set(),vectors={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]};
function clear(){keys.clear();last=null;acc=0;}
function stop(e){faulted=true;clear();$('state').textContent='Review stopped: '+e.message;$('start').disabled=$('pause').disabled=$('retry').disabled=true;console.error(e);}
function publish(){const s=run?.snapshot();if(!s)return;
 const [weighted,guarded]=views.map(v=>v.diagnostics());
 if(weighted.cursor!==guarded.cursor||weighted.warrior.attackId!==guarded.warrior.attackId||weighted.warrior.windowId!==guarded.warrior.windowId||weighted.warrior.reactionEventId!==guarded.warrior.reactionEventId)throw Error('Presentation parity lost');
 $('state').textContent='Tick '+s.tick+' · HP '+s.player.hp+' · XP '+s.xp+' · '+(paused?'Paused':s.status);
 $('telemetry').textContent=JSON.stringify({runId:s.runId,tick:s.tick,hp:s.player.hp,xp:s.xp,position:s.player.position,status:s.status,weighted,guarded},null,2);}
function render(){const s=run.snapshot();for(const v of views)v.render(s);publish();}
function start(){if(disposed||faulted)return;try{run=new BridgeboundRun('guarded-review-'+(++sequence),0,'steady','riposte','baseline');paused=false;clear();element=$('element').value;$('start').disabled=true;$('pause').disabled=$('retry').disabled=false;$('pause').textContent='Pause';for(const v of views)v.step(run.snapshot(),[]);render();}catch(e){stop(e);}}
function advance(){const s=run.snapshot(),skill=s.skills.find(k=>k.available);let x=0,y=0;for(const k of keys){x+=vectors[k][0];y+=vectors[k][1];}
 const events=run.step({movement:{x,y},autoEngage:$('auto').checked,...(skill?{purchase:{runId:s.runId,skillId:skill.id}}:s.attunementAvailable?{attune:{runId:s.runId,element}}:{})});const next=run.snapshot();for(const v of views)v.step(next,events);}
function loop(now){raf=null;if(disposed||faulted)return;try{if(run&&!paused&&focused&&!document.hidden){const dt=last===null?0:Math.min(.1,Math.max(0,(now-last)/1000));last=now;if(run.snapshot().status==='running'){acc+=dt;let n=0;while(acc+1e-9>=R.tickSeconds&&n<6&&run.snapshot().status==='running'){acc=Math.max(0,acc-R.tickSeconds);advance();n++;}if(n)render();}else{let dirty=false;for(const v of views)dirty=v.advanceTerminal(dt)||dirty;if(dirty)publish();}}else{last=null;acc=0;}raf=requestAnimationFrame(loop);}catch(e){stop(e);}}
try{for(const motionProfile of ['weighted','guarded'])views.push(createGuardedArena($(motionProfile),R,anchors,{motionProfile}));raf=requestAnimationFrame(loop);}catch(e){for(const v of views)v.dispose();stop(e);}
$('start').onclick=$('retry').onclick=start;$('pause').onclick=()=>{if(!run||faulted)return;paused=!paused;clear();$('pause').textContent=paused?'Resume':'Pause';publish();};
window.addEventListener('keydown',e=>{if(run&&!paused&&focused&&!faulted&&run.snapshot().status==='running'&&Object.hasOwn(vectors,e.key)&&!['INPUT','SELECT','BUTTON'].includes(e.target?.tagName)){e.preventDefault();keys.add(e.key);}});
window.addEventListener('keyup',e=>keys.delete(e.key));window.addEventListener('blur',()=>{focused=false;clear();});window.addEventListener('focus',()=>{focused=true;clear();});document.addEventListener('visibilitychange',clear);
window.addEventListener('pagehide',e=>{clear();if(!e.persisted){disposed=true;cancelAnimationFrame(raf);for(const v of views)v.dispose();}});
