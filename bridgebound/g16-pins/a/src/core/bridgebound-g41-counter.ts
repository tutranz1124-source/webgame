// G41: transient manual timing reward. A successful manual Brace grants one
// attack commitment within three seconds; automatic casts and misses grant none.
export class TimedCounter {
 private braceUntil=0;
 private readyUntil=0;
 private landedUntil=0;
 manualBrace(tick:number,activeUntil:number){
  this.braceUntil=Math.max(tick,activeUntil);
 }
 blocked(tick:number,mitigation:number){
  if(tick>=this.braceUntil||mitigation<=0)return false;
  this.braceUntil=0;
  this.readyUntil=tick+180;
  return true;
 }
 commit(tick:number){
  if(tick>=this.readyUntil)return false;
  this.readyUntil=0;
  return true;
 }
 landed(tick:number){this.landedUntil=tick+60;}
 reset(){this.braceUntil=this.readyUntil=this.landedUntil=0;}
 snapshot(tick:number){return {guarding:tick<this.braceUntil,ready:tick<this.readyUntil,until:this.readyUntil,landed:tick<this.landedUntil};}
}
export function timedCounterDamage(raw:number){return Math.min(25,Math.max(1,Math.floor(raw*.25)));}
