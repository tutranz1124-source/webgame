// G16 D: tick-driven camera; never supplies gameplay movement or damage.
const T=Math.tan(20*Math.PI/180),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function cameraBounds(b){
 if(!b||![b.minX,b.maxX,b.minZ,b.maxZ].every(Number.isFinite)||b.maxX<=b.minX||b.maxZ<=b.minZ)throw RangeError('Invalid authoritative bounds');
 return {minX:b.minX,maxX:b.maxX,minZ:b.minZ,maxZ:b.maxZ};
}
export function renaissanceCamera(previous,s,aspect,fallback){
 const b=cameraBounds(s?.bounds??fallback);if(!Number.isFinite(aspect)||aspect<=0)throw RangeError('Invalid aspect');
 const p=s?.player?.position??{x:(b.minX+b.maxX)/2,y:(b.minZ+b.maxZ)/2};
 if(![p.x,p.y].every(Number.isFinite))throw RangeError('Invalid player position');
 const same=previous&&previous.runId===s?.runId&&s.tick>=previous.tick;
 const dt=same?s.tick-previous.tick:0,dx=dt>0?(p.x-previous.x)/dt:0,dz=dt>0?(p.y-previous.z)/dt:0;
 const lead=same&&dt===0?previous.lead:[clamp(dx*6,-12,12),clamp(dz*6,-12,12)];
 // Only the count and closest threat are needed. Keep the original distance
 // calculation and actor-ID tie break without sorting or allocating per threat.
 let threatCount=0,nearest=null,nearestDistance=Infinity;
 for(const a of s?.creatures??[]){
  if(a.state!=='active'||!Number.isFinite(a.position?.x)||!Number.isFinite(a.position?.y))continue;
  const d=Math.hypot(a.position.x-p.x,a.position.y-p.y);
  if(d>100)continue;
  threatCount++;
  if(d<nearestDistance||(d===nearestDistance&&a.id<nearest?.id)){nearest=a;nearestDistance=d;}
 }
 const weight=nearestDistance<=85?.20:0;
 const goal=[clamp(p.x+lead[0]+weight*((nearest?.position.x??p.x)-p.x),b.minX,b.maxX),17,clamp(p.y+lead[1]+weight*((nearest?.position.y??p.y)-p.y),b.minZ,b.maxZ)];
 // Cap portrait distance: remote threats remain indicated on the tactical strip, not a tiny hero.
 const distance=clamp(Math.max(62/T,66/(T*aspect))*(1+Math.min(.16,Math.max(0,threatCount-1)*.04)),170,310);
 const k=same?1-Math.exp(-dt/7):1;
 const target=same?goal.map((v,i)=>previous.target[i]+(v-previous.target[i])*k):goal;
 target[0]=clamp(target[0],Math.max(b.minX,p.x-22),Math.min(b.maxX,p.x+22));target[2]=clamp(target[2],Math.max(b.minZ,p.y-22),Math.min(b.maxZ,p.y+22));
 const d=same&&previous.aspect===aspect?previous.distance+(distance-previous.distance)*k:distance;
 const position=[target[0],target[1]+.6*d,target[2]+.8*d];
 return {runId:s?.runId??null,tick:s?.tick??0,x:p.x,z:p.y,lead,target,position,distance:d,aspect,bounds:b};
}
export function tacticalMarkers(s){
 const b=cameraBounds(s.bounds),map=p=>({x:clamp((p.x-b.minX)/(b.maxX-b.minX),0,1),y:clamp((p.y-b.minZ)/(b.maxZ-b.minZ),0,1)});
 return {hero:map(s.player.position),actors:s.creatures.filter(a=>a.state==='active'||a.state==='climb'||a.state==='crest'||a.state==='land').map(a=>({id:a.id,active:a.state==='active',...map(a.position)}))};
}
