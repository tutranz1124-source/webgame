export type UpgradeId = 'spit' | 'speed' | 'health' | 'recover';
export type Upgrade = Readonly<{id:UpgradeId;name:string;description:string}>;
export type Offer = Readonly<{id:number;level:number;choices:ReadonlyArray<Upgrade>}>;
export class Progression {
  level = 1;
  xp = 0;
  spit = 1;
  speed = 0;
  health = 0;
  private nextId = 1;
  private current: Offer | null = null;
  get threshold():number {return 4+(this.level-1)*2;}
  get offer():Offer|null {return this.current;}
  get damage():number {return 10+(this.spit-1)*4;}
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
    if(this.speed<3)choices.push({id:'speed',name:'Spring Legs',description:`Movement +${this.speed*10}% → +${(this.speed+1)*10}%`});
    if(this.health<3)choices.push({id:'health',name:'Thick Skin',description:`Max HP ${this.maxHp} → ${this.maxHp+20}; preserve health fraction`});
    if(!choices.length)choices.push({id:'recover',name:'Take a Breather',description:'Recover up to 15 HP (no additional effect at full health).'});
    this.current=Object.freeze({id:this.nextId++,level:this.level+1,choices:Object.freeze(choices.map(c=>Object.freeze(c)))});
  }
  accept(offerId:number,choice:UpgradeId):boolean {
    if(!this.current||this.current.id!==offerId||!this.current.choices.some(c=>c.id===choice))return false;
    this.xp-=this.threshold;this.level++;
    if(choice==='spit')this.spit++;else if(choice==='speed')this.speed++;else if(choice==='health')this.health++;
    this.current=null;this.prepare();return true;
  }
}
