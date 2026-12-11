// Practice-only combat color grammar; no changes to warning size, timing or visibility.
const BASE=Object.freeze({warning:0xf2aa77,spawn:0xd5ddb4,control:0xb39beb,sweep:0xeeb47b,hostile:0xf19677,warningOpacity:.36,spawnOpacity:.32,controlOpacity:.36,sweepOpacity:.55,sweepPeak:.23});
const CONTRAST=Object.freeze({warning:0xff764d,spawn:0x9cabb5,control:0xd6a3ff,sweep:0x81edda,hostile:0xff7955,warningOpacity:.48,spawnOpacity:.24,controlOpacity:.44,sweepOpacity:.34,sweepPeak:.16});
export function combatContrastEnabled(params,g08){return g08===true&&params.get('practice')==='1'&&params.get('combatContrast')==='1';}
export function combatPalette(enabled){return enabled===true?CONTRAST:BASE;}
export function sweepOpacity(palette,elapsed,born,reduced,streaks){
 if(reduced||!streaks)return palette.sweepOpacity;
 const age=Number.isFinite(elapsed-born)?Math.max(0,Math.min(1,(elapsed-born)/.18)):1;
 return palette.sweepOpacity+palette.sweepPeak*(1-age);
}
export function combatMaterialEvidence(enabled,{warning,spawn,control,sweep,hostile}){
 const read=m=>({color:m.color.getHex(),opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite});
 return {enabled,warning:read(warning),spawn:read(spawn),control:read(control),sweep:read(sweep),hostile:read(hostile)};
}
