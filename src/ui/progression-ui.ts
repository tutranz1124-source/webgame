import type { VisualCombat } from '../core/visual-combat.ts';
export class ProgressionUI {
  private shown = 0;
  private dialog = document.querySelector<HTMLDialogElement>('#upgrade')!;
  private heading = document.querySelector<HTMLElement>('#upgrade-title')!;
  private choices = document.querySelector<HTMLElement>('#choices')!;
  private meter = document.querySelector<HTMLElement>('#xp')!;
  private releaseInput:()=>void;
  private changed:()=>void;
  constructor(releaseInput:()=>void, changed:()=>void) {
    this.releaseInput=releaseInput;this.changed=changed;
    this.dialog.addEventListener('cancel',e=>e.preventDefault());
    this.dialog.addEventListener('keydown',e=>{if(e.repeat)e.preventDefault();});
  }
  reset():void {this.shown=0;if(this.dialog.open)this.dialog.close();}
  sync(sim:VisualCombat):void {
    const p=sim.progression, offer=p.offer;
    const text=`Lv. ${p.level} · DNA ${p.xp}/${p.threshold}`;
    if(this.meter.textContent!==text)this.meter.textContent=text;
    this.meter.style.setProperty('--xp',Math.min(100,p.xp/p.threshold*100)+'%');
    if(!offer){if(this.dialog.open)this.dialog.close();this.shown=0;return;}
    if(this.shown===offer.id&&this.dialog.open)return;
    this.shown=offer.id;this.releaseInput();
    this.heading.textContent=`Oh no! Level ${offer.level}!`;
    this.choices.replaceChildren();
    for(const c of offer.choices){
      const button=document.createElement('button');button.type='button';
      const title=document.createElement('strong'),desc=document.createElement('span');
      title.textContent=c.name;desc.textContent=c.description;button.append(title,desc);
      button.addEventListener('click',e=>{
        if(e.detail>1||document.hidden||!document.hasFocus())return;
        if(!sim.choose(offer.id,c.id))return;
        this.releaseInput();this.sync(sim);this.changed();
      });this.choices.append(button);
    }
    if(!this.dialog.open)this.dialog.showModal();
    this.choices.querySelector('button')?.focus();this.changed();
  }
}
