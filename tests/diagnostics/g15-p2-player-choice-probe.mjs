import {BridgeboundRun, BRIDGEBOUND_V1 as R} from '../../src/core/bridgebound.ts';
// A-owned bounded diagnostic, not a release gate or a claim of subjective fun.
// Run from repository root with Node 22.16:
// node --experimental-strip-types tests/diagnostics/g15-p2-player-choice-probe.mjs
// The simulation uses only legal player commands and actual earned rewards.
// Delayed policies simulate attention latency, not automatic in-game purchases.
const policies = [
  {id:'idle-neutral', order:[], element:null, delay:0},
  {id:'double-only', order:['doubleStrike'], element:null, delay:0},
  {id:'guard-only', order:['ironGuard'], element:null, delay:0},
  {id:'neutral-skills', order:['doubleStrike','ironGuard'], element:null, delay:0},
  {id:'fire-attune-only', order:[], element:'fire', delay:0},
  {id:'earth-attune-only', order:[], element:'earth', delay:0},
  {id:'fire-immediate', order:['doubleStrike','ironGuard','resonantImpact'], element:'fire', delay:0},
  {id:'earth-immediate', order:['doubleStrike','ironGuard','resonantImpact'], element:'earth', delay:0},
  {id:'fire-delayed', order:['doubleStrike','ironGuard','resonantImpact'], element:'fire', delay:900},
  {id:'earth-delayed', order:['doubleStrike','ironGuard','resonantImpact'], element:'earth', delay:900},
];
const horizon=18000;
let checks=0;
const rows=[];
for(const seed of [0,1,2]) for(const policy of policies){
  const run=new BridgeboundRun('choice-probe-'+seed+'-'+policy.id,seed);
  const availability=new Map(),first={},purchases=[],checkpoints={},dead=new Set(),active=new Set();
  let cursor=0,spent=0,xp=0,received=0,direct=0,burn=0,signature=0,guard=0,ward=0,releases=0;
  let attackTicks=0,noTargetTicks=0,lastKill=0,longestKillGap=0,miss=0,hit=0,defeats=0;
  function check(condition,message){
    checks++;
    if(!condition)throw Error(seed+'/'+policy.id+': '+message);
  }
  function ready(key,available,tick){
    if(!available){availability.delete(key);return false;}
    if(!availability.has(key))availability.set(key,tick);
    return tick-availability.get(key)>=policy.delay;
  }
  for(let i=0;i<horizon;i++){
    const p=run.snapshot();
    if(p.earnedSkillPoints>0)first.point??=p.tick;
    if(p.attunementAvailable)first.attuneEligible??=p.tick;
    const next=policy.order.find(id=>!p.skills.find(k=>k.id===id).owned);
    const skill=p.skills.find(k=>k.id===next);
    const buy=next&&ready(next,skill.available,p.tick);
    const attune=policy.element&&ready('element',p.attunementAvailable,p.tick);
    const es=run.step({autoEngage:true,
      ...(buy?{purchase:{runId:p.runId,skillId:next}}:{}),
      ...(attune?{attune:{runId:p.runId,element:policy.element}}:{})});
    const q=run.snapshot();
    check(q.tick===p.tick+1,'one authoritative tick');
    for(const e of es){
      check(e.eventId===++cursor&&e.tick===q.tick&&e.runId===q.runId,'receipt ordering');
      if(e.kind==='ingress'&&e.state==='active'){check(!active.has(e.actorId),'unique admission');active.add(e.actorId);}
      if(e.kind==='skillPurchased'){
        check(buy&&e.skillId===next&&p.availableSkillPoints>=e.cost,'legal purchase');
        check(p.tick-availability.get(next)>=policy.delay,'purchase attention delay');
        purchases.push({id:e.skillId,tick:e.tick});spent+=e.cost;
      }
      if(e.kind==='elementSelected'){
        check(attune&&e.element===policy.element&&p.attunementAvailable,'legal element');
        check(p.tick-availability.get('element')>=policy.delay,'element attention delay');
        first.element=e.tick;
      }
      if(e.kind==='contact'){
        if(e.sourceId===0){direct+=e.hpDamage;if(e.hpDamage>0){hit++;first.hit??=e.tick;check(active.has(e.targetId)&&!dead.has(e.targetId),'live contact');}else miss++;}
        if(e.targetId===0){received+=e.hpDamage;guard+=e.guardMitigation;ward+=e.earthMitigation;check(e.mitigatedDamage===e.guardMitigation+e.earthMitigation,'mitigation sum');}
      }
      if(e.kind==='elementDamage')burn+=e.hpDamage;
      if(e.kind==='signatureDamage')signature+=e.hpDamage;
      if(e.kind==='signatureReleased'){releases++;first.release??=e.tick;}
      if(e.kind==='kill'){
        check(active.has(e.actorId)&&!dead.has(e.actorId),'unique earned kill');
        dead.add(e.actorId);xp+=e.xp;first.kill??=e.tick;
        longestKillGap=Math.max(longestKillGap,e.tick-lastKill);lastKill=e.tick;
      }
      if(e.kind==='defeat')defeats++;
    }
    if(q.player.attack)attackTicks++;
    if(!q.creatures.some(a=>a.targetable))noTargetTicks++;
    check(q.xp===xp&&q.kills===dead.size,'XP/kill conservation');
    check(q.player.hp===R.player.hp-received,'HP conservation');
    check(q.availableSkillPoints===q.earnedSkillPoints-spent&&q.availableSkillPoints>=0,'skill conservation');
    check(q.creatures.length<=R.ingress.maxActors,'actor cap');
    if([3600,7200,10800,14400,18000].includes(q.tick))checkpoints[q.tick/60]={hp:q.player.hp,kills:q.kills};
    if(q.status==='defeat')break;
  }
  const q=run.snapshot();
  longestKillGap=Math.max(longestKillGap,q.tick-lastKill);
  check(defeats===(q.status==='defeat'?1:0),'terminal ownership');
  check(policy.element!==null||q.element===null,'no implicit element');
  check(purchases.length<=policy.order.length,'no implicit purchase');
  check(policy.element==='fire'||burn===0,'burn scope');
  check(policy.element==='earth'||ward===0,'ward scope');
  if(!policy.order.includes('resonantImpact'))check(signature===0&&releases===0,'no unearned signature');
  rows.push({seed,policy:policy.id,status:q.status,tick:q.tick,hp:q.player.hp,kills:q.kills,xp,
    spent,banked:q.availableSkillPoints,first,purchases,direct,burn,signature,guard,ward,releases,hit,miss,
    attackTicks,noTargetTicks,longestKillGap,checkpoints});
}
console.log(JSON.stringify({scope:'A18 P2 auto-engage player choice diagnostic',horizonTicks:horizon,checks,rows}));
