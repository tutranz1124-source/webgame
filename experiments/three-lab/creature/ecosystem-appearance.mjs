// Read-only visual identity from actual A22 projectile/target snapshots.
export function bubbleVisualKind(bubble){
 if(bubble?.acid===true)return 'acid';
 if(bubble?.charge)return 'shock';
 return 'bubble';
}
export function conductiveAppearance(enemy,elapsed,reduced=false){
 const active=Number.isFinite(elapsed)&&Number.isFinite(enemy?.conductiveUntil)&&enemy.conductiveUntil>elapsed&&enemy.hp>0&&(enemy.emergesAt??0)<=elapsed;
 return {active,pulse:active?(reduced?.65:.65+.25*Math.sin(elapsed*8)):0};
}
export function sampleAcidMorph(previous,input){
 const {attack,glandPosition,time,reduced=false,quiet=false,reset=false}=input;
 const t=Number.isFinite(time)?time:0,acid=attack.gut.acid===true;
 const old=!reset&&previous&&t>=previous.time?previous:null;
 const clamp=v=>Math.max(0,Math.min(1,v));
 const mix=(a,b,k)=>k===0?a.slice():k===1?b.slice():a.map((v,i)=>v+(b[i]-v)*k);
 let origin=acid?old?.origin??null:null,started=acid?old?.started??null:null;
 if(acid&&old&&!old.acid&&old.gutVisible&&old.glandVisible){
  started=t;origin={gut:old.gutScale.slice(),gland:old.glandScale.slice(),position:old.glandPosition.slice()};
 }
 if(reduced||quiet){origin=null;started=null;}
 const progress=acid?(started===null?1:clamp((t-started)/.64)):0,k=progress*progress*(3-2*progress);
 const gutScale=origin?mix(origin.gut,attack.gut.scale,k):attack.gut.scale.slice();
 const residual=origin&&progress<1?{center:mix(origin.position,[-10,20,-1],k),scale:origin.gland.map(v=>v*(1-k))}:null;
 if(progress===1){origin=null;started=null;}
 return {state:{time:t,acid,origin,started,gutVisible:attack.gut.visible,glandVisible:attack.gland.visible,gutScale:gutScale.slice(),glandScale:attack.gland.scale.slice(),glandPosition:glandPosition.slice()},progress,gutScale,residual};
}
