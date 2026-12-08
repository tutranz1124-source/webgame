export type UpgradeId = 'spit' | 'slappy' | 'attack' | 'speed' | 'health' | 'recover';
export type Upgrade = Readonly<{id:UpgradeId;name:string;description:string}>;
export type Offer = Readonly<{id:number;level:number;choices:ReadonlyArray<Upgrade>}>;
export class Progression {
  level = 1;
  xp = 0;
  spit = 1;
  slappy = 0;
  attack = 0;
  speed = 0;
  health = 0;
  private nextId = 1;
  private current: Offer | null = null;
  get threshold():number {return 4+(this.level-1)*2;}
  get offer():Offer|null {return this.current;}
  get damage():number {return 10+(this.spit-1)*4;}
  get activeSlots():number {return Number(this.spit>0)+Number(this.slappy>0);}
  get attackFactor():number {return 1+this.attack*.15;}
  get slapDamage():number {return 12+Math.max(0,this.slappy-1)*6;}
  get moveFactor():number {return 1+this.speed*.1;}
  get maxHp():number {return 100+this.health*20;}
  addXp(amount:number):void {
    if (!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(this.xp+amount)) return;
    this.xp+=amount;this.prepare();
  }
  private prepare():void {
    if(this.current||this.xp<this.threshold)return;
    const choices:Upgrade[]=[];
    if(this.spit<5)choices.push({id:'spit',name:'Spit Gland',description:`Rank ${this.spit} → ${this.spit+1}: damage ${this.damage} → ${this.damage+4}`});
    if(this.slappy<5&&(this.slappy>0||this.activeSlots<4))choices.push({id:'slappy',name:'Slappy Arm',description:this.slappy===0?'New weapon · 12 damage · 120° sweep · 1.2s base interval':`Rank ${this.slappy} → ${this.slappy+1}: damage ${this.slapDamage} → ${this.slapDamage+6}`});
    if(this.speed<3)choices.push({id:'speed',name:'Spring Legs',description:`Movement +${this.speed*10}% → +${(this.speed+1)*10}%`});
    if(this.health<3)choices.push({id:'health',name:'Thick Skin',description:`Max HP ${this.maxHp} → ${this.maxHp+20}; preserve health fraction`});
    if(this.attack<3)choices.push({id:'attack',name:'Hyper Nerves',description:`Attack frequency +${this.attack*15}% → +${(this.attack+1)*15}%`});
    const order:UpgradeId[]=['spit','slappy','speed','health','attack'];
    const start=(this.level-1)*3%order.length;
    const ordered=order.slice(start).concat(order.slice(0,start)).flatMap(id=>choices.filter(c=>c.id===id)).slice(0,3);
    if(!ordered.length)ordered.push({id:'recover',name:'Take a Breather',description:'Recover up to 15 HP (no additional effect at full health).'});
    this.current=Object.freeze({id:this.nextId++,level:this.level+1,choices:Object.freeze(ordered.map(c=>Object.freeze(c)))});
  }
  accept(offerId:number,choice:UpgradeId):boolean {
    if(!this.current||this.current.id!==offerId||!this.current.choices.some(c=>c.id===choice))return false;
    this.xp-=this.threshold;this.level++;
    if(choice==='spit')this.spit++;else if(choice==='slappy')this.slappy++;else if(choice==='attack')this.attack++;else if(choice==='speed')this.speed++;else if(choice==='health')this.health++;
    this.current=null;this.prepare();return true;
  }
}
