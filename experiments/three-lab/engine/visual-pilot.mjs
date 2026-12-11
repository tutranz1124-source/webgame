// Independent practice-only renderer quality experiments.
export function visualPilotConfig(params,g08){
 const allowed=g08===true&&params.get('practice')==='1';
 return Object.freeze({lighting:allowed&&params.get('visualLighting')==='1',contact:allowed&&params.get('visualContact')==='1'});
}
export function contactPixels(size=64){
 if(!Number.isSafeInteger(size)||size<8||size>128)throw new RangeError('Invalid contact texture size');
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const radius=Math.hypot((x+.5)*2/size-1,(y+.5)*2/size-1);
  const a=Math.max(0,Math.min(1,(1-radius)/.72)),smooth=a*a*(3-2*a),i=(y*size+x)*4;
  data[i]=data[i+1]=data[i+2]=Math.round(smooth*255);data[i+3]=255;
 }
 return data;
}
export function createVisualPilot({THREE,config,ambient,sun,rim,fog,shadowMaterial}){
 let texture=null,disposed=false;
 // Preserve biome hues, output color space and warning materials.
 if(config.lighting){ambient.intensity=1.45;sun.intensity=3.15;rim.intensity=1.85;fog.density*=1.22;}
 if(config.contact){
  texture=new THREE.DataTexture(contactPixels(),64,64,THREE.RGBAFormat);
  texture.colorSpace=THREE.NoColorSpace;texture.magFilter=texture.minFilter=THREE.LinearFilter;
  texture.generateMipmaps=false;texture.needsUpdate=true;
  shadowMaterial.alphaMap=texture;shadowMaterial.opacity=.52;shadowMaterial.needsUpdate=true;
 }
 const snapshot=()=>({lighting:config.lighting,contact:config.contact,ambient:ambient.intensity,key:sun.intensity,rim:rim.intensity,fogDensity:fog.density,shadowOpacity:shadowMaterial.opacity,sharedContactTexture:!!texture&&shadowMaterial.alphaMap===texture,disposed});
 return Object.freeze({snapshot,dispose(){if(disposed)return;disposed=true;if(texture){shadowMaterial.alphaMap=null;texture.dispose();texture=null;}}});
}
