// Preserve the exact existing circle footprint. Only its alpha distribution changes.
export function warningPerimeterEnabled(params,g08,contrast){
 return g08===true&&contrast===true&&params.get('practice')==='1'&&params.get('warningPerimeter')==='1';
}
export function warningAlpha(radius){
 const t=Math.max(0,Math.min(1,(radius-.77)/.15));
 return .30+.70*t*t*(3-2*t);
}
export function warningAlphaPixels(size=64){
 if(!Number.isSafeInteger(size)||size<16||size>128)throw new RangeError('Warning mask resolution');
 const bytes=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const radius=Math.hypot((x+.5)*2/size-1,(y+.5)*2/size-1),value=Math.round(255*warningAlpha(radius)),i=(y*size+x)*4;
  bytes[i]=bytes[i+1]=bytes[i+2]=value;bytes[i+3]=255;
 }
 return bytes;
}
export function createWarningPerimeter({THREE,enabled,warning}){
 let texture=null,material=null,disposed=false;
 if(enabled){
  texture=new THREE.DataTexture(warningAlphaPixels(),64,64,THREE.RGBAFormat);
  texture.colorSpace=THREE.NoColorSpace;texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  material=warning.clone();material.alphaMap=texture;material.needsUpdate=true;
 }
 return {circle(base){return !disposed&&material&&base===warning?material:base;},
  snapshot(){return {enabled:!!material&&!disposed,textureCount:texture&&!disposed?1:0,centerAlpha:warningAlpha(0),edgeAlpha:warningAlpha(1)};},
  owns(m){return !!material&&m===material&&!disposed;},
  dispose(){if(disposed)return;disposed=true;material?.dispose();texture?.dispose();}
 };
}
