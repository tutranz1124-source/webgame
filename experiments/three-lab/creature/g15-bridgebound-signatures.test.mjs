import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceBridgeboundSignatures,sampleBridgeboundSignatures} from './animation/bridgebound-signatures.mjs';
function verify(advance,sample,assert){
 const s={mode:'bridgebound',version:1,runId:'signature',tick:10,status:'running',element:'earth',signature:{id:'seismicFist',unlocked:true,charge:0,chargeRequired:1,radius:46,maxTargets:3,damage:16}};
 const e=(eventId,kind,extra)=>({runId:s.runId,tick:10,eventId,kind,...extra});
 const origin=e(1,'contact',{sourceId:0,targetId:1,attackId:8,hand:'left',windowId:1,result:'hit',hpDamage:16,element:'earth',targetPosition:{x:600,y:600}});
 const release=e(2,'signatureReleased',{signature:'seismicFist',element:'earth',originEventId:1,attackId:8,center:origin.targetPosition,radius:46,targetIds:[1,2]});
 const hit=(eventId,actorId,position,fatal)=>e(eventId,'signatureDamage',{signature:'seismicFist',element:'earth',originEventId:1,releaseEventId:2,attackId:8,sourceId:0,actorId,targetPosition:position,hpDamage:16,targetHp:fatal?0:20,result:fatal?'fatal':'hit'});
 const h1=hit(3,1,{x:600,y:600},true),h2=hit(4,2,{x:630,y:600},false),interrupt=e(5,'attackInterrupted',{actorId:2,causedByEventId:4});
 const batch=[origin,release,h1,h2,interrupt],a=advance(null,s,batch);
 assert(a.released.length===1&&a.released[0].targets.length===2,'complete receipt join');
 assert(a.released[0].targets[0].fatal&&a.released[0].targets[1].interrupted,'fatal and interruption provenance');
 assert(a.released[0].hand==='left'&&a.released[0].windowId===1,'actual strike hand');
 assert(advance(a.state,s,batch).released.length===0,'duplicate suppression');
 assert(advance(null,s,[origin,release,h1]).released.length===0,'incomplete targets');
 assert(advance(null,s,[origin,release,h1,{...h2,targetPosition:{x:800,y:600}}]).released.length===0,'outside radius');
 assert(advance(null,s,[{...origin,result:'miss',hpDamage:0},release,h1,h2]).released.length===0,'miss origin');
 assert(advance(null,s,[release,h1,h2]).gap,'missing receipt');
 assert(advance(a.state,{...s,runId:'next'},[]).state.releases.length===0,'reset');
 let state=a.state;
 for(let tick=10;tick<=34;tick++){
  state=advance(state,{...s,tick},[]).state;
  const q=sample(state,{runId:s.runId,tick});
  if(tick<34){assert(q.releases.length===1,'bounded duration');assert(q.releases[0].visualRadius<=46&&q.releases[0].weight<=1,'bounded amplitude');}
  else assert(q.releases.length===0,'expired');
  assert(JSON.stringify(q)===JSON.stringify(sample(state,{runId:s.runId,tick})),'same tick stable');
 }
 const charge=e(2,'signatureCharged',{signature:'seismicFist',element:'earth',originEventId:1,charge:1,chargeRequired:1});
 const guard={...origin,sourceId:2,targetId:0,earthMitigation:3,element:null};
 assert(advance(null,{...s,signature:{...s.signature,charge:1}},[guard,charge]).charged.length===1,'actual ward charge');
 assert(advance(null,s,[{...guard,earthMitigation:0},charge]).charged.length===0,'no invented ward');
}
test('signature cue joins, replay and bounded envelope',()=>verify(advanceBridgeboundSignatures,sampleBridgeboundSignatures,(v,m)=>assert.ok(v,m)));
