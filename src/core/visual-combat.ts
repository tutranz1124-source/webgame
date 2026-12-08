import { Foundation, WORLD, RADIUS, type Vec } from './feasibility.ts';

export type Enemy = Vec & { id: number; hp: number };
export type Shot = Vec & { id: number; vx: number; vy: number; life: number };
export class VisualCombat extends Foundation {
  hp = 100;
  kills = 0;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  private nextId = 1;
  private spawnTimer = .5;
  private fireTimer = 0;
  private hurtTimer = 0;
  private spawnIndex = 0;
  get defeated(): boolean { return this.hp <= 0; }
  protected override onStep(dt: number): void {
    if (this.defeated) return;
    this.spawnTimer -= dt;
    this.fireTimer = Math.max(0, this.fireTimer - dt);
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
        this.shots.push({id:this.nextId++, ...this.position, vx:distance > 0 ? (target.x-this.position.x)/distance*300 : 0, vy:distance > 0 ? (target.y-this.position.y)/distance*300 : 0, life:1});
        this.fireTimer = .55;
      }
    }
    for (const s of this.shots) {
      s.x += s.vx*dt; s.y += s.vy*dt; s.life -= dt;
      if (s.life <= 0) continue;
      for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x-s.x,e.y-s.y) <= 15) {
          e.hp -= 10; s.life = 0;
          if (e.hp <= 0) this.kills++;
          break;
        }
      }
    }
    this.enemies = this.enemies.filter(e => e.hp > 0);
    this.shots = this.shots.filter(s => s.life > 0 && s.x>=0 && s.y>=0 && s.x<=WORLD && s.y<=WORLD);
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
