// G14D23: core authoritative bounds -> owned visual deck; no collision authority.
export function bridgePracticeEnabled(params,{duel,practice,deck}={}){
 return practice===true&&duel===true&&deck===true&&params.get('battlefield')==='bridge'&&params.get('benchmark')!=='1'&&params.get('pistonFixture')!=='1'&&params.get('spineFixture')!=='1';
}
export function bridgeCoreOptions(enabled,preset){
 return enabled===true&&['piston-fist','returning-spine'].includes(preset)?{battlefield:'bridge',cosmeticOnlyGold:true}:{};
}
const keys=['minX','maxX','minZ','maxZ'];
const equal=(a,b)=>keys.every(k=>Number.isFinite(a?.[k])&&a[k]===b?.[k]);
export function createBridgeHost({legacy,factory}){
 let current=null,saved=null;
 function reset(){if(current){const old=current;current=null;try{old.dispose();}finally{saved.forEach((v,i)=>legacy[i].visible=v);saved=null;}}}
 return {sync(sim){
  if(sim?.battlefield!=='bridge'){reset();return {mode:'arena'};}
  const bounds=sim.battleBounds;
  if(!keys.every(k=>Number.isFinite(bounds?.[k]))||bounds.maxX<=bounds.minX||bounds.maxZ<=bounds.minZ)throw Error('Invalid authoritative bridge bounds');
  if(current&&equal(current.layout.bounds,bounds))return {mode:'bridge',bounds:current.layout.bounds,instances:current.layout.instanceCount,drawBudget:current.drawBudget,legacyVisible:legacy.map(n=>n.visible)};
  reset();
  const next=factory(bounds);
  if(!next?.group||!equal(next.layout?.bounds,bounds)){next?.dispose();throw Error('Bridge art bounds mismatch');}
  saved=legacy.map(n=>n.visible);current=next;for(const n of legacy)n.visible=false;
  return {mode:'bridge',bounds:next.layout.bounds,instances:next.layout.instanceCount,drawBudget:next.drawBudget,legacyVisible:legacy.map(n=>n.visible)};
 },dispose:reset};
}
export function bridgeObservation(sim){
 const b=sim.battleBounds,inside=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&p.x>=b.minX&&p.x<=b.maxX&&p.y>=b.minZ&&p.y<=b.maxZ;
 const groups={enemies:sim.enemies.filter(e=>e.hp>0),pickups:sim.pickups,gold:sim.goldDrops,shots:sim.shots,hostile:sim.hostileShots};
 return {elapsed:sim.elapsed,position:{...sim.position},playerInside:inside(sim.position),counts:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length])),outside:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.filter(p=>!inside(p)).length])),kills:sim.kills,xpCollected:sim.runStats.xpCollected};
}

// Optional A26 policy; selected only for the actual authoritative bridge run.
export function bridgeAutoMode(params,bridgeEnabled,sim){
 return bridgeEnabled===true&&sim?.battlefield==='bridge'&&params.get('bridgeAuto')==='anchored'?'anchored':'standard';
}

// A28: explicit opening cadence, only on a real selected bridge starter.
// Preserve the caller's existing Gold policy and every non-bridge/default path.
export function bridgeOpeningOptions(params,bridgeEnabled,preset,cosmeticOnlyGold){
 return cosmeticOnlyGold===true&&bridgeCoreOptions(bridgeEnabled,preset).battlefield==='bridge'&&params.get('bridgeOpening')==='paced'?{encounterWaves:true,bridgeOpeningPacing:true}:{};
}

// A29 approval covers compact geometry with paced opening and cosmetic-only Gold.
// Wide stays the default and invalid requests do not activate compact mode.
export function bridgeSizeOptions(params,bridgeEnabled,preset,cosmeticOnlyGold){
 return bridgeOpeningOptions(params,bridgeEnabled,preset,cosmeticOnlyGold).bridgeOpeningPacing===true&&params.get('bridgeSize')==='compact'?{bridgeSize:'compact'}:{};
}
export function bridgeDeckLabel(bounds){
 const w=bounds.maxX-bounds.minX,h=bounds.maxZ-bounds.minZ;
 return 'Containment bridge · '+w+' × '+h;
}
