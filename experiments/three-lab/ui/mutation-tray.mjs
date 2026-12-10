// UI-only state: never owns progression, timing or currency.
export function mutationTrayEnabled(params){
 return params.get('practice')==='1'&&params.get('mutationTray')==='1'&&params.get('benchmark')!=='1';
}
export function createMutationTrayState(){
 let run=null,offer=null,collapsed=false,pending=null;
 const same=(r,o)=>!!offer&&r===run&&o===offer;
 return {sync(r,o){if(r!==run||o!==offer){run=r;offer=o;collapsed=false;pending=null;}},get collapsed(){return collapsed;},get pending(){return pending;},
  toggle(r,o){if(!same(r,o))return false;collapsed=!collapsed;pending=null;return true;},
  request(r,o,choice,recipe,specialization,message){if(!same(r,o)||!o.choices.includes(choice)||typeof message!=='string'||!message)return false;pending=Object.freeze({run:r,offer:o,choice,recipe,specialization,message});return true;},
  cancel(){pending=null;},
  confirm(r,o,accept){const p=pending;pending=null;if(!p||!same(r,o)||p.run!==r||p.offer!==o||!o.choices.includes(p.choice)||typeof accept!=='function')return false;return accept(p)===true;}
 };
}
