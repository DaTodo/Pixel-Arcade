import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {ModelLibrary,decodePack,getModelCatalog} from '../dist/assets/3d/model-library.js';
import {monsterRig,poseMonster} from '../dist/assets/3d/monster-animation.js';
import {BellRenderer} from '../dist/after-bell-renderer.js';
const url=new URL('../dist/assets/3d/models/',import.meta.url);
const catalog=JSON.parse(await readFile(new URL('catalog.json',url),'utf8'));
assert.equal(catalog.length,45);assert.equal(new Set(catalog.map(a=>a.id)).size,45);
for(const [pack,count] of [['dungeon',12],['school',12],['outdoor',12],['characters',3],['monsters',6]]){
 const b=await readFile(new URL(pack+'.glb',url));assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);const n=b.readUInt32LE(12),doc=JSON.parse(b.toString('utf8',20,20+n));const roots=doc.scenes[0].nodes.map(i=>doc.nodes[i].name);
 assert.equal(roots.length,count);assert.deepEqual(roots,catalog.filter(a=>a.pack===pack).map(a=>a.id));assert.equal(b.toString('ascii',24+n,28+n),'BIN\0');
 for(const node of doc.nodes){if(node.mesh!==undefined)assert.ok(doc.meshes[node.mesh]);for(const child of node.children||[])assert.ok(doc.nodes[child])}
 for(const a of doc.accessors){const width={VEC3:3,VEC2:2,SCALAR:1}[a.type],size={5126:4,5123:2}[a.componentType];assert.ok(width&&size);assert.ok(doc.bufferViews[a.bufferView].byteLength>=a.count*width*size)}
 if(pack==='characters'){assert.equal(doc.images.length,2);for(const img of doc.images)assert.ok(img.uri.startsWith('data:image/png;base64,'));for(const mesh of doc.meshes)for(const p of mesh.primitives){if(doc.materials[p.material].pbrMetallicRoughness.baseColorTexture)assert.ok(p.attributes.TEXCOORD_0!==undefined)}}
}
console.log('45 unique GLB assets and all 5 pack structures verified.');
// Reproduce WebKit's receiver check even on Node. This test fails with the old
// default fetcher=fetch because ModelLibrary invokes it as an instance method.
const originalFetch=globalThis.fetch;
try {
 globalThis.fetch=function(target){
  assert.equal(this,globalThis,'Window.fetch must be called on Window/globalThis');
  if(target.pathname.endsWith('catalog.json'))return Promise.resolve({ok:true,json:async()=>catalog});
  assert.equal(target.searchParams.get('v'),'2','Character pack cache version');
  return Promise.resolve({ok:false});
 };
 assert.equal((await getModelCatalog()).length,45);
 await assert.rejects(new ModelLibrary({}).loadPack('characters'),/Asset pack unavailable: characters/);
 console.log('WebKit Window.fetch receiver regression passed.');
} finally {globalThis.fetch=originalFetch}
// For a deeper runtime check, point THREE_MODULE at the pinned Three.js 0.160.1 module.
if(process.env.THREE_MODULE){
 const T=await import(pathToFileURL(process.env.THREE_MODULE).href);const counts={};
 const fetcher=async u=>{const file=u.pathname.split('/').at(-1);counts[file]=(counts[file]||0)+1;const data=await readFile(new URL(file,url));return {ok:true,json:async()=>JSON.parse(data.toString()),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)}};
 const lib=new ModelLibrary(T,fetcher);assert.equal((await getModelCatalog(fetcher)).length,45);
 for(const entry of catalog){const model=await lib.create(entry.pack,entry.id);assert.equal(model.name,entry.id);const bounds=new T.Box3().setFromObject(model);assert.ok(!bounds.isEmpty());assert.ok(bounds.min.y>-.11&&bounds.min.y<.28,entry.id+' floor origin '+bounds.min.y);
  model.traverse(n=>{if(n.isMesh){assert.ok(n.geometry.attributes.position.count>=3);assert.ok(n.geometry.boundingSphere.radius>0);assert.ok(n.material.isMeshStandardMaterial)}});
  if(entry.pack==='monsters'){const rig=monsterRig(model);assert.ok(rig,entry.id);assert.ok(Number.isFinite(poseMonster(rig,{time:1,distance:.2,moving:true,state:'CHASE'},1/60)));}
  if(entry.pack==='characters')for(const pivot of ['head','spine','leftArm','rightArm','leftLeg','rightLeg','leftElbow','rightElbow','leftKnee','rightKnee','leftAnkle','rightAnkle'])assert.ok(model.getObjectByName(pivot),pivot);
 }
 for(const pack of ['dungeon','school','outdoor','characters','monsters'])assert.equal(counts[pack+'.glb'],1);
 const a=await lib.create('characters','hall-monitor-night'),b=await lib.create('characters','hall-monitor-night');assert.notEqual(a,b);assert.notEqual(a.getObjectByName('head'),b.getObjectByName('head'));
 let geometry,material; a.traverse(n=>{if(n.isMesh){geometry=n.geometry;material=n.material}});let disposed=false,disposedMaterial=false;geometry.addEventListener('dispose',()=>disposed=true);material.addEventListener('dispose',()=>disposedMaterial=true);
 lib.dispose();assert.ok(disposed&&disposedMaterial);await assert.rejects(lib.create('school','school-desk'));
 console.log('Real Three.js: all 45 models decoded, bounds, pivots, pack cache, cloning and disposal passed.');
 // Exercise the actual default fetch path, not only a dependency-injected
 // arrow function. Then confirm the game swaps its visible fallback mesh.
 try{
  globalThis.fetch=function(u){assert.equal(this,globalThis);return fetcher(u)};
  const browserLibrary=new ModelLibrary(T);
  const galleryModel=await browserLibrary.create('dungeon','stone-wall');
  assert.equal(galleryModel.name,'stone-wall');
  const fallback=new T.Group(),scene=new T.Scene();scene.add(fallback);fallback.position.set(3,0,7);
  const context={model:{enemy:{stats:{model:'hall-monitor-night'}},floor:{}},models:browserLibrary,scene,enemy:fallback,disposed:false,renderer:{domElement:{dataset:{monitorModel:'fallback'}}}};
  await BellRenderer.prototype.loadMonitorModel.call(context);
  assert.equal(context.enemy.name,'hall-monitor-night');
  assert.equal(context.renderer.domElement.dataset.monitorModel,'hall-monitor-night');
  assert.equal(context.enemy.position.x,3);assert.ok(context.monitorRig.spine&&context.monitorRig.knees.every(Boolean));
  assert.ok(!scene.children.includes(fallback)&&scene.children.includes(context.enemy));
  browserLibrary.dispose();
  console.log('Default browser fetch loaded the gallery and replaced the in-game hall monitor.');
 }finally{globalThis.fetch=originalFetch}

}
