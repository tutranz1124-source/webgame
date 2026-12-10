import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayerMutationRig} from './player-mutation-rig.mjs';

class Vec{constructor(...a){this.set(...(a.length?a:[0,0,0]));}set(...a){this.a=a;return this;}toArray(){return this.a.slice();}fromArray(a){return this.set(...a);}copy(v){return this.fromArray(v.a);}}
class Group{constructor(){this.children=[];this.position=new Vec();this.scale=new Vec(1,1,1);this.quaternion={setFromRotationMatrix(){},setFromUnitVectors(){}};this.visible=true;}add(o){this.children.push(o);}remove(o){this.children=this.children.filter(c=>c!==o);}}
class Attribute{constructor(array,size){this.array=array;this.itemSize=size;this.count=array.length/size;}setUsage(){return this;}getX(i){return this.array[i*3];}getY(i){return this.array[i*3+1];}getZ(i){return this.array[i*3+2];}setXYZ(i,...v){this.array.set(v,i*3);}}
class Geometry{constructor(){this.attributes={};this.disposals=0;this.updates=0;}setAttribute(k,v){this.attributes[k]=v;}setIndex(v){this.index=v;}computeVertexNormals(){this.updates++;}computeBoundingSphere(){}dispose(){this.disposals++;}clone(){const g=new Geometry();g.setAttribute('position',new Attribute(this.attributes.position.array.slice(),3));return g;}}
class Mesh extends Group{constructor(g,m){super();this.geometry=g;this.material=m;}}
class Instances extends Mesh{constructor(g,m,n){super(g,m);this.capacity=n;this.count=n;this.instanceMatrix={};this.disposals=0;}setMatrixAt(i){assert.ok(i<this.capacity);}computeBoundingSphere(){}dispose(){this.disposals++;}}
class Transform extends Group{updateMatrix(){this.matrix={};}}
const THREE={Group,Mesh,InstancedMesh:Instances,ConeGeometry:Geometry,Object3D:Transform,BufferGeometry:Geometry,BufferAttribute:Attribute,Vector3:Vec,Matrix4:class{makeBasis(){return this;}},DynamicDrawUsage:1};
function fixture(){
 const base=new Geometry(),unit=new Geometry();unit.setAttribute('position',new Attribute(new Float32Array([1,0,0,0,1,0]),3));
 const m=()=>new Mesh(unit,{}),actor={root:new Group(),body:new Group(),core:new Mesh(base,{}),lip:m(),gland:m(),gut:m(),antennae:[[m(),m()],[m(),m()]],legs:[[m(),m()]],arms:[[m(),m(),m(),m()],[m(),m(),m(),m()]]};
 actor.core.scale.set(12,15,10);actor.core.position.set(0,24,0);
 const rig=createPlayerMutationRig({THREE,actor,unitGeometry:unit,baseGeometry:base,bank:{get:(_k,tag)=>tag}});
 return {rig,actor,base,unit};
}
const pose=(r,t)=>r.pose({elapsed:t,weapon:{},hit:0,reduced:false,protectedBounds:[]});
test('player geometry ownership and unchanged sync',()=>{
 const {rig,actor,base,unit}=fixture();rig.sync({spit:1},0);const g=actor.core.geometry;
 assert.notEqual(g,base);assert.notEqual(g,unit);rig.sync({spit:1},0);assert.equal(actor.core.geometry,g);
 rig.sync({spit:2},1);assert.equal(g.disposals,1);const next=actor.core.geometry;rig.reset();assert.equal(next.disposals,1);assert.equal(actor.core.geometry,base);assert.equal(unit.disposals,0);
});
test('replacement organs suppress legacy meshes and reuse neck across rank changes',()=>{
 const {rig,actor}=fixture();rig.sync({spit:1},0);pose(rig,0);
 assert.equal(actor.body.children.length,1);assert.equal(actor.gland.visible,false);assert.equal(actor.gut.visible,false);
 const group=actor.body.children[0],neck=group.children[0],g=neck.geometry,updates=g.updates;pose(rig,1);assert.equal(g.updates,updates);
 rig.sync({spit:3},2);pose(rig,2);assert.equal(actor.body.children[0],group);assert.equal(group.children[0].geometry,g);assert.ok(g.updates>updates);
 rig.reset();assert.equal(g.disposals,1);assert.equal(actor.body.children.length,0);
});
test('fusion removes owned geometry; arm uses existing fist without second neck',()=>{
 const {rig,actor}=fixture();rig.sync({bubble:3,wiring:3,slappy:2},0);pose(rig,0);
 const geometries=actor.body.children.filter(g=>g.children[0] instanceof Mesh).map(g=>g.children[0].geometry);
 assert.equal(geometries.length,3);assert.equal(actor.body.children.length,4);
 rig.sync({shock:1,slappy:2},1);assert.ok(geometries.every(g=>g.disposals===1));pose(rig,2);assert.equal(actor.body.children.length,4);
 rig.dispose();rig.dispose();assert.equal(actor.body.children.length,0);
});
test('anchor delta follows rank/scale and is finite',()=>{
 const {rig}=fixture();rig.sync({},0);assert.deepEqual(rig.anchorDelta('jaw',[12,15,10],[0,24,0]),[0,0,0]);
 rig.sync({spit:5},1);const d=rig.anchorDelta('gland',[15,12,10],[0,24,0]);assert.ok(d.every(Number.isFinite));assert.ok(d.some(v=>v!==0));
});

