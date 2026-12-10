// Art-only numeric coefficients, not skin IDs or ownership. Sample on the
// original unit sphere so pigment follows sculpt/morph without a UV seam.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const strength=n=>typeof n==='number'&&Number.isFinite(n)?clamp(n,0,1):0;
const smooth=n=>{const u=clamp(n,0,1);return u*u*(3-2*u);};
export function createPlayerSkinPattern(raw){
 const bands=strength(raw?.bands),mottle=strength(raw?.mottle);
 if(!bands&&!mottle)return null;
 return (x,y,z)=>{
  if(![x,y,z].every(Number.isFinite))return 1;
  // Fade to zero at the front of the face. Dark pigment remains bounded
  // even when both layers overlap; no glow or weapon color is introduced.
  const dorsal=smooth((.25-z)/.95),upper=.55+.45*smooth((y+1)/2);
  const band=.5+.5*Math.cos(9*y+3*x+1.2*Math.sin(4*z));
  const spot=Math.pow(.5+.5*Math.sin(11*x+5*z)*Math.cos(10*y-3*z),3);
  return 1-dorsal*upper*(.12*bands*band*band+.08*mottle*spot);
 };
}
