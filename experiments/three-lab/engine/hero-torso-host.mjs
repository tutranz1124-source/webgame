// The renderer owns one borrowed dense template, never an organ or enemy mesh.
export function createHeroTorsoHost({params,g08,THREE,unitGeometry}){
 const value=params.get('heroTorso');
 const requested=g08&&params.get('practice')==='1'&&(value==='0'||value==='1');
 const heroDetail=requested&&value==='1';
 const owned=heroDetail?new THREE.SphereGeometry(1,48,32):null;
 let disposed=false;
 return Object.freeze({
  heroDetail,unitGeometry:owned??unitGeometry,
  snapshot(geometry){
   return {mode:requested?(heroDetail?'premium':'baseline'):'off',
    vertices:geometry?.attributes?.position?.count??0,triangles:(geometry?.index?.count??0)/3};
  },
  dispose(){if(disposed)return;disposed=true;owned?.dispose();}
 });
}
