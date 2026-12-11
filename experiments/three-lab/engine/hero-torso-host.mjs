import {normalizeHeroForm} from '../anatomy.mjs';
// The renderer owns one borrowed dense template, never an organ or enemy mesh.
export function createHeroTorsoHost({params,g08,THREE,unitGeometry}){
 const value=params.get('heroTorso');
 const requested=g08&&params.get('practice')==='1'&&(value==='0'||value==='1');
 const heroDetail=requested&&value==='1';
 const heroForm=heroDetail?normalizeHeroForm(params.get('heroForm')):'classic';
 const owned=heroDetail?new THREE.SphereGeometry(1,48,32):null;
 let disposed=false;
 return Object.freeze({
  heroDetail,heroForm,unitGeometry:owned??unitGeometry,
  snapshot(geometry){
   return {mode:requested?(heroDetail?'premium':'baseline'):'off',
    vertices:geometry?.attributes?.position?.count??0,triangles:(geometry?.index?.count??0)/3};
  },
  formEvidence(geometry){
   const p=geometry?.attributes?.position;let signature=[0,0,0];
   if(p)for(let i=0;i<p.count;i++){const w=1+(i%31)/31;signature[0]+=w*p.getX(i);signature[1]+=w*p.getY(i);signature[2]+=w*p.getZ(i);}
   return {form:heroForm,vertices:p?.count??0,signature:signature.map(v=>Math.round(v*1e6)/1e6)};
  },
  dispose(){if(disposed)return;disposed=true;owned?.dispose();}
 });
}
