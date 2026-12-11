// D37: mutually exclusive, opt-in limb-only review. Never replace critical poses.
export function focusedLimbEnabled(params,{bridge,profile,rigid,detail,marks}={}){
 return bridge===true&&profile===true&&!rigid&&!detail&&!marks&&params.get('focusedLimbs')==='1'&&params.get('focusedEnemies')!=='1';
}
export function focusedLimbFrame(actor,art,critical){
 const limbs=[...(actor.limbRig?.legs??[]),...(actor.limbRig?.arms??[])].map(l=>l.mesh);
 const replacement=actor.root.children.find(n=>n.name==='focused-enemy-limbs');
 return {mode:art?.mode??'legacy',reason:art?.reason??null,critical:!!critical,triangles:art?.triangles??0,visibleLimbs:limbs.filter(m=>m.visible).length,replacementVisible:!!replacement?.visible,bodyVisible:actor.body.visible,coreVisible:actor.core.visible,handsVisible:actor.arms.every(a=>a[3].visible),shadowVisible:actor.shadow.visible};
}
