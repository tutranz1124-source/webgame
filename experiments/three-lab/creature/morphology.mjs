// Render-only anatomy recipes. Ranks are read from authoritative progression.
const WEAPONS = ['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone','acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn'];
const PASSIVES = ['speed','health','attack','membrane','regeneration','serratedTissue','adaptiveMembrane'];
export const VISUAL_RANK_CAPS=Object.freeze(Object.fromEntries([...WEAPONS.map(id=>[id,5]),...PASSIVES.map(id=>[id,3])]));
export const MORPH_KEYS = Object.freeze([...WEAPONS,...PASSIVES]);

function readRanks(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new TypeError('Expected progression snapshot');
  const ranks = {};
  for (const id of MORPH_KEYS) {
    const n = p[id] === undefined ? 0 : p[id], max = VISUAL_RANK_CAPS[id];
    if (!Number.isInteger(n) || n < 0 || n > max) throw new RangeError('Invalid visual rank: '+id);
    ranks[id] = n;
  }
  if (ranks.shock && (ranks.bubble || ranks.wiring)) throw new RangeError('Conflicting fusion snapshot');
  if(ranks.slobber&&(ranks.spit||ranks.slappy)) throw new RangeError('Conflicting Slobber snapshot');
  if(ranks.acid&&(ranks.spit||ranks.bubble||ranks.shock||ranks.slobber))throw new RangeError('Conflicting Acid snapshot');
  const consumed=new Set();
  for(const [id,inputs] of [['shock',['bubble','wiring']],['slobber',['spit','slappy']],['acid',['spit','bubble']],['handshake',['slappy','wiring']],['neural',['spit','wiring']],['kinetic',['slappy','speed']],['fortress',['bubble','health']]])if(ranks[id])for(const input of inputs){if(ranks[input]||consumed.has(input))throw new RangeError('Conflicting fusion snapshot');consumed.add(input);}
  return ranks;
}

// Details are decorative lobes/plates/nodes, NOT independently firing organs.
// Offsets and scales are in unscaled parent-organ local coordinates, in world units.
const detail = (id, shape, offset, scale, material) => ({id,shape,offset,scale,material});
function organ(id, socket, neck, rank, shape, scale, material, details) {
  return {id,socket,neck,rank,shape,scale,material,neckSize:1+.12*(rank-1),details};
}
function gland(r) {
  const d=[];
  if(r>=2) d.push(detail('ridge','ridge',[0,6,0],[2.5,2.7,2.5],'skin'));
  if(r>=3) d.push(detail('lobe-left','lobe',[-6,1,0],[3,3,2.5],'gland'));
  if(r>=4) d.push(detail('lobe-right','lobe',[6,2,0],[3,3,2.5],'gland'));
  if(r>=5) d.push(detail('crown','ridge',[0,8,0],[3,2,2.5],'skin'));
  return organ('spit','gland','gland',r,r>=5?'crowned-gland':r>=3?'lobed-gland':'gland',[5+.5*r,5+.7*r,5+.3*r],'gland',d);
}
function arm(r) {
  const d=[];
  if(r>=2) d.push(detail('knuckle','plate',[0,6,0],[3,2,2.5],'skin'));
  if(r>=3) d.push(detail('side-lobe','lobe',[6,0,0],[3,3,2],'skin'));
  if(r>=4) d.push(detail('guard','plate',[-6,0,0],[3,3,2],'skin'));
  if(r>=5) d.push(detail('crest','ridge',[0,7,0],[3,2,3],'skin'));
  return organ('slappy','armRight','arm',r,r>=5?'hammer-fist':r>=3?'club':'fist',[4+.8*r,4+.6*r,4+.4*r],'skin',d);
}
function gut(r, shock) {
  const m=shock?'charged':'bubble',d=[];
  if(r>=2) d.push(detail('rib','ridge',[0,9,0],[5,3,4],'skin'));
  if(r>=3) d.push(detail('sac-left','lobe',[-7,1,0],[4,4,3],m));
  if(r>=4) d.push(detail('sac-right','lobe',[7,2,0],[4,4,3],m));
  if(r>=5) d.push(detail('mantle','plate',[0,11,0],[5,2,4],'skin'));
  if(shock) d.push(detail('conductor','node',[0,10,0],[2,2,2],'electric'));
  return organ(shock?'shock-gut':'bubble','gut','gut',r,shock?(r>=5?'crowned-resonator':'resonator'):r>=5?'mantled-sac':r>=3?'lobed-sac':'sac',[7+.45*r,8+.7*r,7+.4*r],m,d);
}
function antenna(r, side, shock) {
  const sign=side==='Left'?-1:1,d=[];
  if(r>=2) d.push(detail('node','node',[sign*3.5,-1,0],[1.4,1.4,1.4],'electric'));
  if(r>=3) d.push(detail('branch','spur',[sign*4,0,0],[1.5,3,1],'skin'));
  if(r>=4) d.push(detail('branch-node','node',[sign*4,3,0],[1.2,1.2,1.2],'electric'));
  if(r>=5) d.push(detail('collar','ridge',[0,-5,0],[2.2,1.5,2.2],'skin'));
  return organ((shock?'shock-':'wiring-')+side.toLowerCase(),'antenna'+side,'antenna',r,r>=5?'crowned-tip':r>=3?'branched-tip':'tip',[3+.25*r,3+.5*r,3+.25*r],'electric',d);
}

