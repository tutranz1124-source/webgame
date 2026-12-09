type Point=Readonly<{x:number;y:number}>;
export type BossPattern=Readonly<{kind:'circle';radius:number;damage:number}|{kind:'lane';dx:number;dy:number;length:number;radius:number;damage:number}>;
export function chooseBossPattern(tier:number,attack:number,origin:Point,target:Point,baseRadius?:number,baseDamage?:number):BossPattern;
export function bossPatternHits(pattern:BossPattern,origin:Point,target:Point):boolean;
export function bossPatternWarning(pattern:BossPattern,progress:number):Readonly<{kind:'circle'|'lane';radius:number;length?:number;heading?:number;progress:number}>;
