// G08D2: bounded visual streaks from real projectile velocity and impact receipts.
// No history interpolation, inferred hit, new collision geometry or simulation writes.
import {impactColor} from './combat-feedback.mjs';
export const MAX_STREAKS=96;
const modes=Object.freeze({minimal:{particles:0,streaks:0},standard:{particles:4,streaks:48},enhanced:{particles:6,streaks:MAX_STREAKS}});
export function effectBudget(mode,reduced=false){
 const key=typeof mode==='string'&&Object.hasOwn(modes,mode)?mode:'standard';
 return reduced?{particles:0,streaks:0}:{...modes[key]};
}
const finite=(...xs)=>xs.every(Number.isFinite);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function projectile(p,kind){
 if(!p||!finite(p.x,p.y,p.vx,p.vy,p.life)||p.life<=0)return null;
 const speed=Math.hypot(p.vx,p.vy);if(!Number.isFinite(speed)||speed<.01)return null;
 const dx=p.vx/speed,dz=p.vy/speed,length=clamp(speed*.035,2,13);
 const color=kind==='hostile'?0xf19677:kind==='bubble'?p.acid===true?0xd5c965:p.charge?0xa5efff:0x82dbca:0xb3db79;
 return {x:p.x-dx*(length+2),y:12,z:p.y-dz*(length+2),dx,dz,length,width:kind==='bubble'?1.8:1.05,color};
}
function impact(e,elapsed){
 if(!e||!finite(e.x,e.y,e.dx,e.dy,e.born,e.amount)||e.amount<=0)return null;
 const age=elapsed-e.born,n=Math.hypot(e.dx,e.dy);
 if(age<0||age>=.20||!Number.isFinite(n)||n<.01)return null;
 const u=age/.20,dx=e.dx/n,dz=e.dy/n,length=(2+Math.min(7,Math.sqrt(e.amount)))*(1-u*.6);
 return {x:e.x+dx*age*30,y:10+u*3,z:e.y+dz*age*30,dx,dz,length,width:Math.max(.3,1.4*(1-u)),color:impactColor(e)};
}
export function sampleStreaks({shots=[],hostileShots=[],bubbles=[],impacts=[],elapsed,limit=48}={},out=[]){
 out.length=0;const cap=Number.isFinite(limit)?clamp(Math.floor(limit),0,MAX_STREAKS):0;
 if(!cap||!Number.isFinite(elapsed))return out;
 const add=s=>{if(s&&out.length<cap)out.push(s);};
 // Player impacts first, then hostile projectiles, then other confirmed contacts and friendly projectiles.
 for(let i=impacts.length-1;i>=0&&out.length<cap;i--)if(impacts[i]?.target===-1)add(impact(impacts[i],elapsed));
 for(const p of hostileShots){if(out.length>=cap)break;add(projectile(p,'hostile'));}
 for(let i=impacts.length-1;i>=0&&out.length<cap;i--)if(impacts[i]?.target!==-1)add(impact(impacts[i],elapsed));
 for(const p of bubbles){if(out.length>=cap)break;add(projectile(p,'bubble'));}
 for(const p of shots){if(out.length>=cap)break;add(projectile(p,'spit'));}
 return out;
}
export function createCombatStreaks({THREE,scene}){
 const geometry=new THREE.SphereGeometry(1,6,4),material=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.65,depthWrite:false});
 const mesh=new THREE.InstancedMesh(geometry,material,MAX_STREAKS),transform=new THREE.Object3D(),color=new THREE.Color(),rows=[];
 mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.setColorAt(0,color.setHex(0xffffff));mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
 mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;scene.add(mesh);
 let disposed=false;
 const clear=()=>{mesh.count=0;mesh.visible=false;rows.length=0;};
 return {sync(input){
  if(disposed)return 0;
  sampleStreaks(input,rows);let count=0;
  for(const s of rows){
   transform.position.set(s.x,s.y,s.z);transform.rotation.set(0,Math.atan2(s.dx,s.dz),0);
   transform.scale.set(s.width,s.width,s.length);transform.updateMatrix();
   mesh.setMatrixAt(count,transform.matrix);mesh.setColorAt(count++,color.setHex(s.color));
  }
  mesh.count=count;mesh.visible=count>0;
  if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
  return count;
 },clear,dispose(){if(disposed)return;disposed=true;clear();scene.remove(mesh);mesh.dispose();geometry.dispose();material.dispose();}};
}
