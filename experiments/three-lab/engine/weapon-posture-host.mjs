// D41: melee-first optional accepted-release torso study; no combat or save writes.
export function meleePostureEnabled(params,{profile,biped,arms,piston}={}){
 return profile===true&&biped===true&&arms===true&&piston===true&&params.get('meleePosture')==='1';
}
export function meleePostureInput({enabled,preset,combat,visual,starterInput,terminal}={}){
 if(enabled!==true||preset!=='piston-fist'||combat!==true||terminal||!visual?.animation||!starterInput||visual.attack?.gland?.visible===true&&visual.attack.gland.attachment==='dominant-hand')return null;
 // Preserve the accepted packet and progression; only select the Piston torso clip.
 // Other weapons continue to use their existing arm and attack director.
 return {...starterInput,heading:visual.animation.heading??starterInput.heading,attacks:(starterInput.attacks??[]).filter(a=>a.weapon==='pistonFist')};
}
