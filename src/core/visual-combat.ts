import { Foundation, WORLD, RADIUS, SPEED, type Vec } from './feasibility.ts';

import { Progression, BUBBLE_RULES, WIRING_RULES, type UpgradeId } from './progression.ts';

export type Pickup = Vec & {id:number;value:number};
export type Enemy = Vec & { id: number; hp: number };
export type Shot = Vec & { id: number; vx: number; vy: number; life: number; damage:number };
export type Bubble = Shot & {radius:number};
export type Burst = Vec & {id:number;radius:number;born:number};
export type Arc = {points:Vec[];born:number};
export type Sweep = Vec & {angle:number;born:number};
export class VisualCombat extends Foundation {
  hp = 100;
  readonly progression = new Progression();
  pickups: Pickup[] = [];
  protected override get movementSpeed():number {return SPEED*this.progression.moveFactor;}
  choose(offerId:number,choice:UpgradeId):boolean {
    if(this.defeated)return false;
    const oldMax=this.progression.maxHp;
    if(!this.progression.accept(offerId,choice))return false;
    if(choice==='health')this.hp=Math.min(this.progression.maxHp,Math.max(1,Math.round(this.hp/oldMax*this.progression.maxHp)));
    if(choice==='recover')this.hp=Math.min(this.progression.maxHp,this.hp+15);
    this.setPause('upgrade',!!this.progression.offer);return true;
  }
  kills = 0;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  bubbles: Bubble[] = [];
  bursts: Burst[] = [];
  private bubbleTimer = 0;
  private wiringTimer = 0;
  arc: Arc | null = null;
  private nextId = 1;
  private spawnTimer = .5;
  private fireTimer = 0;
  private slapTimer = 0;
  sweep: Sweep | null = null;
  private hurtTimer = 0;
  private spawnIndex = 0;
  get defeated(): boolean { return this.hp <= 0; }
  protected override onStep(dt: number): void {
    if (this.defeated) return;
    this.spawnTimer -= dt;
    this.fireTimer = Math.max(0, this.fireTimer - dt*this.progression.attackFactor);
    this.slapTimer = Math.max(0, this.slapTimer - dt*this.progression.attackFactor);
    if(this.sweep && this.elapsed-this.sweep.born>=.18)this.sweep=null;
    this.bubbleTimer = Math.max(0,this.bubbleTimer-dt*this.progression.attackFactor);
    this.wiringTimer=Math.max(0,this.wiringTimer-dt*this.progression.attackFactor);
    if(this.arc&&this.elapsed-this.arc.born>=WIRING_RULES.visualLife)this.arc=null;
    this.bursts=this.bursts.filter(b=>this.elapsed-b.born<.24);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 1.1;
      if (this.enemies.length < 36) this.spawn();
    }
    for (const e of this.enemies) {
      const dx = this.position.x - e.x, dy = this.position.y - e.y, d = Math.hypot(dx, dy);
      if (d > 20) {
        const step = Math.min(d - 20, 55 * dt);
        e.x += dx / d * step; e.y += dy / d * step;
      }
      if (d <= 23 && this.hurtTimer === 0) {
        this.hp = Math.max(0, this.hp - 8);
        this.hurtTimer = .75;
        if (this.defeated) { this.setPause('defeat', true); return; }
      }
    }
    if (this.fireTimer === 0 && this.shots.length < 24) {
      let target: Enemy | undefined, distance = 240;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - this.position.x, e.y - this.position.y);
        if (d < distance) { target = e; distance = d; }
      }
      if (target) {
        this.shots.push({id:this.nextId++, ...this.position, vx:distance > 0 ? (target.x-this.position.x)/distance*300 : 0, vy:distance > 0 ? (target.y-this.position.y)/distance*300 : 0, life:1,damage:this.progression.damage});
        this.fireTimer = .55;
      }
    }
    if(this.progression.slappy>0&&this.slapTimer===0){
      let target:Enemy|undefined,nearest=78;
      for(const e of this.enemies){const d=Math.hypot(e.x-this.position.x,e.y-this.position.y);if(e.hp>0&&d<=nearest&&(!target||d<nearest)){target=e;nearest=d;}}
      if(target){
        const angle=Math.atan2(target.y-this.position.y,target.x-this.position.x);
        const direction={x:Math.cos(angle),y:Math.sin(angle)};
        this.sweep={...this.position,angle,born:this.elapsed};this.slapTimer=1.2;
        for(const e of this.enemies){
          const dx=e.x-this.position.x,dy=e.y-this.position.y,d=Math.hypot(dx,dy);
          if(d<=78&&(d===0||dx*direction.x+dy*direction.y>=d*.5-1e-9))this.hit(e,this.progression.slapDamage);
        }
      }
    }
    for (const s of this.shots) {
      s.x += s.vx*dt; s.y += s.vy*dt; s.life -= dt;
      if (s.life <= 0) continue;
      for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x-s.x,e.y-s.y) <= 15) {
          this.hit(e,s.damage); s.life = 0;
          break;
        }
      }
    }
    this.updateBubbles(dt);
    this.updateWiring();
    this.enemies = this.enemies.filter(e => e.hp > 0);
    this.shots = this.shots.filter(s => s.life > 0 && s.x>=0 && s.y>=0 && s.x<=WORLD && s.y<=WORLD);
    this.collectXp(dt);
  }
  private updateBubbles(dt:number):void {
    const rules=BUBBLE_RULES;
    if(this.progression.bubble>0&&this.bubbleTimer===0&&this.bubbles.length<rules.cap){
      let target:Enemy|undefined,nearest:number=rules.range;
      for(const e of this.enemies){const d=Math.hypot(e.x-this.position.x,e.y-this.position.y);if(e.hp>0&&d<=nearest&&(!target||d<nearest)){target=e;nearest=d;}}
      if(target){
        const angle=Math.atan2(target.y-this.position.y,target.x-this.position.x);
        this.bubbles.push({id:this.nextId++,...this.position,vx:Math.cos(angle)*rules.speed,vy:Math.sin(angle)*rules.speed,life:rules.life,damage:this.progression.bubbleDamage,radius:rules.radius});
        this.bubbleTimer=rules.interval;
      }
    }
    this.bubbles=this.bubbles.filter(b=>{
      const x=b.x+b.vx*dt,y=b.y+b.vy*dt;
      b.x=Math.max(0,Math.min(WORLD,x));b.y=Math.max(0,Math.min(WORLD,y));b.life-=dt;
      const contact=this.enemies.some(e=>e.hp>0&&Math.hypot(e.x-b.x,e.y-b.y)<=rules.contact);
      if(b.life>0&&!contact&&x===b.x&&y===b.y)return true;
      for(const e of this.enemies)if(e.hp>0&&Math.hypot(e.x-b.x,e.y-b.y)<=b.radius)this.hit(e,b.damage);
      if(this.bursts.length>=24)this.bursts.shift();
      this.bursts.push({id:b.id,x:b.x,y:b.y,radius:b.radius,born:this.elapsed});
      return false;
    });
  }
  private updateWiring():void {
    if(this.progression.wiring===0||this.wiringTimer>0)return;
    const visited=new Set<number>(),points:Vec[]=[{...this.position}];
    const limit=this.progression.wiringTargets,damage=this.progression.wiringDamage;
    for(let i=0;i<limit;i++){
      const from=points[points.length-1],range=i===0?WIRING_RULES.range:WIRING_RULES.hop;
      let target:Enemy|undefined,best:number=range;
      for(const e of this.enemies){
        if(e.hp<=0||visited.has(e.id))continue;
        const d=Math.hypot(e.x-from.x,e.y-from.y);
        if(d<=best&&(!target||d<best||e.id<target.id)){target=e;best=d;}
      }
      if(!target)break;
      visited.add(target.id);points.push({x:target.x,y:target.y});this.hit(target,damage);
    }
    if(visited.size){this.wiringTimer=WIRING_RULES.interval;this.arc={points,born:this.elapsed};}
  }
  private hit(e:Enemy,damage:number):void {
    if(e.hp<=0)return;
    e.hp-=damage;if(e.hp<=0){this.kills++;this.dropXp(e);}
  }
  private dropXp(p:Vec):void {
    if(this.pickups.length<96){this.pickups.push({id:this.nextId++,x:p.x,y:p.y,value:1});return;}
    // At capacity, preserve the XP in the closest existing pickup.
    let nearest=this.pickups[0],distance=Infinity;
    for(const item of this.pickups){const d=Math.hypot(p.x-item.x,p.y-item.y);if(d<distance){nearest=item;distance=d;}}
    nearest.value++;
  }
  private collectXp(dt:number):void {
    let gained=0;
    this.pickups=this.pickups.filter(p=>{
      const dx=this.position.x-p.x,dy=this.position.y-p.y,d=Math.hypot(dx,dy);
      if(d<=32){gained+=p.value;return false;}
      if(d<=100){const step=Math.min(d,260*dt);p.x+=dx/d*step;p.y+=dy/d*step;}
      if(Math.hypot(this.position.x-p.x,this.position.y-p.y)<=32){gained+=p.value;return false;}
      return true;
    });
    if(gained){this.progression.addXp(gained);if(this.progression.offer)this.setPause('upgrade',true);}
  }
  private spawn(): void {
    // Bounded deterministic anchor search; no spawn within 230 units of player.
    for (let i=0;i<16;i++) {
      const a = (this.spawnIndex++ % 16) * Math.PI/8;
      const x = Math.max(RADIUS,Math.min(WORLD-RADIUS,this.position.x+Math.cos(a)*320));
      const y = Math.max(RADIUS,Math.min(WORLD-RADIUS,this.position.y+Math.sin(a)*320));
      if (Math.hypot(x-this.position.x,y-this.position.y)<230) continue;
      this.enemies.push({id:this.nextId++, x,y,hp:20});
      return;
    }
  }
}
