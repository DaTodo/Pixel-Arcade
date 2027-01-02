// Shared, optional asset settings. Imported files travel with campaign.json.
import {MATERIALS} from './assets/3d/material-library.js';
export const SURFACES=['wall','floor','ceiling','door'];
export const EVENTS={depths:{pop:'Interaction / pickup',shoot:'Attack',hit:'Impact',door:'Door',footstep:'Player footsteps'},bell:{pop:'Interaction / pickup',door:'Door',footstep:'Player footsteps',enemyStep:'Monitor footsteps',spotted:'Spotted',caught:'Caught'}};
export const MAX_ASSET_BYTES={material:256*1024,sound:512*1024,character:768*1024};
export const MAX_EMBEDDED=1800000;
const assert=(ok,msg)=>{if(!ok)throw Error('Level assets: '+msg)};
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
export function validateAssetLibrary(assets={}){
 assert(object(assets),'assetLibrary must be an object');let size=0;
 for(const [id,a] of Object.entries(assets)){
  assert(/^custom-[a-z0-9-]{1,64}$/.test(id)&&object(a)&&typeof a.name==='string'&&a.name.length<=100,'invalid asset '+id);
  assert(Object.hasOwn(MAX_ASSET_BYTES,a.kind),'unknown asset kind');
  const files=a.kind==='material'?[a.color,...[a.normal,a.roughness].filter(Boolean)]:[a.data];
  const pattern=a.kind==='material'?/^data:image\/(png|jpeg|webp);base64,/:a.kind==='sound'?/^data:audio\/(wav|x-wav|mpeg|mp3|ogg|webm|mp4|aac|flac);base64,/:/^data:model\/gltf-binary;base64,/;
  for(const file of files){assert(typeof file==='string'&&pattern.test(file),'unsupported file for '+id);const b=file.split(',')[1];assert(b&&/^[A-Za-z0-9+/]+={0,2}$/.test(b)&&b.length%4===0&&b.length*.75<=MAX_ASSET_BYTES[a.kind]+2,'invalid/oversized file for '+id);size+=file.length}
 }
 assert(size<=MAX_EMBEDDED,'embedded library is full (export and reduce file sizes)');return assets;
}
export function materialId(id,assets){return Object.hasOwn(MATERIALS,id)||assets[id]?.kind==='material'}
export function modelId(id,assets){assert(typeof id==='string'&&/^[a-z0-9-]+$/.test(id)&&(!id.startsWith('custom-')||assets[id]?.kind==='character'),'invalid character '+id);return id}
export function compileAudio(v,assets,game){assert(object(v),'audio must be an object');for(const [k,a] of Object.entries(v)){assert(Object.hasOwn(EVENTS[game],k)&&object(a),'unknown sound event '+k);assert(a.asset==='mute'||a.asset==='default'||assets[a.asset]?.kind==='sound','unknown sound '+a.asset);assert(Number.isFinite(a.volume)&&a.volume>=0&&a.volume<=1&&Number.isFinite(a.pitch)&&a.pitch>=.5&&a.pitch<=2,'sound volume/pitch out of range')}return v}
export function compileAppearance(f,map,assets,game){
 const result={};const materials=v=>{assert(object(v),'materials must be an object');for(const [k,id] of Object.entries(v))assert(SURFACES.includes(k)&&materialId(id,assets),'unknown surface/material '+k+': '+id);return {...v}};
 const audio=v=>compileAudio(v,assets,game);
 if(f.appearance)result.appearance=materials(f.appearance);
 if(f.audio)result.audio=audio(f.audio);
 if(f.surfaces){assert(object(f.surfaces),'surface overrides must be an object');result.surfaces={};for(const [key,v] of Object.entries(f.surfaces)){assert(/^\d+,\d+$/.test(key)&&object(v),'invalid cell override');const [x,y]=key.split(',').map(Number);assert(map[y]?.[x]!==undefined,'override outside map '+key);result.surfaces[key]={...(v.materials?{materials:materials(v.materials)}:{}),...(v.audio?{audio:audio(v.audio)}:{})}}}
 if(Object.keys(assets).length)result.assetLibrary=assets;return result;
}
export function surfaceId(f,key,x,y){return f?.surfaces?.[Math.floor(x)+','+Math.floor(y)]?.materials?.[key]||f?.appearance?.[key]}
export function eventSetting(f,event,pos){const key=pos&&Math.floor(pos.x)+','+Math.floor(pos.y);return pos?.audio?.[event]||(key&&f?.surfaces?.[key]?.audio?.[event])||f?.audio?.[event]}
export function dataBytes(uri){return Uint8Array.from(atob(uri.split(',')[1]),c=>c.charCodeAt(0)).buffer}
