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
  cancel(expected){if(!expected||expected!==pending)return false;pending=null;return true;},
  confirm(r,o,expected,accept){const p=pending;if(!p||p!==expected||!same(r,o)||p.run!==r||p.offer!==o||!o.choices.includes(p.choice)||typeof accept!=='function')return false;pending=null;return accept(p)===true;}
 };
}
