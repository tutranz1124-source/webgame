import Phaser from 'phaser';
import { normalize, WORLD, type Vec } from './core/feasibility';
import { VisualCombat } from './core/visual-combat';
import { labProps, propPulse, playerFrame, actorPose, enemyFrame, healthRatio, armSwing, bubblePose } from './render/lab-layout';
import { CombatFeedback, cueProgress, cueParticle } from './render/combat-feedback';
import { ProgressionUI } from './ui/progression-ui';
import { mutationLayers, type LayerKey } from './render/mutation-layers';
import { UnstableUI } from './ui/unstable-ui';
import { MACHINE_RULES } from './core/unstable';
import { CHARGER, SHOOTER, ELITE, rayDistance } from './core/encounters';
import { BUBBLE_RULES } from './core/progression';
import { PlayerMotion, playerRig, RIG_KEYS, ORGAN_KEYS, EXPRESSION_KEYS, organActivity } from './render/player-rig';
import { ambientSprites, ambientGlow, conduitLights, type AmbientSprite } from './render/ambient';
import { CameraFollow, sceneryShadow, atmosphere } from './render/depth';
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
const reduced = document.querySelector<HTMLInputElement>('#reduced')!;
reduced.checked=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
const mutationArt:Record<LayerKey,string> = {
  nib:new URL('../assets/characters/nib.svg', import.meta.url).href,
  legs:new URL('../assets/mutations/spring-legs.svg', import.meta.url).href,
  skin:new URL('../assets/mutations/thick-skin.svg', import.meta.url).href,
  gland:new URL('../assets/mutations/spit-gland.svg', import.meta.url).href,
  arm:new URL('../assets/mutations/slappy-arm.svg', import.meta.url).href,
  nerves:new URL('../assets/mutations/hyper-nerves.svg', import.meta.url).href,
  belly:new URL('../assets/mutations/bubble-gut.svg', import.meta.url).href,
  coil:new URL('../assets/mutations/bad-wiring.svg', import.meta.url).href,
  shockbody:new URL('../assets/mutations/shock-bubbles.svg', import.meta.url).href,
  unit:new URL('../assets/mutations/absolute-unit.svg', import.meta.url).href,
  overcharge:new URL('../assets/mutations/badly-overcharged.svg', import.meta.url).href,
};
const progressionUI = new ProgressionUI(clearInput,updateStatus,mutationArt);
const unstableUI = new UnstableUI(clearInput,updateStatus,mutationArt);
function updateStatus(): void {
  button.disabled = !ready || document.hidden || !document.hasFocus() || !!sim.progression.offer || sim.machineOpen;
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
  if (!ready || document.hidden || !document.hasFocus() || sim.progression.offer || sim.machineOpen) return;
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
  private bodyLayers = new Map<string,Phaser.GameObjects.Image>();
  private rigMotion = new PlayerMotion();
  private playerRing!: Phaser.GameObjects.Graphics;
  private dna!: Phaser.GameObjects.Graphics;
  private enemyWarnings!: Phaser.GameObjects.Graphics;
  private enemyHealth!: Phaser.GameObjects.Graphics;
  private cueFx!: Phaser.GameObjects.Graphics;
  private cueLabels:Phaser.GameObjects.Text[]=[];
  private cueGhosts:Phaser.GameObjects.Image[]=[];
  private cueSplats:Phaser.GameObjects.Image[]=[];
  private enemyLabels = new Map<number,Phaser.GameObjects.Text>();
  private machineSprite!: Phaser.GameObjects.Image;
  private machineRing!: Phaser.GameObjects.Graphics;
  private melee!: Phaser.GameObjects.Graphics;
  private bubbleFx!: Phaser.GameObjects.Graphics;
  private wiringFx!: Phaser.GameObjects.Graphics;
  private bubbleSprites = new Map<number,Phaser.GameObjects.Image>();
  private ambientDecor: {prop:(typeof labProps)[number]; sprites:Phaser.GameObjects.Image[]}[]=[];
  private cameraFollow=new CameraFollow();
  private dust:Phaser.GameObjects.Image[]=[];
  private actorShadows!:Phaser.GameObjects.Graphics;
  private ambientFlow:Phaser.GameObjects.Image[]=[];
  private decor: {image: Phaser.GameObjects.Image; prop: (typeof labProps)[number]}[] = [];
  private impacts: Phaser.GameObjects.Image[] = [];
  private feedback = new CombatFeedback();
  private hostileSprites = new Map<number, Phaser.GameObjects.Image>();
  private enemySprites = new Map<number, Phaser.GameObjects.Image>();
  private shotSprites = new Map<number, Phaser.GameObjects.Image>();
  preload(): void {
    for (const key of Object.keys(mutationArt) as LayerKey[]) this.load.svg(key,mutationArt[key]);
    this.load.svg('leftArm', new URL('../assets/characters/rig/leftArm.svg', import.meta.url).href);
    this.load.svg('rightArm', new URL('../assets/characters/rig/rightArm.svg', import.meta.url).href);
    this.load.svg('leftLeg', new URL('../assets/characters/rig/leftLeg.svg', import.meta.url).href);
    this.load.svg('rightLeg', new URL('../assets/characters/rig/rightLeg.svg', import.meta.url).href);
    this.load.svg('leftEye', new URL('../assets/characters/rig/leftEye.svg', import.meta.url).href);
    this.load.svg('rightEye', new URL('../assets/characters/rig/rightEye.svg', import.meta.url).href);
    this.load.svg('mouth', new URL('../assets/characters/rig/mouth.svg', import.meta.url).href);
    this.load.svg('torso', new URL('../assets/characters/rig/torso.svg', import.meta.url).href);
    this.load.svg('bellyBase', new URL('../assets/characters/rig/bellyBase.svg', import.meta.url).href);
    this.load.svg('bellyLeft', new URL('../assets/characters/rig/bellyLeft.svg', import.meta.url).href);
    this.load.svg('bellyRight', new URL('../assets/characters/rig/bellyRight.svg', import.meta.url).href);
    this.load.svg('shockBase', new URL('../assets/characters/rig/shockBase.svg', import.meta.url).href);
    this.load.svg('shockLeft', new URL('../assets/characters/rig/shockLeft.svg', import.meta.url).href);
    this.load.svg('shockAntennaLeft', new URL('../assets/characters/rig/shockAntennaLeft.svg', import.meta.url).href);
    this.load.svg('shockRight', new URL('../assets/characters/rig/shockRight.svg', import.meta.url).href);
    this.load.svg('shockAntennaRight', new URL('../assets/characters/rig/shockAntennaRight.svg', import.meta.url).href);
    this.load.svg('coilLeft', new URL('../assets/characters/rig/coilLeft.svg', import.meta.url).href);
    this.load.svg('coilRight', new URL('../assets/characters/rig/coilRight.svg', import.meta.url).href);
    this.load.svg('glandLeft', new URL('../assets/characters/rig/glandLeft.svg', import.meta.url).href);
    this.load.svg('glandRight', new URL('../assets/characters/rig/glandRight.svg', import.meta.url).href);
    this.load.svg('springLeft', new URL('../assets/characters/rig/springLeft.svg', import.meta.url).href);
    this.load.svg('springRight', new URL('../assets/characters/rig/springRight.svg', import.meta.url).href);
    this.load.svg('leftPupil', new URL('../assets/characters/rig/leftPupil.svg', import.meta.url).href);
    this.load.svg('rightPupil', new URL('../assets/characters/rig/rightPupil.svg', import.meta.url).href);
    this.load.svg('mouthHurt', new URL('../assets/characters/rig/mouthHurt.svg', import.meta.url).href);
    this.load.svg('strideA', new URL('../assets/characters/nib-stride-a.svg', import.meta.url).href);
    this.load.svg('strideB', new URL('../assets/characters/nib-stride-b.svg', import.meta.url).href);
    this.load.svg('blink', new URL('../assets/characters/nib-blink.svg', import.meta.url).href);
    this.load.svg('reject', new URL('../assets/enemies/containment-reject.svg', import.meta.url).href);
    this.load.svg('intern', new URL('../assets/enemies/eyeball-intern.svg', import.meta.url).href);
    this.load.svg('hostile', new URL('../assets/effects/hostile-eye.svg', import.meta.url).href);
    this.load.svg('biter', new URL('../assets/enemies/beaker-biter.svg', import.meta.url).href);
    this.load.svg('enemyStep', new URL('../assets/enemies/subject-404-step.svg', import.meta.url).href);
    this.load.svg('biterTell', new URL('../assets/enemies/beaker-biter-tell.svg', import.meta.url).href);
    this.load.svg('internTell', new URL('../assets/enemies/eyeball-intern-tell.svg', import.meta.url).href);
    this.load.svg('rejectTell', new URL('../assets/enemies/containment-reject-tell.svg', import.meta.url).href);
    this.load.svg('subject', new URL('../assets/enemies/subject-404.svg', import.meta.url).href);
    this.load.svg('machine', new URL('../assets/environments/safe-machine.svg', import.meta.url).href);
    this.load.svg('floor', new URL('../assets/environments/lab-composition.svg', import.meta.url).href);
    this.load.svg('reactor', new URL('../assets/environments/reactor.svg', import.meta.url).href);
    this.load.svg('rotor', new URL('../assets/environments/rotor.svg', import.meta.url).href);
    this.load.svg('incubator', new URL('../assets/environments/incubator.svg', import.meta.url).href);
    this.load.svg('specimen', new URL('../assets/environments/specimen.svg', import.meta.url).href);
    this.load.svg('glass', new URL('../assets/environments/glass.svg', import.meta.url).href);
    this.load.svg('archive', new URL('../assets/environments/archive.svg', import.meta.url).href);
    this.load.svg('scanner', new URL('../assets/environments/scanner.svg', import.meta.url).href);
    this.load.svg('lamp', new URL('../assets/environments/lamp.svg', import.meta.url).href);
    this.load.svg('steam', new URL('../assets/environments/steam.svg', import.meta.url).href);
    this.load.svg('softShadow', new URL('../assets/environments/softShadow.svg', import.meta.url).href);
    this.load.svg('mote', new URL('../assets/environments/mote.svg', import.meta.url).href);
    this.load.svg('tank', new URL('../assets/environments/containment-tank.svg', import.meta.url).href);
    this.load.svg('portal', new URL('../assets/environments/portal.svg', import.meta.url).href);
    this.load.svg('panel', new URL('../assets/environments/floor-console.svg', import.meta.url).href);
    this.load.svg('wall', new URL('../assets/environments/wall-pipe.svg', import.meta.url).href);
    this.load.svg('drain', new URL('../assets/environments/drain.svg', import.meta.url).href);
    this.load.svg('splat', new URL('../assets/effects/impact.svg', import.meta.url).href);
    this.load.svg('charged', new URL('../assets/effects/charged-bubble.svg', import.meta.url).href);
    this.load.svg('bubble', new URL('../assets/effects/bubble.svg', import.meta.url).href);
    this.load.svg('goo', new URL('../assets/effects/spit.svg', import.meta.url).href);
  }
  create(): void {
    this.add.image(0,0,'floor').setOrigin(0).setDisplaySize(WORLD,WORLD).setDepth(0);
    this.decor = labProps.map(prop=>({prop,image:this.add.image(prop.x,prop.y,prop.key).setDisplaySize(prop.w,prop.h).setRotation(prop.angle).setDepth(1).setAlpha(prop.alpha)}));
    for(const key of [...RIG_KEYS,...ORGAN_KEYS,...EXPRESSION_KEYS])this.bodyLayers.set(key,this.add.image(sim.position.x,sim.position.y-12,key).setVisible(false).setDisplaySize(70,70).setDepth(3));
    this.playerRing = this.add.graphics().setDepth(2);
    for(const prop of labProps){
      const shadow=sceneryShadow(prop);
      if(shadow)this.add.image(shadow.x,shadow.y,shadow.key).setDisplaySize(shadow.w,shadow.h).setAlpha(shadow.alpha).setDepth(.7);
      const glow=ambientGlow(prop);
      if(glow)this.add.image(glow.x,glow.y,glow.key).setDisplaySize(glow.w,glow.h).setAlpha(glow.alpha).setDepth(.8);
      const parts=ambientSprites(prop,0,true);
      if(parts.length)this.ambientDecor.push({prop,sprites:parts.map(s=>this.add.image(s.x,s.y,s.key).setDisplaySize(s.w,s.h).setRotation(s.angle).setAlpha(s.alpha).setDepth(1.1))});
    }
    this.actorShadows=this.add.graphics().setDepth(1.2);
    this.dust=Array.from({length:18},()=>this.add.image(0,0,'mote').setDepth(1.15).setVisible(false));
    this.ambientFlow=Array.from({length:48},()=>this.add.image(0,0,'lamp').setDepth(.85).setVisible(false));
    this.dna = this.add.graphics().setDepth(1.5);
    this.enemyWarnings=this.add.graphics().setDepth(1.6);
    this.enemyHealth=this.add.graphics().setDepth(5.5);
    this.cueFx=this.add.graphics().setDepth(5.7);
    for(let i=0;i<32;i++){
      this.cueLabels.push(this.add.text(0,0,'',{fontFamily:'system-ui',fontSize:'14px',fontStyle:'bold',stroke:'#302d36',strokeThickness:3.5}).setOrigin(.5).setDepth(6).setVisible(false));
      this.cueGhosts.push(this.add.image(0,0,'subject').setDepth(2).setVisible(false));
      this.cueSplats.push(this.add.image(0,0,'splat').setDepth(1.7).setVisible(false));
    }
    this.machineSprite=this.add.image(0,0,'machine').setDisplaySize(116,116).setDepth(1.4).setVisible(false);
    this.machineRing=this.add.graphics().setDepth(1.3);
    this.melee = this.add.graphics().setDepth(4);
    this.bubbleFx = this.add.graphics().setDepth(4);
    this.wiringFx = this.add.graphics().setDepth(4);
    this.impacts = Array.from({length:32},()=>this.add.image(0,0,'splat').setDepth(5).setVisible(false));
    for (const key of Object.keys(mutationArt) as LayerKey[]) this.bodyLayers.set(key,this.add.image(sim.position.x,sim.position.y-12,key).setVisible(key==='nib').setDisplaySize(70,70).setDepth(3));
    this.cameras.main.setBounds(0, 0, WORLD, WORLD);
    const frame = () => {
      const width = this.scale.width, height = this.scale.height;
      this.cameras.main.setZoom(Math.max(.1, Math.min(width, height) / 420));
      const camera=this.cameras.main,follow=this.cameraFollow.sample(sim.elapsed,sim.position.x,sim.position.y,this.scale.width/camera.zoom,this.scale.height/camera.zoom,WORLD,reduced.checked);
    camera.centerOn(follow.x,follow.y);
    };
    frame();
    this.scale.on(Phaser.Scale.Events.RESIZE, frame);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, frame));
    ready = true;
    updateStatus();
  }
  private placeAmbient(image:Phaser.GameObjects.Image,s:AmbientSprite):void {
    image.setPosition(s.x,s.y).setDisplaySize(s.w,s.h).setRotation(s.angle).setAlpha(s.alpha).setVisible(s.alpha>0);
  }
  update(_time: number, delta: number): void {
    sim.advance(delta / 1000, inputVector());
    progressionUI.sync(sim);
    unstableUI.sync(sim);
    this.machineRing.clear();
    const site=sim.machinePosition;
    this.machineSprite.setVisible(!!site);
    if(site){this.machineSprite.setPosition(site.x,site.y);this.machineRing.lineStyle(2,0xf6d477,.9).strokeCircle(site.x,site.y,MACHINE_RULES.interactRange);}
    this.dna.clear().fillStyle(0xd8eaa0).lineStyle(1.6,0x35413b);
    for (const p of sim.pickups) {
      this.dna.beginPath().moveTo(p.x,p.y-7).lineTo(p.x+6,p.y).lineTo(p.x,p.y+7).lineTo(p.x-6,p.y).closePath().fillPath().strokePath();
    }
    this.feedback.observe(sim);
    const motion=this.rigMotion.sample(sim.elapsed,sim.position.x,sim.position.y);
    for(const sprite of this.bodyLayers.values())sprite.setVisible(false);
    playerRig(sim.elapsed,motion,this.feedback.recoil(sim.elapsed),sim.sweep,reduced.checked,mutationLayers(sim.progression),organActivity(sim.elapsed,sim.bubbles,sim.arc,BUBBLE_RULES.life),sim.playerExpression).forEach((part,i)=>{
      this.bodyLayers.get(part.key)!.setVisible(true).setPosition(sim.position.x+part.x,sim.position.y-12+part.y).setDisplaySize(part.w,part.h).setRotation(part.rotation).setDepth(3+i*.05);
    });
    this.playerRing.clear().lineStyle(2,0x35413b,.95).strokeEllipse(sim.position.x,sim.position.y+14,48,19).lineStyle(1.5,0xf6e8cc,.95).strokeEllipse(sim.position.x,sim.position.y+14,44,15);
    for (const {image,prop} of this.decor) if(prop.key==='portal') {const pulse=reduced.checked?1:propPulse(prop.key,sim.elapsed);image.setDisplaySize(prop.w*pulse,prop.h*pulse);}
    for(const {prop,sprites} of this.ambientDecor)ambientSprites(prop,sim.elapsed,reduced.checked).forEach((s,i)=>this.placeAmbient(sprites[i],s));
    const flow=conduitLights(sim.elapsed,reduced.checked);
    this.ambientFlow.forEach((sprite,i)=>{if(flow[i])this.placeAmbient(sprite,flow[i]);else sprite.setVisible(false);});
    const dust=atmosphere(sim.elapsed,reduced.checked);
    this.dust.forEach((sprite,i)=>{if(dust[i])this.placeAmbient(sprite,dust[i]);else sprite.setVisible(false);});
    this.actorShadows.clear().fillStyle(0x243e36,.27).fillEllipse(sim.position.x,sim.position.y+11,42,13);
    for(const e of sim.enemies){const size=e.elite?100:e.charger?62:e.shooter?54:43;this.actorShadows.fillEllipse(e.x,e.y+11,size*.6,size*.19);}
    this.impacts.forEach((sprite,i)=>{
      const impact=this.feedback.impacts[i];
      if(!impact || (reduced.checked && !impact.hurt)){sprite.setVisible(false);return;}
      const age=Math.min(1,(sim.elapsed-impact.born)/.26), size=20+age*18;
      sprite.setVisible(true).setPosition(impact.x,impact.y).setDisplaySize(size,size).setAlpha(1-age).setTint(impact.hurt?0xffb5a3:0xffffff);
    });
    this.enemyWarnings.clear();
    this.enemyHealth.clear();
    const living = new Set(sim.enemies.map(e=>e.id));
    for (const [id,sprite] of this.enemySprites) if (!living.has(id)) { sprite.destroy(); this.enemySprites.delete(id); }
    for(const [id,label] of this.enemyLabels)if(!living.has(id)){label.destroy();this.enemyLabels.delete(id);}
    for (const e of sim.enemies) {
      let sprite=this.enemySprites.get(e.id);
      if (!sprite) { sprite=this.add.image(e.x,e.y,e.elite?'reject':e.charger?'biter':e.shooter?'intern':'subject').setDepth(2); this.enemySprites.set(e.id,sprite); }
      const c=e.charger;
      if((e.emergesAt??0)>sim.elapsed)this.enemyWarnings.lineStyle(2,0xe8d8b0).strokeCircle(e.x,e.y,26);
      if(c?.phase==='windup'){
        const nx=e.x+c.dx*c.distance,ny=e.y+c.dy*c.distance;
        this.enemyWarnings.lineStyle(CHARGER.hitRadius*2,0x6b4038,.33).lineBetween(e.x,e.y,nx,ny);
        this.enemyWarnings.fillStyle(0x6b4038,.33).fillCircle(e.x,e.y,CHARGER.hitRadius).fillCircle(nx,ny,CHARGER.hitRadius);
        this.enemyWarnings.lineStyle(2,0xf5cf88).lineBetween(e.x,e.y,nx,ny);
      }
      const bounce=reduced.checked?0:Math.sin(sim.elapsed*9+e.id)*.06;
      const s=e.shooter;
      if(s?.phase==='windup'){
        const length=rayDistance(e.x,e.y,s.dx,s.dy,WORLD,SHOOTER.shotSpeed*SHOOTER.shotLife),nx=e.x+s.dx*length,ny=e.y+s.dy*length;
        this.enemyWarnings.lineStyle(SHOOTER.hitRadius*2,0x65424a,.25).lineBetween(e.x,e.y,nx,ny);
        this.enemyWarnings.fillStyle(0x65424a,.25).fillCircle(e.x,e.y,SHOOTER.hitRadius).fillCircle(nx,ny,SHOOTER.hitRadius);
        this.enemyWarnings.lineStyle(2,0xf4afaa).lineBetween(e.x,e.y,nx,ny);
      }
      const elite=e.elite;
      if(elite?.phase==='windup'){
        this.enemyWarnings.fillStyle(0x9d5347,.27).fillCircle(e.x,e.y,ELITE.radius).lineStyle(3,0xffe3a4).strokeCircle(e.x,e.y,ELITE.radius);
        this.enemyWarnings.lineStyle(2,0xf5b28d).strokeCircle(e.x,e.y,ELITE.radius*Math.max(0,1-elite.remaining/ELITE.windup));
      }
      if(elite?.phase==='recovery'&&elite.remaining>ELITE.recovery-.24)this.enemyWarnings.fillStyle(0xe9ac74,.33).fillCircle(e.x,e.y,ELITE.radius).lineStyle(3,0xffdf9b).strokeCircle(e.x,e.y,ELITE.radius);
      const size=elite?100:c?62:s?54:43;
      const pose=actorPose(sim.elapsed,e.id,elite?.phase||c?.phase||s?.phase||'approach',reduced.checked);
      const frame=enemyFrame(elite?'reject':c?'biter':s?'intern':'enemy',elite?.phase||c?.phase||s?.phase||'approach',sim.elapsed,e.id,reduced.checked);
      sprite.setTexture(frame==='enemy'?'subject':frame).setPosition(e.x,e.y-7-pose.lift).setDisplaySize(size*pose.sx,size*pose.sy).setRotation(pose.tilt);
      if(!reduced.checked&&this.feedback.flash(e.id,sim.elapsed)>0)sprite.setTintFill(0xffe7bc);else sprite.clearTint();
      const max=elite?ELITE.hp:c?CHARGER.hp:s?SHOOTER.hp:20,ratio=healthRatio(e.hp,max),bar=elite?74:Math.max(32,size*.78),x=e.x-bar/2,y=e.y-12-size*.53-pose.lift;
      this.enemyHealth.fillStyle(0x282b32).fillRect(x-1,y-1,bar+2,7).fillStyle(0x68474e).fillRect(x,y,bar,5).fillStyle(ratio>.5?0xc5df83:ratio>.25?0xe4bd71:0xee8e84).fillRect(x,y,bar*ratio,5);
      let label=this.enemyLabels.get(e.id);
      if(!label){label=this.add.text(e.x,y-2,'',{fontFamily:'system-ui',fontSize:elite?'12px':'10px',fontStyle:'bold',color:'#fff0cb',stroke:'#28302e',strokeThickness:3}).setOrigin(.5,1).setDepth(5.6);this.enemyLabels.set(e.id,label);}
      const value=Math.max(0,Math.ceil(e.hp))+'/'+max;
      label.setPosition(e.x,y-2);if(label.text!==value)label.setText(value);
    }
    this.cueFx.clear();
    for(let i=0;i<32;i++){
      const c=this.feedback.cues[i],label=this.cueLabels[i],ghost=this.cueGhosts[i],splat=this.cueSplats[i];
      if(!c){label.setVisible(false);ghost.setVisible(false);splat.setVisible(false);continue;}
      const u=cueProgress(sim.elapsed,c.born),a=1-u,size=c.kind==='reject'?100:c.kind==='biter'?62:c.kind==='intern'?54:43;
      ghost.setVisible(c.dead&&!reduced.checked);splat.setVisible(c.dead&&!reduced.checked);
      if(c.dead&&!reduced.checked){const k=Math.min(1,u*2.6);ghost.setTexture(c.kind==='enemy'?'subject':c.kind).setPosition(c.x,c.y-7+k*7).setDisplaySize(size*(1+k*.22),size*(1-k*.8)).setAlpha((1-k)*.8);splat.setPosition(c.x,c.y+7).setDisplaySize(26+u*32,13+u*12).setAlpha(a*.48);}
      if(!reduced.checked&&!c.hurt)for(let j=0;j<(c.dead?6:3);j++){const p=cueParticle(j,c.id,sim.elapsed,c.born);this.cueFx.fillStyle(c.dead?0xb0b88b:0xf3d49a,p.alpha).fillEllipse(c.x+p.x,c.y-8+p.y,p.r*2,p.r*1.4);}
      const value=(c.hurt?'-':'')+Math.ceil(c.amount);
      if(label.text!==value)label.setText(value);
      label.setVisible(true).setPosition(c.x+(reduced.checked?0:Math.sin(c.id*2.4)*u*14),c.y-(c.hurt?52:size*.65+32)-(reduced.checked?0:Math.sin(u*Math.PI/2)*30)).setAlpha(Math.min(1,a*2.5)).setColor(c.hurt?'#ffac99':c.dead?'#e9f1a5':'#fff0bd').setFontSize(c.hurt?18:14);
    }
    this.melee.clear();
    if(sim.sweep){
      const a=sim.sweep;
      this.melee.fillStyle(0xe8a989,.33).lineStyle(2,0xf4d2a9).beginPath().moveTo(a.x,a.y);
      for(let i=0;i<=24;i++){const angle=a.angle-Math.PI/3+i*Math.PI/36;this.melee.lineTo(a.x+78*Math.cos(angle),a.y+78*Math.sin(angle));}
      this.melee.closePath().fillPath().strokePath();
    }
    this.bubbleFx.clear();
    for(const a of sim.bursts){
      const opacity=1-Math.min(1,(sim.elapsed-a.born)/.24);
      this.bubbleFx.fillStyle(0x9bcac5,.33*opacity).fillCircle(a.x,a.y,a.radius).lineStyle(2,0xd4f1db,opacity).strokeCircle(a.x,a.y,a.radius);
    }
    const liveBubbles=new Set(sim.bubbles.map(b=>b.id));
    for(const [id,sprite] of this.bubbleSprites)if(!liveBubbles.has(id)){sprite.destroy();this.bubbleSprites.delete(id);}
    for(const b of sim.bubbles){
      let sprite=this.bubbleSprites.get(b.id);
      if(!sprite){sprite=this.add.image(b.x,b.y,b.charge?'charged':'bubble').setDisplaySize(36,36).setDepth(4);this.bubbleSprites.set(b.id,sprite);}
      const k=bubblePose(sim.elapsed,b.id,reduced.checked);
      sprite.setPosition(b.x,b.y).setDisplaySize(36*k,36/k);
    }
    this.wiringFx.clear();
    const arcs=[...(sim.arc?[sim.arc.points]:[]),...sim.bursts.flatMap(b=>b.chain?[b.chain]:[])];
    for(const points of arcs){
      const a={points};
      for(const [color,width] of [[0x435662,5],[0xa5dae4,3],[0xfff0b5,1.4]]){
        this.wiringFx.lineStyle(width,color).beginPath().moveTo(a.points[0].x,a.points[0].y);
        for(let i=1;i<a.points.length;i++){
          const u=a.points[i-1],p=a.points[i],dx=p.x-u.x,dy=p.y-u.y;
          this.wiringFx.lineTo(u.x+dx*.35-dy*.10,u.y+dy*.35+dx*.10).lineTo(u.x+dx*.65+dy*.08,u.y+dy*.65-dx*.08).lineTo(p.x,p.y);
        }
        this.wiringFx.strokePath();
      }
    }
    const hostile=new Set(sim.hostileShots.map(s=>s.id));
    for(const [id,sprite] of this.hostileSprites)if(!hostile.has(id)){sprite.destroy();this.hostileSprites.delete(id);}
    for(const s of sim.hostileShots){
      let sprite=this.hostileSprites.get(s.id);
      if(!sprite){sprite=this.add.image(s.x,s.y,'hostile').setDisplaySize(34,24).setDepth(4.5);this.hostileSprites.set(s.id,sprite);}
      sprite.setPosition(s.x,s.y).setRotation(Math.atan2(s.vy,s.vx));
    }
    const flying=new Set(sim.shots.map(s=>s.id));
    for (const [id,sprite] of this.shotSprites) if (!flying.has(id)) {sprite.destroy();this.shotSprites.delete(id);}
    for (const s of sim.shots) {
      let sprite=this.shotSprites.get(s.id);
      if (!sprite) {sprite=this.add.image(s.x,s.y,'goo').setDisplaySize(18,10).setDepth(4);this.shotSprites.set(s.id,sprite);}
      sprite.setPosition(s.x,s.y).setRotation(Math.atan2(s.vy,s.vx));
    }
    const health = sim.hp+' / '+sim.progression.maxHp+' HP', score = String(sim.kills)+' kills';
    if (hp.value !== health) hp.value=health;
    if (kills.value !== score) kills.value=score;
    hp.style.setProperty('--hp', sim.hp/sim.progression.maxHp*100+'%');
    if (sim.defeated && button.textContent!=='Retry') {clearInput();updateStatus();}
    const camera=this.cameras.main,follow=this.cameraFollow.sample(sim.elapsed,sim.position.x,sim.position.y,this.scale.width/camera.zoom,this.scale.height/camera.zoom,WORLD,reduced.checked);
    camera.centerOn(follow.x,follow.y);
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
