import type { RigPart, RigMotion } from './player-rig.ts';
import type { Facing } from './directional.ts';
// Secondary motion and perspective only. Keep the attachment pivot fixed.
const anchors:Record<string,[number,number]>={bellyLeft:[63,109],bellyRight:[90,109],shockLeft:[57,109],shockRight:[96,109],glandLeft:[43,81],glandRight:[102,81],coilLeft:[37,56],coilRight:[109,48],shockAntennaLeft:[43,94],shockAntennaRight:[101,94],springLeft:[44,88],springRight:[94,88]};
export function dimensionalOrgans(parts:ReadonlyArray<RigPart>,facing:Facing,t:number,m:RigMotion,reduced:boolean):RigPart[]{
  const rear=facing.startsWith('back'),turn=facing==='left'||facing==='right'?1:facing==='front'||facing==='back'?0:.65;
  return parts.map(p=>{
    const anchor=anchors[p.key];if(!anchor)return p;
    const left=p.key.endsWith('Left'),near=rear?left:!left,depth=turn*(near?1:-1);
    const soft=p.key.startsWith('belly')||p.key==='shockLeft'||p.key==='shockRight'||p.key.startsWith('gland');
    const pulse=soft&&!reduced?.045*Math.sin(t*3.2+(left?0:1.7))+.035*m.amount*Math.sin(m.phase+(left?0:Math.PI)):0;
    const size=1+depth*.10,sx=size*(1+pulse),sy=size/(1+pulse);
    const dx=(anchor[0]-72)*(1-sx)*p.w/144,dy=(anchor[1]-72)*(1-sy)*p.h/144,c=Math.cos(p.rotation),s=Math.sin(p.rotation);
    return {...p,x:p.x+dx*c-dy*s,y:p.y+dx*s+dy*c,w:p.w*sx,h:p.h*sy};
  });
}
