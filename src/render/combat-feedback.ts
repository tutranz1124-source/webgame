// Presentation-only observation: no combat or random-state writes.
type Point = {x:number;y:number};
type Seen = Point & {id:number;hp:number;elite?:unknown;charger?:unknown;shooter?:unknown};
type Snapshot = {elapsed:number;hp:number;position:Point;enemies:ReadonlyArray<Seen>;shots:ReadonlyArray<{id:number}>;progression?:{maxHp:number}};
type Impact = Point & {born:number;hurt:boolean};
export type DamageCue = Point & {id:number;born:number;amount:number;hurt:boolean;dead:boolean;kind:string};
export const CUE_LIFE=.65;
export function cueProgress(time:number,born:number):number {return Math.max(0,Math.min(1,(time-born)/CUE_LIFE));}
export function cueParticle(index:number,id:number,time:number,born:number){
  const u=cueProgress(time,born),a=index*Math.PI*2/6+id*.73,d=(14+index%3*4)*(1-Math.pow(1-u,3));
  return {x:Math.cos(a)*d,y:Math.sin(a)*d-u*12,r:Math.max(.5,(3+index%3)*(1-u)),alpha:1-u};
}
export class CombatFeedback {
  private previous = new Map<number,Seen>();
  private shotIds = new Set<number>();
  private hp = 100;
  private maxHp = 100;
  private lastTime = -1;
  private initialized = false;
  private recoilUntil = 0;
  private cueId = 0;
  private flashes = new Map<number,number>();
  impacts: Impact[] = [];
  cues: DamageCue[] = [];
  observe(s:Snapshot):void {
    if (s.elapsed < this.lastTime) this.reset();
    const max=s.progression?.maxHp??100;
    if (this.initialized) {
      const live = new Set(s.enemies.map(e=>e.id));
      for (const e of s.enemies) {
        const old=this.previous.get(e.id);
        if (old && e.hp<old.hp){this.add(e,s.elapsed,false);this.cue(e,s.elapsed,Math.min(old.hp,old.hp-e.hp),false,false);this.flashes.set(e.id,s.elapsed+.12);}
      }
      for (const [id,e] of this.previous) if (!live.has(id)){this.add(e,s.elapsed,false);this.cue(e,s.elapsed,e.hp,false,true);this.flashes.delete(id);}
      // A maximum-health tradeoff is not a combat hit.
      if (max===this.maxHp&&s.hp<this.hp){this.add(s.position,s.elapsed,true);this.cue({id:-1,hp:s.hp,...s.position},s.elapsed,this.hp-s.hp,true,false);}
      if (s.shots.some(shot=>!this.shotIds.has(shot.id))) this.recoilUntil=s.elapsed+.11;
    }
    this.previous=new Map(s.enemies.map(e=>[e.id,{id:e.id,x:e.x,y:e.y,hp:e.hp,elite:!!e.elite,charger:!!e.charger,shooter:!!e.shooter}]));
    this.shotIds=new Set(s.shots.map(shot=>shot.id));
    this.hp=s.hp;this.maxHp=max;this.lastTime=s.elapsed;this.initialized=true;
    this.impacts=this.impacts.filter(i=>s.elapsed-i.born<.26);
    this.cues=this.cues.filter(c=>s.elapsed-c.born<CUE_LIFE);
    for(const [id,end] of this.flashes)if(end<=s.elapsed||!this.previous.has(id))this.flashes.delete(id);
  }
  private cue(e:Seen,born:number,amount:number,hurt:boolean,dead:boolean):void {
    if(!Number.isFinite(amount)||amount<=0)return;
    if(this.cues.length>=32)this.cues.shift();
    this.cues.push({id:++this.cueId,x:e.x,y:e.y,born,amount,hurt,dead,kind:e.elite?'reject':e.charger?'biter':e.shooter?'intern':'enemy'});
  }
  private add(p:Point,born:number,hurt:boolean):void {
    if (this.impacts.length>=32) this.impacts.shift();
    this.impacts.push({x:p.x,y:p.y,born,hurt});
  }
  reset():void {this.previous.clear();this.shotIds.clear();this.flashes.clear();this.impacts=[];this.cues=[];this.hp=100;this.maxHp=100;this.lastTime=-1;this.recoilUntil=0;this.cueId=0;this.initialized=false;}
  recoil(time:number):number {return Math.max(0,Math.min(1,(this.recoilUntil-time)/.11));}
  flash(id:number,time:number):number {return Math.max(0,Math.min(1,((this.flashes.get(id)??0)-time)/.12));}
}
