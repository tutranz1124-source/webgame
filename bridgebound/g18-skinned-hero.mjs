// D-only visual adapter. B provides driver; C provides normalization.
 // Existing procedural presentation still owns pose rows/fatal fallback and authoritative projection.
import * as THREE from 'three';
export function createSkinnedHeroDecorator({cache,createDriver,normalize,createFrame=null,reduced=false}){
 if(typeof createDriver!=='function'||typeof normalize!=='function')throw TypeError('Explicit animation and normalization adapters required');
 return (fallback,scene)=>{
  let lease=null,driver=null,art=null,frame=null,failed=null,disposed=false,active=false,terminalFrame=null;
  const group=new THREE.Group();group.name='g18-skinned-hero';
  // Object3D.visible skips projection, not scene matrix propagation. Only park
  // the direct scene-owned fallback; custom parent hierarchies stay untouched.
  const fallbackRoot=fallback.root,canPark=fallbackRoot.parent===scene;
  let parked=false;
  function parkFallback(){if(canPark&&!parked&&fallbackRoot.parent===scene){fallbackRoot.removeFromParent();parked=true;}}
  function restoreFallback(){if(parked){scene.add(fallbackRoot);parked=false;}}
  function drop(error){failed=String(error?.message??error);active=false;terminalFrame=null;group.visible=false;restoreFallback();try{driver?.dispose?.();}catch{}finally{driver=null;try{art?.dispose?.();}catch{}finally{art=null;lease?.release();lease=null;}}}
  try{lease=cache.acquire();group.visible=false;scene.add(group);}
  catch(e){drop(e);}
  function step(s,reaction,events=[]){
   if(disposed)return;
   const wasActive=active,skipMesh=wasActive&&typeof fallback.restoreVisualPose==='function';
   if(wasActive)fallback.root.visible=true;
   // Keep the procedural solver/fatal pose state current, but avoid redundant invisible mesh transforms.
   fallback.step(s,reaction,events,{renderPose:!skipMesh});
   const visible=fallback.root.visible;
   if(!lease){group.visible=false;active=false;return;}
   try{
    // Always advance authoritative receipt/frame state before any visual visibility gate.
    if(createFrame)frame=createFrame(frame,s,events);
    const show=s.status==='running'&&visible;
    if(!driver&&show){art=normalize(lease.root,fallback.root,s.weaponId,lease);group.add(lease.root);driver=createDriver(lease);if(typeof driver?.step!=='function')throw Error('Missing skeletal pose driver');}
    if(!driver){group.visible=false;active=false;return;}
    group.position.copy(fallback.root.position);group.quaternion.copy(fallback.root.quaternion);
    const animateTerminal=s.status==='defeat'&&wasActive&&typeof driver.sampleTerminal==='function';
    const result=driver.step({snapshot:s,pose:fallback.poseRows()[0]?.frame??null,reaction,frame,facing:{x:Math.sin(fallback.root.rotation.y),y:Math.cos(fallback.root.rotation.y)},animateTerminal});
    if(animateTerminal){if(!result?.terminal)throw Error('Missing skeletal terminal sample');terminalFrame=(reduced?driver.sampleTerminal({elapsedSeconds:0,reducedMotion:true}):result).terminal;}
    group.visible=show||!!terminalFrame;active=group.visible;if(active){fallback.root.visible=false;parkFallback();if(!wasActive)fallback.clearVisualTrails?.();}
    else{restoreFallback();if(skipMesh&&visible)fallback.restoreVisualPose();}
   }catch(e){drop(e);fallback.root.visible=visible;if(skipMesh&&visible)fallback.restoreVisualPose();}
  }
  function advanceTerminal(seconds){
   if(!terminalFrame||terminalFrame.complete||!Number.isFinite(seconds)||seconds<=0)return false;
   try{const elapsedSeconds=terminalFrame.elapsedSeconds+Math.min(.1,seconds);const next=driver.sampleTerminal({elapsedSeconds,reducedMotion:reduced});if(!next?.terminal)throw Error('Missing skeletal terminal sample');terminalFrame=next.terminal;return true;}catch(e){drop(e);return true;}
  }
  return {...fallback,get root(){return active?group:fallback.root;},step,advanceTerminal,hasSkeletalTerminal:()=>!!terminalFrame,reset(){frame=null;terminalFrame=null;restoreFallback();fallback.reset();group.visible=false;active=false;try{driver?.reset?.();}catch(e){drop(e);}},dispose(){if(disposed)return;disposed=true;drop('disposed');group.removeFromParent();fallback.dispose();},diagnostics:()=>({...fallback.diagnostics(),skinned:{active,failed,fallbackParked:parked,terminal:terminalFrame,frameTick:frame?.tick??null,frameCursor:frame?.cursor??null,art:art?.diagnostics?.()??null,driver:driver?.diagnostics?.()??null}})};
 };
}
