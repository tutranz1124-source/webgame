// G08D1: one run-local consumer of authoritative impact receipts, never a combat clock.
const COLORS=Object.freeze({contact:0xd4bf8a,spit:0xb3db79,slap:0xefb47b,bubble:0x82dbca,electric:0xa5efff,charge:0xe2a18b,blast:0xf0a668,hostile:0xf19677});
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function impactColor(event){
 return event.target===-1?0xff9385:typeof event.kind==='string'&&Object.hasOwn(COLORS,event.kind)?COLORS[event.kind]:COLORS.contact;
}
function valid(e,elapsed){
 return !!e&&Number.isSafeInteger(e.id)&&e.id>0&&Number.isSafeInteger(e.target)&&e.target>=-1&&
 [e.born,e.x,e.y,e.dx,e.dy,e.amount].every(Number.isFinite)&&e.born>=0&&e.born<=elapsed+1e-7&&e.amount>0&&typeof e.dead==='boolean';
}
export function createCombatFeedback(){
 let watermark=0,hurt=null,invalid=0,duplicates=0,unknown=0;
 return {
  consume(batch,elapsed,{killed=false,collected=false}={}){
   const events=[],seen=new Set();let next=watermark,lastHurt=null,lastHit=null;
   if(Number.isFinite(elapsed))for(const e of Array.isArray(batch)?batch:[]){
    if(!valid(e,elapsed)){invalid++;continue;}
    if(e.id<=watermark||seen.has(e.id)){duplicates++;continue;}
    seen.add(e.id);next=Math.max(next,e.id);events.push(e);
    if(typeof e.kind!=='string'||!Object.hasOwn(COLORS,e.kind))unknown++;
    if(e.target===-1){if(!lastHurt||e.id>lastHurt.id)lastHurt=e;}
    else if(!lastHit||e.id>lastHit.id)lastHit=e;
   }
   watermark=next;
   if(lastHurt)hurt=lastHurt.dead?null:{born:lastHurt.born,amount:lastHurt.amount,dx:lastHurt.dx,dy:lastHurt.dy};
   const kind=lastHit?.kind;
   const cue=lastHurt?'hurt':killed?'kill':collected?'gold':lastHit?(typeof kind==='string'&&Object.hasOwn(COLORS,kind)&&kind!=='contact'?kind:'hit'):null;
   return {events,cue};
  },
  cameraOffset(elapsed,{enabled=false,reduced=false,paused=false,terminal=false}={}){
   if(!enabled||reduced||paused||terminal||!Number.isFinite(elapsed)){hurt=null;return {x:0,z:0};}
   if(!hurt)return {x:0,z:0};
   const age=elapsed-hurt.born;
   if(age<0||age>=.18){hurt=null;return {x:0,z:0};}
   const n=Math.hypot(hurt.dx,hurt.dy);
   if(n<1e-8)return {x:0,z:0};
   const strength=2.4*clamp(Math.sqrt(hurt.amount)/5,0,1)*Math.sin(Math.PI*age/.18);
   return {x:hurt.dx/n*strength,z:hurt.dy/n*strength};
  },
  clearCamera(){hurt=null;},
  reset(){watermark=0;hurt=null;invalid=0;duplicates=0;unknown=0;},
  diagnostics(){return {watermark,invalid,duplicates,unknown};}
 };
}
