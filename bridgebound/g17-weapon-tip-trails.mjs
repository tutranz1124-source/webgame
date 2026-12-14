// D-only bounded visual history of actual rendered attachment-local tip landmarks.
// Coordinates match C's pinned art. No fake contact, damage, hit-stop or root motion.
const landmarks={dualBlades:[[1.4,36,0]],claws:[[-2.8,21,1],[.5,21,1],[3.8,21,1]]};
const HISTORY=6;
export function createWeaponTipTrails(THREE,scene,{weaponId,parts,reduced=false,tipLandmarks=null}={}){
 const tips=landmarks[weaponId];
 if(!tips||!Array.isArray(parts)||parts.length!==2||parts.some(p=>!p?.isObject3D))throw TypeError('Invalid trail attachment');
 const root=new THREE.Group();root.name='g17-actual-weapon-tips';scene.add(root);
 const v=new THREE.Vector3(),rows=[];let key=null,tick=-1,runId=null,samples=0,visibleFrames=0,disposed=false;
 const color=weaponId==='dualBlades'?0xb7e8ff:0xffa587;
 for(const [index,part] of parts.entries())for(const tip of tipLandmarks?.[index]??tips){
  const geo=new THREE.BufferGeometry(),attr=new THREE.BufferAttribute(new Float32Array(HISTORY*3),3);attr.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('position',attr);geo.setDrawRange(0,0);
  const mat=new THREE.LineBasicMaterial({color,transparent:true,opacity:weaponId==='dualBlades'?.68:.48,depthWrite:false});
  const line=new THREE.Line(geo,mat);line.frustumCulled=false;line.visible=false;root.add(line);rows.push({part,tip,geo,attr,mat,line,side:index?'right':'left',points:[]});
 }
 function clear(){key=null;for(const r of rows){r.points=[];r.line.visible=false;r.geo.setDrawRange(0,0);}}
 function reset(){clear();tick=-1;runId=null;samples=visibleFrames=0;}
 function update(s,f){
  if(disposed)throw Error('Disposed weapon trails');
  if(s.runId!==runId){reset();runId=s.runId;}
  if(s.tick===tick)return;
  if(tick>=0&&s.tick!==tick+1)clear();tick=s.tick;
  const active=s.status==='running'&&f?.weaponId===weaponId&&f.attackId!=null&&f.windowId!=null&&['windup','contact','followThrough'].includes(f.phase);
  if(reduced||!active){clear();return;}
  const next=f.attackId+':'+f.windowId;if(next!==key){clear();key=next;}
  let visible=false;
  for(const r of rows){
   if((f.hand==='left'||f.hand==='right')&&f.hand!==r.side){r.points.length=0;r.line.visible=false;r.geo.setDrawRange(0,0);continue;}
   r.part.updateWorldMatrix(true,false);v.set(...r.tip);r.part.localToWorld(v);
   if(![v.x,v.y,v.z].every(Number.isFinite)){clear();return;}
   r.points.push(v.toArray());if(r.points.length>HISTORY)r.points.shift();
   r.points.forEach((p,i)=>r.attr.setXYZ(i,...p));r.attr.needsUpdate=true;r.geo.setDrawRange(0,r.points.length);
   r.line.visible=f.phase!=='windup'&&r.points.length>=2;visible||=r.line.visible;
  }
  samples++;visibleFrames+=Number(visible);
 }
 function dispose(){if(disposed)return;disposed=true;clear();root.removeFromParent();for(const r of rows){r.geo.dispose();r.mat.dispose();}root.clear();}
 return {update,reset,dispose,diagnostics:()=>({weaponId,reduced,samples,visibleFrames,active:rows.filter(r=>r.line.visible).length,maxPoints:Math.max(0,...rows.map(r=>r.points.length)),key,tipCount:rows.length})};
}
