import type { VisualCombat } from '../core/visual-combat.ts';
import { UNSTABLE_OPTIONS, type UnstableId } from '../core/unstable.ts';
import { mutationLayers, type LayerKey } from '../render/mutation-layers.ts';
export class UnstableUI {
  private button=document.querySelector<HTMLButtonElement>('#machine')!;
  private dialog=document.querySelector<HTMLDialogElement>('#unstable')!;
  private choices=document.querySelector<HTMLElement>('#unstable-choices')!;
  private badge=document.querySelector<HTMLElement>('#unstable-status')!;
  private sim:VisualCombat|null=null;
  private shown=false;
  private acceptAfter=0;
  private clear:()=>void;
  private changed:()=>void;
  private art:Record<LayerKey,string>;
  constructor(clear:()=>void,changed:()=>void,art:Record<LayerKey,string>){
    this.clear=clear;this.changed=changed;this.art=art;
    this.button.addEventListener('click',()=>{if(!document.hidden&&document.hasFocus()&&this.sim?.openMachine()){this.clear();this.sync(this.sim);this.changed();}});
    this.dialog.addEventListener('cancel',e=>e.preventDefault());
    this.dialog.addEventListener('keydown',e=>{if(e.repeat)e.preventDefault();});
  }
  sync(sim:VisualCombat):void {
    if(this.sim!==sim){this.shown=false;if(this.dialog.open)this.dialog.close();this.sim=sim;}
    const site=sim.machinePosition,p=sim.progression,id=p.unstableId;
    this.button.hidden=!site||sim.defeated;
    this.button.disabled=!sim.canOpenMachine;
    if(site){const dx=site.x-sim.position.x,dy=site.y-sim.position.y;const direction=(Math.abs(dy)>20?(dy<0?'N':'S'):'')+(Math.abs(dx)>20?(dx<0?'W':'E'):'');const label=sim.machineDistance<=90?'Use Definitely Safe Machine':`Machine ${direction} · ${Math.ceil(sim.machineDistance)}u`;if(this.button.textContent!==label)this.button.textContent=label;}
    this.badge.hidden=id===null;
    const badge=id===null?'':`${UNSTABLE_OPTIONS[id].name} · ${UNSTABLE_OPTIONS[id].cost}`;
    if(this.badge.textContent!==badge)this.badge.textContent=badge;
    if(!sim.machineOpen){this.shown=false;if(this.dialog.open)this.dialog.close();return;}
    if(this.shown)return;
    this.shown=true;this.acceptAfter=performance.now()+300;this.choices.replaceChildren();
    const add=(button:HTMLButtonElement,choice:UnstableId|'decline')=>{
      let pressed=false;
      button.addEventListener('pointerdown',()=>{pressed=performance.now()>=this.acceptAfter;});
      button.addEventListener('pointercancel',()=>{pressed=false;});
      button.addEventListener('click',e=>{const deliberate=e.detail===0||pressed;pressed=false;if(!deliberate||e.detail>1||performance.now()<this.acceptAfter||document.hidden||!document.hasFocus()||this.sim!==sim)return;if(sim.chooseUnstable(choice)){this.clear();this.sync(sim);this.changed();}});
      this.choices.append(button);
    };
    for(const key of Object.keys(UNSTABLE_OPTIONS) as UnstableId[]){
      const o=UNSTABLE_OPTIONS[key],button=document.createElement('button');button.type='button';button.className='mutation-card';
      const portrait=document.createElement('span');portrait.className='mutation-portrait';portrait.setAttribute('aria-hidden','true');
      for(const part of mutationLayers({...p,unstableId:key})){const img=document.createElement('img');img.src=this.art[part.key];img.alt='';img.draggable=false;img.style.transform=`translateY(${part.y*100}%) scale(${part.scale})`;portrait.append(img);}
      const copy=document.createElement('span');copy.className='mutation-copy';const title=document.createElement('strong'),gain=document.createElement('span'),cost=document.createElement('span'),actual=document.createElement('span');
      title.textContent='Accept '+o.name;gain.textContent='Gain: '+o.gain;cost.textContent='Cost: '+o.cost;
      actual.textContent=`HP ${p.maxHp} → ${Math.round(p.maxHp*o.health)} · Move ${Math.round(p.moveFactor*100)}% → ${Math.round(p.moveFactor*o.move*100)}% · Attack ${Math.round(p.attackFactor*100)}% → ${Math.round(p.attackFactor*o.attack*100)}% of base`;
      copy.append(title,gain,cost,actual);button.append(portrait,copy);add(button,key);
    }
    const decline=document.createElement('button');decline.type='button';decline.textContent='Decline — keep current build';add(decline,'decline');
    this.dialog.showModal();decline.focus();
  }
}
