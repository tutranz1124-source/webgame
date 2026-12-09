import {anatomyProfile,sculptPoint} from '../anatomy.mjs';
import {ellipsoidFloorLift} from './organ-clearance.mjs';
// G03.B21–B23/B26 — rank silhouette accents, stable variants and HP-based surface marks.
export function creatureVariation(kind,id){
 // Hash only stable render identity; no Math.random, no gameplay or pool topology changes.
 let h=2166136261;
 for(const c of String(kind)+':'+String(Number.isSafeInteger(id)?id:0))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
 const a=(h&255)/255,b=((h>>>8)&255)/255,c=((h>>>16)&255)/255;
 return {tint:[.94+a*.12,.94+b*.12,.94+c*.12],asymmetry:(b-.5)*.2,scarSide:a<.5?-1:1};
}

export function detailSlots(kind){
 return kind==='player'?['gland1','gland2','gut1','gut2','hand1','hand2','antenna1','antenna2','scar1','scar2']:['professor','overseer'].includes(kind)?['crest1','crest2','scar1','scar2']:['scar1','scar2'];
}

export function sampleCreatureDetails(input={}){
 const {kind='enemy',id,coreScale,progression={},visual,bossDetail,hp,maxHp}=input;
 const variant=creatureVariation(kind,id),slots={};
 const add=(key,center,scale)=>{slots[key]={center,scale};};
 const rank=k=>Math.max(0,Math.min(5,Number.isFinite(progression[k])?Math.floor(progression[k]):0));
 const lobe=(prefix,center,scale,r,side=1)=>{
  if(r>=3)add(prefix+'1',[center[0]+side*scale[0]*.78,center[1]+scale[1]*.36,center[2]+scale[2]*.22],scale.map(v=>v*.43));
  if(r>=5)add(prefix+'2',[center[0]-side*scale[0]*.35,center[1]+scale[1]*.75,center[2]+scale[2]*.30],scale.map(v=>v*.36));
 };
 if(kind==='player'&&visual){
  const a=visual.attack,acid=rank('acid'),slobber=acid?0:rank('slobber'),shock=acid?0:rank('shock');
  if(a.gland.visible)lobe('gland',visual.glandPosition,a.gland.scale,slobber||rank('spit'));
  if(a.gut.visible)lobe('gut',visual.fusion.center,a.gut.scale.map((v,i)=>v*visual.fusion.scale[i]),acid||shock||rank('bubble'),-1);
  const hand=visual.arms[1],r=slobber||rank('slappy');
  if(r>=3&&hand){const s=hand.handRadius;add('hand1',[hand.end[0]+s*.62,hand.end[1],hand.end[2]],[s*.53,s*.62,s*.46]);if(r>=5)add('hand2',[hand.end[0]-s*.62,hand.end[1],hand.end[2]+s*.2],[s*.48,s*.55,s*.50]);}
  const electric=shock||rank('wiring');
  if(a.antenna.visible&&electric>=3)for(let i=0;i<2;i++){
   const side=i?1:-1,tip=visual.fusion.fused?visual.fusion.tips[i].end:[side*a.antenna.spread,a.antenna.height,0];
   if(i===0||electric>=5)add('antenna'+(i+1),[tip[0],tip[1]-2,tip[2]],[1.7,2.5,1.7]);
  }
 }
 const scale=anatomyProfile(kind).core.map((v,i)=>Number.isFinite(coreScale?.[i])&&coreScale[i]>0?coreScale[i]:v);
 if(['professor','overseer'].includes(kind)&&bossDetail?.active){
  const crest=bossDetail.crestScale;
  for(const [i,x] of [-.31,.31].entries()){
   const p=sculptPoint(x,.86,Math.sqrt(1-x*x-.86*.86),kind);
   add('crest'+(i+1),[p[0]*scale[0],24+p[1]*scale[1],p[2]*scale[2]],[2.6,3.5*crest,2.2]);
  }
 }
 // HP-based reversible surface marks, not persistent wounds or invented hit locations.
 const known=Number.isFinite(hp)&&Number.isFinite(maxHp)&&maxHp>0;
 const damage=known?1-Math.max(0,Math.min(1,hp/maxHp)):0;
 if(damage>=.30){
  const mark=(key,x,y,r)=>{const p=sculptPoint(x,y,Math.sqrt(1-x*x-y*y),kind);add(key,[p[0]*scale[0],24+p[1]*scale[1],p[2]*scale[2]],[r,r*.65,r*.30]);};
  mark('scar1',variant.scarSide*.48,-.12,1.1+damage);
  if(damage>=.65)mark('scar2',-variant.scarSide*.43,-.42,1+damage*.8);
 }
 // Optional accents must not force a new limb pose or shift authoritative anatomy.
 if(kind==='player'&&visual?.death?.active)for(const [key,slot] of Object.entries(slots)){
  const bottom=ellipsoidFloorLift(slot.center,slot.scale,visual.body).bottom;
  if(!Number.isFinite(bottom)||bottom<-.001)delete slots[key];
 }
 return {variant,damage,slots};
}

export function createCreatureDetailRig(kind,parent,makeMesh){
 const nodes={},keys=detailSlots(kind);
 let disposed=false;
 try{for(const key of keys){const node=makeMesh(parent,key);nodes[key]=node;node.visible=false;}}
 catch(error){for(const n of Object.values(nodes))parent.remove(n);throw error;}
 return {update(details,enabled=true){
  if(disposed)throw new Error('Creature detail rig disposed');
  for(const key of keys){const n=nodes[key],p=enabled?details.slots[key]:null;n.visible=!!p;if(p){n.position.set(...p.center);n.scale.set(...p.scale);}}
 },reset(){if(disposed)return false;for(const n of Object.values(nodes))n.visible=false;return true;},
 dispose(){if(disposed)return false;disposed=true;for(const n of Object.values(nodes))parent.remove(n);return true;}};
}
