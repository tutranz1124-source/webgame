// Presentation variants decorate a single confirmed contact. Related receipts
// select its appearance; they never create a second hit or replay its damage.
export function evolvedContactVariant(snapshot,contact,events) {
 if(snapshot.combatEvolution?.profile!=='g20'||contact.kind!=='contact'||contact.sourceId!==0||
    contact.targetId<=0||contact.hpDamage<=0||!['hit','fatal'].includes(contact.result))return null;
 if(contact.g23Ultimate&&contact.g23DamageBonus>0)return 'ultimate';
 if(contact.timedCounterBonus>0)return 'timedCounter';
 if(contact.bossExposureBonus>0)return 'bossBreak';
 if(contact.chainBonus>0)return 'chainFinisher';
 if(snapshot.contentProgression?.profile==='g21'&&contact.g21Art&&contact.g21DamageBonus>0){
  if(['titanBrawler','flameMonk','counterGuardian','bladeDancer','stormAssassin','bloodSwordsman','apexPredator','venomReaper','shadowBeast'].includes(contact.g21Evolution))return contact.g21Evolution;
  if(contact.definitionId==='gauntletStraight')return 'titanStrike';
  if(contact.definitionId==='bladeCrossCut')return 'crosswind';
  if(contact.definitionId==='clawRake')return 'bloodHunt';
 }
 if(contact.g20Mastery?.empowered){
  if(contact.g20Mastery.id==='momentum'&&contact.windowId===0)return 'momentum';
  if(contact.g20Mastery.id==='bladeDance')return 'bladeDance';
  if(contact.g20Mastery.id==='predatorFrenzy'&&contact.windowId===0)return 'predatorFrenzy';
 }
 if(events.some(e=>e.kind==='burnApplied'&&e.runId===contact.runId&&e.tick===contact.tick&&e.actorId===contact.targetId&&e.originEventId===contact.eventId))return 'emberFusion';
 if(contact.definitionId==='bladeCrossCut'&&contact.windowId===1)return 'bladeEcho';
 if(contact.definitionId==='gauntletStraight'){
  return contact.counterBonus>0?'counter':contact.windowId===1?'gauntletFollowup':null;
 }
 if(contact.definitionId!=='clawRake')return null;
 const actorMatch=event=>event.runId===contact.runId&&event.tick===contact.tick&&event.actorId===contact.targetId;
 if(events.some(e=>e.kind==='attackInterrupted'&&e.causedByEventId===contact.eventId&&actorMatch(e)))return 'clawInterrupt';
 if(events.some(e=>e.kind==='bleedApplied'&&e.originEventId===contact.eventId&&e.attackId===contact.attackId&&actorMatch(e)))return 'clawBleed';
 return null;
}
