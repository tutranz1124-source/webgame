// Soft 3D poison puffs driven only by accepted Toxic Glands emission receipts.
// No new lifetime, exposure, collision or damage authority.
export const TOXIC_CLOUD_CAP=64;
const LIFE=.35,TAU=Math.PI*2;
export function toxicCloudLimit(mode,reduced=false){return reduced||mode==='minimal'?0:mode==='enhanced'?16:8;}
const hash=(id,i,salt)=>{let n=Math.imul(id|0,0x9e3779b1)^Math.imul(i+1,0x85ebca6b)^salt;n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296;};
export function sampleToxicCloud(pulses,elapsed,perPulse,out=[]){
 out.length=0;if(!Number.isFinite(elapsed)||!Number.isInteger(perPulse)||perPulse<=0||!Array.isArray(pulses))return out;
 const limit=Math.min(16,perPulse);
 for(const p of pulses.slice(-4)){
  if(!p||!Number.isSafeInteger(p.id)||p.id<=0||![p.born,p.x,p.y,p.radius].every(Number.isFinite)||p.radius<=0)continue;
  const age=(elapsed-p.born)/LIFE;if(age<0||age>=1)continue;
  for(let i=0;i<limit;i++){
   const a=i/16*TAU+hash(p.id,i,17)*.45,spread=(.10+.58*age)*(.45+.55*hash(p.id,i,71)),size=p.radius*(.13+.09*age)*(.75+.25*hash(p.id,i,123));
   const distance=Math.min(p.radius-size/2,p.radius*spread);
   out.push({x:p.x+Math.cos(a)*distance,y:8+age*(15+24*hash(p.id,i,211)),z:p.y+Math.sin(a)*distance,size,alpha:.29*(1-age)*(.65+.35*hash(p.id,i,419))});
  }
 }
 return out;
}
const vertex=`
 attribute float puffSize;
 attribute float puffAlpha;
 uniform float viewportPixels;
 varying float vAlpha;
 void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(puffSize*projectionMatrix[1][1]*viewportPixels/(2.0*max(1.0,-eye.z)),1.0,72.0);
  vAlpha=puffAlpha;
 }`;
const fragment=`
 varying float vAlpha;
 void main(){
  vec2 uv=gl_PointCoord*2.0-1.0;
  float r=dot(uv,uv);
  float soft=1.0-smoothstep(0.06,1.0,r);
  if(soft<0.005)discard;
  vec3 tint=mix(vec3(.38,.12,.52),vec3(.78,.49,.87),soft);
  gl_FragColor=vec4(tint,soft*soft*vAlpha);
 }`;
export function createToxicCloud({THREE,scene,enabled}){
 if(!enabled)return {sync(){return 0;},clear(){},dispose(){},snapshot(){return {enabled:false,points:0};}};
 const geometry=new THREE.BufferGeometry(),positions=new Float32Array(TOXIC_CLOUD_CAP*3),sizes=new Float32Array(TOXIC_CLOUD_CAP),alphas=new Float32Array(TOXIC_CLOUD_CAP),rows=[];
 for(const [name,values,width] of [['position',positions,3],['puffSize',sizes,1],['puffAlpha',alphas,1]])geometry.setAttribute(name,new THREE.BufferAttribute(values,width).setUsage(THREE.DynamicDrawUsage));
 const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{viewportPixels:{value:1}},transparent:true,depthWrite:false});
 const points=new THREE.Points(geometry,material);points.frustumCulled=false;points.visible=false;geometry.setDrawRange(0,0);scene.add(points);
 let disposed=false,count=0;
 function clear(){count=0;rows.length=0;points.visible=false;geometry.setDrawRange(0,0);}
 return {sync(pulses,elapsed,mode,reduced,viewportPixels){
  if(disposed)return 0;
  sampleToxicCloud(pulses,elapsed,toxicCloudLimit(mode,reduced),rows);count=rows.length;
  for(let i=0;i<count;i++){const r=rows[i];positions[i*3]=r.x;positions[i*3+1]=r.y;positions[i*3+2]=r.z;sizes[i]=r.size;alphas[i]=r.alpha;}
  geometry.setDrawRange(0,count);points.visible=count>0;
  if(count){for(const name of ['position','puffSize','puffAlpha'])geometry.attributes[name].needsUpdate=true;material.uniforms.viewportPixels.value=Number.isFinite(viewportPixels)&&viewportPixels>0?viewportPixels:1;}
  return count;
 },clear,snapshot(){return {enabled:!disposed,points:count};},dispose(){if(disposed)return;disposed=true;clear();scene.remove(points);geometry.dispose();material.dispose();}};
}
