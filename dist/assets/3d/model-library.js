// Shared loader for RetroPlayForge's original GLB packs.
// The packs use a deliberately small glTF 2.0 subset: indexed or non-indexed triangle meshes,
// POSITION/NORMAL/UV buffers, embedded color textures, PBR materials and TRS nodes.
// Fast path for original packs and Creator meshes. Imported self-contained
// GLBs that use additional features fall back to the pinned full GLTFLoader.
const BASE=new URL('./models/',import.meta.url);
const PACKS=new Set(['dungeon','school','outdoor','characters','monsters']);
// WebKit's Window.fetch requires its Window receiver. Storing the native
// function directly and calling it as this.fetcher(...) binds it to ModelLibrary.
// Look it up and call it on globalThis instead; this works in Safari and Chrome.
const browserFetch=(...args)=>globalThis.fetch(...args);

export async function getModelCatalog(fetcher=browserFetch){
 const response=await fetcher(new URL('catalog.json',BASE));if(!response.ok)throw new Error('Model catalog unavailable');return response.json();
}
export function decodePack(buffer,T,{staticOnly=false}={}){
 const v=new DataView(buffer);
 if(v.byteLength<28||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==buffer.byteLength)throw new Error('Invalid GLB header');
 const jsonLength=v.getUint32(12,true),binHeader=20+jsonLength;
 if(v.getUint32(16,true)!==0x4e4f534a||binHeader+8>v.byteLength||v.getUint32(binHeader+4,true)!==0x004e4942)throw new Error('Invalid GLB chunks');
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength))),binStart=binHeader+8,binLength=v.getUint32(binHeader,true);
 if(binStart+binLength!==buffer.byteLength)throw new Error('Invalid GLB binary size');
 if(staticOnly&&(doc.skins?.length||doc.animations?.length||doc.extensionsRequired?.length||doc.nodes?.some(n=>n.matrix||n.skin!==undefined||n.weights)||doc.meshes?.some(m=>m.primitives.some(p=>p.targets))))throw Error('Only unanimated GLB meshes with simple transforms are supported');
 const geometries=new Set(),materials=new Set(),textures=new Set(),root=new T.Group();let disposed=false;
 try{
  // GLB images are original embedded PNGs. No external URLs are loaded.
  // Node tests can decode the geometry without a DOM/image loader.
  const texs=(doc.textures||[]).map(d=>{
   const img=doc.images?.[d.source];let uri=img?.uri;if(!uri&&img?.bufferView!==undefined){const b=doc.bufferViews[img.bufferView],arr=new Uint8Array(buffer,binStart+(b.byteOffset||0),b.byteLength);if(['image/png','image/jpeg'].includes(img.mimeType))uri='data:'+img.mimeType+';base64,'+btoa(Array.from(arr,c=>String.fromCharCode(c)).join(''))}
   if(typeof uri!=='string'||!/^data:image\/(png|jpeg);base64,/.test(uri))throw new Error('Unsupported pack image');
   if(typeof document==='undefined')return null;
   const texture=new T.TextureLoader().load(uri,loaded=>{if(disposed)loaded.dispose()},undefined,()=>{});
   texture.colorSpace=T.NoColorSpace;texture.flipY=false;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=2;textures.add(texture);return texture;
  });
  const mats=(doc.materials||[]).map(d=>{
   const p=d.pbrMetallicRoughness||{};const m=new T.MeshStandardMaterial({color:new T.Color(...(p.baseColorFactor||[1,1,1,1]).slice(0,3)),roughness:p.roughnessFactor??1,metalness:p.metallicFactor??0,map:texs[p.baseColorTexture?.index]||null});
   if(m.map)m.map.colorSpace=T.SRGBColorSpace;
   m.normalMap=texs[d.normalTexture?.index]||null;if(m.normalMap)m.normalScale.setScalar(d.normalTexture.scale??1);m.roughnessMap=texs[p.metallicRoughnessTexture?.index]||null;m.metalnessMap=m.roughnessMap;
   if(d.emissiveFactor)m.emissive.setRGB(...d.emissiveFactor);
   materials.add(m);return m;
  });
  const attrs=new Map();
  function getAttr(i){
   if(attrs.has(i))return attrs.get(i);
   const a=doc.accessors[i],view=doc.bufferViews[a.bufferView],offset=(view.byteOffset||0)+(a.byteOffset||0);
   const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],ArrayType={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType],bytes=a.count*width*(ArrayType?.BYTES_PER_ELEMENT||0);
   if(!width||!ArrayType||view.buffer!==0||view.byteStride||offset%ArrayType.BYTES_PER_ELEMENT||offset+bytes>binLength||bytes+(a.byteOffset||0)>view.byteLength)throw new Error('Unsupported pack attribute');
   const attr=new T.BufferAttribute(new ArrayType(buffer,binStart+offset,a.count*width),width);attrs.set(i,attr);return attr;
  }
  const defaultMat=new T.MeshStandardMaterial({color:0xffffff});materials.add(defaultMat);
  const meshes=doc.meshes.map(mesh=>mesh.primitives.map(p=>{
   if(p.mode!==undefined&&p.mode!==4)throw new Error('Unsupported pack primitive');
   const g=new T.BufferGeometry();geometries.add(g);g.setAttribute('position',getAttr(p.attributes.POSITION));if(p.attributes.NORMAL!==undefined)g.setAttribute('normal',getAttr(p.attributes.NORMAL));if(p.attributes.TEXCOORD_0!==undefined)g.setAttribute('uv',getAttr(p.attributes.TEXCOORD_0));if(p.attributes.JOINTS_0!==undefined)g.setAttribute('skinIndex',getAttr(p.attributes.JOINTS_0));if(p.attributes.WEIGHTS_0!==undefined)g.setAttribute('skinWeight',getAttr(p.attributes.WEIGHTS_0));if(p.indices!==undefined)g.setIndex(getAttr(p.indices));if(p.attributes.NORMAL===undefined)g.computeVertexNormals();g.computeBoundingSphere();
   return {geometry:g,material:mats[p.material]||defaultMat};
  }));
  const joints=new Set((doc.skins||[]).flatMap(s=>s.joints)),nodeMap=new Map(),pendingSkins=[];
  function node(i,ancestors=[]){
   if(ancestors.includes(i)||ancestors.length>64||nodeMap.has(i))throw Error('Invalid model hierarchy');
   const d=doc.nodes[i],g=joints.has(i)?new T.Bone():new T.Group();g.name=d.name||'';nodeMap.set(i,g);
   if(d.translation)g.position.fromArray(d.translation);if(d.rotation)g.quaternion.fromArray(d.rotation);if(d.scale)g.scale.fromArray(d.scale);
   if(d.mesh!==undefined)for(const p of meshes[d.mesh]){const m=d.skin!==undefined?new T.SkinnedMesh(p.geometry,p.material):new T.Mesh(p.geometry,p.material);m.castShadow=true;m.receiveShadow=true;g.add(m);if(d.skin!==undefined)pendingSkins.push([m,d.skin])}
   for(const child of d.children||[])g.add(node(child,[...ancestors,i]));return g;
  }
  for(const index of doc.scenes[doc.scene||0].nodes)root.add(node(index));
  root.updateMatrixWorld(true);
  // Generated meshes contain explicit inverse-bind matrices and normalized 4-joint weights.
  for(const [mesh,skinIndex] of pendingSkins){const s=doc.skins[skinIndex],bones=s.joints.map(i=>nodeMap.get(i));if(bones.some(b=>!b?.isBone))throw Error('Missing skin joint');const a=getAttr(s.inverseBindMatrices);if(a.itemSize!==16||a.count!==bones.length)throw Error('Invalid bind matrices');const inverses=bones.map((_,i)=>new T.Matrix4().fromArray(a.array,i*16));mesh.bind(new T.Skeleton(bones,inverses),new T.Matrix4());mesh.updateMatrixWorld(true);mesh.skeleton.update();mesh.frustumCulled=false;mesh.computeBoundingBox();mesh.computeBoundingSphere()}
  return {root,dispose(){disposed=true;root.traverse(n=>n.skeleton?.dispose());for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose()}};
 }catch(error){disposed=true;for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();throw error}
}
// Reject external files before the full loader can make a network request. A
// GLB is a self-contained asset; data URLs are allowed only for embedded images.
export function inspectCustomGLB(buffer){
 const v=new DataView(buffer);if(v.byteLength<28||v.byteLength>12*1024*1024||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==v.byteLength)throw Error('Invalid or oversized GLB');
 const len=v.getUint32(12,true);if(len>v.byteLength-20||v.getUint32(16,true)!==0x4e4f534a)throw Error('Invalid GLB JSON');
 const d=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,len)));
 if(d.buffers?.some(b=>b.uri!==undefined)||d.images?.some(i=>i.uri!==undefined&&!/^data:image\/(png|jpeg|webp);base64,/.test(i.uri)))throw Error('GLB must embed all buffers and images');
 if((d.nodes?.length||0)>4096||(d.meshes?.length||0)>1024||(d.accessors?.length||0)>8192||d.accessors?.some(a=>!Number.isInteger(a.count)||a.count<0||a.count>1000000))throw Error('GLB exceeds scene complexity limits');
 if(d.extensionsRequired?.some(e=>['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu'].includes(e)))throw Error('Compressed GLB requires external decoder; export uncompressed GLB instead');
 return d;
}
export async function decodeCustomPack(buffer,T,loaderFactory=null){
 const d=inspectCustomGLB(buffer);
 if(d.asset?.generator==='RetroPlayForge Anatomical Creator')return decodePack(buffer,T);
 if(!loaderFactory&&!d.skins?.length&&!d.animations?.length&&!d.extensionsUsed?.length&&!d.meshes?.some(m=>m.primitives?.some(p=>p.targets)))try{return decodePack(buffer,T,{staticOnly:true})}catch{/* Full loader handles interleaving, matrices, normalized attributes and additional materials. */}
 const create=loaderFactory||((await import('https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/loaders/GLTFLoader.js/+esm')).GLTFLoader);
 const loader=new create();const gltf=await loader.parseAsync(buffer,'');const root=gltf.scene;root.animations=gltf.animations||[];
 root.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;if(n.isSkinnedMesh)n.frustumCulled=false}});
 return {root,dispose(){const geometries=new Set(),materials=new Set(),textures=new Set();root.traverse(n=>{if(n.geometry)geometries.add(n.geometry);for(const m of (Array.isArray(n.material)?n.material:[n.material]))if(m){materials.add(m);for(const value of Object.values(m))if(value?.isTexture)textures.add(value)}n.skeleton?.dispose()});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures){t.image?.close?.();t.dispose()}}};
}
// Clone transforms and bones independently while sharing immutable geometry and
// materials. Ordinary Object3D.clone shares skeletons, which makes enemies
// animate one another. Map every source joint to its corresponding clone.
export function cloneAnimatedModel(root,T){
 const clone=root.clone(true),map=new Map();function walk(s,d){map.set(s,d);s.children.forEach((n,i)=>walk(n,d.children[i]))}walk(root,clone);
 root.traverse(s=>{if(!s.isSkinnedMesh)return;const d=map.get(s),skeleton=s.skeleton.clone();skeleton.bones=s.skeleton.bones.map(b=>map.get(b));if(skeleton.bones.some(b=>!b))throw Error('Skin bone outside exported scene');d.bind(skeleton,s.bindMatrix);d.bindMatrixInverse.copy(s.bindMatrixInverse);d.frustumCulled=false});
 clone.animations=root.animations||[];if(clone.animations.length)clone.rpfMixer=new T.AnimationMixer(clone);return clone;
}
export class ModelLibrary{
 constructor(T,fetcher=browserFetch){this.T=T;this.fetcher=fetcher;this.packs=new Map();this.loaded=new Set();this.instances=new Set();this.disposed=false}
 async loadPack(pack){
  if(this.disposed)throw new Error('Model library disposed');
  if(!PACKS.has(pack))throw new Error('Unknown model pack: '+pack);
  if(!this.packs.has(pack)){
   const pending=(async()=>{const url=new URL(pack+'.glb',BASE);if(pack==='characters')url.searchParams.set('v','2');const res=await this.fetcher(url);if(!res.ok)throw new Error('Asset pack unavailable: '+pack);
    const bytes=await res.arrayBuffer();if(this.disposed)throw new Error('Model library disposed');const decoded=decodePack(bytes,this.T);this.loaded.add(decoded);return decoded;
   })();
   this.packs.set(pack,pending);pending.catch(()=>{if(this.packs.get(pack)===pending)this.packs.delete(pack)});
  }
  return this.packs.get(pack);
 }
 async createCharacter(preferred,id,custom){
  // The common adventure editor can reuse characters from either curated pack.
  try{return await this.create(preferred,id,custom)}catch(error){
   if(custom?.[id]||this.disposed||!['characters','monsters'].includes(preferred))throw error;
   return this.create(preferred==='characters'?'monsters':'characters',id,custom)
  }
 }
 async create(pack,id,custom){
  if(custom?.[id]?.kind==='character'){
   if(this.disposed)throw Error('Model library disposed');
   const key='custom:'+id;if(!this.packs.has(key)){const promise=(async()=>{const data=custom[id].data;let bytes;if(data.startsWith('data:'))bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0)).buffer;else{if(!/^\/(?:studio\/api\/blob|assets\/studio-releases|api\/studio-games\/[a-z0-9-]{3,60}\/asset)\/[a-f0-9]{64}\.glb$/.test(data))throw Error('Invalid model URL');const r=await this.fetcher(data);if(!r.ok)throw Error('Model asset unavailable: '+id);bytes=await r.arrayBuffer()}if(this.disposed)throw Error('Model library disposed');const decoded=await decodeCustomPack(bytes,this.T);if(this.disposed){decoded.dispose();throw Error('Model library disposed')}this.loaded.add(decoded);return decoded})();this.packs.set(key,promise);promise.catch(()=>{if(this.packs.get(key)===promise)this.packs.delete(key)})}const decoded=await this.packs.get(key);if(this.disposed)throw Error('Model library disposed');const root=cloneAnimatedModel(decoded.root,this.T);this.instances.add(root);return root;
  }
  const {root}=await this.loadPack(pack);if(this.disposed)throw new Error('Model library disposed');
  const model=root.children.find(n=>n.name===id);if(!model)throw new Error('Unknown model: '+id);
  return model.clone(true); // new transforms; shared geometry and materials
 }
 dispose(){if(this.disposed)return;this.disposed=true;for(const instance of this.instances){instance.rpfMixer?.stopAllAction();instance.rpfMixer?.uncacheRoot(instance);instance.traverse(n=>n.skeleton?.dispose())}this.instances.clear();for(const p of this.loaded)p.dispose();this.loaded.clear();this.packs.clear()}
}
