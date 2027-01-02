// Public game snapshots share an explicit allowlist of private R2 blobs.
// No private catalogue routes, project drafts, or arbitrary bucket paths are exposed.
import {compileProject} from '../dist/level-editor/editor-core.js';
import {ASSET_SLOTS,cloudRef,publishedRef} from '../dist/level-assets.js';
const MAX=3_000_000, MAX_GAMES=40, BASE='/api/studio-games', PREFIX='releases/';
const idOk=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(s);
const BLOB=/^[a-f0-9]{64}\.(webp|png|jpg|glb|ogg|mp3|wav)$/;
const TYPES={webp:'image/webp',png:'image/png',jpg:'image/jpeg',glb:'model/gltf-binary',ogg:'audio/ogg',mp3:'audio/mpeg',wav:'audio/wav'};
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(value,status=200)=>Response.json(value,{status,headers});
const fail=(error,status=400)=>json({error},status);
const key=id=>PREFIX+id+'.json';
async function load(bucket,id){const object=await bucket.get(key(id));return object?object.json():null}
async function list(bucket){
 const result=await bucket.list({prefix:PREFIX,limit:MAX_GAMES+1,include:['customMetadata']});
 const games=[];for(const o of result.objects){let meta;try{meta=JSON.parse(o.customMetadata?.summary||'null')}catch{}if(!meta){const v=await bucket.get(o.key);meta=v&&(await v.json()).summary}if(meta)games.push(meta)}
 return games.sort((a,b)=>b.updated.localeCompare(a.updated));
}
async function readLimited(request){
 const reader=request.body?.getReader();if(!reader)throw Error('Missing release data');
 const chunks=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX){await reader.cancel();throw Error('Release exceeds 3 MB; move large assets to the R2 library.')}chunks.push(value)}}finally{reader.releaseLock()}
 const data=new Uint8Array(size);let offset=0;for(const c of chunks){data.set(c,offset);offset+=c.length}return JSON.parse(new TextDecoder().decode(data));
}
export function validateRelease(project){
 if(!project||!['depths','bell'].includes(project.game)||typeof project.title!=='string'||!project.title.trim()||project.title.length>80||!project.campaign||!project.enemies)throw Error('Invalid named game');
 if(!Array.isArray(project.campaign.chapters)||project.campaign.chapters.length>20||project.campaign.chapters.some(c=>!Array.isArray(c.floors)||c.floors.length>20))throw Error('Maximum 20 chapters and 20 floors per chapter');
 if(project.game==='bell'&&(project.campaign.chapters.length!==1||project.campaign.chapters[0].floors.length!==1))throw Error('Legacy Bell releases support one floor. Use a new configurable escape game for multiple chapters.');
 compileProject(project);
 return project
}
// Omit imported assets unused by this snapshot. Preserve referenced IDs in
// material/model fields, sounds, and enemy type definitions.
export function prepareSnapshot(project,id){
 validateRelease(project);const p=structuredClone({game:project.game,title:project.title,campaign:project.campaign,enemies:project.enemies,...(project.gameSettings?{gameSettings:project.gameSettings}:{})}),assets=p.campaign.assetLibrary||{},used=new Set();
 const types=new Set(p.campaign.chapters.flatMap(c=>c.floors.flatMap(f=>(f.enemies||[]).map(e=>e.type))));
 p.enemies=Object.fromEntries(Object.entries(p.enemies).filter(([id])=>types.has(id)));
 delete p.campaign.assetLibrary;
 function scan(v){if(typeof v==='string'){if(Object.hasOwn(assets,v))used.add(v)}else if(v&&typeof v==='object')for(const x of Object.values(v))scan(x)}
 scan(p.campaign);scan(p.enemies);
 const blobs=new Set();p.campaign.assetLibrary=Object.fromEntries([...used].map(k=>[k,assets[k]]));
 for(const a of Object.values(p.campaign.assetLibrary))for(const slot of ASSET_SLOTS[a.kind]||[]){
  const ref=a[slot];if(cloudRef(ref)){const hash=ref.split('/').at(-1);blobs.add(hash);a[slot]=BASE+'/'+id+'/asset/'+hash}
  else if(publishedRef(ref))throw Error('Import the original asset from your private library before republishing');
 }
 validateRelease(p);return {project:p,blobs:[...blobs]}
}
export async function ownerReleases(request,bucket){
 const url=new URL(request.url);if(!bucket)return fail('R2 is not connected. Export or playtest locally.',503);
 if(request.method!=='GET'&&request.headers.get('Origin')!==url.origin)return fail('Forbidden',403);
 try{
  if(request.method==='GET')return json({games:await list(bucket)});
  if(request.method==='POST'){
   const body=await readLimited(request),{id,project,confirmPublic,replace}=body;
   if(!idOk(id)||confirmPublic!==true)return fail('A valid game URL and explicit public-release confirmation are required');
   if(project?.gameSettings===undefined&&project?.game!=='bell')return fail('Create or configure an independent game in Studio before publishing');
   const prior=await load(bucket,id);if(prior&&!replace)return fail('This URL is already in use. Choose a new URL or explicitly replace it.',409);
   if(!prior&&(await list(bucket)).length>=MAX_GAMES)return fail('The 40-game release limit is reached');
   const snapshot=prepareSnapshot(project,id);
   for(const blob of snapshot.blobs)if(!await bucket.head('blobs/'+blob))return fail('An imported asset is missing: '+blob);
   const summary={id,title:snapshot.project.title,description:snapshot.project.gameSettings?.description||'A first-person escape adventure.',genre:snapshot.project.gameSettings?.combat==='turns'?'3D RPG':snapshot.project.gameSettings?.combat==='realtime'?'3D action':'3D adventure',updated:new Date().toISOString()};
   const record={summary,...snapshot};
   await bucket.put(key(id),JSON.stringify(record),{httpMetadata:{contentType:'application/json'},customMetadata:{summary:JSON.stringify(summary)}});
   return json({game:summary,url:'/play/?game='+id},prior?200:201)
  }
  if(request.method==='DELETE'){
   const id=url.searchParams.get('id');if(!idOk(id))return fail('Invalid release URL');
   await bucket.delete(key(id));return json({success:true})
  }
  return fail('Method not allowed',405)
 }catch(error){return fail(error instanceof Error?error.message:'Could not process release')}
}
export async function publicReleases(request,bucket){
 const url=new URL(request.url),parts=url.pathname.slice(BASE.length).split('/').filter(Boolean);
 if(!['GET','HEAD'].includes(request.method))return fail('Method not allowed',405);
 if(!bucket)return parts.length?fail('Not found',404):json({games:[]});
 try{
  if(!parts.length)return json({games:await list(bucket)});
  const [id,action,blob]=parts;if(!idOk(id))return fail('Not found',404);
  const record=await load(bucket,id);if(!record)return fail('Not found',404);
  if(parts.length===1)return json({game:record.summary,project:record.project});
  if(parts.length!==3||action!=='asset'||!BLOB.test(blob)||!record.blobs.includes(blob))return fail('Not found',404);
  const object=request.method==='HEAD'?await bucket.head('blobs/'+blob):await bucket.get('blobs/'+blob);if(!object)return fail('Not found',404);
  return new Response(request.method==='HEAD'?null:object.body,{headers:{...headers,'Content-Type':TYPES[blob.split('.').at(-1)],'Content-Length':String(object.size),'Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'}});
 }catch{return fail('Release unavailable',503)}
}
