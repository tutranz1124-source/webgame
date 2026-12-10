// Original cosmetic surface for a caller-owned unit disk. Never a pool
// simulator: no damage, radius, lifetime, timer, or placement here.
const SIZE=128,TAU=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const byte=x=>Math.round(clamp(x,0,255));
export function acidPoolSample(x,y){
 const r=Math.hypot(x,y);
 // Continuous Cartesian interference rather than angular seams. Keep outer
 // band quiet: the authoritative ring is a separate mesh owned by the host.
 const edge=clamp((1-r)/.18,0,1),fade=edge*edge*(3-2*edge);
 const swirl=Math.sin(17*x+5*Math.sin(9*y))*Math.cos(14*y-3*Math.sin(8*x));
 const veins=Math.pow(.5+.5*Math.sin(23*(x*x-y*y)+6*Math.sin(4*x+3*y)),6);
 const bubbles=Math.pow(.5+.5*Math.cos(41*x+11*y)*Math.cos(37*y-13*x),12);
 const shade=byte(232+fade*(13*swirl-28*veins+10*bubbles));
 return [shade,shade,shade,255];
}
export function generateAcidPoolArt(){
 const data=new Uint8Array(SIZE*SIZE*4);
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)data.set(acidPoolSample((x+.5)*2/SIZE-1,(y+.5)*2/SIZE-1),(y*SIZE+x)*4);
 return data;
}
export function createAcidPoolArt(THREE){
 const map=new THREE.DataTexture(generateAcidPoolArt(),SIZE,SIZE,THREE.RGBAFormat,THREE.UnsignedByteType);
 try{
  map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.flipY=false;map.needsUpdate=true;
  let disposed=false;
  return Object.freeze({map,textureCount:1,baseLevelBytes:SIZE*SIZE*4,dispose(){if(disposed)return;disposed=true;map.dispose();}});
 }catch(e){map.dispose();throw e;}
}
