// Shared loader for RetroPlayForge's original GLB packs.
// The packs use a deliberately small glTF 2.0 subset: non-indexed triangle meshes,
// POSITION/NORMAL float buffers, opaque PBR materials, and hierarchical TRS nodes.
// This avoids a second Three.js dependency. For arbitrary external GLB files use
// Three.js's full GLTFLoader instead.
const BASE=new URL('./models/',import.meta.url);
const PACKS=new Set(['dungeon','school','outdoor','characters']);
export async function getModelCatalog(fetcher=fetch){
 const response=await fetcher(new URL('catalog.json',BASE));if(!response.ok)throw new Error('Model catalog unavailable');return response.json();
}
export function decodePack(buffer,T){
 const v=new DataView(buffer);
 if(v.byteLength<28||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==buffer.byteLength)throw new Error('Invalid GLB header');
 const jsonLength=v.getUint32(12,true),binHeader=20+jsonLength;
 if(v.getUint32(16,true)!==0x4e4f534a||binHeader+8>v.byteLength||v.getUint32(binHeader+4,true)!==0x004e4942)throw new Error('Invalid GLB chunks');
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength))),binStart=binHeader+8,binLength=v.getUint32(binHeader,true);
 if(binStart+binLength!==buffer.byteLength)throw new Error('Invalid GLB binary size');
 const geometries=new Set(),materials=new Set(),root=new T.Group();
 try{
  const mats=doc.materials.map(d=>{
   const p=d.pbrMetallicRoughness;const m=new T.MeshStandardMaterial({color:new T.Color(...p.baseColorFactor.slice(0,3)),roughness:p.roughnessFactor,metalness:p.metallicFactor});
   if(d.emissiveFactor)m.emissive.setRGB(...d.emissiveFactor);
   materials.add(m);return m;
  });
  const attrs=new Map();
  function getAttr(i){
   if(attrs.has(i))return attrs.get(i);
   const a=doc.accessors[i],view=doc.bufferViews[a.bufferView],offset=(view.byteOffset||0)+(a.byteOffset||0),bytes=a.count*12;
   if(a.componentType!==5126||a.type!=='VEC3'||view.buffer!==0||view.byteStride||offset%4||offset+bytes>binLength||bytes+(a.byteOffset||0)>view.byteLength)throw new Error('Unsupported pack attribute');
   const attr=new T.BufferAttribute(new Float32Array(buffer,binStart+offset,a.count*3),3);attrs.set(i,attr);return attr;
  }
  const meshes=doc.meshes.map(mesh=>mesh.primitives.map(p=>{
   if(p.indices!==undefined||p.mode!==undefined&&p.mode!==4)throw new Error('Unsupported pack primitive');
   const g=new T.BufferGeometry();geometries.add(g);g.setAttribute('position',getAttr(p.attributes.POSITION));g.setAttribute('normal',getAttr(p.attributes.NORMAL));g.computeBoundingSphere();
   return {geometry:g,material:mats[p.material]};
  }));
  function node(i){
   const d=doc.nodes[i],g=new T.Group();g.name=d.name||'';
   if(d.translation)g.position.fromArray(d.translation);if(d.rotation)g.quaternion.fromArray(d.rotation);if(d.scale)g.scale.fromArray(d.scale);
   if(d.mesh!==undefined)for(const p of meshes[d.mesh]){const m=new T.Mesh(p.geometry,p.material);m.castShadow=true;m.receiveShadow=true;g.add(m)}
   for(const child of d.children||[])g.add(node(child));return g;
  }
  for(const index of doc.scenes[doc.scene||0].nodes)root.add(node(index));
  return {root,dispose(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose()}};
 }catch(error){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();throw error}
}
export class ModelLibrary{
 constructor(T,fetcher=fetch){this.T=T;this.fetcher=fetcher;this.packs=new Map();this.loaded=new Set();this.disposed=false}
 async loadPack(pack){
  if(this.disposed)throw new Error('Model library disposed');
  if(!PACKS.has(pack))throw new Error('Unknown model pack: '+pack);
  if(!this.packs.has(pack)){
   const pending=(async()=>{const res=await this.fetcher(new URL(pack+'.glb',BASE));if(!res.ok)throw new Error('Asset pack unavailable: '+pack);
    const bytes=await res.arrayBuffer();if(this.disposed)throw new Error('Model library disposed');const decoded=decodePack(bytes,this.T);this.loaded.add(decoded);return decoded;
   })();
   this.packs.set(pack,pending);pending.catch(()=>{if(this.packs.get(pack)===pending)this.packs.delete(pack)});
  }
  return this.packs.get(pack);
 }
 async create(pack,id){
  const {root}=await this.loadPack(pack);if(this.disposed)throw new Error('Model library disposed');
  const model=root.children.find(n=>n.name===id);if(!model)throw new Error('Unknown model: '+id);
  return model.clone(true); // new transforms; shared geometry and materials
 }
 dispose(){if(this.disposed)return;this.disposed=true;for(const p of this.loaded)p.dispose();this.loaded.clear();this.packs.clear()}
}
