// Shared, original PBR materials for Three.js games. No global Three.js dependency.
// A game owns one library instance and disposes it when the scene closes.
export const MATERIALS=Object.freeze({
 'dungeon-cut-stone':{color:0x79746a,roughness:.87,metalness:0,normalStrength:1},
 'dungeon-flagstone':{color:0x6c685e,roughness:.83,metalness:0,normalStrength:1},
 'dungeon-aged-wood':{color:0x69482b,roughness:.78,metalness:0,normalStrength:.85},
 'school-painted-wall':{color:0xa8aaa0,roughness:.92,metalness:0,normalStrength:.65},
 'school-terrazzo':{color:0x626d6b,roughness:.68,metalness:0,normalStrength:.55},
 'school-acoustic-ceiling':{color:0x767f80,roughness:.95,metalness:0,normalStrength:.7},
 'school-varnished-wood':{color:0x6d5341,roughness:.7,metalness:0,normalStrength:.6},
 'school-painted-steel':{color:0x45605d,roughness:.55,metalness:.35,normalStrength:.55}
});

export class MaterialLibrary{
 constructor(Three,maxAnisotropy=1,custom={}){
  this.custom=custom;
  this.T=Three;this.anisotropy=Math.max(1,Math.min(8,maxAnisotropy));this.loader=new Three.TextureLoader();this.materials=new Map();this.textures=new Set();this.disposed=false;
 }
 // Reuse one material (and its three maps) across all objects with this ID.
 // Render the fallback immediately while the image files download.
 material(id,{fallbackMap=null}={}){
  if(this.disposed)throw new Error('Material library is disposed');
  if(this.materials.has(id))return this.materials.get(id);
  const T=this.T,c=this.custom[id],d=MATERIALS[id]||(c?.kind==='material'?{color:0xffffff,roughness:.85,metalness:0,normalStrength:1}:null);if(!d)throw new Error('Unknown material: '+id);
  const m=new T.MeshStandardMaterial({color:fallbackMap?0xffffff:d.color,map:fallbackMap,roughness:d.roughness,metalness:d.metalness,normalScale:new T.Vector2(d.normalStrength,d.normalStrength)});
  this.materials.set(id,m);
  for(const [file,slot] of [['color','map'],['normal','normalMap'],['roughness','roughnessMap'],['metalness','metalnessMap']]){
   if(file==='metalness'&&!c)continue;const url=c?.kind==='material'?c[file]:new URL('./materials/'+id+'/'+file+'.webp',import.meta.url).href;if(!url)continue;if(c?.kind==='material'&&!/^data:image\/(png|jpeg|webp);base64,/.test(url)&&!/^\/(?:studio\/api\/blob|assets\/studio-releases|api\/studio-games\/[a-z0-9-]{3,60}\/asset)\/[a-f0-9]{64}\.(webp|png|jpg)$/.test(url))continue;
   const tex=this.loader.load(url,loaded=>{
    if(this.disposed)return;
    loaded.colorSpace=file==='color'?T.SRGBColorSpace:T.NoColorSpace;
    loaded.wrapS=loaded.wrapT=T.RepeatWrapping;loaded.anisotropy=this.anisotropy;loaded.needsUpdate=true;
    m[slot]=loaded;if(file==='color')m.color.set(0xffffff);if(file==='roughness')m.roughness=1;if(file==='metalness')m.metalness=1;m.needsUpdate=true;
   },undefined,()=>{/* Retain the original fallback when an asset fails. */});
   this.textures.add(tex);
  }
  return m;
 }
 dispose(){if(this.disposed)return;this.disposed=true;for(const m of this.materials.values())m.dispose();for(const t of this.textures)t.dispose();this.materials.clear();this.textures.clear()}
}
