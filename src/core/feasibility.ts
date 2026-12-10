export type Vec = { x: number; y: number };
export const WORLD = 1800;
export const RADIUS = 12;
export const SPEED = 150;
export const STEP = 1 / 60;
export function normalize(v: Vec): Vec {
  const length = Math.hypot(v.x, v.y);
  if (!Number.isFinite(length)) return { x: 0, y: 0 };
  return length > 1 ? { x: v.x / length, y: v.y / length } : { ...v };
}
export class Foundation {
  position: Vec = { x: 600, y: 600 };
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
      this.position.x = Math.max(RADIUS, Math.min(WORLD - RADIUS, this.position.x + v.x * speed * STEP));
      this.position.y = Math.max(RADIUS, Math.min(WORLD - RADIUS, this.position.y + v.y * speed * STEP));
      this.onStep(STEP);
      if (this.paused) break;
    }
  }
}
