import {createPreviewStage} from './preview-stage.mjs';
import {createEquipmentModel} from './equipment-model.mjs';

const canvasHost=document.querySelector('#equipment-canvas');
const status=document.querySelector('#equipment-status');
const controls=document.querySelector('#equipment-controls');
const buttons=[document.querySelector('#orbit-left'),document.querySelector('#orbit-reset'),document.querySelector('#orbit-right')];
let stage=null,angle=0;
function rotate(delta){
  if(!stage)return;
  angle=delta===0?0:(angle+delta)%(2*Math.PI);
  stage.setYaw(angle);
}
buttons[0].addEventListener('click',()=>rotate(-Math.PI/4));
buttons[1].addEventListener('click',()=>rotate(0));
buttons[2].addEventListener('click',()=>rotate(Math.PI/4));
function mount(){
  if(stage)return;
  canvasHost.hidden=false;
  try{
    stage=createPreviewStage(canvasHost,createEquipmentModel,{yaw:angle});
    controls.hidden=false;
    status.textContent='Actual 3D equipment preview. Full warrior and combat integration pending.';
    canvasHost.dataset.state='ready';
  }catch(error){
    canvasHost.hidden=true;controls.hidden=true;canvasHost.dataset.state='unavailable';
    status.textContent='3D preview unavailable on this device. No run has started.';
    console.warn('BRIDGEBOUND equipment preview unavailable',error);
  }
}
function unmount(){
  const current=stage;stage=null;
  if(current)try{current.dispose();}catch(error){console.warn('Preview cleanup failed',error);}
  canvasHost.hidden=true;controls.hidden=true;
}
window.addEventListener('pagehide',unmount);
window.addEventListener('pageshow',event=>{if(event.persisted)mount();});
mount();
