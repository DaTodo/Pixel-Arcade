import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {PRESETS,preset,normalizeCharacter,readPreset,characterGraph,createCharacterGLB} from '../dist/studio/characters/character-core.js';
import {decodePack,ModelLibrary} from '../dist/assets/3d/model-library.js';
import {monitorRig,poseMonitor} from '../dist/assets/3d/monitor-animation.js';
import {monsterRig,poseMonster} from '../dist/assets/3d/monster-animation.js';
import {BellRenderer} from '../dist/after-bell-renderer.js';
import {validateAssetLibrary,modelId} from '../dist/level-assets.js';
import {studioPath,studioRequest,STUDIO_COOKIE} from '../src/studio-access.js';
assert.deepEqual(readPreset(JSON.stringify(preset('goblin'))),preset('goblin'));
assert.throws(()=>readPreset('{"version":2,"type":"goblin"}'));
assert.equal(normalizeCharacter({height:99,skin:'url(evil)',build:NaN}).height,2.6);
assert.equal(normalizeCharacter({height:99,skin:'url(evil)',build:NaN}).skin,preset().skin);
assert.equal(normalizeCharacter({type:'__proto__'}).type,'human');
for(const type of Object.keys(PRESETS)){
 const {nodes}=characterGraph(preset(type));assert(nodes.length>40);
 for(const key of ['head','spine','leftArm','rightArm','leftLeg','rightLeg','leftElbow','rightElbow','leftKnee','rightKnee','leftAnkle','rightAnkle'])assert(nodes.some(n=>n.name===key),key);
 assert(nodes.every((n,i)=>n.parent===null?i===0:n.parent<i));
}
for(const path of ['/studio/characters/','/studio/characters/character-core.js','/studio/characters/characters.js','/studio/characters/characters.css']){
 assert(studioPath(path));const r=await studioRequest(new Request('https://example.test'+path),{},{});assert.equal(r.status,401)
}
if(process.env.THREE_MODULE){
 const T=await import(pathToFileURL(process.env.THREE_MODULE).href);
 for(const type of Object.keys(PRESETS)){
  const config=preset(type),bytes=createCharacterGLB(T,config);assert(bytes.length<200000,type+' exceeds compact asset budget');assert.deepEqual(bytes,createCharacterGLB(T,config));
  const pack=decodePack(bytes.buffer,T,{staticOnly:true}),box=new T.Box3().setFromObject(pack.root),size=box.getSize(new T.Vector3());assert(size.y>config.height*.8&&size.y<config.height*1.25,type+' height '+size.y);
  assert(box.min.y>-.04&&box.min.y<.04,type+' floor origin');const rig=monsterRig(pack.root);assert(rig);for(let i=0;i<30;i++)poseMonster(rig,{time:1,distance:.4,moving:true,state:'CHASE'},1/60);assert(Math.abs(rig.arms[0].rotation.x)>.01);assert(Math.abs(rig.knees[0].rotation.x)>.01);pack.dispose();
  console.log(type+': '+Math.round(bytes.length/1024)+' KB, '+size.y.toFixed(2)+' m, live rig');
 }
 const raw=createCharacterGLB(T,{...preset('monitor'),height:2.1,gear:'shield'}),id='custom-creator-test',assets={[id]:{kind:'character',name:'Test monitor',data:'data:model/gltf-binary;base64,'+Buffer.from(raw).toString('base64')}};
 validateAssetLibrary(assets);assert.equal(modelId(id,assets),id);
 const library=new ModelLibrary(T);const a=await library.createCharacter('monsters',id,assets),b=await library.createCharacter('characters',id,assets);assert.notEqual(a,b);assert.notEqual(a.getObjectByName('head'),b.getObjectByName('head'));assert(monitorRig(a));assert(monsterRig(b));
 const fallback=new T.Group(),scene=new T.Scene();scene.add(fallback);fallback.position.set(3,0,7);
 const context={T,model:{enemy:{stats:{model:id}},floor:{assetLibrary:assets}},models:library,scene,enemy:fallback,disposed:false,renderer:{domElement:{dataset:{monitorModel:'fallback'}}}};
 await BellRenderer.prototype.loadMonitorModel.call(context);
 assert.equal(context.renderer.domElement.dataset.monitorModel,id);assert(context.monitorRig);assert.equal(context.monitorRig.root,context.enemy);assert.equal(context.enemy.position.x,3);
 const before=context.monitorRig.arms[0].rotation.x;for(let i=0;i<30;i++)poseMonitor(context.monitorRig,{time:1,distance:.2,moving:true,state:'CHASE',heading:1},1/60);assert.notEqual(context.monitorRig.arms[0].rotation.x,before);assert(context.enemy.rotation.y>.8);
 // Use the actual production storage handler with an in-memory R2 double.
 const objects=new Map(),bucket={async list({prefix=''}){return {objects:[...objects].filter(([k])=>k.startsWith(prefix)).map(([key,v])=>({key,size:v.size,customMetadata:v.customMetadata})),truncated:false}},async head(key){return objects.get(key)||null},async get(key){const v=objects.get(key);return v?{...v,body:new Blob([v.bytes]).stream(),json:async()=>JSON.parse(new TextDecoder().decode(v.bytes))}:null},async put(key,data,opt={}){if(opt.onlyIf?.etagDoesNotMatch==='*'&&objects.has(key))return null;const bytes=typeof data==='string'?new TextEncoder().encode(data):new Uint8Array(data);const v={bytes,size:bytes.length,customMetadata:opt.customMetadata};objects.set(key,v);return v}};
 const origin='https://retroplayforge.com',cookie=STUDIO_COOKIE+'=abc.def.ghi',env={STUDIO_ASSETS:bucket},config={url:'https://example.supabase.co',publishableKey:'test'},allow=async()=>Response.json(true);
 const upload=async(auth=true)=>{const form=new FormData();form.set('kind','character');form.set('name','Creator Monitor');form.set('source','RetroPlayForge Character Creator');form.set('data',new File([raw],'monitor.glb'));const temp=new Request(origin,{method:'POST',body:form}),body=await temp.arrayBuffer();return studioRequest(new Request(origin+'/studio/api/assets',{method:'POST',body,headers:{...Object.fromEntries(temp.headers),Origin:origin,'Content-Length':String(body.byteLength),...(auth?{Cookie:cookie}:{})}}),env,config,allow)};
 assert.equal((await upload(false)).status,401);const uploaded=await upload();assert.equal(uploaded.status,201,await uploaded.clone().text());const record=(await uploaded.json()).record;validateAssetLibrary({[record.id]:record.asset});assert.equal((await upload()).status,200);assert.equal(objects.size,2);
 const privateResponse=await studioRequest(new Request(origin+record.asset.data),env,config,allow);assert.equal(privateResponse.status,401);
 const read=await studioRequest(new Request(origin+record.asset.data,{headers:{Cookie:cookie}}),env,config,allow);assert.equal(read.status,200);assert.deepEqual(new Uint8Array(await read.arrayBuffer()),raw);
 library.dispose();
}
console.log('Character creator: validated editable presets, owner gate, compact articulated GLB models and integrated animation in both engines.');
