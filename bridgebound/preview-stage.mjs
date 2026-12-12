// D-owned presentation infrastructure. No gameplay, profile, or art registry imports.
import * as THREE from 'three';

const FOV=35;
export function fitPreviewCamera(camera,bounds,aspect,yaw=0){
  if(!Number.isFinite(aspect)||aspect<=0||!Number.isFinite(yaw)||bounds.isEmpty())throw new RangeError('Invalid preview bounds');
  const sphere=bounds.getBoundingSphere(new THREE.Sphere());
  if(!Number.isFinite(sphere.radius)||sphere.radius<=0||!sphere.center.toArray().every(Number.isFinite))throw new RangeError('Invalid preview sphere');
  const halfVertical=THREE.MathUtils.degToRad(FOV/2);
  const halfHorizontal=Math.atan(Math.tan(halfVertical)*aspect);
  const radius=sphere.radius;
  const distance=radius*1.12/Math.sin(Math.min(halfVertical,halfHorizontal));
  const elevation=.12;
  const offset=new THREE.Vector3(Math.sin(yaw)*Math.cos(elevation),Math.sin(elevation),Math.cos(yaw)*Math.cos(elevation)).multiplyScalar(distance);
  camera.fov=FOV;camera.aspect=aspect;
  camera.near=Math.max(radius*.01,distance-radius*1.5);
  camera.far=distance+radius*4;
  camera.position.copy(sphere.center).add(offset);
  camera.lookAt(sphere.center);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return distance;
}

// buildModel is a presentation-only factory. Returns {object: Object3D, dispose()}.
// Ownership transfers on return; callers must not reuse its resources after disposal.
// The host stays static by default; animation is explicitly requested by its owner.
export function createPreviewStage(container,buildModel,{maxPixelRatio=1.75,yaw=0}={}){
  if(!container||typeof buildModel!=='function'||!Number.isFinite(maxPixelRatio)||maxPixelRatio<1||maxPixelRatio>2||!Number.isFinite(yaw))throw new TypeError('Invalid preview setup');
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x181b21);
  const camera=new THREE.PerspectiveCamera(FOV,1,.1,1000);
  const hemi=new THREE.HemisphereLight(0xd9e5ff,0x37302b,2.1);
  const key=new THREE.DirectionalLight(0xffe1b4,3);key.position.set(4,6,5);
  const rim=new THREE.DirectionalLight(0xa6c7ff,2);rim.position.set(-5,3,-4);
  scene.add(hemi,key,rim);
  let renderer,model,observer,disposed=false,frame=null,contextLost=false;
  let angle=yaw;
  let width=0,height=0;
  const bounds=new THREE.Box3();
  const canvasLost=(event)=>{event.preventDefault();contextLost=true;cancelFrame();};
  const canvasRestored=()=>{contextLost=false;invalidate();};
  const cancelFrame=()=>{if(frame!==null){cancelAnimationFrame(frame);frame=null;}};
  function render(){
    frame=null;
    if(disposed||contextLost||!width||!height||document.hidden)return;
    renderer.render(scene,camera);
  }
  function invalidate(){
    if(!disposed&&!contextLost&&frame===null&&!document.hidden)frame=requestAnimationFrame(render);
  }
  function resize(){
    if(disposed)return;
    const rect=container.getBoundingClientRect();
    const w=Math.floor(rect.width),h=Math.floor(rect.height);
    if(w<1||h<1){width=height=0;cancelFrame();return;}
    const ratio=Math.min(maxPixelRatio,Math.max(1,window.devicePixelRatio||1));
    if(w!==width||h!==height||renderer.getPixelRatio()!==ratio){
      width=w;height=h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
    }
    fitPreviewCamera(camera,bounds,width/height,angle);
    invalidate();
  }
  function refreshBounds(){
    if(disposed)return;
    model.object.updateWorldMatrix(true,true);
    const next=new THREE.Box3().setFromObject(model.object,true);
    // Validate before replacing the last good framing bounds.
    fitPreviewCamera(camera,next,width&&height?width/height:1,angle);
    bounds.copy(next);
    invalidate();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;cancelFrame();
    const errors=[];
    const safely=(fn)=>{try{fn();}catch(error){errors.push(error);}};
    safely(()=>observer?.disconnect());
    safely(()=>document.removeEventListener('visibilitychange',invalidate));
    safely(()=>window.removeEventListener('resize',resize));
    if(renderer){
      safely(()=>renderer.domElement.removeEventListener('webglcontextlost',canvasLost));
      safely(()=>renderer.domElement.removeEventListener('webglcontextrestored',canvasRestored));
      safely(()=>renderer.domElement.remove());
    }
    safely(()=>{if(model?.object?.isObject3D)scene.remove(model.object);});
    safely(()=>model?.dispose?.());
    safely(()=>renderer?.dispose());
    safely(()=>renderer?.forceContextLoss());
    if(errors.length)throw new AggregateError(errors,'Preview disposal failed');
  }
  try{
    model=buildModel(THREE);
    if(!model?.object?.isObject3D||typeof model.dispose!=='function')throw new TypeError('Invalid preview model');
    scene.add(model.object);
    refreshBounds();
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.05;
    const canvas=renderer.domElement;
    canvas.setAttribute('aria-hidden','true');
    Object.assign(canvas.style,{display:'block',width:'100%',height:'100%'});
    canvas.addEventListener('webglcontextlost',canvasLost);
    canvas.addEventListener('webglcontextrestored',canvasRestored);
    container.append(canvas);
    observer=new ResizeObserver(resize);observer.observe(container);
    document.addEventListener('visibilitychange',invalidate);
    window.addEventListener('resize',resize);
    resize();
    return Object.freeze({
      setYaw(value){
        if(disposed)return;
        if(!Number.isFinite(value))throw new RangeError('Invalid preview yaw');
        angle=value;resize();
      },
      refreshBounds,invalidate,dispose
    });
  }catch(error){
    try{dispose();}catch(cleanupError){throw new AggregateError([error,cleanupError],'Preview setup failed');}
    throw error;
  }
}