// Acid Trail is a rear-facing secretion organ, not Acid Pop's side gut.
// No projectile, new hit area, or extra weapon event is created by anatomy.
function secretion(r){
 const d=[detail('vent','band',[0,4.6,0],[2.3,1.1,2.3],'plate')];
 if(r>=2)d.push(detail('vent-rim','ridge',[0,5.4,0],[1.8,.8,1.8],'acid'));
 if(r>=3)d.push(detail('reservoir-left','lobe',[-4.2,0,0],[2.8,3.1,2.5],'acid'));
 if(r>=4)d.push(detail('reservoir-right','lobe',[4.2,0,0],[2.8,3.1,2.5],'acid'));
 if(r>=5)d.push(detail('vent-collar','plate',[0,6.4,0],[3,.9,3],'plate'));
 return organ('acidTrail','secretionRear','gland',r,r>=5?'secretion-crown':r>=3?'secretion-lobed':'secretion-pod',[3.5+.35*r,3.5+.45*r,4+.3*r],'acid',d);
}
// A7.2 seed launcher: one permanent organ, ornamental husks are not
// independent projectiles, infections, or gameplay charges.
function seedPod(r){
 const d=[detail('husk-tip','spur',[0,6.2,0],[1.8,2.1,1.8],'ivory')];
 if(r>=2)d.push(detail('husk-rib','ridge',[0,1.5,3.4],[2.5,3.8,1.6],'plate'));
 if(r>=3)d.push(detail('seed-left','lobe',[-3.4,1,0],[2,3.6,2],'ivory'));
 if(r>=4)d.push(detail('seed-right','lobe',[3.4,1,0],[2,3.6,2],'ivory'));
 if(r>=5)d.push(detail('husk-crown','ridge',[0,7.7,0],[2.6,1.5,2.6],'plate'));
 return organ('parasiteSeeds','seedShoulder','gland',r,r>=5?'seed-crown':r>=3?'seed-cluster':'seed-husk',[2.8+.25*r,4.8+.55*r,2.8+.25*r],'gland',d);
}
// A7.4: dorsal exhaust cluster. Decorative pores never emit independent
// attacks; all exposures originate from the actual core pulse.
function toxicCluster(r){
 const d=[detail('exhaust-center','band',[0,4.2,0],[2.4,1.1,2.4],'plate')];
 if(r>=2)d.push(detail('exhaust-left','node',[-3.1,2,0],[1.3,1.7,1.3],'toxic'));
 if(r>=3)d.push(detail('exhaust-right','node',[3.1,2,0],[1.3,1.7,1.3],'toxic'));
 if(r>=4)d.push(detail('exhaust-rear','ridge',[0,1,-3.4],[2.6,2.4,1.4],'toxic'));
 if(r>=5)d.push(detail('exhaust-collar','band',[0,5.1,0],[2.6,.7,2.6],'ivory'));
 return organ('toxicGlands','toxicDorsal','gland',r,r>=5?'toxic-crown':r>=3?'toxic-cluster':'toxic-vent',[3.2+.24*r,3.1+.25*r,3.2+.24*r],'toxic',d);
}
// A7.5: a single tapered conductive horn with insulating collars.
// Not an aim solver, beam origin, or damage corridor.
function electricHorn(r){
 const d=[detail('insulator','band',[0,-2,0],[2.5,1.5,2.5],'ivory')];
 if(r>=2)d.push(detail('conductor-rib','ridge',[0,1,1.8],[1.3,2.5,1.1],'charged'));
 if(r>=3)d.push(detail('root-collar','band',[0,-3.4,0],[2.6,1,2.6],'plate'));
 if(r>=4)d.push(detail('conductor-rib-rear','ridge',[0,2,-1.8],[1.3,2.7,1.1],'charged'));
 if(r>=5)d.push(detail('distal-collar','band',[0,5.6,0],[1.4,.75,1.4],'ivory'));
 return organ('bioelectricHorn','hornShoulder','gland',r,r>=5?'horn-crowned':r>=3?'horn-ribbed':'horn-tapered',[2.2+.17*r,4.3+.48*r,2.2+.17*r],'electric',d);
}
// Body multipliers are relative to the unmodified anatomy profile. Apply once;
// replace the previous health expansion if adopted, don't stack both.
export function creatureMorphology(progression) {
  const ranks=readRanks(progression), organs=[];
  if(ranks.spit) organs.push(gland(ranks.spit));
  if(ranks.slappy) organs.push(arm(ranks.slappy));
  if(ranks.slobber){
    const a=arm(ranks.slobber),g=gland(ranks.slobber);
    organs.push({...a,id:'slobber-arm'});
    organs.push({...g,id:'slobber-gland',neckSize:.55+.06*(ranks.slobber-1)});
  }
  if(ranks.bubble) organs.push(gut(ranks.bubble,false));
  if(ranks.acidTrail) organs.push(secretion(ranks.acidTrail));
  if(ranks.parasiteSeeds) organs.push(seedPod(ranks.parasiteSeeds));
  if(ranks.toxicGlands) organs.push(toxicCluster(ranks.toxicGlands));
  if(ranks.bioelectricHorn) organs.push(electricHorn(ranks.bioelectricHorn));
  if(ranks.acid){const a=gut(ranks.acid,false);organs.push({...a,id:'acid-gut',shape:'acid-sac',material:'acid',details:a.details.map(d=>({...d,material:d.material==='bubble'?'acid':d.material}))});}
  if(ranks.shock) organs.push(gut(ranks.shock,true));
  const electric=ranks.shock||ranks.wiring;
  if(electric) for(const side of ['Left','Right']) organs.push(antenna(electric,side,!!ranks.shock));
  if(ranks.handshake){
    const r=ranks.handshake,a=arm(r);
    organs.push({...a,id:'handshake-arm',shape:r>=5?'hammer-fist':r>=3?'club':'fist',material:'charged',details:[...a.details,detail('conductor','node',[0,2,3],[2,2,2],'electric')]});
  }
  if(ranks.neural){
    const r=ranks.neural,g=gland(r);
    organs.push({...g,id:'neural-gland',shape:r>=5?'neural-crown':r>=3?'neural-lobed':'neural-pod',material:'charged',details:[...g.details,detail('nerve-node','node',[0,3,2],[2,2,2],'electric')]});
  }
  if(ranks.kinetic){
    const r=ranks.kinetic,a=arm(r);
    organs.push({...a,id:'kinetic-arm',shape:r>=5?'hammer-fist':r>=3?'club':'fist',details:[...a.details,detail('tendon','band',[0,-1,0],[3.2,1,3.2],'plate')]});
  }
  if(ranks.fortress){
    const r=ranks.fortress,g=gut(r,false);
    organs.push({...g,id:'fortress-gut',shape:r>=5?'fortress-crown':r>=3?'fortress-lobed':'fortress-pod',material:'plate',details:[...g.details,detail('membrane','node',[0,4,3],[2.2,2.2,2.2],'bubble')]});
  }
  const health=ranks.fortress?3:ranks.health,speed=ranks.kinetic?3:ranks.speed,attack=ranks.attack;
  const appendages=[...(ranks.tendril?[{id:'tendril',form:'tendril',rank:ranks.tendril}]:[]),...(ranks.bone?[{id:'bone',form:'spines',rank:ranks.bone}]:[])];
  return {ranks,organs,appendages,body:{scale:[1+.06*health,1+.035*health,1+.06*health],skinPlates:health,legTaper:1-.06*speed,legBands:speed,nerveRidges:attack,membraneLayers:ranks.membrane,regenNodes:ranks.regeneration,...(ranks.serratedTissue?{serratedRidges:ranks.serratedTissue}:{}),...(ranks.adaptiveMembrane?{adaptivePanels:ranks.adaptiveMembrane}:{})}};
}

// Stable identity allows the renderer to retain nodes between rank upgrades.
// Fusion removes consumed IDs and adds new IDs; no speculative recipe resolution.
export function morphologyDelta(previous,next) {
  const a=new Map(previous.organs.map(o=>[o.id,o])),b=new Map(next.organs.map(o=>[o.id,o]));
  return {added:next.organs.filter(o=>!a.has(o.id)).map(o=>o.id),removed:previous.organs.filter(o=>!b.has(o.id)).map(o=>o.id),changed:next.organs.filter(o=>a.has(o.id)&&a.get(o.id).rank!==o.rank).map(o=>o.id),bodyChanged:JSON.stringify(previous.body)!==JSON.stringify(next.body)};
}
