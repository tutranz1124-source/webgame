// G03.B16 — body-local ellipsoid clearance for the hand-attached gland.
export function ellipsoidFloorLift(center,scale,body,floor=0){
 const [sx,sy,sz]=body.scale;
 const cx=Math.cos(body.pitch),cz=Math.cos(body.roll);
 const ax=cx*Math.sin(body.roll)*sx,ay=cx*cz*sy,az=-Math.sin(body.pitch)*sz;
 const bottom=body.y+ax*center[0]+ay*center[1]+az*center[2]-Math.hypot(ax*scale[0],ay*scale[1],az*scale[2]);
 return {bottom,lift:bottom<floor&&ay>1e-6?(floor-bottom)/ay:0};
}

export function clearAttachedGland(arms,attack,body){
 if(attack.gland.attachment!=='dominant-hand'||!attack.gland.visible)return arms;
 const a=arms[1],center=[a.end[0],a.end[1]+a.handRadius*.85,a.end[2]];
 const {lift}=ellipsoidFloorLift(center,attack.gland.scale,body);
 if(lift<=0)return arms;
 return [arms[0],{...a,middle:[a.middle[0],a.middle[1]+lift*.5,a.middle[2]],end:[a.end[0],a.end[1]+lift,a.end[2]]}];
}
