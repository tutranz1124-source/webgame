// Optional boss drill patterns. A tell locks one immutable footprint until resolution.
export function chooseBossPattern(tier,attack,origin,target,baseRadius=84,baseDamage=24){
 const dx=target.x-origin.x,dy=target.y-origin.y,d=Math.hypot(dx,dy);
 if(tier>=2&&attack%2===0&&Number.isFinite(d)&&d>1e-8)return Object.freeze({kind:'lane',dx:dx/d,dy:dy/d,length:150,radius:25,damage:20});
 if(tier===3&&attack%2===1)return Object.freeze({kind:'circle',radius:104,damage:24});
 return Object.freeze({kind:'circle',radius:baseRadius,damage:baseDamage});
}
export function bossPatternHits(pattern,origin,target){
 if(![origin.x,origin.y,target.x,target.y].every(Number.isFinite))return false;
 if(pattern.kind==='circle')return Math.hypot(target.x-origin.x,target.y-origin.y)<=pattern.radius;
 const x=target.x-origin.x,y=target.y-origin.y;
 const along=Math.max(0,Math.min(pattern.length,x*pattern.dx+y*pattern.dy));
 return Math.hypot(x-along*pattern.dx,y-along*pattern.dy)<=pattern.radius;
}
export function bossPatternWarning(pattern,progress){
 return pattern.kind==='lane'?{kind:'lane',length:pattern.length,radius:pattern.radius,heading:Math.atan2(pattern.dx,pattern.dy),progress}:{kind:'circle',radius:pattern.radius,progress};
}
