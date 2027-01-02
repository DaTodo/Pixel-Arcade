// Asset pack parsing and optimization happens on-device to avoid Workers CPU
// costs and unnecessary uploads. No archive extraction onto a filesystem.
export const MAX_ARCHIVE=96*1024*1024,MAX_ENTRY=32*1024*1024,MAX_EXPANDED=128*1024*1024;
const IMAGE=/\.(png|jpe?g|webp)$/i,AUDIO=/\.(wav|mp3|ogg)$/i,MODEL=/\.glb$/i;
const decoder=new TextDecoder(),encoder=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
const safeName=name=>!name.startsWith('/')&&!name.includes('\\')&&!name.split('/').some(x=>x==='..')&&!name.includes('\0');
async function inflate(bytes,expected){
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>expected||size>MAX_ENTRY)throw Error('ZIP expanded beyond its declared size');chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
 if(size!==expected)throw Error('ZIP entry size mismatch');const out=new Uint8Array(size);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length}return out;
}
export async function unpackZip(file){
 if(file.size>MAX_ARCHIVE)throw Error('ZIP exceeds 96 MiB; split it into smaller packs.');
 const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer);let end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===bytes.length){end=i;break}
 if(end<0)throw Error('Invalid ZIP archive');
 const count=v.getUint16(end+10,true),centralSize=v.getUint32(end+12,true),central=v.getUint32(end+16,true);
 if(v.getUint16(end+4,true)||v.getUint16(end+6,true)||v.getUint16(end+8,true)!==count||count>2000||central+centralSize>end)throw Error('Unsupported multi-disk, ZIP64 or oversized ZIP archive');
 const result=[],ignored=[];let expanded=0,offset=central;
 for(let i=0;i<count;i++){
  if(offset+46>end||v.getUint32(offset,true)!==0x02014b50)throw Error('Invalid ZIP directory');
  const flags=v.getUint16(offset+8,true),method=v.getUint16(offset+10,true),crc=v.getUint32(offset+16,true),packed=v.getUint32(offset+20,true),size=v.getUint32(offset+24,true),n=v.getUint16(offset+28,true),extra=v.getUint16(offset+30,true),comment=v.getUint16(offset+32,true),local=v.getUint32(offset+42,true);
  const next=offset+46+n+extra+comment;if(next>end)throw Error('Truncated ZIP directory');
  const name=decoder.decode(bytes.slice(offset+46,offset+46+n));offset=next;
  if(!safeName(name)||name.endsWith('/')||name.startsWith('__MACOSX/')||!(IMAGE.test(name)||AUDIO.test(name)||MODEL.test(name))){if(!name.endsWith('/'))ignored.push(name);continue}
  if(flags&1||![0,8].includes(method)||size>MAX_ENTRY||size===0||expanded+size>MAX_EXPANDED){ignored.push(name+' (unsupported or too large)');continue}
  if(local+30>central||v.getUint32(local,true)!==0x04034b50)throw Error('Invalid ZIP file header');
  const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);
  if(start+packed>central)throw Error('Truncated ZIP entry');
  const chunk=bytes.subarray(start,start+packed),out=method===0?chunk:await inflate(chunk,size);
  if(out.length!==size||crc32(out)!==crc)throw Error('ZIP checksum mismatch: '+name);
  expanded+=size;result.push({path:name,file:new File([out],name.split('/').pop())});
 }
 return {entries:result,ignored};
}
// ambientCG, Poly Haven and common PBR suffixes are grouped by base name.
// Never mistake an unsupported height, normalDX, AO or preview for base color.
export function classify(entries,{archive=false}={}){
 const groups=new Map(),items=[],ignored=[];
 const patterns=[['normal',/(?:[_ .-])(?:normalgl|normal_gl|nor_gl|normalopengl|normal|nrm|norm)$/i],['normalDX',/(?:[_ .-])(?:normaldx|normal_dx|nor_dx|normaldirectx)$/i],['roughness',/(?:[_ .-])(?:roughness|rough|roughnessmap)$/i],['metalness',/(?:[_ .-])(?:metalness|metallic|metal|metalnessmap)$/i],['color',/(?:[_ .-])(?:base[_ -]?color|albedo|diffuse|diff|color|colour|col|basecolor)$/i],['skip',/(?:[_ .-])(?:ambient[_ -]?occlusion|ao|displacement|disp|height|bump|specular|spec|gloss|opacity|alpha|preview|thumbnail|normalbump|arm|orm|emission|emissive|mask)$/i]];
 const images=[];
 for(const e of entries){const path=e.path||e.file.name,name=e.file.name,base=name.replace(/\.[^.]+$/,'');
  if(MODEL.test(name)){items.push({kind:'character',name:base,files:{data:e.file}});continue}
  if(AUDIO.test(name)){items.push({kind:'sound',name:base,files:{data:e.file}});continue}
  if(!IMAGE.test(name)){ignored.push(path);continue}
  const normalized=base.replace(/[_ -][1248]k$/i,'');let slot='unknown',stem=normalized;for(const [key,re] of patterns)if(re.test(normalized)){slot=key;stem=normalized.replace(re,'');break}
  if(slot==='skip'||/^(preview|thumbnail|render)$/i.test(base)){ignored.push(path);continue}
  if(slot==='unknown'){images.push({path,base,file:e.file});continue}
  const groupKey=path.slice(0,path.lastIndexOf('/')+1)+stem.toLowerCase();
  if(!groups.has(groupKey))groups.set(groupKey,{kind:'material',name:stem,files:{}});
  const g=groups.get(groupKey);if(!g.files[slot])g.files[slot]=e.file;else ignored.push(path+' (duplicate '+slot+')');
 }
 for(const [key,g] of groups){
  // Explicit GL normal is preferred. DX-only maps are left out rather than
  // displaying inverted lighting. The manual importer can choose another map.
  if(g.files.normalDX){ignored.push(g.files.normalDX.name+' (DirectX normal map)');delete g.files.normalDX}
  if(g.files.color)items.push(g);else ignored.push(key+' (no color map)');
 }
 for(const e of images){
  // ambientCG includes a plain ID thumbnail plus named PBR maps; ignore the
  // thumbnail in archives with recognized material sets.
  const plain=e.base.replace(/[_-](?:[1248]k)(?:[-_]?(?:jpg|png))?$/i,'').toLowerCase();
  if(archive&&groups.size&&[...groups.values()].some(g=>g.name.toLowerCase().startsWith(plain))){ignored.push(e.path+' (preview)');continue}
  items.push({kind:'material',name:e.base,files:{color:e.file}});
 }
 return {items,ignored};
}
export const MIME={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',glb:'model/gltf-binary',wav:'audio/wav',mp3:'audio/mpeg',ogg:'audio/ogg'};
export const ext=file=>file.name.split('.').pop().toLowerCase();
export const fileData=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve('data:'+MIME[ext(file)]+';base64,'+String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(file)});
const toFile=(blob,name,extension)=>new File([blob],name.replace(/\.[^.]+$/,'')+'.'+extension,{type:MIME[extension]});
const encode=(canvas,quality)=>new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
export async function optimizeTexture(file,slot,{quality='economy'}={}){
 const bitmap=await createImageBitmap(file,{colorSpaceConversion:slot==='color'?'default':'none'});
 try{
  if(bitmap.width*bitmap.height>40_000_000)throw Error('Texture exceeds 40 megapixels.');
  let max=quality==='detail'?2048:slot==='roughness'||slot==='metalness'?512:1024;
  let q=slot==='normal'?.84:slot==='color'?.8:.76;
  if(quality==='detail')q=.9;
  const target=(quality==='detail'?500:slot==='normal'?220:slot==='color'?180:80)*1024;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:true});
  let best=null;
  for(let i=0;i<5;i++){
   const factor=Math.min(1,max/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*factor));canvas.height=Math.max(1,Math.round(bitmap.height*factor));ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   const blob=await encode(canvas,q);if(!blob||blob.type!=='image/webp')throw Error('WebP conversion unavailable in this browser.');
   if(!best||blob.size<best.size)best=blob;
   if(blob.size<=target||max<=256)break;
   if(i===0)q=Math.max(.72,q-.07);else max=Math.max(256,Math.floor(max*.75));
  }
  if(bitmap.width<=max&&bitmap.height<=max&&file.size<best.size&&['jpg','jpeg','png','webp'].includes(ext(file)))return file;
  return toFile(best,file.name,'webp');
 }finally{bitmap.close()}
}
// Retain already-compressed OGG/MP3. Reduce unnecessarily large PCM WAV data
// using browser decoding; no real-time transcode, no external audio service.
export async function optimizeSound(file){
 if(ext(file)!=='wav'||file.size<128*1024)return file;
 const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return file;
 const context=new AC();try{
  const audio=await context.decodeAudioData(await file.arrayBuffer());if(audio.duration>120)return file;
  const rate=Math.min(audio.sampleRate,24000),channels=Math.min(audio.numberOfChannels,2),length=Math.ceil(audio.duration*rate);
  const offline=new OfflineAudioContext(channels,length,rate),source=offline.createBufferSource();source.buffer=audio;source.connect(offline.destination);source.start();const rendered=await offline.startRendering();
  const wav=new ArrayBuffer(44+length*channels*2),v=new DataView(wav),str=(offset,s)=>{for(let i=0;i<s.length;i++)v.setUint8(offset+i,s.charCodeAt(i))};str(0,'RIFF');v.setUint32(4,wav.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,rate,true);v.setUint32(28,rate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,wav.byteLength-44,true);
  const data=Array.from({length:channels},(_,i)=>rendered.getChannelData(i));let offset=44;for(let i=0;i<length;i++)for(let c=0;c<channels;c++){const n=Math.max(-1,Math.min(1,data[c][i]));v.setInt16(offset,Math.round(n*(n<0?32768:32767)),true);offset+=2}
  return wav.byteLength<file.size?toFile(new Blob([wav]),file.name,'wav'):file;
 }finally{await context.close().catch(()=>{})}
}
export async function optimizeAsset(item,quality='economy'){
 const files={};let before=0,after=0;
 for(const [slot,file] of Object.entries(item.files)){before+=file.size;if(file.size>MAX_ENTRY)throw Error(file.name+' exceeds 32 MiB input limit.');
  if(!MIME[ext(file)])throw Error('Unsupported file '+file.name);
  const optimized=item.kind==='material'?await optimizeTexture(file,slot,{quality}):item.kind==='sound'?await optimizeSound(file):file;
  files[slot]=optimized;after+=optimized.size;
 }
 return {...item,files,before,after};
}
// ZIP store mode for release bundles; already-compressed assets gain little
// from a second compression pass. CRC and offsets are included for unzip tools.
export function makeZip(entries){
 const local=[],central=[];let offset=0,total=0;
 for(const {name,data} of entries){
  if(!safeName(name))throw Error('Unsafe ZIP filename');
  const n=encoder.encode(name),b=data instanceof Uint8Array?data:new Uint8Array(data),crc=crc32(b);
  const h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,2048,true);v.setUint32(14,crc,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);h.set(n,30);
  const c=new Uint8Array(46+n.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,2048,true);w.setUint32(16,crc,true);w.setUint32(20,b.length,true);w.setUint32(24,b.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);c.set(n,46);
  local.push(h,b);central.push(c);offset+=h.length+b.length;total+=c.length;
 }
 const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,total,true);v.setUint32(16,offset,true);
 return new Blob([...local,...central,end],{type:'application/zip'});
}
