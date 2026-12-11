// G13 opt-in presentation experiment. No simulation input or extra render pass.
export const SHADOW_SIZE=64;
const MODES=new Set(['lighting','shadow','combined']);
export function visualPilotMode(params){
 const requested=params.get('visualPilot');
 return params.get('practice')==='1'&&MODES.has(requested)?requested:'baseline';
}
export function contactShadowPixels(size=SHADOW_SIZE){
 if(!Number.isSafeInteger(size)||size<4||size>128)throw RangeError('Invalid shadow size');
 const pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const radius=Math.hypot((x+.5)*2/size-1,(y+.5)*2/size-1);
  const t=Math.max(0,Math.min(1,(radius-.18)/.82));
  const alpha=Math.round(255*(1-t*t*(3-2*t)));
  const i=(y*size+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=alpha;pixels[i+3]=255;
 }
 return pixels;
}
export function createVisualQualityPilot({THREE,params,ambient,sun,rim,fog,shadowMaterial}){
 const mode=visualPilotMode(params),lighting=mode==='lighting'||mode==='combined',shadow=mode==='shadow'||mode==='combined';
 let texture=null,disposed=false;
 // Preserve authored biome light colors, output color space and warning material colors.
 if(lighting){ambient.intensity=1.5;sun.intensity=3.1;rim.intensity=1.8;if(fog)fog.density=.00056;}
 if(shadow){
  texture=new THREE.DataTexture(contactShadowPixels(),SHADOW_SIZE,SHADOW_SIZE,THREE.RGBAFormat,THREE.UnsignedByteType);
  texture.name='G13 shared contact occlusion';texture.colorSpace=THREE.NoColorSpace;
  texture.magFilter=texture.minFilter=THREE.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  // Three alphaMap samples green. One map shared by existing pooled actor shadows.
  shadowMaterial.alphaMap=texture;shadowMaterial.opacity=.55;shadowMaterial.needsUpdate=true;
 }
 return Object.freeze({mode,snapshot:()=>Object.freeze({mode,lighting,shadow,textureCount:texture&&!disposed?1:0,textureSize:shadow?SHADOW_SIZE:0,hemisphere:ambient.intensity,key:sun.intensity,rim:rim.intensity,fogDensity:fog?.density??null}),
  dispose(){if(disposed)return;disposed=true;if(texture){shadowMaterial.alphaMap=null;shadowMaterial.needsUpdate=true;texture.dispose();texture=null;}}
 });
}
