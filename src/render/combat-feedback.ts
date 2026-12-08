// Presentation-only observation: no combat or random-state writes.
type Point = {x:number;y:number};
type Snapshot = {elapsed:number;hp:number;position:Point;enemies:ReadonlyArray<Point & {id:number;hp:number}>;shots:ReadonlyArray<{id:number}>};
type Impact = Point & {born:number;hurt:boolean};
export class CombatFeedback {
  private previous = new Map<number, Point & {hp:number}>();
  private shotIds = new Set<number>();
  private hp = 100;
  private lastTime = -1;
  private initialized = false;
  private recoilUntil = 0;
  impacts: Impact[] = [];
  observe(s:Snapshot):void {
    if (s.elapsed < this.lastTime) this.reset();
    if (this.initialized) {
      const live = new Set(s.enemies.map(e=>e.id));
      for (const e of s.enemies) {
        const old=this.previous.get(e.id);
        if (old && e.hp<old.hp) this.add(e,s.elapsed,false);
      }
      for (const [id,e] of this.previous) if (!live.has(id)) this.add(e,s.elapsed,false);
      if (s.hp<this.hp) this.add(s.position,s.elapsed,true);
      if (s.shots.some(shot=>!this.shotIds.has(shot.id))) this.recoilUntil=s.elapsed+.11;
    }
    this.previous=new Map(s.enemies.map(e=>[e.id,{x:e.x,y:e.y,hp:e.hp}]));
    this.shotIds=new Set(s.shots.map(shot=>shot.id));
    this.hp=s.hp; this.lastTime=s.elapsed; this.initialized=true;
    this.impacts=this.impacts.filter(i=>s.elapsed-i.born<.26);
  }
  private add(p:Point,born:number,hurt:boolean):void {
    if (this.impacts.length>=32) this.impacts.shift();
    this.impacts.push({x:p.x,y:p.y,born,hurt});
  }
  reset():void {this.previous.clear();this.shotIds.clear();this.impacts=[];this.hp=100;this.lastTime=-1;this.recoilUntil=0;this.initialized=false;}
  recoil(time:number):number {return Math.max(0,Math.min(1,(this.recoilUntil-time)/.11));}
}
