// Four open laboratory sectors. Props are decorative; combat geometry is unchanged.
export const labProps = [
  {key:'portal',x:600,y:423,w:156,h:156,angle:0,alpha:.92},
  {key:'panel',x:421,y:532,w:110,h:110,angle:0,alpha:.9},
  {key:'panel',x:779,y:668,w:110,h:110,angle:0,alpha:.9},
  {key:'drain',x:495,y:740,w:100,h:100,angle:0,alpha:.78},
  {key:'drain',x:704,y:535,w:94,h:94,angle:0,alpha:.78},
  {key:'panel',x:243,y:313,w:110,h:110,angle:0,alpha:.9},
  {key:'drain',x:920,y:392,w:116,h:116,angle:0,alpha:.78},
  {key:'panel',x:957,y:887,w:110,h:110,angle:0,alpha:.9},
  {key:'portal',x:600,y:1030,w:156,h:156,angle:0,alpha:.92},
  {key:'reactor',x:900,y:325,w:174,h:174,angle:0,alpha:1},
  {key:'incubator',x:330,y:800,w:174,h:174,angle:0,alpha:1},
  {key:'reactor',x:1450,y:430,w:174,h:174,angle:0,alpha:1},
  {key:'archive',x:1390,y:1400,w:174,h:174,angle:0,alpha:1},
  {key:'portal',x:1650,y:1400,w:156,h:156,angle:0,alpha:.92},
  {key:'tank',x:1240,y:330,w:135,h:150,angle:0,alpha:1},
  {key:'tank',x:1590,y:570,w:135,h:150,angle:0,alpha:1},
  {key:'incubator',x:350,y:1310,w:174,h:174,angle:0,alpha:1},
  {key:'tank',x:1030,y:1500,w:135,h:150,angle:0,alpha:1},
  {key:'panel',x:1220,y:700,w:125,h:125,angle:0,alpha:.9},
  {key:'panel',x:1510,y:1100,w:125,h:125,angle:0,alpha:.9},
  {key:'drain',x:1330,y:960,w:125,h:125,angle:0,alpha:.8},
  {key:'drain',x:530,y:1460,w:125,h:125,angle:0,alpha:.8},
  {key:'panel',x:785,y:1350,w:125,h:125,angle:0,alpha:.9},
  ...Array.from({length:8},(_,i)=>112.5+225*i).flatMap(n=>[
    {key:'wall',x:n,y:23,w:225,h:46,angle:0,alpha:1},
    {key:'wall',x:n,y:1777,w:225,h:46,angle:Math.PI,alpha:1},
    {key:'wall',x:23,y:n,w:225,h:46,angle:-Math.PI/2,alpha:1},
    {key:'wall',x:1777,y:n,w:225,h:46,angle:Math.PI/2,alpha:1},
  ]),
  ...[140,390,1410,1660].flatMap(x=>[100,1700].map(y=>({key:'tank',x,y,w:112,h:126,angle:0,alpha:1}))),
] as const;
export function propPulse(key:string, time:number):number {
  return key==='portal' ? 1+Math.sin(time*2.2)*.025 : 1;
}
export function playerFrame(time:number,moving:boolean,reduced:boolean):string {
  if(reduced)return 'nib';
  if(time%4.8>4.62)return 'blink';
  if(!moving)return 'nib';
  return ['nib','strideA','nib','strideB'][Math.floor(time*12)%4];
}
export function actorPose(time:number,id:number,phase:string,reduced:boolean) {
  if(reduced)return {sx:1,sy:1,lift:0,tilt:0};
  const t=time*8+id*1.73,w=Math.sin(t);
  if(phase==='windup')return {sx:1.15+w*.025,sy:.84,lift:0,tilt:w*.025};
  if(phase==='charge')return {sx:1.22,sy:.76,lift:5,tilt:0};
  if(phase==='recovery')return {sx:1.08,sy:.92,lift:0,tilt:0};
  return {sx:1+w*.055,sy:1-w*.07,lift:Math.abs(w)*4,tilt:w*.045};
}

// Presentation helpers: all animation clocks use active simulation time.
export function enemyFrame(kind:string,phase:string,time:number,id:number,reduced:boolean):string {
  if(phase==='windup'||phase==='charge')return kind==='enemy'?kind:kind+'Tell';
  return !reduced&&kind==='enemy'&&Math.floor(time*10+id)%2===1?'enemyStep':kind;
}
export function healthRatio(hp:number,maxHp:number):number {
  return Number.isFinite(hp)&&Number.isFinite(maxHp)&&maxHp>0?Math.max(0,Math.min(1,hp/maxHp)):0;
}
export function armSwing(time:number,born:number,angle:number,reduced:boolean):number {
  const u=Math.max(0,Math.min(1,(time-born)/.18));
  return reduced?angle:angle+(2*u*u*(3-2*u)-1)*Math.PI/3;
}
export function bubblePose(time:number,id:number,reduced:boolean):number {
  return reduced?1:1+Math.sin(time*11+id*1.9)*.085;
}
