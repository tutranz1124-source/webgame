// Framing affects only presentation. No combat radius, simulation or input changes.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const CAMERA_MODES=Object.freeze(['adaptive','tactical','close','hero']);
export function cameraFraming(width,height,mode='adaptive'){
 const aspect=Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0?width/height:1;
 const selected=CAMERA_MODES.includes(mode)?mode:'adaptive';
 if(selected==='tactical')return {mode:selected,distance:1,fov:43,targetY:0};
 const portrait=clamp((1-aspect)/.55,0,1);
 // Experimental hero framing: closer in landscape, conservative width on portrait.
 if(selected==='hero')return {mode:selected,distance:.59+.27*portrait,fov:43+portrait*12,targetY:23-11*portrait};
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

// No ordinary URL can enable a hero review or freeze the game.
export function heroReviewConfig(params,g08){
 const allowed=g08===true&&params.get('practice')==='1';
 return Object.freeze({hero:allowed&&params.get('heroCamera')==='1',freeze:allowed&&params.get('benchmark')==='1'&&params.get('freezeCapture')==='1'});
}
