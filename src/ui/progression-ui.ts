import type { VisualCombat } from '../core/visual-combat.ts';
import { mutationLayers, previewRanks, type LayerKey } from '../render/mutation-layers.ts';
export class ProgressionUI {
  private shown = 0;
  private acceptAfter = 0;
  private dialog = document.querySelector<HTMLDialogElement>('#upgrade')!;
  private heading = document.querySelector<HTMLElement>('#upgrade-title')!;
  private choices = document.querySelector<HTMLElement>('#choices')!;
  private meter = document.querySelector<HTMLElement>('#xp')!;
  private releaseInput:()=>void;
  private changed:()=>void;
  private art:Record<LayerKey,string>;
  constructor(releaseInput:()=>void, changed:()=>void, art:Record<LayerKey,string>) {
    this.releaseInput=releaseInput;this.changed=changed;this.art=art;
    this.dialog.addEventListener('cancel',e=>e.preventDefault());
    this.dialog.addEventListener('keydown',e=>{if(e.repeat)e.preventDefault();});
  }
  reset():void {this.shown=0;this.acceptAfter=0;if(this.dialog.open)this.dialog.close();}
  sync(sim:VisualCombat):void {
    const p=sim.progression, offer=p.offer;
    const text=`Lv. ${p.level} · DNA ${p.xp}/${p.threshold} · Weapons ${p.activeSlots}/4`;
    if(this.meter.textContent!==text)this.meter.textContent=text;
    this.meter.style.setProperty('--xp',Math.min(100,p.xp/p.threshold*100)+'%');
    if(!offer){if(this.dialog.open)this.dialog.close();this.shown=0;return;}
    if(this.shown===offer.id&&this.dialog.open)return;
    this.shown=offer.id;this.acceptAfter=performance.now()+300;this.releaseInput();
    this.heading.textContent=`Oh no! Level ${offer.level}!`;
    this.choices.replaceChildren();
    for(const c of offer.choices){
      const button=document.createElement('button');button.type='button';button.className='mutation-card';
      const visual=document.createElement('span');visual.className='mutation-portrait';visual.setAttribute('aria-hidden','true');
      for(const part of mutationLayers(previewRanks(p,c.id))){
        const img=document.createElement('img');img.src=this.art[part.key];img.alt='';img.draggable=false;
        img.style.transform=`translateY(${part.y*100}%) scale(${part.scale})`;visual.append(img);
      }
      const copy=document.createElement('span');copy.className='mutation-copy';
      const type=document.createElement('small'),title=document.createElement('strong'),desc=document.createElement('span');
      type.textContent=c.id==='spit'||c.id==='slappy'||c.id==='bubble'||c.id==='wiring'||c.id==='shock'?'Weapon upgrade':c.id==='fusion'?'Fusion · replaces two weapons':c.id==='recover'?'Recovery':'Passive mutation';
      title.textContent=c.name;desc.textContent=c.description;copy.append(type,title,desc);button.append(visual,copy);
      let pressed=false;
      button.addEventListener('pointerdown',()=>{pressed=performance.now()>=this.acceptAfter;});
      button.addEventListener('pointercancel',()=>{pressed=false;});
      button.addEventListener('click',e=>{
        const deliberate=e.detail===0||pressed;pressed=false;
        if(!deliberate||performance.now()<this.acceptAfter||e.detail>1||document.hidden||!document.hasFocus())return;
        if(c.fusion){this.confirmFusion(sim,offer.id,c.description);return;}
        if(!sim.choose(offer.id,c.id))return;
        this.releaseInput();this.sync(sim);this.changed();
      });this.choices.append(button);
    }
    if(!this.dialog.open)this.dialog.showModal();
    this.choices.querySelector('button')?.focus();this.changed();
  }
  private confirmFusion(sim:VisualCombat,id:number,description:string):void {
    this.acceptAfter=performance.now()+300;this.releaseInput();
    this.heading.textContent='Confirm Shock Bubbles?';
    const info=document.createElement('p');info.textContent=description;
    const confirm=document.createElement('button');confirm.type='button';confirm.textContent='Fuse both weapons';
    const back=document.createElement('button');back.type='button';back.textContent='Back — keep current offer';
    const valid=()=>performance.now()>=this.acceptAfter&&!document.hidden&&document.hasFocus()&&sim.progression.offer?.id===id;
    confirm.addEventListener('click',e=>{if(e.detail>1||!valid()||!sim.choose(id,'fusion',true))return;this.releaseInput();this.sync(sim);this.changed();});
    back.addEventListener('click',()=>{if(!valid())return;this.shown=0;this.sync(sim);});
    this.choices.replaceChildren(info,confirm,back);back.focus();
  }
}
