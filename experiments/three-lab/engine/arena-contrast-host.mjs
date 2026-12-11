// Practice-only environment color study; no new renderer resources or simulation inputs.
export function arenaContrastEnabled(params,g08){
 return g08===true&&params.get('practice')==='1'&&params.get('arenaContrast')==='1';
}
export function createArenaContrast({THREE,enabled,floor,grid,background,fog}){
 const colors=[floor.material.color,grid.material.color,background,fog.color],before=colors.map(c=>c.getHex());
 if(enabled){
  const tint=(c,target,blend,gain)=>c.clone().lerp(new THREE.Color(target),blend).multiplyScalar(gain);
  const haze=tint(background,0x222b36,.55,.78);
  colors[0].copy(tint(colors[0],0x303943,.55,.66));
  colors[1].copy(tint(colors[1],0x39414a,.65,.55));
  background.copy(haze);fog.color.copy(haze);
 }
 const after=colors.map(c=>c.getHex());
 return Object.freeze({snapshot:()=>({enabled,before:[...before],after:[...after],fogDensity:fog.density,gridVisible:grid.visible})});
}
