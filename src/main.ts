import Phaser from 'phaser';
import { normalize, WORLD, type Vec } from './core/feasibility';
import { VisualCombat } from './core/visual-combat';
import { labProps } from './render/lab-layout';
import './style.css';

const arena = document.querySelector<HTMLElement>('#arena')!;
const button = document.querySelector<HTMLButtonElement>('#pause')!;
const status = document.querySelector<HTMLElement>('#status')!;
const clock = document.querySelector<HTMLOutputElement>('#clock')!;
const joystick = document.querySelector<HTMLElement>('#joystick')!;
const knob = joystick.querySelector<HTMLElement>('span')!;
const sim = new VisualCombat();
const hp = document.querySelector<HTMLOutputElement>('#hp')!;
const kills = document.querySelector<HTMLOutputElement>('#kills')!;
const keys = new Set<string>();
const movementKeys = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
let pointer: number | null = null;
let origin: Vec = { x: 0, y: 0 };
let touch: Vec = { x: 0, y: 0 };
let ready = false;
let started = false;

function clearInput(): void {
  keys.clear();
  const old = pointer;
  pointer = null;
  if (old !== null && arena.hasPointerCapture(old)) arena.releasePointerCapture(old);
  touch = { x: 0, y: 0 };
  joystick.hidden = true;
}
function updateStatus(): void {
  button.disabled = !ready || document.hidden || !document.hasFocus();
  button.textContent = sim.defeated ? 'Retry' : !started ? 'Start' : sim.paused ? 'Resume' : 'Pause';
  status.textContent = sim.defeated ? 'Experiment failed — retry?' : !ready ? 'Loading renderer…' : sim.paused ? 'Paused — input released' : 'The Oops Lab · Spit Gland auto-attacks';
}
function interrupt(): void {
  sim.setPause('user', true);
  sim.setPause('focus', document.hidden || !document.hasFocus());
  clearInput();
  updateStatus();
}
button.addEventListener('click', () => {
  if (!ready || document.hidden || !document.hasFocus()) return;
  if (sim.defeated) { location.reload(); return; }
  clearInput();
  if (sim.paused) {
    started = true;
    sim.setPause('focus', false);
    sim.setPause('start', false);
    sim.setPause('user', false);
  } else sim.setPause('user', true);
  updateStatus();
});
window.addEventListener('blur', interrupt);
window.addEventListener('focus', () => {
  sim.setPause('focus', document.hidden || !document.hasFocus());
  updateStatus();
});
document.addEventListener('visibilitychange', interrupt);
window.addEventListener('resize', clearInput);
window.addEventListener('keydown', (event) => {
  if (event.code === 'Escape' && !event.repeat && ready && !sim.paused) {
    sim.setPause('user', true); clearInput(); updateStatus(); return;
  }
  if (!movementKeys.has(event.code) || sim.paused || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  if (!event.repeat) keys.add(event.code);
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
arena.addEventListener('pointerdown', (event) => {
  if (sim.paused || pointer !== null || event.button !== 0) return;
  pointer = event.pointerId;
  origin = { x: event.clientX, y: event.clientY };
  arena.setPointerCapture(pointer);
  joystick.style.left = origin.x + 'px';
  joystick.style.top = origin.y + 'px';
  knob.style.transform = 'translate(0px, 0px)';
  joystick.hidden = false;
});
arena.addEventListener('pointermove', (event) => {
  if (event.pointerId !== pointer || sim.paused) return;
  const dx = event.clientX - origin.x, dy = event.clientY - origin.y;
  touch = normalize({ x: dx / 48, y: dy / 48 });
  if (Math.hypot(dx, dy) < 5) touch = { x: 0, y: 0 };
  knob.style.transform = 'translate(' + touch.x * 38 + 'px,' + touch.y * 38 + 'px)';
});
for (const event of ['pointerup','pointercancel','lostpointercapture'] as const) {
  arena.addEventListener(event, (e: PointerEvent) => {
    if (e.pointerId === pointer) clearInput();
  });
}
function inputVector(): Vec {
  const held = (...codes: string[]) => codes.some(code => keys.has(code)) ? 1 : 0;
  return pointer !== null ? touch : { x: held('KeyD','ArrowRight') - held('KeyA','ArrowLeft'), y: held('KeyS','ArrowDown') - held('KeyW','ArrowUp') };
}

class TestChamber extends Phaser.Scene {
  private marker!: Phaser.GameObjects.Image;
  private enemySprites = new Map<number, Phaser.GameObjects.Image>();
  private shotSprites = new Map<number, Phaser.GameObjects.Image>();
  preload(): void {
    this.load.svg('nib', new URL('../assets/characters/nib.svg', import.meta.url).href);
    this.load.svg('subject', new URL('../assets/enemies/subject-404.svg', import.meta.url).href);
    this.load.svg('floor', new URL('../assets/environments/lab-floor.svg', import.meta.url).href);
    this.load.svg('tank', new URL('../assets/environments/containment-tank.svg', import.meta.url).href);
    this.load.svg('portal', new URL('../assets/environments/portal.svg', import.meta.url).href);
    this.load.svg('panel', new URL('../assets/environments/floor-console.svg', import.meta.url).href);
    this.load.svg('goo', new URL('../assets/effects/spit.svg', import.meta.url).href);
  }
  create(): void {
    this.add.tileSprite(0,0,WORLD,WORLD,'floor').setOrigin(0);
    // Decorative edge tanks; no hidden collision footprint.
    for (const x of [70,240,960,1130]) for (const y of [48,1152])
      this.add.image(x,y,'tank').setDisplaySize(95,107).setDepth(1);
    for (const p of labProps) this.add.image(p.x,p.y,p.key).setDisplaySize(p.size,p.size).setDepth(1).setAlpha(.82);
    this.marker = this.add.image(sim.position.x,sim.position.y,'nib').setDisplaySize(70,70).setDepth(3);
    this.cameras.main.setBounds(0, 0, WORLD, WORLD);
    const frame = () => {
      const width = this.scale.width, height = this.scale.height;
      this.cameras.main.setZoom(Math.max(.1, Math.min(width, height) / 420));
      this.cameras.main.centerOn(sim.position.x, sim.position.y);
    };
    frame();
    this.scale.on(Phaser.Scale.Events.RESIZE, frame);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, frame));
    ready = true;
    updateStatus();
  }
  update(_time: number, delta: number): void {
    sim.advance(delta / 1000, inputVector());
    this.marker.setPosition(sim.position.x, sim.position.y-12);
    const moving = Math.hypot(inputVector().x,inputVector().y)>.05 && !sim.paused;
    const wobble = Math.sin(sim.elapsed*(moving?13:4))*.045;
    this.marker.setDisplaySize(70*(1+wobble),70*(1-wobble));
    const living = new Set(sim.enemies.map(e=>e.id));
    for (const [id,sprite] of this.enemySprites) if (!living.has(id)) { sprite.destroy(); this.enemySprites.delete(id); }
    for (const e of sim.enemies) {
      let sprite=this.enemySprites.get(e.id);
      if (!sprite) { sprite=this.add.image(e.x,e.y,'subject').setDepth(2); this.enemySprites.set(e.id,sprite); }
      const bounce=Math.sin(sim.elapsed*9+e.id)*.06;
      sprite.setPosition(e.x,e.y-7).setDisplaySize(43*(1+bounce),43*(1-bounce));
    }
    const flying=new Set(sim.shots.map(s=>s.id));
    for (const [id,sprite] of this.shotSprites) if (!flying.has(id)) {sprite.destroy();this.shotSprites.delete(id);}
    for (const s of sim.shots) {
      let sprite=this.shotSprites.get(s.id);
      if (!sprite) {sprite=this.add.image(s.x,s.y,'goo').setDisplaySize(18,10).setDepth(4);this.shotSprites.set(s.id,sprite);}
      sprite.setPosition(s.x,s.y).setRotation(Math.atan2(s.vy,s.vx));
    }
    const health = String(sim.hp)+' HP', score = String(sim.kills)+' kills';
    if (hp.value !== health) hp.value=health;
    if (kills.value !== score) kills.value=score;
    hp.style.setProperty('--hp', sim.hp+'%');
    if (sim.defeated && button.textContent!=='Retry') {clearInput();updateStatus();}
    this.cameras.main.centerOn(sim.position.x, sim.position.y);
    const value = sim.elapsed.toFixed(1) + ' s';
    if (clock.value !== value) clock.value = value;
  }
}

try {
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: arena,
    backgroundColor: '#35463d',
    scale: { mode: Phaser.Scale.RESIZE, width: arena.clientWidth || 360, height: arena.clientHeight || 420 },
    input: { keyboard: false, mouse: false, touch: false },
    scene: TestChamber,
    banner: false,
  });
} catch (error) {
  console.error(error);
  status.textContent = 'Renderer could not start. Reload or try a supported browser.';
}
