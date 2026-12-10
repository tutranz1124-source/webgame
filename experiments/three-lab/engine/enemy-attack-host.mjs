// Read accepted enemy attack snapshots once per frame; never generate combat events.
export function createEnemyAttackReader(params,g08,core,index){
 const enabled=!!(g08&&params.get('practice')==='1'&&params.get('enemyDirector')==='1'&&typeof Object.getOwnPropertyDescriptor(core?.prototype??{},'enemyAttackSnapshots')?.get==='function'&&typeof index==='function');
 return {enabled,read(sim){
  if(!enabled||!sim||sim.defeated||sim.runResult)return new Map();
  return index(sim.enemyAttackSnapshots);
 }};
}
