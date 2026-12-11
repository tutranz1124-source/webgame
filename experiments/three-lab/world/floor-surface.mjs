// Original low-contrast laboratory surface. No collision, hazard, or world-state
// semantics. Each repeat covers 160 world units (four 40-unit panels per axis).
export const FLOOR_TILE_WORLD=160;
export const FLOOR_MAP_SIZE=256;
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const byte=v=>Math.round(clamp(v,0,255));
const smooth=v=>{const u=clamp(v,0,1);return u*u*(3-2*u);};
const fract=v=>v-Math.floor(v);
export function floorSample(u,v){
 const x=fract(u*4),y=fract(v*4),edge=Math.min(x,1-x,y,1-y);
 const seam=1-smooth(edge/.038);
 // All fields repeat continuously; no bright lines or saturated hazard paint.
 const grime=smooth((Math.sin(TAU*(2*u+v))*.55+Math.cos(TAU*(u-3*v))*.45+.25)/1.25);
 const wet=smooth((Math.sin(TAU*(u-2*v))*.6+Math.cos(TAU*(3*u+v))*.4-.25)/.65);
 const grain=Math.sin(TAU*(37*u+19*v))*Math.cos(TAU*(23*u-29*v));
 const scuff=Math.pow(.5+.5*Math.sin(TAU*(17*u+2*v)+.7*Math.cos(TAU*3*v)),12);
 return {height:-.24*seam+.035*grain+.025*scuff,shade:byte(247-26*seam-12*grime-6*wet-4*scuff+2*grain),roughness:byte(238-73*wet+7*seam)};
}
export function generateFloorMaps(){
 const size=FLOOR_MAP_SIZE,pixels=size*size,heights=new Float32Array(pixels),base=new Uint8Array(pixels*4),normal=new Uint8Array(pixels*4),roughness=new Uint8Array(pixels*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,k=i*4,s=floorSample((x+.5)/size,(y+.5)/size);heights[i]=s.height;
  base.set([s.shade,s.shade,s.shade,255],k);roughness.set([s.roughness,s.roughness,s.roughness,255],k);
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,k=i*4,l=heights[y*size+(x+size-1)%size],r=heights[y*size+(x+1)%size],d=heights[((y+size-1)%size)*size+x],u=heights[((y+1)%size)*size+x];
  const nx=(l-r)*size*.012,ny=(d-u)*size*.012,len=Math.hypot(nx,ny,1);
  normal.set([byte(127.5*(1+nx/len)),byte(127.5*(1+ny/len)),byte(127.5*(1+1/len)),255],k);
 }
 return {base,normal,roughness};
}
// One bank per floor mesh/renderer. Material borrows maps. Plane UVs required.
export function createFloorSurface(THREE,width,height=width){
 if(![width,height].every(v=>Number.isFinite(v)&&v>=FLOOR_TILE_WORLD&&v<=100000))throw new RangeError('Invalid floor dimensions');
 const data=generateFloorMaps(),size=FLOOR_MAP_SIZE,owned=[];let disposed=false;
 const make=(bytes,colorSpace)=>{
  const t=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat,THREE.UnsignedByteType);owned.push(t);
  t.colorSpace=colorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(width/FLOOR_TILE_WORLD,height/FLOOR_TILE_WORLD);
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.flipY=false;t.needsUpdate=true;return t;
 };
 const dispose=()=>{if(disposed)return;disposed=true;for(const t of owned)t.dispose();};
 try{
  const map=make(data.base,THREE.SRGBColorSpace),normalMap=make(data.normal,THREE.NoColorSpace),roughnessMap=make(data.roughness,THREE.NoColorSpace),params=Object.freeze({map,normalMap,roughnessMap,normalScale:new THREE.Vector2(.32,.32)});
  return Object.freeze({textureCount:3,baseLevelBytes:3*size*size*4,materialParams(){if(disposed)throw Error('Floor surface disposed');return params;},dispose});
 }catch(e){dispose();throw e;}
}
