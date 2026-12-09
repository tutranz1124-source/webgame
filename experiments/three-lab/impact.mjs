// Cosmetic reaction envelopes; no physics or gameplay writes.
export const IMPACT_LIFE=.34,MAX_IMPACTS=32;
export function impactPose(event,t,heading,reduced=false){
 const u=Math.max(0,Math.min(1,(t-event.born)/IMPACT_LIFE));
 const strength=Math.min(1,.35+Math.sqrt(Math.max(0,event.amount))*.12);
 const pulse=Math.exp(-7*u)*strength*(1-u),kick=reduced?0:pulse*5;
 const localX=Math.cos(heading)*event.dx-Math.sin(heading)*event.dy;
 const localZ=Math.sin(heading)*event.dx+Math.cos(heading)*event.dy;
 return {u,flash:pulse,offsetX:localX*kick,offsetZ:localZ*kick,compress:reduced?1:1-.22*pulse,spread:reduced?1:1+.14*pulse,tilt:reduced?0:localX*pulse*.22};
}
export function activeImpacts(previous,events,t){
 return [...previous,...events].filter(e=>t>=e.born&&t-e.born<IMPACT_LIFE).slice(-MAX_IMPACTS);
}
export function impactParticle(e,i,t){
 const u=Math.max(0,Math.min(1,(t-e.born)/IMPACT_LIFE)),angle=i*Math.PI/3+e.id*2.39996,dist=(7+i%3*3)*(1-(1-u)**2);
 return {x:e.x+Math.cos(angle)*dist+e.dx*dist*.6,y:8+Math.sin(Math.PI*u)*(9+i%3*3),z:e.y+Math.sin(angle)*dist+e.dy*dist*.6,size:Math.max(.01,2.2*(1-u))};
}
