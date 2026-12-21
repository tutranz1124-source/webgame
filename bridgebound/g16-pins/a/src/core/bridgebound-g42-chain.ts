// Transient expedition combos with G48 Chain Surge and G49/G51 Fever Rampage turbo escalation.
// One step per landed attack, even on multi-hit skills.
export class WeaponChain {
 private count=0;
 private until=0;
 private last=-1;
 private victim=-1;
 private flash=0;
 private bonus=0;
 private surge=0;
 private surgeUntil=0;
 private feverUntil=0;
 private readonly style:string;
 private readonly goal:number;
 constructor(weapon:string){
  this.style=weapon==='warGauntlets'?'Impact':weapon==='dualBlades'?'Flurry':'Hunt';
  this.goal=this.style==='Flurry'?4:this.style==='Impact'?3:2;
 }
 clear(){this.count=this.until=this.flash=this.bonus=this.surge=this.surgeUntil=this.feverUntil=0;this.victim=-1;}
 strike(tick:number,id:number,target:number,raw:number,counter:boolean,art:boolean,step:number,focus:number,guard:number){
  if(id===this.last)return 0;
  this.last=id;
  if(tick>=this.until||(this.style==='Hunt'&&target!==this.victim)){
   this.count=0;
   if(tick>=this.surgeUntil||(this.style==='Hunt'&&target!==this.victim)){this.surge=0;this.surgeUntil=0;}
  }
  this.victim=target;
  const inFever=tick<this.feverUntil;
  this.until=tick+(this.style==='Flurry'?120:210)+15*step+(inFever?45:0);
  const extra=inFever||(counter&&(this.style==='Impact'||guard>0))||(art&&focus>0);
  this.count+=extra?2:1;
  if(this.count<this.goal)return 0;
  const activeSurge=tick<this.surgeUntil?this.surge:0;
  this.count=0;this.flash=tick+45;
  const base=Math.floor(raw*(this.style==='Impact'?.28:this.style==='Flurry'?.42:.16));
  const scaled=inFever?Math.floor(base*(1.5+.15*activeSurge)):activeSurge>0?Math.floor(base*(1+.2*activeSurge)):base;
  this.bonus=Math.min(inFever?48:activeSurge>0?32:24,Math.max(1,scaled));
  this.surge=Math.min(3,activeSurge+1);this.surgeUntil=tick+240+15*step;
  if(this.surge>=3&&!inFever)this.feverUntil=tick+720;
  return this.bonus;
 }
 snapshot(tick:number){
  const fever=tick<this.feverUntil;
  return {style:this.style,goal:this.goal,count:tick<this.until?this.count:0,until:this.until,bonus:tick<this.flash?this.bonus:0,surge:tick<this.surgeUntil?this.surge:0,fever,feverRemaining:fever?this.feverUntil-tick:0};
 }
}
