// Player-only material selection and observed pigment evidence.
export function heroMaterialsEnabled(params,g08){return !!g08&&params.get('practice')==='1'&&params.get('heroMaterials')==='1';}
export function createHeroMaterialEvidence(){
 let minStep=4,owned=new WeakSet();
 return {reset(){minStep=4;},track(material,cues){
  owned.add(material);
  if(Number.isInteger(cues?.detailRevealStep)&&cues.detailRevealStep>=0&&cues.detailRevealStep<=4&&!(cues.hit>.22)&&!cues.reduced)minStep=Math.min(minStep,cues.detailRevealStep);
  return material;
 },owns(material){return owned.has(material);},snapshot(){return {minStep};}};
}
