import Phaser from 'phaser';
import { Foundation, normalize, WORLD, RADIUS, type Vec } from './core/feasibility';
import './style.css';

const arena = document.querySelector<HTMLElement>('#arena')!;
const button = document.querySelector<HTMLButtonElement>('#pause')!;
const status = document.querySelector<HTMLElement>('#status')!;
const clock = document.querySelector<HTMLOutputElement>('#clock')!;
const joystick = document.querySelector<HTMLElement>('#joystick')!;
const knob = joystick.querySelector<HTMLElement>('span')!;
const sim = new Foundation();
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
  button.textContent = !started ? 'Start' : sim.paused ? 'Resume' : 'Pause';
  status.textContent = !ready ? 'Loading renderer…' : sim.paused ? 'Paused — input released' : 'Movement test · no combat yet';
}
function interrupt(): void {
  sim.setPause('user', true);
  sim.setPause('focus', document.hidden || !document.hasFocus());
  clearInput();
  updateStatus();
}
button.addEventListener('click', () => {
  if (!ready || document.hidden || !document.hasFocus()) return;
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
  private marker!: Phaser.GameObjects.Arc;
  create(): void {
    const floor = this.add.graphics();
    floor.fillStyle(0x3f5146).fillRect(0, 0, WORLD, WORLD);
    floor.lineStyle(1, 0x25382e, .65);
    for (let x = 0; x <= WORLD; x += 40) floor.lineBetween(x, 0, x, WORLD);
    for (let y = 0; y <= WORLD; y += 40) floor.lineBetween(0, y, WORLD, y);
    floor.lineStyle(5, 0x8c668e).strokeRect(2, 2, WORLD - 4, WORLD - 4);
    // Deliberate collision marker. Not a character sprite or art target.
    this.marker = this.add.circle(sim.position.x, sim.position.y, RADIUS, 0xf27d63).setStrokeStyle(2, 0xf6e8cc);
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
    this.marker.setPosition(sim.position.x, sim.position.y);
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
