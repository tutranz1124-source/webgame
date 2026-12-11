// G14C24: stable broad biological armor pigment on existing continuous limbs.
// Colors are authored once from longitudinal topology, not moving positions.
// Host supplies the selected humanoid palette and a compatible vertex-color material.
const clamp=v=>Math.max(0,Math.min(1,v));
const bell=(u,c,w)=>Math.exp(-(((u-c)/w)**2));
const roles=['arm','leg'];
const fields=['skin','ventral','armor','claw','shadow'];
export function humanoidLimbPigmentWeights(role,u){
 if(!roles.includes(role)||!Number.isFinite(u)||u<0||u>1)throw RangeError('Invalid limb pigment sample');
 // Broad upper/lower armor panels separated by dark flexible joint tissue.
 // Circumferential bands intentionally avoid a directional seam on transported frames.
 const joint=bell(u,role==='arm'?.45:.50,.13),end=Math.max(bell(u,0,.12),bell(u,1,.12));
 const upper=bell(u,.22,.18),lower=bell(u,.73,.18);
 const armor=clamp((.72*upper+.88*lower)*(1-.82*joint)*(1-.72*end));
 const ventral=clamp(.55*lower*(1-joint));
 const shadow=clamp(.68*joint+.36*end);
 return {armor,ventral,shadow};
}
export function createHumanoidLimbPigment(THREE,topology,{role,palette,uv=false}={}){
 const {rings,sides}=topology??{};
 if(!Number.isInteger(rings)||rings<4||rings>20||!Number.isInteger(sides)||sides<6||sides>16||!roles.includes(role)||!palette||fields.some(k=>!Number.isInteger(palette[k])||palette[k]<0||palette[k]>0xffffff))throw RangeError('Invalid humanoid limb pigment');
 const stride=sides+(uv?1:0),values=new Float32Array(rings*stride*3);
 const skin=new THREE.Color(palette.skin),ventral=new THREE.Color(palette.ventral),armor=new THREE.Color(palette.armor),shadow=new THREE.Color(palette.shadow),color=new THREE.Color();
 for(let i=0;i<rings;i++){
  const w=humanoidLimbPigmentWeights(role,i/(rings-1));
  color.copy(skin).lerp(ventral,w.ventral).lerp(armor,w.armor).lerp(shadow,w.shadow);
  for(let j=0;j<stride;j++){const k=(i*stride+j)*3;values[k]=color.r;values[k+1]=color.g;values[k+2]=color.b;}
 }
 return new THREE.BufferAttribute(values,3);
}
