// Original opaque torso PBR maps. Caller owns one bank per active quality.
// Materials only borrow maps; disposing a rig never disposes shared textures.
export const SKIN_TEXTURE_SIZES=Object.freeze([256,512]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const byte=x=>Math.round(clamp(x,0,255));
const TAU=2*Math.PI;
export function skinHeight(u,v){
 const a=TAU*u,b=Math.PI*v,fade=Math.sin(b)**2;
 const folds=Math.sin(12*a+3*Math.sin(7*b))*Math.cos(9*b);
 const pores=Math.sin(37*a+4*Math.sin(11*b))*Math.sin(29*b+2*Math.cos(5*a));
 const grain=Math.cos(19*a-13*b+Math.sin(7*a));
 return fade*(.56*folds+.32*pores+.12*grain);
}
export function generateSkinMaps(size){
 if(!SKIN_TEXTURE_SIZES.includes(size))throw new RangeError('Unsupported skin map resolution');
 const pixels=size*size,height=new Float32Array(pixels),base=new Uint8Array(pixels*4),normal=new Uint8Array(pixels*4),roughness=new Uint8Array(pixels*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)height[y*size+x]=skinHeight((x+.5)/size,(y+.5)/size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,k=i*4,h=height[i],left=height[y*size+(x+size-1)%size],right=height[y*size+(x+1)%size],down=height[Math.max(0,y-1)*size+x],up=height[Math.min(size-1,y+1)*size+x];
  const nx=-(right-left)*size*.004,ny=-(up-down)*size*.004,len=Math.hypot(nx,ny,1);
  const c=byte(243+12*h),r=byte(205+22*h);
  base.set([c,c,c,255],k);roughness.set([r,r,r,255],k);
  normal.set([byte(127.5*(1+nx/len)),byte(127.5*(1+ny/len)),byte(127.5*(1+1/len)),255],k);
 }
 return {base,normal,roughness};
}
export function createSkinTextureBank(THREE,size=256){
 const data=generateSkinMaps(size),owned=[];let disposed=false;
 function make(bytes,colorSpace){
  const tex=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat,THREE.UnsignedByteType);owned.push(tex);
  tex.colorSpace=colorSpace;tex.wrapS=THREE.RepeatWrapping;tex.wrapT=THREE.ClampToEdgeWrapping;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.flipY=false;tex.needsUpdate=true;return tex;
 }
 function dispose(){if(disposed)return;disposed=true;for(const t of owned)t.dispose();}
 try{
  const map=make(data.base,THREE.SRGBColorSpace),normalMap=make(data.normal,THREE.NoColorSpace),roughnessMap=make(data.roughness,THREE.NoColorSpace);
  const params=Object.freeze({map,normalMap,roughnessMap});
  return Object.freeze({size,textureCount:3,baseLevelBytes:3*size*size*4,materialParams(){if(disposed)throw Error('Skin texture bank disposed');return params;},dispose});
 }catch(e){dispose();throw e;}
}

// Region-specific detail strength over the same shared map set. These are
// surface treatments, not new texture atlases or cosmetic entitlements.
// Only sphere-derived organs and UV-bearing bone/plate geometry may use them.
// Tangent-space U/V relief: wet sacs stay smooth; fibrous glands and
// adaptive membranes emphasize V, while mineralized plates and conductors
// emphasize U. This is directional normal strength, not BRDF anisotropy.
const ORGAN_NORMAL_STRENGTH=Object.freeze({gland:[.18,.26],bubble:[.08,.08],acid:[.22,.30],toxic:[.24,.16],adaptive:[.12,.30],charged:[.28,.16],electric:[.32,.14],ivory:[.55,.38],plate:[.72,.45]});
export function createOrganSurfaceParams(THREE,bank){
 if(!bank)return null;
 const maps=bank.materialParams();
 return tag=>{
  if(!Object.hasOwn(ORGAN_NORMAL_STRENGTH,tag))return {};
  const [u,v]=ORGAN_NORMAL_STRENGTH[tag];
  return {...maps,normalScale:new THREE.Vector2(u,v)};
 };
}

// Premium player organ treatments reuse the exact same three textures.
// Do not map unverified skin/limb/eye UVs here; host owns those routes.
const HERO_ORGAN_NORMAL=Object.freeze({gland:[.28,.42],bubble:[.06,.06],acid:[.20,.34],toxic:[.36,.22],adaptive:[.19,.38],charged:[.40,.24],electric:[.46,.22],ivory:[.62,.46],plate:[.76,.52]});
export function createHeroOrganSurfaceParams(THREE,bank){
 if(!bank)return null;
 const maps=bank.materialParams();
 return tag=>{
  if(!Object.hasOwn(HERO_ORGAN_NORMAL,tag))return {};
  const [u,v]=HERO_ORGAN_NORMAL[tag];
  return {...maps,normalScale:new THREE.Vector2(u,v)};
 };
}
