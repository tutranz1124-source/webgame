// Framing affects only presentation. No combat radius, simulation or input changes.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const CAMERA_MODES=Object.freeze(['adaptive','tactical','close']);
export function cameraFraming(width,height,mode='adaptive'){
 const aspect=Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0?width/height:1;
 const selected=CAMERA_MODES.includes(mode)?mode:'adaptive';
 if(selected==='tactical')return {mode:selected,distance:1,fov:43,targetY:0};
 const portrait=clamp((1-aspect)/.55,0,1);
 // Preserve extra horizontal context in narrow viewports without zoom jitter.
 return {mode:selected,distance:selected==='close'?.68+.13*portrait:.87+.10*portrait,
  fov:43+portrait*12,targetY:selected==='close'?16:6};
}
export function sampleCamera(previous,target,dt,reduced=false){
 if(!previous||previous.mode!==target.mode||reduced)return {...target};
 const k=1-Math.exp(-8*clamp(Number.isFinite(dt)?dt:0,0,.25));
 return {...target,distance:previous.distance+(target.distance-previous.distance)*k,
  fov:previous.fov+(target.fov-previous.fov)*k,targetY:previous.targetY+(target.targetY-previous.targetY)*k};
}
