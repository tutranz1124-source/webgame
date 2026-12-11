// D-owned routing adapter. Capture original batches once, only for opt-in review.
export function pilotLinksEnabled(params,g08,director){
 return g08===true&&director===true&&params.get('practice')==='1'&&params.get('pilotImpactLinks')==='1';
}
export function capturePilotBatches(sim,{enabled=false,chitin=false,horn=false}={}){
 if(!enabled)return undefined;
 return {impacts:sim.drainImpacts(),chitin:chitin?sim.drainChitinCues():[],horn:horn?sim.drainHornCues():[]};
}
