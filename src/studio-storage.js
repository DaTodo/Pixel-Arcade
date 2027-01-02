// Private, content-addressed R2 asset library. Only studio-access.js calls this
// after verifying the owner session. No access keys or public R2 endpoints.
const BASE='/studio/api/';
const LIMIT=8_000_000_000, FILE_LIMIT=12*1024*1024, REQUEST_LIMIT=24*1024*1024;
const TYPES={webp:'image/webp',png:'image/png',jpg:'image/jpeg',glb:'model/gltf-binary',ogg:'audio/ogg',mp3:'audio/mpeg',wav:'audio/wav'};
const BLOB=/^[a-f0-9]{64}\.(webp|png|jpg|glb|ogg|mp3|wav)$/;
const HEADERS={'Content-Type':'application/json;charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex,nofollow'};
const json=(value,status=200)=>Response.json(value,{status,headers:HEADERS});
const fail=(message,status=400)=>json({error:message},status);
const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
const allowed={material:{required:'color',slots:['color','normal','roughness','metalness']},character:{required:'data',slots:['data']},sound:{required:'data',slots:['data']}};
const format=(kind,ext)=>kind==='material'?['webp','png','jpg'].includes(ext):kind==='character'?ext==='glb':['ogg','mp3','wav'].includes(ext);
function validMagic(bytes,ext){
 const b=new Uint8Array(bytes),s=(from,len)=>String.fromCharCode(...b.slice(from,from+len));
 return ext==='webp'?s(0,4)==='RIFF'&&s(8,4)==='WEBP':ext==='png'?b[0]===137&&s(1,3)==='PNG':ext==='jpg'?b[0]===255&&b[1]===216:ext==='glb'?b.length>=20&&s(0,4)==='glTF'&&new DataView(bytes).getUint32(4,true)===2&&new DataView(bytes).getUint32(8,true)===b.length:ext==='ogg'?s(0,4)==='OggS':ext==='wav'?s(0,4)==='RIFF'&&s(8,4)==='WAVE':ext==='mp3'?s(0,3)==='ID3'||(b[0]===255&&(b[1]&224)===224):false;
}
async function* pages(bucket,prefix,include=[]){
 let cursor;do{const result=await bucket.list({prefix,limit:1000,cursor,include});yield result.objects;if(!result.truncated)break;cursor=result.cursor;if(!cursor)throw Error('Incomplete bucket listing')}while(true);
}
async function usage(bucket){let bytes=0,files=0;for await(const objects of pages(bucket,''))for(const o of objects){bytes+=o.size;files++}return {bytes,files,limit:LIMIT}}
function textField(form,key,max){const v=form.get(key);return typeof v==='string'?v.trim().slice(0,max):''}
async function upload(request,bucket){
 const length=Number(request.headers.get('Content-Length'));if(!Number.isSafeInteger(length)||length<=0||length>REQUEST_LIMIT)return fail('Upload exceeds the 24 MiB request limit.',413);
 const form=await request.formData(),kind=textField(form,'kind',20),name=textField(form,'name',100),spec=Object.hasOwn(allowed,kind)?allowed[kind]:null;
 if(!spec||!name)return fail('Choose a supported asset type and name.');
 const files=[];
 for(const slot of spec.slots){const file=form.get(slot);if(!file){if(slot===spec.required)return fail('Required file missing: '+slot);continue}
  if(typeof file==='string'||file.size<=0||file.size>FILE_LIMIT)return fail('Invalid or oversized '+slot+' file (12 MiB maximum).',413);
  const ext=file.name.split('.').pop().toLowerCase().replace('jpeg','jpg');if(!format(kind,ext))return fail('Unsupported '+slot+' format.');
  const bytes=await file.arrayBuffer();if(!validMagic(bytes,ext))return fail('File contents do not match '+ext+'.');
  const hash=await hex(bytes),key='blobs/'+hash+'.'+ext;files.push({slot,key,hash,ext,bytes});
 }
 const id='custom-r2-'+(await hex(new TextEncoder().encode(JSON.stringify([kind,files.map(f=>[f.slot,f.key])])))).slice(0,56),manifestKey='catalog/'+id+'.json';
 const prior=await bucket.get(manifestKey);if(prior)return json({record:await prior.json(),duplicate:true});
 const unique=new Map(files.map(f=>[f.key,f])),missing=[];
 for(const file of unique.values())if(!await bucket.head(file.key))missing.push(file);
 const current=await usage(bucket),newBytes=missing.reduce((n,f)=>n+f.bytes.byteLength,0);
 if(current.bytes+newBytes+4096>LIMIT)return fail('The 8 GB Studio storage target has been reached. Review Cloudflare Storage usage before adding assets.',413);
 const source=textField(form,'source',240),license=textField(form,'license',120);
 const asset={kind,name,...(source?{source}:{}),...(license?{license}:{}),...Object.fromEntries(files.map(f=>[f.slot,BASE+'blob/'+f.hash+'.'+f.ext]))};
 const record={id,asset,bytes:files.reduce((n,f)=>n+f.bytes.byteLength,0),source,license,created:new Date().toISOString()};
 for(const f of missing)await bucket.put(f.key,f.bytes,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:TYPES[f.ext]},sha256:f.hash});
 const body=JSON.stringify(record);
 // Custom metadata stays below R2's limit and avoids one GET per catalog row.
 const stored=await bucket.put(manifestKey,body,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'},customMetadata:new TextEncoder().encode(body).length<1800?{record:body}:{}});
 if(!stored){const existing=await bucket.get(manifestKey);if(existing)return json({record:await existing.json(),duplicate:true});throw Error('Concurrent catalog write')}
 return json({record,duplicate:false,newBytes},201);
}
export async function studioStorage(request,env){
 const url=new URL(request.url),path=url.pathname.slice(BASE.length),bucket=env.STUDIO_ASSETS;
 if(!bucket)return fail('R2 is not connected. Optimized local import is still available.',503);
 if(!['GET','HEAD','POST'].includes(request.method))return fail('Method not allowed.',405);
 if(request.method==='POST'&&request.headers.get('Origin')!==url.origin)return fail('Forbidden.',403);
 try{
  if(path==='status'&&request.method==='GET')return json(await usage(bucket));
  if(path==='assets'&&request.method==='GET'){
   const records=[];for await(const objects of pages(bucket,'catalog/',['customMetadata']))for(const o of objects){
    const raw=o.customMetadata?.record;if(raw)records.push(JSON.parse(raw));else{const fallback=await bucket.get(o.key);if(fallback)records.push(await fallback.json())}
   }return json({records:records.sort((a,b)=>b.created.localeCompare(a.created))});
  }
  if(path==='assets'&&request.method==='POST')return await upload(request,bucket);
  if(path.startsWith('blob/')&&['GET','HEAD'].includes(request.method)){
   const name=path.slice(5);if(!BLOB.test(name))return fail('Not found.',404);
   const object=request.method==='HEAD'?await bucket.head('blobs/'+name):await bucket.get('blobs/'+name);
   if(!object)return fail('Not found.',404);
   return new Response(request.method==='HEAD'?null:object.body,{headers:{'Content-Type':TYPES[name.split('.').pop()],'Content-Length':String(object.size),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'X-Robots-Tag':'noindex,nofollow','Cross-Origin-Resource-Policy':'same-origin'}});
  }
  return fail('Not found.',404);
 }catch(error){console.error('Studio storage request failed',error?.message);return fail('Storage request failed. Try again or check the R2 binding.',500)}
}