test('semantic shapes swap by rank; passive nodes attach and reset without disposing shared base',()=>{
 const {rig,actor,unit}=fixture();rig.sync({spit:1,health:1,speed:1,attack:1},0);
 rig.pose({elapsed:0,weapon:{},protectedBounds:[],legAnchors:[[[0,8,0],[0,4,1],[0,0,2]]]});
 const group=actor.body.children[0],core=group.children[1],shape=core.geometry;
 assert.notEqual(shape,unit);assert.equal(actor.root.children.length,1);assert.equal(actor.body.children.length,3);
 rig.sync({spit:3,health:2,speed:2,attack:2},1);rig.pose({elapsed:1,weapon:{},protectedBounds:[],legAnchors:[[[0,8,0],[0,4,1],[0,0,2]]]});
 assert.notEqual(core.geometry,shape);assert.equal(actor.root.children.length,2);assert.equal(actor.body.children.length,5);
 rig.reset();assert.equal(actor.root.children.length,0);assert.equal(actor.body.children.length,0);assert.equal(shape.disposals,0);
 rig.dispose();assert.equal(shape.disposals,1);assert.equal(unit.disposals,0);
});

test('A2 appendages reuse owned geometry across upgrades and dispose on removal/reset',()=>{const {rig,actor,unit}=fixture();rig.sync({tendril:1,bone:1,membrane:1,regeneration:1},0);pose(rig,0);const spine=actor.body.children.find(n=>n instanceof Instances),tendril=actor.body.children.find(n=>n.geometry?.attributes.normal);assert.ok(spine&&tendril);assert.equal(spine.count,3);assert.equal(actor.body.children.length,4);const tg=tendril.geometry,sg=spine.geometry;rig.sync({tendril:5,bone:5,membrane:3,regeneration:3},1);pose(rig,1);assert.equal(spine.count,9);assert.ok(actor.body.children.includes(tendril));assert.equal(tendril.geometry,tg);assert.equal(actor.body.children.length,8);rig.sync({tendril:5},2);pose(rig,2);assert.equal(spine.disposals,1);assert.equal(sg.disposals,1);assert.equal(actor.body.children.length,1);rig.reset();assert.equal(tg.disposals,1);assert.equal(actor.body.children.length,0);rig.dispose();rig.dispose();assert.equal(unit.disposals,0);});
