import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {preset,normalizeCharacter,readPreset,POSTURES,EXPRESSIONS,applyPosture,applyExpression,FACE_RANGES,POSTURE_RANGES} from '../dist/studio/characters/character-core.js';
import {createAnatomicalGLB,anatomicalMesh,pngRGB} from '../dist/studio/characters/anatomical-character.js';
import {deflateFixed,facialMaps} from '../dist/studio/characters/face-textures.js';
import {decodePack,inspectCustomGLB,cloneAnimatedModel} from '../dist/assets/3d/model-library.js';
import {monitorRig,poseMonitor,resetMonitorPose} from '../dist/assets/3d/monitor-animation.js';
import {monsterRig,poseMonster} from '../dist/assets/3d/monster-animation.js';
import {validateAssetLibrary} from '../dist/level-assets.js';

const base=preset('stalker');
assert.equal(normalizeCharacter({type:'human',version:1}).skullWidth,1);
assert.equal(normalizeCharacter({type:'stalker',lean:99}).lean,POSTURE_RANGES.lean[1]);
assert.equal(normalizeCharacter({type:'stalker',eyeSize:-99}).eyeSize,FACE_RANGES.eyeSize[0]);
const designed=applyExpression(applyPosture(base,'distorted'),'snarl');
assert.deepEqual(readPreset(JSON.stringify(designed)),designed);
for(const id of ['upright','hunched','crouched','shambler','aggressive','distorted'])assert.equal(applyPosture(base,id).posture,id);
for(const id of Object.keys(EXPRESSIONS))assert.equal(applyExpression(base,id).expression,id);
for(const data of [new Uint8Array(20000).fill(4),Uint8Array.from({length:90000},(_,i)=>(i*i+7*i)%251),Uint8Array.from({length:10000},(_,i)=>(i*31^i>>3)&255)])assert.deepEqual(inflateSync(deflateFixed(data)),Buffer.from(data));
function unpackPNG(image){const b=Buffer.from(image),w=b.readUInt32BE(16),h=b.readUInt32BE(20),chunks=[];for(let i=8;i<b.length;){const len=b.readUInt32BE(i),type=b.toString('ascii',i+4,i+8);if(type==='IDAT')chunks.push(b.subarray(i+8,i+8+len));i+=len+12}const filtered=inflateSync(Buffer.concat(chunks)),stride=w*3,pixels=new Uint8Array(stride*h);for(let y=0;y<h;y++){const start=y*(stride+1),filter=filtered[start];assert(filter<=2);for(let x=0;x<stride;x++){const j=y*stride+x,pred=filter===1&&x>=3?pixels[j-3]:filter===2&&y>0?pixels[j-stride]:0;pixels[j]=filtered[start+x+1]+pred}}return {w,h,pixels}}
const pixels=Uint8Array.from({length:64*64*3},(_,i)=>i%231);assert.deepEqual(unpackPNG(pngRGB(64,64,pixels,true)).pixels,pixels);
const maps=facialMaps(base,512,pngRGB);assert.deepEqual(maps.map(m=>unpackPNG(m).w),[512,256,256]);assert.notDeepEqual(maps[0],facialMaps({...base,scars:1,eyeShadows:1,blemishes:1},512,pngRGB)[0]);
if(process.env.THREE_MODULE){
 const T=await import(pathToFileURL(process.env.THREE_MODULE).href);
 const anatomy=anatomicalMesh(T,base),different=anatomicalMesh(T,{...base,skullWidth:1.35,noseBridge:1,cheeks:.55,earPoint:1});
 assert.notDeepEqual(anatomy.parts.get('face').positions,different.parts.get('face').positions);
 const angry=anatomicalMesh(T,applyExpression(base,'angry')),scream=anatomicalMesh(T,applyExpression(base,'scream'));assert.notDeepEqual(angry.parts.get('dark').positions,scream.parts.get('dark').positions);
 for(const id of Object.keys(POSTURES)){
  const c=applyPosture(base,id),bytes=createAnatomicalGLB(T,c),doc=inspectCustomGLB(bytes.buffer);assert(bytes.length<=768*1024);assert.equal(doc.images.length,6);assert(doc.nodes.some(n=>n.name==='jawJoint'));assert(doc.nodes.some(n=>n.name==='chest'));assert(doc.nodes.some(n=>n.name==='leftCollar'));assert(doc.nodes.some(n=>n.name==='neck'));
  const pack=decodePack(bytes.buffer,T),root=pack.root,rig=monitorRig(root),box=new T.Box3().setFromObject(root);assert(rig.additive);assert(Math.abs(box.min.y)<.004,id+' floor '+box.min.y);assert(box.max.y>1.1);if(id==='crouched')assert(box.max.y<base.height-.22);
  const rest=rig.head.rotation.z,spine=rig.spine.rotation.x;for(let i=0;i<100;i++)poseMonster(monsterRig(root),{state:'CHASE',moving:true,distance:i*.01,time:i/60},1/60);assert(Math.abs(rig.head.rotation.z-rest)<.08);assert(rig.spine.rotation.x>spine+.04);
  resetMonitorPose(rig);assert(Math.abs(rig.spine.rotation.x-spine)<1e-7);assert(Math.abs(rig.head.rotation.z-rest)<1e-7);
  const clone=cloneAnimatedModel(root,T),other=monitorRig(clone);assert.notEqual(other.jaw,rig.jaw);for(let i=0;i<60;i++)poseMonitor(other,{state:'ATTACK',caught:true},1/60);assert(other.jaw.rotation.x>.025);assert(Math.abs(rig.jaw.rotation.x)<1e-7);pack.dispose();
  console.log(id,Math.round(bytes.length/1024)+' KiB',doc.nodes[0].extras.faceResolution+'px color',box.max.y.toFixed(2)+'m');
 }
 const extreme=applyExpression({...base,skullWidth:1.35,pores:1,wrinkles:1,scars:1,eyeShadows:1,blemishes:1,weather:1,veins:1},'scream'),bytes=createAnatomicalGLB(T,extreme);assert(bytes.length<=768*1024);validateAssetLibrary({'custom-face-test':{kind:'character',name:'Face test',data:'data:model/gltf-binary;base64,'+Buffer.from(bytes).toString('base64')}});
}
console.log('Face & posture: saved parameters, PNG roundtrip, facial maps, geometry, all rest poses, runtime additive motion, jaw, floor alignment and export limit passed.');
