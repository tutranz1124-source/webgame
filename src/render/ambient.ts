// Decorative animation only. All clocks use active simulation time.
export type AmbientProp={key:string;x:number;y:number;w:number;h:number};
export type AmbientSprite={key:string;x:number;y:number;w:number;h:number;angle:number;alpha:number};
export function ambientSprites(p:AmbientProp,t:number,reduced:boolean):AmbientSprite[]{
  const q=reduced?0:t+p.x*.003, wave=Math.sin(q*2), out:AmbientSprite[]=[];
  const add=(key:string,x:number,y:number,w:number,h:number,angle=0,alpha=1)=>out.push({key,x:p.x+x*p.w,y:p.y+y*p.h,w:w*p.w,h:h*p.h,angle,alpha});
  if(p.key==='reactor'){
    add('rotor',0,-.045,.43,.43,reduced?0:q*1.7);
    add('lamp',.28,.21,.10,.10,0,reduced?.65:.58+wave*.17);
    add('steam',-.29,-.39-q%1*.16,.28,.23,0,reduced?0:.25*Math.sin(q%1*Math.PI));
  }else if(p.key==='incubator'){
    add('specimen',Math.sin(q*1.6)*.035,-.025+wave*.035,.48,.43,Math.sin(q)*.09);
    add('glass',0,-.045,.66,.62,0,.8);
    add('lamp',.30,.31,.09,.08,0,.6);
  }else if(p.key==='archive'){
    add('scanner',Math.sin(q*1.2)*.24,-.055,.16,.47,0,.72);
    add('lamp',-.31,.28,.10,.10,0,reduced?.65:.58+wave*.17);
  }
  return out;
}
export function ambientGlow(p:AmbientProp):AmbientSprite|null {
  return ['reactor','incubator','archive'].includes(p.key)?{key:'lamp',x:p.x,y:p.y+12,w:p.w*1.65,h:p.h*1.45,angle:0,alpha:.24}:null;
}
export function conduitLights(t:number,reduced:boolean):AmbientSprite[]{
  if(reduced)return [];
  const routes=[[[779,668],[1100,668],[1100,430],[1450,430]],[[600,1030],[600,1180],[350,1180],[350,1310]],[[785,1350],[1030,1350],[1030,1500],[1390,1500],[1390,1400]]];
  const out:AmbientSprite[]=[];
  for(const route of routes)for(let i=1;i<route.length;i++){
    const [x,y]=route[i-1],[nx,ny]=route[i],d=Math.hypot(nx-x,ny-y);
    for(let v=(t*36)%70;v<d;v+=70)out.push({key:'lamp',x:x+(nx-x)*v/d,y:y+(ny-y)*v/d,w:13,h:13,angle:0,alpha:.48});
  }
  return out;
}
