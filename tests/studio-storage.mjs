import assert from 'node:assert/strict';
import {studioRequest,STUDIO_COOKIE} from '../src/studio-access.js';
import {validateAssetLibrary,hasPrivateAssets} from '../dist/level-assets.js';
const origin='https://retroplayforge.com',token='abc.def.ghi',config={url:'https://example.supabase.co',publishableKey:'test'};
const allow=async()=>Response.json(true),deny=async()=>Response.json(false);
class Bucket{
 constructor(){this.objects=new Map();this.puts=0}
 async list({prefix='',include=[]}){return {objects:[...this.objects].filter(([k])=>k.startsWith(prefix)).map(([key,o])=>({key,size:o.size,...(include.includes('customMetadata')?{customMetadata:o.customMetadata}:{})})),truncated:false}}
 async head(key){return this.objects.get(key)||null}
 async get(key){const o=this.objects.get(key);return o?{...o,body:new Blob([o.bytes]).stream(),json:async()=>JSON.parse(new TextDecoder().decode(o.bytes))}:null}
 async put(key,data,options={}){if(options.onlyIf?.etagDoesNotMatch==='*'&&this.objects.has(key))return null;const bytes=typeof data==='string'?new TextEncoder().encode(data):new Uint8Array(data);const o={bytes,size:bytes.length,customMetadata:options.customMetadata};this.objects.set(key,o);this.puts++;return o}
}
const bucket=new Bucket(),env={ASSETS:{fetch:async()=>new Response('public')},STUDIO_ASSETS:bucket};
const req=(path,opts={},auth=true)=>new Request(origin+path,{...opts,headers:{...(auth?{Cookie:STUDIO_COOKIE+'='+token}:{}),...opts.headers}});
const go=(path,opts,auth=true,fetcher=allow,localEnv=env)=>studioRequest(req(path,opts,auth),localEnv,config,fetcher);
assert.equal((await go('/studio/api/status',{},false)).status,401);
assert.equal((await go('/studio/api/assets',{},true,deny)).status,401);
assert.equal((await go('/studio/api/status',{},true,allow,{ASSETS:env.ASSETS})).status,503);
assert.equal((await go('/studio/api/assets',{method:'POST',headers:{Origin:'https://evil.test'}})).status,403);
const webp=new Uint8Array([82,73,70,70,8,0,0,0,87,69,66,80,1,2,3,4]);
async function options(bytes=webp){const f=new FormData();f.set('name','Bricks');f.set('kind','material');f.set('license','CC0');f.set('color',new File([bytes],'color.webp'));f.set('roughness',new File([bytes],'roughness.webp'));const r=new Request(origin,{method:'POST',body:f});const body=await r.arrayBuffer();return {method:'POST',headers:{...Object.fromEntries(r.headers),Origin:origin,'Content-Length':String(body.byteLength)},body}}
let response=await go('/studio/api/assets',await options());assert.equal(response.status,201,await response.clone().text());const result=await response.json(),{id,asset}=result.record;assert.equal(bucket.objects.size,2,'duplicate maps share physical blob');assert.equal(result.newBytes,16);assert(hasPrivateAssets({[id]:asset}));validateAssetLibrary({[id]:asset});assert.equal(asset.color,asset.roughness);
const count=bucket.puts;response=await go('/studio/api/assets',await options());assert.equal(response.status,200);assert.equal((await response.json()).duplicate,true);assert.equal(bucket.puts,count);
assert.equal((await go('/studio/api/assets',await options(new Uint8Array([1,2,3])))).status,400);
assert.equal((await go(asset.color,{},false)).status,401);
response=await go(asset.color,{});assert.equal(response.status,200);assert.equal(response.headers.get('Content-Type'),'image/webp');assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.deepEqual(new Uint8Array(await response.arrayBuffer()),webp);
assert.equal((await go('/studio/api/blob/not-a-hash',{})).status,404);
assert.equal((await go('/studio/api/status',{})).status,200);
assert.equal((await (await go('/studio/api/assets',{})).json()).records.length,1);
assert.throws(()=>validateAssetLibrary({'custom-invalid':{kind:'character',name:'Bad',data:asset.color}}),/incorrect asset reference/);
console.log('R2: missing binding, owner gate, cross-origin rejection, MIME validation, content deduplication, private delivery, catalog, and reference validation passed.');
