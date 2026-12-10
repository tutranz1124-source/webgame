export function handFloorClearance(arm,body,floor=0){
 // Matches Three.js Euler XYZ, y=0, and body-local nonuniform scale.
 // Assumes the upright root has positive uniform scale and floor is root-local.
 const [sx,sy,sz]=body.scale;
 const cx=Math.cos(body.pitch),sinX=Math.sin(body.pitch),cz=Math.cos(body.roll),sinZ=Math.sin(body.roll);
 const ax=cx*sinZ*sx,ay=cx*cz*sy,az=-sinX*sz;
 const radius=arm.handRadius*Math.hypot(ax,ay,az);
 const bottom=body.y+ax*arm.end[0]+ay*arm.end[1]+az*arm.end[2]-radius;
 if(bottom>=floor||ay<=1e-6)return {arm,lift:0,bottom};
 const lift=(floor-bottom)/ay;
 return {arm:{...arm,middle:[arm.middle[0],arm.middle[1]+lift*.5,arm.middle[2]],end:[arm.end[0],arm.end[1]+lift,arm.end[2]]},lift,bottom:floor};
}
