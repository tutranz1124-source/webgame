// Presentation-only host flags. No simulation, wallet or ordinary-run changes.
export function heroAnimationConfig(params,{g08=false,director=false,localGrowth=false}={}){
 const allowed=!!g08&&!!director&&params.get('practice')==='1';
 return Object.freeze({heroWeightTransfer:allowed&&params.get('heroWeightTransfer')==='1',
  heroLocomotion:allowed&&params.get('heroLocomotion')==='1',
  anatomicalTransition:allowed&&!!localGrowth&&params.get('anatomicalTransition')==='1'});
}
export function createHeroAnimationEvidence(){
 let peak=0,movePeak=0,latest=null;
 return {reset(){peak=movePeak=0;latest=null;},sample(visual,quiet=false){
  const weight=visual.heroWeightTransfer??null,locomotion=visual.animation?.heroLocomotion??null;
  peak=Math.max(peak,weight?.load??0);movePeak=Math.max(movePeak,locomotion?.move??0);
  latest={weight,locomotion,stance:visual.combatStyle?.stance??null,body:visual.body,quiet:!!quiet,
   reveal:Object.fromEntries(Object.entries(visual.localGrowth??{}).filter(([,row])=>row.reveal).map(([id,row])=>[id,row.reveal]))};
 },snapshot(){return {peak,movePeak,latest};}};
}
