export type Vec = { x: number; y: number };
export const WORLD = 1800;
export const RADIUS = 12;
export const SPEED = 150;
export const STEP = 1 / 60;
export type BattlefieldId='arena'|'bridge';
export type BridgeSize='wide'|'compact'|'extended';
export type BattlefieldBounds=Readonly<{minX:number;maxX:number;minZ:number;maxZ:number}>;
const ARENA_BOUNDS:BattlefieldBounds=Object.freeze({minX:0,maxX:WORLD,minZ:0,maxZ:WORLD});
// Gameplay y is renderer z. Provisional dimensions, not a production stage.
const BRIDGE_BOUNDS:BattlefieldBounds=Object.freeze({minX:300,maxX:900,minZ:510,maxZ:690});
const COMPACT_BRIDGE_BOUNDS:BattlefieldBounds=Object.freeze({minX:420,maxX:780,minZ:530,maxZ:670});
const EXTENDED_BRIDGE_BOUNDS:BattlefieldBounds=Object.freeze({minX:370,maxX:830,minZ:530,maxZ:670});
export function battlefieldBounds(id:BattlefieldId='arena',size:BridgeSize='wide'):BattlefieldBounds{
  if(size!=='wide'&&size!=='compact'&&size!=='extended')throw new RangeError('Unknown bridge size');
  if(id==='arena')return ARENA_BOUNDS;
  if(id==='bridge')return size==='compact'?COMPACT_BRIDGE_BOUNDS:size==='extended'?EXTENDED_BRIDGE_BOUNDS:BRIDGE_BOUNDS;
  throw new RangeError('Unknown battlefield');
}
export function clampBattlefield(p:Readonly<Vec>,bounds:BattlefieldBounds,inset=0):Vec{
  return {x:Math.max(bounds.minX+inset,Math.min(bounds.maxX-inset,p.x)),y:Math.max(bounds.minZ+inset,Math.min(bounds.maxZ-inset,p.y))};
}
export function withinBattlefield(p:Readonly<Vec>,bounds:BattlefieldBounds,inset=0):boolean{
  return p.x>=bounds.minX+inset&&p.x<=bounds.maxX-inset&&p.y>=bounds.minZ+inset&&p.y<=bounds.maxZ-inset;
}
/** Ray exit distance for a point already inside rectangular bounds. */
export function battlefieldRay(p:Readonly<Vec>,dx:number,dy:number,bounds:BattlefieldBounds,limit:number,inset=0):number{
  return Math.max(0,Math.min(limit,dx>0?(bounds.maxX-inset-p.x)/dx:dx<0?(bounds.minX+inset-p.x)/dx:Infinity,dy>0?(bounds.maxZ-inset-p.y)/dy:dy<0?(bounds.minZ+inset-p.y)/dy:Infinity));
}
/** Eight deterministic end-gate positions. Any seeded permutation of 16 visits all eight. */
export function bridgeSpawnAnchor(anchor:number,size:BridgeSize='wide'):Vec{
  const b=battlefieldBounds('bridge',size),i=anchor%8;
  return {x:i%2===0?b.minX+28:b.maxX-28,y:(b.minZ+b.maxZ)/2+(size==='wide'?[-54,-18,18,54]:[-45,-15,15,45])[Math.floor(i/2)]};
}
export function bridgeSpawnDistance(size:BridgeSize='wide'):number{
  return size==='compact'?120:size==='extended'?140:160;
}
export function bridgeMachineSites(size:BridgeSize='wide'):readonly Readonly<Vec>[]{
  if(size==='extended')return [{x:810,y:600},{x:390,y:600},{x:785,y:550},{x:415,y:650}];
  return size==='compact'?[{x:760,y:600},{x:440,y:600},{x:735,y:550},{x:465,y:650}]:[{x:820,y:600},{x:380,y:600},{x:720,y:550},{x:480,y:650}];
}
export function normalize(v: Vec): Vec {
  const length = Math.hypot(v.x, v.y);
  if (!Number.isFinite(length)) return { x: 0, y: 0 };
  return length > 1 ? { x: v.x / length, y: v.y / length } : { ...v };
}
export class Foundation {
  position: Vec = { x: 600, y: 600 };
  private readonly fieldId:BattlefieldId;
  private readonly fieldBounds:BattlefieldBounds;
  private readonly fieldBridgeSize:BridgeSize;
  constructor(battlefield:BattlefieldId='arena',size:BridgeSize='wide'){this.fieldId=battlefield;this.fieldBounds=battlefieldBounds(battlefield,size);this.fieldBridgeSize=battlefield==='bridge'?size:'wide';}
  get bridgeSize():BridgeSize{return this.fieldBridgeSize;}
  get battlefield():BattlefieldId{return this.fieldId;}
  get battleBounds():BattlefieldBounds{return this.fieldBounds;}
  elapsed = 0;
  protected readonly previousStepPosition:Vec={...this.position};
  protected previousStepMaxDistance=0;
  private remainder = 0;
  private reasons = new Set<string>(['start']);
  get paused(): boolean { return this.reasons.size > 0; }
  protected pausedOnlyFor(reason:string):boolean {return this.reasons.size===1&&this.reasons.has(reason);}
  setPause(reason: string, active: boolean): void {
    if (active) this.reasons.add(reason); else this.reasons.delete(reason);
    this.remainder = 0;
  }
  protected get movementSpeed(): number { return SPEED; }
  protected onStep(_delta: number): void {}
  advance(delta: number, input: Vec): void {
    if (this.paused || !Number.isFinite(delta) || delta <= 0) return;
    this.remainder += Math.min(delta, 0.1);
    const v = normalize(input);
    while (this.remainder + 1e-9 >= STEP) {
      this.remainder -= STEP;
      this.elapsed += STEP;
      this.previousStepPosition.x=this.position.x;this.previousStepPosition.y=this.position.y;
      const speed=this.movementSpeed;this.previousStepMaxDistance=speed*STEP;
      const next=clampBattlefield({x:this.position.x+v.x*speed*STEP,y:this.position.y+v.y*speed*STEP},this.battleBounds,RADIUS);
      this.position.x=next.x;this.position.y=next.y;
      this.onStep(STEP);
      if (this.paused) break;
    }
  }
}
