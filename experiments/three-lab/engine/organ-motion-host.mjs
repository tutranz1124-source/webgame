// B owns spring sampling; C owns validation and clearance. D only forwards.
export function organMotionInput(visual,{director=false,reduced=false,terminal=false}={}){
 if(!director||reduced||terminal)return undefined;
 return visual?.organMotion;
}
export function organMotionEvidence(input,clearance){
 // Diagnostic copy only; no mutation or alternative scale computation.
 const channels=Object.fromEntries(Object.entries(input??{}).map(([id,row])=>[id,{strain:row.strain,scale:[...row.scale]}]));
 const layouts=(clearance?.layouts??[]).filter(r=>Object.hasOwn(channels,r.id)).map(r=>({id:r.id,coreScale:[...r.coreScale]}));
 return {channels,layouts};
}
