// G16 C: explicit candidate-v1 snapshot boundary, no gameplay authority.
import {createGrandCrossing,grandCrossingLayout} from './bridgebound-grand-crossing.mjs';
export function grandCrossingSnapshotInput(snapshot){
 const g=snapshot?.g16,b=snapshot?.bounds;
 if(g?.contractVersion!==1||g.flags?.arena!==true||!b||!Array.isArray(g.anchors)||g.anchors.length!==6)throw RangeError('Expected G16 arena-enabled contract v1');
 const bounds=Object.freeze({minX:b.minX,maxX:b.maxX,minZ:b.minZ,maxZ:b.maxZ});
 const ids=new Set();
 const anchors=g.anchors.map(a=>{
  const sign=a?.side==='north'?1:a?.side==='south'?-1:0;
  if(!sign||!Number.isSafeInteger(a.index)||a.index<0||a.index>=6||ids.has(a.index)||a.floorY!==0||a.normal?.x!==0||a.normal?.y!==sign||a.tangent?.x!==1||a.tangent?.y!==0||!Number.isFinite(a.landing?.x)||!Number.isFinite(a.landing?.y))throw RangeError('Invalid G16 anchor frame');
  ids.add(a.index);
  return Object.freeze({index:a.index,side:a.side,edgeZ:a.edgeZ,landing:Object.freeze({x:a.landing.x,y:a.landing.y}),normal:Object.freeze({x:0,y:sign}),tangent:Object.freeze({x:1,y:0}),floorY:0});
 });
 // Validate the exact caller geometry before constructing any scene resources.
 const style=g.profile==='g17OpenCrossing'?'openCrossing':'grandCrossing';
 if(style==='openCrossing'&&(bounds.maxX-bounds.minX!==540||bounds.maxZ-bounds.minZ!==280))throw RangeError('Invalid Open Crossing contract dimensions');
 grandCrossingLayout(bounds,anchors,{quality:'low',style});
 return Object.freeze({bounds,anchors:Object.freeze(anchors),...(style==='openCrossing'?{style}:{})});
}
export function createGrandCrossingFromSnapshot(THREE,scene,snapshot,options={}){
 const input=grandCrossingSnapshotInput(snapshot);
 return createGrandCrossing(THREE,scene,input.bounds,input.anchors,{...options,style:input.style??'grandCrossing'});
}
