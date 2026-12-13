// D-owned deterministic camera framing. No mutation, attack prediction or clock.
const FOV=40*Math.PI/180, T=Math.tan(FOV/2);
const DIRECTION=[0,.60,.80];
export function bridgeboundCameraFrame(snapshot,bounds,aspect){
 if(!Number.isFinite(aspect)||aspect<=0)throw RangeError('Invalid camera aspect');
 const cx=(bounds.minX+bounds.maxX)/2,cz=(bounds.minZ+bounds.maxZ)/2;
 const width=bounds.maxX-bounds.minX,depth=bounds.maxZ-bounds.minZ;
 if(![cx,cz,width,depth].every(Number.isFinite)||width<=0||depth<=0)throw RangeError('Invalid camera bounds');
 const p=snapshot?.player?.position;
 if(snapshot&&(!Number.isFinite(p?.x)||!Number.isFinite(p?.y)))throw RangeError('Invalid player position');
 // A fixed combat-scale lens follows the actual player. No per-hit zoom,
 // camera spin, queue-based zoom or render-rate-dependent smoothing.
 const target=p?[p.x,19,p.y]:[cx,-12,cz];
 const distance=p?Math.max(62/T,76/(T*aspect)):Math.hypot(width,depth)*.58/Math.sin(Math.min(FOV/2,Math.atan(T*aspect)));
 return {target,position:target.map((v,i)=>v+DIRECTION[i]*distance),distance};
}
