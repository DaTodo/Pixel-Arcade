import {compileStudio} from './studio-data.js';
// Shared, optional asset settings. Imported files travel with campaign.json.
import {MATERIALS} from './assets/3d/material-library.js';
export const SURFACES=['wall','floor','ceiling','door'];
export const EVENTS={depths:{pop:'Interaction / pickup',shoot:'Attack',hit:'Impact',door:'Door',footstep:'Player footsteps'},bell:{pop:'Interaction / pickup',door:'Door',footstep:'Player footsteps',enemyStep:'Monitor footsteps',spotted:'Spotted',caught:'Caught'}};
export const MAX_ASSET_BYTES={material:256*1024,sound:512*1024,character:768*1024};
export const MAX_EMBEDDED=1800000;
// Only content-addressed same-origin paths are accepted. Private files never
// become public automatically; reviewed release bundles use the second prefix.
export const ASSET_SLOTS={material:['color','normal','roughness','metalness'],character:['data'],sound:['data']};
export const cloudRef=v=>typeof v==='string'&&/^\/studio\/api\/blob\/[a-f0-9]{64}\.(webp|png|jpg|glb|ogg|wav|mp3)$/.test(v);
export const releaseRef=v=>typeof v==='string'&&/^\/assets\/studio-releases\/[a-f0-9]{64}\.(webp|png|jpg|glb|ogg|wav|mp3)$/.test(v);
export const publishedRef=v=>typeof v==='string'&&/^\/api\/studio-games\/[a-z0-9-]{3,60}\/asset\/[a-f0-9]{64}\.(webp|png|jpg|glb|ogg|wav|mp3)$/.test(v);
function refKind(v,kind){const ext=v.split('.').pop();return kind==='material'?['webp','png','jpg'].includes(ext):kind==='character'?ext==='glb':['ogg','wav','mp3'].includes(ext)}
export const hasPrivateAssets=assets=>Object.values(assets||{}).some(a=>(ASSET_SLOTS[a.kind]||[]).some(k=>cloudRef(a[k])));
const assert=(ok,msg)=>{if(!ok)throw Error('Level assets: '+msg)};
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
export function validateAssetLibrary(assets={}){
 assert(object(assets),'assetLibrary must be an object');let size=0;
 for(const [id,a] of Object.entries(assets)){
  assert(/^custom-[a-z0-9-]{1,64}$/.test(id)&&object(a)&&typeof a.name==='string'&&a.name.length<=100,'invalid asset '+id);
  assert(Object.hasOwn(MAX_ASSET_BYTES,a.kind),'unknown asset kind');
  const files=a.kind==='material'?[a.color,...[a.normal,a.roughness,a.metalness].filter(Boolean)]:[a.data];
  const pattern=a.kind==='material'?/^data:image\/(png|jpeg|webp);base64,/:a.kind==='sound'?/^data:audio\/(wav|x-wav|mpeg|mp3|ogg|webm|mp4|aac|flac);base64,/:/^data:model\/gltf-binary;base64,/;
  for(const file of files){if(cloudRef(file)||releaseRef(file)||publishedRef(file)){assert(refKind(file,a.kind),'incorrect asset reference type');continue}assert(typeof file==='string'&&pattern.test(file),'unsupported file for '+id);const b=file.split(',')[1];assert(b&&/^[A-Za-z0-9+/]+={0,2}$/.test(b)&&b.length%4===0&&b.length*.75<=MAX_ASSET_BYTES[a.kind]+2,'invalid/oversized file for '+id);size+=file.length}
 }
 assert(size<=MAX_EMBEDDED,'embedded library is full (export and reduce file sizes)');return assets;
}
export function materialId(id,assets){return Object.hasOwn(MATERIALS,id)||assets[id]?.kind==='material'}
export function modelId(id,assets){assert(typeof id==='string'&&/^[a-z0-9-]+$/.test(id)&&(!id.startsWith('custom-')||assets[id]?.kind==='character'),'invalid character '+id);return id}
export function compileAudio(v,assets,game){assert(object(v),'audio must be an object');for(const [k,a] of Object.entries(v)){assert(Object.hasOwn(EVENTS[game],k)&&object(a),'unknown sound event '+k);assert(a.asset==='mute'||a.asset==='default'||assets[a.asset]?.kind==='sound','unknown sound '+a.asset);validateSound(a,assets,true)}return v}
// Optional controls preserve the previous game defaults.
function validateSound(a,assets,allowDefault=false){
 assert(object(a)&&((allowDefault&&['mute','default'].includes(a.asset))||assets[a.asset]?.kind==='sound'),'unknown audio asset');
 assert(Number.isFinite(a.volume)&&a.volume>=0&&a.volume<=1&&Number.isFinite(a.pitch)&&a.pitch>=.5&&a.pitch<=2,'sound volume/pitch out of range');
 if(a.range!==undefined)assert(Number.isFinite(a.range)&&a.range>=0&&a.range<=40,'sound range must be 0–40 cells');
 if(a.variation!==undefined)assert(Number.isFinite(a.variation)&&a.variation>=0&&a.variation<=.25,'pitch variation must be 0–25%');
 if(a.alternate!==undefined)assert(assets[a.alternate]?.kind==='sound','unknown alternate sound');
}
export function compileVisual(v){
 if(v===undefined)return {};
 assert(object(v),'visual must be an object');
 const scale=v.scale??1,yaw=v.yaw??0,lift=v.lift??0;
 assert(Number.isFinite(scale)&&scale>=.4&&scale<=2.5&&Number.isFinite(yaw)&&Math.abs(yaw)<=180&&Number.isFinite(lift)&&lift>=-.25&&lift<=.5,'character visual transform out of range');
 const animationSpeed=v.animationSpeed,animationStyle=v.animationStyle;
 if(animationSpeed!==undefined)assert(Number.isFinite(animationSpeed)&&animationSpeed>=.25&&animationSpeed<=3,'animation speed outside range');
 if(animationStyle!==undefined)assert(['normal','stiff','still'].includes(animationStyle),'unknown animation style');
 return {visual:{scale,yaw,lift,...(animationSpeed!==undefined?{animationSpeed}:{}),...(animationStyle!==undefined?{animationStyle}:{})}};
}
export function zoneSettings(zones,map,assets){
 assert(Array.isArray(zones)&&zones.length<=24,'maximum 24 sound zones');
 return zones.map(z=>{
  assert(object(z)&&Array.isArray(z.cell)&&z.cell.length===2&&z.cell.every(Number.isInteger)&&map[z.cell[1]]?.[z.cell[0]]!==undefined,'sound zone outside map');
  assert(Number.isFinite(z.range)&&z.range>=1&&z.range<=40,'zone radius must be 1–40 cells');
  validateSound(z,assets);return {...z,x:z.cell[0]+.5,y:z.cell[1]+.5};
 });
}
export function compileAppearance(f,map,assets,game){
 const result=compileStudio(f,map,assets,game);const materials=v=>{assert(object(v),'materials must be an object');for(const [k,id] of Object.entries(v))assert(SURFACES.includes(k)&&materialId(id,assets),'unknown surface/material '+k+': '+id);return {...v}};
 const audio=v=>compileAudio(v,assets,game);
 if(f.appearance)result.appearance=materials(f.appearance);
 if(f.audio)result.audio=audio(f.audio);
 if(f.surfaces){assert(object(f.surfaces),'surface overrides must be an object');result.surfaces={};for(const [key,v] of Object.entries(f.surfaces)){assert(/^\d+,\d+$/.test(key)&&object(v),'invalid cell override');const [x,y]=key.split(',').map(Number);assert(map[y]?.[x]!==undefined,'override outside map '+key);result.surfaces[key]={...(v.materials?{materials:materials(v.materials)}:{}),...(v.audio?{audio:audio(v.audio)}:{})}}}
 if(f.soundZones)result.soundZones=zoneSettings(f.soundZones,map,assets);
 if(f.sceneSettings!==undefined){
  const v=f.sceneSettings;assert(object(v),'scene settings must be an object');const settings={};
  for(const k of ['background','fogColor','ambientColor'])if(v[k]!==undefined){assert(typeof v[k]==='string'&&/^#[0-9a-f]{6}$/i.test(v[k]),'invalid scene color');settings[k]=v[k]}
  if(v.ambientIntensity!==undefined){assert(Number.isFinite(v.ambientIntensity)&&v.ambientIntensity>=0&&v.ambientIntensity<=3,'ambient intensity out of range');settings.ambientIntensity=v.ambientIntensity}
  if(v.autoTorches!==undefined){assert(game==='depths'&&typeof v.autoTorches==='boolean','invalid automatic torch setting');settings.autoTorches=v.autoTorches}
  result.sceneSettings=settings;
 }
 if(f.terrainStyles!==undefined){
  assert(game==='depths'&&object(f.terrainStyles),'terrain appearance requires the dungeon engine');result.terrainStyles={};
  for(const [key,v] of Object.entries(f.terrainStyles)){assert(/^\d+,\d+$/.test(key),'invalid terrain appearance cell');const [x,y]=key.split(',').map(Number);assert([3,4,8,9,10].includes(map[y]?.[x]),'terrain appearance requires special terrain at '+key);result.terrainStyles[key]=compileObjectStyle(v,assets).style}
 }

 if(Object.keys(assets).length)result.assetLibrary=assets;return result;
}
export function surfaceId(f,key,x,y){return f?.surfaces?.[Math.floor(x)+','+Math.floor(y)]?.materials?.[key]||f?.appearance?.[key]}
export function eventSetting(f,event,pos){const key=pos&&Math.floor(pos.x)+','+Math.floor(pos.y);return pos?.audio?.[event]||(key&&f?.surfaces?.[key]?.audio?.[event])||f?.audio?.[event]}
export function dataBytes(uri){return Uint8Array.from(atob(uri.split(',')[1]),c=>c.charCodeAt(0)).buffer}

// Optional replacement appearance for built-in interactive objects. Position
// here is visual only: gameplay anchors and collision stay in the level schema.
export function compileObjectStyle(v,assets,kind='object'){
 if(v===undefined)return {};
 assert(object(v),'object appearance must be an object');
 const out={};
 if(v.model!==undefined&&v.model!==''){out.model=modelId(v.model,assets);assert(['dungeon','school','outdoor','characters','monsters'].includes(v.pack),'invalid object model pack');out.pack=v.pack}
 if(v.material!==undefined&&v.material!==''){assert(materialId(v.material,assets),'unknown object material '+v.material);out.material=v.material}
 const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
 if(kind!=='door'){
  const scale=v.scale??1,yaw=v.yaw??0,lift=v.lift??0,offset=v.offset??[0,0];
  assert(finite(scale,.1,3)&&finite(yaw,-180,180)&&finite(lift,-.5,2)&&Array.isArray(offset)&&offset.length===2&&offset.every(n=>finite(n,-1,1)),'object visual transform out of range');
  Object.assign(out,{scale,yaw,lift,offset:[...offset]});
 }
 if(kind==='exit'){
  const animation=v.animation??'none',label=v.label??'EXIT',prompt=v.prompt??'Open exit';
  assert(['none','swing','slide','lift'].includes(animation),'invalid exit animation');
  assert(typeof label==='string'&&label.length<=32&&typeof prompt==='string'&&prompt.trim().length>0&&prompt.length<=64,'invalid exit label/prompt');
  Object.assign(out,{animation,label,prompt});
 }
 return {style:out};
}
export function compileDoorStyles(f,doors,assets){
 const styles=f.doorStyles??{};assert(object(styles),'door styles must be an object');
 const keys=new Set(doors.map(d=>Math.floor(d.x)+','+Math.floor(d.y)));
 for(const key of Object.keys(styles))assert(keys.has(key),'door appearance references a missing door at '+key);
 return doors.map(d=>({...d,...compileObjectStyle(styles[Math.floor(d.x)+','+Math.floor(d.y)],assets,'door')}));
}
