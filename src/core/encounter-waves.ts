// G08A4.3: authored, bounded pacing. No spawn backlog, reward or clock ownership.
import {encounterBand} from './encounters.ts';
import {BOSS_RULES} from './boss-director.ts';
export type WavePhase='pressure'|'breather'|'boss'|'cleanup';
export type WaveRole='normal'|'charger'|'shooter';
export const WAVE_RULES=Object.freeze({period:60,pressure:48,breatherInterval:2.4,breatherThreatFactor:.6,pressureIntervalFactor:.9,shooterCap:1,chargerCap:2});
export const WAVE_ROSTERS=Object.freeze([
 Object.freeze(['normal'] as const),
 Object.freeze(['normal','charger','normal','normal'] as const),
 Object.freeze(['normal','shooter','normal','charger','normal'] as const),
 Object.freeze(['charger','normal','shooter','normal','normal','charger'] as const)
]);
export function waveSnapshot(elapsed:number,bossSpawned=false,bossCleared=false){
 const t=Number.isFinite(elapsed)?Math.max(0,elapsed):0,band=encounterBand(t);
 const index=Math.min(8,Math.floor(t/WAVE_RULES.period)),start=index*WAVE_RULES.period;
 const phase:WavePhase=bossCleared?'cleanup':bossSpawned||t>=BOSS_RULES.appearAt?'boss':t-start<WAVE_RULES.pressure?'pressure':'breather';
 const endsAt=phase==='pressure'?start+WAVE_RULES.pressure:phase==='breather'?start+WAVE_RULES.period:null;
 const rosterIndex=t<90?0:t<165?1:t<240?2:3;
 const roster:readonly WaveRole[]=WAVE_ROSTERS[rosterIndex];
 const interval=phase==='breather'?WAVE_RULES.breatherInterval:phase==='pressure'?band.interval*WAVE_RULES.pressureIntervalFactor:BOSS_RULES.addInterval;
 const threat=phase==='breather'?Math.floor(band.threat*WAVE_RULES.breatherThreatFactor):band.threat;
 return Object.freeze({index:index+1,phase,startedAt:phase==='breather'?start+WAVE_RULES.pressure:phase==='pressure'?start:Math.min(t,BOSS_RULES.appearAt),endsAt,interval,threat,roster,chargers:Math.min(band.chargers,WAVE_RULES.chargerCap),shooters:Math.min(band.shooters,WAVE_RULES.shooterCap)});
}
/** Roster advances on accepted ordinary spawn only; unavailable role falls back to normal. */
export function waveRole(w:ReturnType<typeof waveSnapshot>,cursor:number,threat:number,chargers:number,shooters:number):WaveRole{
 if(w.phase!=='pressure'||!Number.isSafeInteger(cursor)||cursor<0)return 'normal';
 const role=w.roster[cursor%w.roster.length];
 if(threat+3>w.threat)return 'normal';
 if(role==='charger'&&chargers<w.chargers)return role;
 if(role==='shooter'&&shooters<w.shooters)return role;
 return 'normal';
}

// G14 experiment: widen the early attack opportunity window, then restore
// authored cadence. No kill/XP/HP dependence, spawn debt or additional rewards.
export const BRIDGE_OPENING_PACING=Object.freeze({holdUntil:20,endAt:45,interval:1.8});
export function bridgeOpeningWave(w:ReturnType<typeof waveSnapshot>,elapsed:number):ReturnType<typeof waveSnapshot>{
 if(w.phase!=='pressure'||!Number.isFinite(elapsed)||elapsed<0||elapsed>=BRIDGE_OPENING_PACING.endAt)return w;
 const mix=Math.max(0,(elapsed-BRIDGE_OPENING_PACING.holdUntil)/(BRIDGE_OPENING_PACING.endAt-BRIDGE_OPENING_PACING.holdUntil));
 const interval=Math.max(w.interval,BRIDGE_OPENING_PACING.interval+(w.interval-BRIDGE_OPENING_PACING.interval)*mix);
 return interval===w.interval?w:Object.freeze({...w,interval});
}
