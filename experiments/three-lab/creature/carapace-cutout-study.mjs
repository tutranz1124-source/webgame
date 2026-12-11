// Offline geometry study only. Fixed per-build cell cutouts, never per-frame live clipping.
// Each Carapace grid cell owns exactly two adjacent triangles in C13 topology.
export function carapaceCutoutMask(triangleCount,crossedIndices,{padding=0,maxRemovedFraction=.35}={}){
 if(!Number.isInteger(triangleCount)||triangleCount<144||triangleCount>576||triangleCount%144||!Array.isArray(crossedIndices)||!Number.isInteger(padding)||padding<0||padding>1||!Number.isFinite(maxRemovedFraction)||maxRemovedFraction<0||maxRemovedFraction>=1)throw RangeError('Invalid shell cutout input');
 const cells=new Set();
 for(const i of crossedIndices){
  if(!Number.isInteger(i)||i<0||i>=triangleCount)throw RangeError('Invalid triangle index');
  const cell=Math.floor(i/2),plate=Math.floor(cell/72),local=cell%72,x=local%12,y=Math.floor(local/12);
  for(let dy=-padding;dy<=padding;dy++)for(let dx=-padding;dx<=padding;dx++)if(x+dx>=0&&x+dx<12&&y+dy>=0&&y+dy<6)cells.add(plate*72+(y+dy)*12+x+dx);
 }
 const removed=[...cells].sort((a,b)=>a-b).flatMap(i=>[i*2,i*2+1]),removedFraction=removed.length/triangleCount;
 const set=new Set(removed),kept=Array.from({length:triangleCount},(_,i)=>i).filter(i=>!set.has(i));
 return Object.freeze({removed:Object.freeze(removed),kept:Object.freeze(kept),removedFraction,withinBudget:removedFraction<=maxRemovedFraction});
}
export function carapaceCutoutIndex(original,mask){
 if(!Array.isArray(original)||original.length%3||!mask||!Array.isArray(mask.kept)||!original.every(i=>Number.isSafeInteger(i)&&i>=0))throw RangeError('Invalid shell index');
 if(mask.kept.some((i,j)=>!Number.isInteger(i)||i<0||i>=original.length/3||(j>0&&i<=mask.kept[j-1])))throw RangeError('Invalid shell mask');
 return mask.kept.flatMap(i=>original.slice(i*3,i*3+3));
}
