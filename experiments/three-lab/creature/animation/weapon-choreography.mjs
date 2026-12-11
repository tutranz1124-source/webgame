// G14B29: distinct torso signatures on accepted starter releases.
// Existing starter arm trajectory and exact receipt validation remain unchanged.
// Replaces B21 grounded Piston torso accent; no new clock or gameplay writes.
import {sampleStarterMotion} from './starter-motion.mjs';
const freeze=Object.freeze;
const bound=(v,a,b)=>Math.max(a,Math.min(b,v));
const neutral=()=>freeze({pitch:0,roll:0,bodyY:0,clips:freeze([])});
export function sampleWeaponChoreography({enabled=false,starterInput=null,moving=false,neutral:muted=false,terminal=false}={}){
 if(enabled!==true||muted||terminal||!starterInput)return neutral();
 const m=sampleStarterMotion(starterInput);
 // Piston drive, Spine counterbalance, Mortar recoil, Carapace compression.
 // Arc follows accepted snapshot progress; catch remains existing arm-only.
 const profiles=[
  ['pistonFist',m.piston,c=>[.105*c.dz*(1-.5*c.arc),-.09*c.dx*(1-.4*c.arc)+.018,-.72*(.4+.6*c.arc)]],
  ['returningSpine',m.spine,c=>[-.045*c.dz+.075*c.dz*c.arc,.08*c.dx-.035*(1-c.arc),-.35*c.arc]],
  ['sporeMortar',m.mortar,c=>[-.075*c.dz*(1-.55*c.arc),.045*c.dx,-.85*(.65+.35*c.arc)]],
  ['reactiveCarapace',m.carapace,c=>[.055*c.dz,-.065*c.dx,-.98*(.75+.25*c.arc)]]
 ];
 let remaining=1,pitch=0,roll=0,bodyY=0;const clips=[];
 for(const [weapon,c,profile] of profiles){
  if(!c||remaining<=0)continue;
  const weight=remaining*c.weight;remaining-=weight;
  const rank=starterInput.progression[weapon],gain=weight*(.8+.05*(rank-1))*(moving?.6:1);
  const q=profile(c);pitch+=q[0]*gain;roll+=q[1]*gain;bodyY+=q[2]*gain;
  clips.push(freeze({weapon,attackId:c.id,weight}));
 }
 return freeze({pitch:bound(pitch,-.11,.11)||0,roll:bound(roll,-.10,.10)||0,bodyY:bound(bodyY,-1,0)||0,clips:freeze(clips)});
}
