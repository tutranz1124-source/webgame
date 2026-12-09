// Surface-mounted art planes. Quaternion convention matches inverseRoll (camera-space +Z faces viewer).
// All values are presentation-only. The game owns targeting, damage and hitboxes.
export type AttachPart={key:string;x:number;y:number;w:number;h:number;rotation:number};
export type AttachQ=[number,number,number,number];
type Socket=[number,number,number,number,number]; // art pivot X/Y, sphere X/Y, hemisphere sign (0 = central plate)
const sockets:Record<string,Socket>={
  glandLeft:[43,81,-.76,.18,1],glandRight:[102,81,.76,.18,1],arm:[101,78,.86,.12,1],
  bellyBase:[72,108,0,.69,1],bellyLeft:[63,109,-.34,.69,1],bellyRight:[90,109,.34,.69,1],
  shockBase:[72,108,0,.65,1],shockLeft:[57,109,-.4,.65,1],shockRight:[96,109,.4,.65,1],
  shockAntennaLeft:[43,94,-.70,.28,1],shockAntennaRight:[101,94,.70,.28,1],
  coilLeft:[37,56,-.72,-.52,-1],coilRight:[109,48,.72,-.52,-1],
  springLeft:[44,88,-.58,.74,1],springRight:[94,88,.58,.74,1],
  nerves:[72,34,0,-.78,1],skin:[72,72,0,0,0],unit:[72,72,0,0,0],overcharge:[72,72,0,0,0]
};
export function rollVector(q:AttachQ,x:number,y:number,z:number){
  const [a,b,c,d]=q,tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x);
  return {x:x+d*tx+b*tz-c*ty,y:y+d*ty+c*tx-a*tz,z:z+d*tz+a*ty-b*tx};
}
export function attachedPart(p:AttachPart,body:AttachPart,q:AttachQ,sweeping:boolean){
  const socket=sockets[p.key];if(!socket)return null;
  const [px,py,sx,sy,hemisphere]=socket;
  const v=rollVector(q,sx,sy,hemisphere?hemisphere*Math.sqrt(Math.max(0,1-sx*sx-sy*sy)):.06);
  const bc=Math.cos(body.rotation),bs=Math.sin(body.rotation),rx=body.w*54/112,ry=body.h*54/112;
  const project=(x:number,y:number)=>({x:x*bc-y*bs,y:x*bs+y*bc});
  const root=project(v.x*rx,v.y*ry),x=body.x+root.x,y=body.y+root.y;
  // The art pivots follow the surface. During a real sweep only the arm's local heading
  // is overridden by the already-projected combat angle; the socket still rolls.
  const active=p.key==='arm'&&sweeping,angle=p.rotation-body.rotation,ca=Math.cos(angle),sa=Math.sin(angle);
  const ru=rollVector(q,ca,sa,0),rw=rollVector(q,-sa,ca,0);
  const u=active?{x:Math.cos(p.rotation),y:Math.sin(p.rotation)}:project(ru.x,ru.y);
  const w=active?{x:-Math.sin(p.rotation),y:Math.cos(p.rotation)}:project(rw.x,rw.y);
  const a=u.x,b=u.y,c=w.x,d=w.y,rn=rollVector(q,0,0,1),n=active?{x:0,y:0}:project(rn.x,rn.y);
  // Use exact projected planes; edge-on art becomes thin instead of facing camera.
  // A bounded round connector retains apparent tissue thickness at the socket.
  const artX=(px-72)*p.w/144,artY=(py-72)*p.h/144;
  return {key:p.key,x,y,depth:v.z+(p.key==='bellyBase'||p.key==='shockBase'?-.025:0),a,b,c,d,nx:n.x,ny:n.y,uz:active?0:ru.z,vz:active?0:rw.z,artX,artY,w:p.w,h:p.h,seam:hemisphere!==0&&p.key!=='bellyBase'&&p.key!=='shockBase',width:Math.min(6,Math.max(.65,Math.min(p.w,p.h)*.07))};
}
export function attachedParts(parts:ReadonlyArray<AttachPart>,body:AttachPart,q:AttachQ,sweeping:boolean){
  return parts.flatMap(p=>{const a=attachedPart(p,body,q,sweeping);return a?[a]:[]}).sort((a,b)=>a.depth-b.depth);
}

// Rounded 3D volume proxies prevent thin art planes from disappearing edge-on.
type Lobe=[number,number,number,number,number,string];
const lobes:Record<string,Lobe[]>={
 glandLeft:[[27,85,20,19,13,'flesh']],glandRight:[[119,83,20,22,13,'flesh']],
 bellyLeft:[[63,110,15,16,12,'gel']],bellyRight:[[92,111,15,16,12,'gel']],bellyBase:[[77,110,33,22,9,'flesh']],
 shockLeft:[[57,110,17,19,14,'shock']],shockRight:[[94,109,17,19,14,'shock']],shockBase:[[75,110,40,24,10,'flesh']],
 coilLeft:[[27,45,10,19,8,'gel']],coilRight:[[121,35,10,18,8,'gel']],
 shockAntennaLeft:[[39,94,10,20,8,'shock'],[26,55,9,21,7,'shock']],shockAntennaRight:[[105,92,10,20,8,'shock'],[124,48,9,21,7,'shock']],
 springLeft:[[34,105,11,16,9,'gel'],[30,132,15,8,9,'gel']],springRight:[[105,105,11,16,9,'gel'],[120,132,15,8,9,'gel']],
 arm:[[116,72,13,15,12,'gel'],[128,91,14,17,12,'gel']],nerves:[[73,22,10,17,7,'shock']],
 skin:[[24,63,15,19,9,'flesh'],[125,63,15,19,9,'flesh'],[39,116,16,12,8,'flesh'],[108,116,16,12,8,'flesh']],
 unit:[[29,105,24,23,14,'flesh'],[72,116,30,18,12,'flesh'],[116,105,23,23,14,'flesh']],overcharge:[[22,45,11,24,9,'shock'],[123,44,11,24,9,'shock'],[73,22,26,12,9,'shock']]
};
export function organVolume(p:NonNullable<ReturnType<typeof attachedPart>>){
 const det=Math.abs(p.a*p.d-p.b*p.c),u=Math.max(0,Math.min(1,(det-.2)/.58)),art=u*u*(3-2*u),specs=lobes[p.key];
 if(!specs||art>=1)return {art:1,lobes:[]};
 const result=specs.map(([x,y,rx,ry,rz,material])=>{
  const X=(x-72)*p.w/144-p.artX,Y=(y-72)*p.h/144-p.artY,A=rx*p.w/144,B=ry*p.h/144,C=rz*Math.min(p.w,p.h)/144;
  const xx=(p.a*A)**2+(p.c*B)**2+(p.nx*C)**2,yy=(p.b*A)**2+(p.d*B)**2+(p.ny*C)**2,xy=p.a*p.b*A*A+p.c*p.d*B*B+p.nx*p.ny*C*C;
  const tr=(xx+yy)/2,delta=Math.hypot((xx-yy)/2,xy);
  return {x:p.x+p.a*X+p.c*Y,y:p.y+p.b*X+p.d*Y,rx:Math.sqrt(Math.max(.01,tr+delta)),ry:Math.sqrt(Math.max(.01,tr-delta)),rotation:.5*Math.atan2(2*xy,xx-yy),depth:p.uz*X+p.vz*Y,material};
 });return {art,lobes:result.sort((a,b)=>a.depth-b.depth)};
}
