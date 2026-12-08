// Decorative floor and boundary art; all actors render above props.
export const labProps = [
  {key:'portal',x:600,y:423,w:156,h:156,angle:0,alpha:.82},
  {key:'panel',x:421,y:532,w:110,h:110,angle:0,alpha:.82},
  {key:'panel',x:779,y:668,w:110,h:110,angle:0,alpha:.82},
  {key:'drain',x:495,y:740,w:100,h:100,angle:0,alpha:.72},
  {key:'drain',x:704,y:535,w:94,h:94,angle:0,alpha:.72},
  {key:'panel',x:243,y:313,w:110,h:110,angle:0,alpha:.82},
  {key:'drain',x:920,y:392,w:116,h:116,angle:0,alpha:.72},
  {key:'panel',x:957,y:887,w:110,h:110,angle:0,alpha:.82},
  {key:'portal',x:600,y:1030,w:156,h:156,angle:0,alpha:.82},
  ...[120,360,600,840,1080].flatMap(n=>[
    {key:'wall',x:n,y:23,w:240,h:46,angle:0,alpha:1},
    {key:'wall',x:n,y:1177,w:240,h:46,angle:Math.PI,alpha:1},
    {key:'wall',x:23,y:n,w:240,h:46,angle:-Math.PI/2,alpha:1},
    {key:'wall',x:1177,y:n,w:240,h:46,angle:Math.PI/2,alpha:1},
  ]),
  ...[70,240,960,1130].flatMap(x=>[100,1100].map(y=>({key:'tank',x,y,w:95,h:107,angle:0,alpha:1}))),
] as const;
export function propPulse(key:string, time:number):number {
  return key==='portal' ? 1+Math.sin(time*2.2)*.025 : 1;
}
