import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {inflateSync} from 'node:zlib';
import {preset,normalizeCharacter,readPreset} from '../dist/studio/characters/character-core.js';
import {skinMaps,createAnatomicalGLB} from '../dist/studio/characters/anatomical-character.js';
import {decodeCustomPack,inspectCustomGLB,ModelLibrary,cloneAnimatedModel} from '../dist/assets/3d/model-library.js';
import {monitorRig,poseMonitor} from '../dist/assets/3d/monitor-animation.js';
import {monsterRig,poseMonster} from '../dist/assets/3d/monster-animation.js';
import {BellRenderer} from '../dist/after-bell-renderer.js';
import {validateAssetLibrary} from '../dist/level-assets.js';
import {studioPath} from '../src/studio-access.js';
const advanced=preset('stalker');assert.equal(advanced.modelStyle,'anatomical');assert.deepEqual(readPreset(JSON.stringify(advanced)),advanced);
assert.equal(normalizeCharacter({gaunt:99,roughness:-1}).gaunt,1);assert.equal(normalizeCharacter({roughness:-1}).roughness,.25);assert.equal(normalizeCharacter({type:'human'}).modelStyle,'articulated');
assert(studioPath('/studio/characters/anatomical-character.js'));
const pngs=skinMaps(advanced);for(const image of pngs){const b=Buffer.from(image);assert.equal(b.readUInt32BE(16),128);assert.equal(b.readUInt32BE(20),128);let i=8,blocks=[];while(i<b.length){const size=b.readUInt32BE(i),name=b.toString('ascii',i+4,i+8);if(name==='IDAT')blocks.push(b.subarray(i+8,i+8+size));i+=size+12}assert.equal(inflateSync(Buffer.concat(blocks)).length,(128*3+1)*128)}
assert.notDeepEqual(pngs[0],skinMaps({...advanced,weather:0,veins:0})[0]);
function glbParts(bytes){const b=Buffer.from(bytes),n=b.readUInt32LE(12);return {doc:JSON.parse(b.toString('utf8',20,20+n)),bin:b.subarray(28+n)}}
function encode(doc,bin){const j=Buffer.from(JSON.stringify(doc)),n=Math.ceil(j.length/4)*4,result=Buffer.alloc(28+n+bin.length);result.writeUInt32LE(0x46546c67,0);result.writeUInt32LE(2,4);result.writeUInt32LE(result.length,8);result.writeUInt32LE(n,12);result.writeUInt32LE(0x4e4f534a,16);result.fill(32,20,20+n);j.copy(result,20);result.writeUInt32LE(bin.length,20+n);result.writeUInt32LE(0x004e4942,24+n);bin.copy(result,28+n);return new Uint8Array(result)}
if(process.env.THREE_MODULE){
 const T=await import(pathToFileURL(process.env.THREE_MODULE).href);
 for(const type of ['stalker','revenant','wraith','human','brute']){
  const c={...preset(type),modelStyle:'anatomical'},bytes=createAnatomicalGLB(T,c),d=inspectCustomGLB(bytes.buffer);assert(bytes.length<768*1024,bytes.length);assert.equal(d.skins.length,1);assert.equal(d.images.length,6);assert(d.meshes[0].primitives.every(p=>p.attributes.JOINTS_0!==undefined&&p.attributes.WEIGHTS_0!==undefined&&p.attributes.TEXCOORD_0!==undefined));
  const pack=await decodeCustomPack(bytes.buffer,T),root=pack.root;const rig=monitorRig(root);assert(rig?.head.isBone);const box=new T.Box3().setFromObject(root);assert(Math.abs(box.min.y)<.02);assert(Math.abs(box.max.y-c.height)<.07,type+' height '+box.max.y);
  let mesh;root.traverse(n=>{if(n.isSkinnedMesh&&!mesh)mesh=n});assert(mesh);const weight=mesh.geometry.getAttribute('skinWeight');for(let i=0;i<weight.count;i++)assert(Math.abs(weight.getX(i)+weight.getY(i)+weight.getZ(i)+weight.getW(i)-1)<1e-5);
  // The actual weighted vertices, not just the bone transforms, must move.
  const reference=[];for(let i=0;i<mesh.geometry.attributes.position.count;i++){const v=new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i);mesh.applyBoneTransform(i,v);reference.push(v)}
  for(let i=0;i<30;i++)poseMonster(monsterRig(root),{time:1,distance:.45,moving:true,state:'CHASE'},1/60);
  rig.arms[0].rotation.x=.8;root.updateMatrixWorld(true);mesh.skeleton.update();let changed=0;for(let i=0;i<reference.length;i++){const v=new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i);mesh.applyBoneTransform(i,v);if(v.distanceTo(reference[i])>.001)changed++}assert(changed>0,'weighted mesh should deform');
  const a=cloneAnimatedModel(root,T),b=cloneAnimatedModel(root,T);assert.notEqual(a.getObjectByName('head'),b.getObjectByName('head'));a.getObjectByName('head').rotation.y=1;assert.notEqual(a.getObjectByName('head').rotation.y,b.getObjectByName('head').rotation.y);pack.dispose();
  console.log(type+': '+Math.round(bytes.length/1024)+' KB, '+box.max.y.toFixed(2)+' m, skinned vertices deform');
 }
 const bytes=createAnatomicalGLB(T,advanced);assert.notDeepEqual(bytes,createAnatomicalGLB(T,{...advanced,jaw:1.3,eyeDepth:0,gaunt:0,ribs:0}));
 const id='custom-advanced-stalker',assets={[id]:{kind:'character',name:'Hollow stalker',data:'data:model/gltf-binary;base64,'+Buffer.from(bytes).toString('base64')}};validateAssetLibrary(assets);const lib=new ModelLibrary(T),a=await lib.createCharacter('monsters',id,assets),b=await lib.createCharacter('characters',id,assets);assert(monsterRig(a));assert(monitorRig(b));
 const fallback=new T.Group(),scene=new T.Scene();scene.add(fallback);const context={T,model:{enemy:{stats:{model:id}},floor:{assetLibrary:assets}},models:lib,scene,enemy:fallback,disposed:false,renderer:{domElement:{dataset:{}}}};await BellRenderer.prototype.loadMonitorModel.call(context);assert(context.monitorRig?.head.isBone);assert.equal(context.renderer.domElement.dataset.monitorModel,id);lib.dispose();
 let {doc,bin}=glbParts(bytes);doc.images[0].uri='https://not-allowed.example/a.png';assert.throws(()=>inspectCustomGLB(encode(doc,bin).buffer),/embed/);
 // Real full GLTFLoader test without image decoding in Node. Remove image refs
 // from a copy, then add a standard rotation clip and morph target.
 if(process.env.GLTF_LOADER_MODULE){const {GLTFLoader}=await import(pathToFileURL(process.env.GLTF_LOADER_MODULE).href);({doc,bin}=glbParts(bytes));doc.asset.generator='Third party test';delete doc.images;delete doc.textures;for(const m of doc.materials){delete m.normalTexture;delete m.pbrMetallicRoughness.baseColorTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture}
  const append=(array,type,count)=>{const b=Buffer.from(array.buffer),offset=bin.length;bin=Buffer.concat([bin,b]);const view=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.length})-1;return doc.accessors.push({bufferView:view,componentType:5126,count,type})-1};
  for(const p of doc.meshes[0].primitives){const count=doc.accessors[p.attributes.POSITION].count,delta=new Float32Array(count*3);delta[0]=.015;p.targets=[{POSITION:append(delta,'VEC3',count)}]}doc.meshes[0].weights=[.25];
  const input=append(new Float32Array([0,1]),'SCALAR',2),output=append(new Float32Array([0,0,0,1,0,.4794255,0,.8775826]),'VEC4',2);doc.accessors[input].min=[0];doc.accessors[input].max=[1];const joint=doc.nodes.findIndex(n=>n.name==='head');doc.animations=[{name:'Idle',samplers:[{input,output,interpolation:'LINEAR'}],channels:[{sampler:0,target:{node:joint,path:'rotation'}}]}];doc.buffers[0].byteLength=bin.length;
  const data=encode(doc,bin),loaded=await decodeCustomPack(data.buffer,T,GLTFLoader),root=cloneAnimatedModel(loaded.root,T),rig=monitorRig(root);assert(rig?.clipRig);let morph=false;root.traverse(n=>{if(n.morphTargetInfluences?.length){morph=true;assert.equal(n.morphTargetInfluences[0],.25)}});assert(morph);for(let i=0;i<20;i++)poseMonitor(rig,{state:'IDLE'},1/60);assert(root.getObjectByName('head').rotation.y>.05);loaded.dispose();console.log('Full glTFLoader: standard skinned GLB and embedded idle clip imported and animated.');
 }
}
console.log('Anatomical creator: procedural PNG maps, sculpt parameters, owner routes, GLB size, weights, skin deformation, isolated rig clones and external URI rejection verified.');
