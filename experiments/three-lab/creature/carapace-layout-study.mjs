// Explicit art-only, fixed layouts. +Z forward; radians in torso direction space.
// No runtime collision search, no per-frame shifting, no change to organ sockets.
export const CARAPACE_LAYOUTS=Object.freeze(['baseline','lower-keel','left-keel','split-keel','low-split']);
const spec=Object.freeze({
 'lower-keel':Object.freeze({low:-.82,high:.18,width:.82,center:0}),
 'left-keel':Object.freeze({low:-.69,high:.35,width:.65,center:-.28}),
 'split-keel':Object.freeze({low:-.70,high:.32,width:.57,center:0,split:.31}),
 'low-split':Object.freeze({low:-.86,high:.13,width:.58,center:0,split:.32})
});
export function carapaceStudyDirection(rank,plate,count,u,v,baseline,layout='baseline'){
 if(!CARAPACE_LAYOUTS.includes(layout))throw RangeError('Unknown shell study layout');
 if(layout==='baseline')return baseline;
 if(!Number.isInteger(rank)||rank<1||rank>5||!Number.isInteger(count)||count<2||count>4||!Number.isInteger(plate)||plate<0||plate>=count||![u,v].every(x=>Number.isFinite(x)&&x>=0&&x<=1))throw RangeError('Invalid layout input');
 const s=spec[layout],t=(rank-1)/4;
 // Split variants alternate side by plate, avoiding overlap between stacked rows.
 // Every plate remains a complete continuous patch; no removed indices.
 const lat=s.low+(plate+.07+.86*v)*(s.high-s.low)/count;
 const center=s.center+(s.split??0)*(plate%2===0?-1:1);
 const a=center+(2*u-1)*(.49+.15*t)*s.width*(.82+.18*Math.sin(Math.PI*v)),c=Math.cos(lat);
 return [Math.sin(a)*c,Math.sin(lat),-Math.cos(a)*c];
}
