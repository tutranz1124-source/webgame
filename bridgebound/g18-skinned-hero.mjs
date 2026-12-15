// D-only visual adapter. B provides driver; C provides normalization.
 // Existing procedural presentation still owns pose rows/fatal fallback and authoritative projection.
import * as THREE from 'three';
import {createWeaponTipTrails} from './g17-weapon-tip-trails.mjs';

function createSkinnedTrails(root,scene,weaponId){
 const parts=['left','right'].map(side=>root.getObjectByName('reforged-'+weaponId+'-'+side));
 if(parts.some(part=>!part))return null;
 const vertex=new THREE.Vector3(),relative=new THREE.Matrix4(),inverse=new THREE.Matrix4();
 root.updateWorldMatrix(true,true);
 const tipLandmarks=parts.map(part=>{
  inverse.copy(part.matrixWorld).invert();
  const best=new THREE.Vector3(0,-Infinity,0);
  part.traverse(node=>{
   const positions=node.isMesh?node.geometry.getAttribute('position'):null;
   if(!positions)return;
   relative.multiplyMatrices(inverse,node.matrixWorld);
   for(let i=0;i<positions.count;i++){
    vertex.fromBufferAttribute(positions,i).applyMatrix4(relative);
    if(vertex.y>best.y)best.copy(vertex);
   }
  });
  return Number.isFinite(best.y)?[best.toArray()]:[];
 });
 if(tipLandmarks.some(tips=>!tips.length))return null;
 return createWeaponTipTrails(THREE,scene,{weaponId,parts,tipLandmarks});
}

export function createSkinnedHeroDecorator({cache,createDriver,normalize,createFrame=null,reduced=false,heroScale=1,weaponTrails=false}){
 if(typeof createDriver!=='function'||typeof normalize!=='function')throw TypeError('Explicit animation and normalization adapters required');
 if(heroScale!==.60&&(!Number.isFinite(heroScale)||heroScale<.8||heroScale>1.2))throw RangeError('Invalid visual hero scale');
 return (fallback,scene)=>{
  let lease=null,driver=null,art=null,frame=null,failed=null,disposed=false,active=false,terminalFrame=null,trails=null;
  const group=new THREE.Group();group.name='g18-skinned-hero';group.scale.setScalar(heroScale);
  function drop(error){failed=String(error?.message??error);active=false;terminalFrame=null;group.visible=false;trails?.dispose();trails=null;try{driver?.dispose?.();}catch{}finally{driver=null;try{art?.dispose?.();}catch{}finally{art=null;lease?.release();lease=null;}}}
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
    if(!driver&&show){
     art=normalize(lease.root,fallback.root,s.weaponId,lease);group.add(lease.root);driver=createDriver(lease);
     if(typeof driver?.step!=='function')throw Error('Missing skeletal pose driver');
     if(weaponTrails&&!reduced&&s.combatEvolution&&(s.weaponId==='dualBlades'||s.weaponId==='claws'))trails=createSkinnedTrails(lease.root,scene,s.weaponId);
    }
    if(!driver){group.visible=false;active=false;return;}
    group.position.copy(fallback.root.position);group.quaternion.copy(fallback.root.quaternion);
    const animateTerminal=s.status==='defeat'&&wasActive&&typeof driver.sampleTerminal==='function';
    const result=driver.step({snapshot:s,pose:fallback.poseRows()[0]?.frame??null,reaction,frame,facing:{x:Math.sin(fallback.root.rotation.y),y:Math.cos(fallback.root.rotation.y)},animateTerminal});
    art?.updateIdentity?.(s);
    if(trails){
     const attack=show?s.player.attack:null;
     trails.update(s,attack&&{weaponId:s.weaponId,attackId:attack.id,windowId:attack.windowId,phase:attack.phase,hand:attack.windows.find(w=>w.windowId===attack.windowId)?.hand});
    }
    if(animateTerminal){if(!result?.terminal)throw Error('Missing skeletal terminal sample');terminalFrame=(reduced?driver.sampleTerminal({elapsedSeconds:0,reducedMotion:true}):result).terminal;}
    group.visible=show||!!terminalFrame;active=group.visible;if(active){fallback.root.visible=false;if(!wasActive)fallback.clearVisualTrails?.();}else if(skipMesh&&visible)fallback.restoreVisualPose();
   }catch(e){drop(e);fallback.root.visible=visible;if(skipMesh&&visible)fallback.restoreVisualPose();}
  }
  function advanceTerminal(seconds){
   if(!terminalFrame||terminalFrame.complete||!Number.isFinite(seconds)||seconds<=0)return false;
   try{const elapsedSeconds=terminalFrame.elapsedSeconds+Math.min(.1,seconds);const next=driver.sampleTerminal({elapsedSeconds,reducedMotion:reduced});if(!next?.terminal)throw Error('Missing skeletal terminal sample');terminalFrame=next.terminal;return true;}catch(e){drop(e);return true;}
  }
  return {...fallback,get root(){return active?group:fallback.root;},step,advanceTerminal,hasSkeletalTerminal:()=>!!terminalFrame,reset(){frame=null;terminalFrame=null;trails?.reset();fallback.reset();group.visible=false;active=false;try{driver?.reset?.();}catch(e){drop(e);}},dispose(){if(disposed)return;disposed=true;drop('disposed');group.removeFromParent();fallback.dispose();},diagnostics:()=>({...fallback.diagnostics(),skinned:{active,failed,visualScale:heroScale,terminal:terminalFrame,frameTick:frame?.tick??null,frameCursor:frame?.cursor??null,art:art?.diagnostics?.()??null,driver:driver?.diagnostics?.()??null,...(trails?{tipTrails:trails.diagnostics()}:{} )}})};
 };
}
