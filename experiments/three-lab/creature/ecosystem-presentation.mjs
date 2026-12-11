// Map authoritative gameplay roles to existing lightweight visual rigs and independent markers.
export function tacticalVisual(e){
 if(e.tactical?.kind==='tank')return {rig:'armored',marker:'tank'};
 if(e.tactical?.kind==='support')return {rig:'support',marker:'medic'};
 if(e.tactical?.kind==='controller')return {rig:'toxic',marker:'controller'};
 if(e.exploder)return {rig:'toxic',marker:'exploder'};
 if(e.splitter==='parent')return {rig:'armored',marker:'splitter'};
 if(e.splitter==='child')return {rig:'swarm',marker:'fragment'};
 return null;
}
export function controlWarning(e,zone,t,windup){
 if(!zone||zone.sourceId!==e.id||t>=zone.endsAt||![zone.x,zone.y,zone.radius,zone.startsAt,zone.endsAt,t,windup].every(Number.isFinite)||zone.radius<=0||windup<=0)return null;
 const active=t>=zone.startsAt;
 return {kind:'circle',attackKind:active?'control-active':'control-windup',x:zone.x,z:zone.y,radius:zone.radius,progress:active?1:Math.max(0,Math.min(1,1-(zone.startsAt-t)/windup))};
}
export function shieldVisible(e,t){return !!e.shield&&e.shield.hp>0&&e.shield.expiresAt>t&&e.hp>0&&(e.emergesAt??0)<=t;}
