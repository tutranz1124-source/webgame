// One sampler per renderer: cores and every surface-attached accent agree.
export function enemyMinimalEnabled(params,g08){return !!g08&&params.get('practice')==='1'&&params.get('enemyMinimal')==='1';}
export function selectEnemySurface(enabled,legacy,minimal){
 if(typeof legacy!=='function'||typeof minimal!=='function')throw new TypeError('Enemy surface samplers required');
 return enabled?minimal:legacy;
}
