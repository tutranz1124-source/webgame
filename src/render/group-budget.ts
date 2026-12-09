// Conservative full-canvas sprite bounds: no cropping of animated or mirrored anatomy.
export type GroupPart={x:number;y:number;w:number;h:number;rotation:number};
export function compactRig(parts:ReadonlyArray<GroupPart>):boolean {
  return parts.every(p=>{
    const c=Math.abs(Math.cos(p.rotation)),s=Math.abs(Math.sin(p.rotation));
    const rx=(p.w*c+p.h*s)/2,ry=(p.w*s+p.h*c)/2;
    return Number.isFinite(rx)&&Number.isFinite(ry)&&Math.abs(p.x)+rx<=108&&p.y-12-ry>=-124&&p.y-12+ry<=92;
  });
}
