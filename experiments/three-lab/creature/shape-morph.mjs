// Identical topology unit-contained meshes interpolate in place. Own exactly
// one transient geometry per active core morph; never mutate shared geometry.
export function blendVertices(from,to,out,t){
 if(from.length!==to.length||from.length!==out.length)throw new RangeError('Morph topology mismatch');
 if(!Number.isFinite(t))throw new RangeError('Invalid morph progress');
 const u=Math.max(0,Math.min(1,t));
 // Exact endpoints preserve Float32 bits, including signed zero at sphere poles.
 if(u===0||u===1){const endpoint=u===0?from:to;for(let i=0;i<out.length;i++)out[i]=endpoint[i];return out;}
 for(let i=0;i<out.length;i++)out[i]=from[i]+(to[i]-from[i])*u;
 return out;
}
export function createShapeMorph(unit,bank){
 let owned=null,target=null,source=null,last=-1;
 const clear=()=>{owned?.dispose();owned=null;target=null;source=null;last=-1;};
 function sample(fromShape,toShape,progress){
  const to=bank.get(toShape);
  if(!fromShape||fromShape===toShape||progress>=1){clear();return to;}
  const from=bank.get(fromShape);
  if(!owned||target!==toShape||source!==fromShape){
   clear();owned=unit.clone();target=toShape;source=fromShape;
  }
  if(progress!==last){
   const p=owned.attributes.position;
   blendVertices(from.attributes.position.array,to.attributes.position.array,p.array,progress);
   p.needsUpdate=true;owned.computeVertexNormals();owned.computeBoundingSphere();last=progress;
  }
  return owned;
 }
 return {sample,dispose:clear};
}
