// Local demo server. In-memory release rehearsal only; never deploys to Cloudflare.
// Only the dist directory is served; listen on IPv4 loopback (not LAN/public IP).
import {createServer} from 'node:http';
import {readFile, stat, realpath} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {Readable} from 'node:stream';
import {ownerReleases,publicReleases} from '../src/studio-releases.js';
const root=await realpath(fileURLToPath(new URL('../dist/',import.meta.url)));
const host='127.0.0.1',noOpen=process.argv.includes('--no-open');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.woff2':'font/woff2','.wasm':'application/wasm'};
const headers={
 'Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff',
 'X-Robots-Tag':'noindex, nofollow',
 // The only external host needed by the demo is jsDelivr for Three.js.
 'Content-Security-Policy':"default-src 'self'; script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; connect-src 'self' https://cdn.jsdelivr.net; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
};
function send(res,code,type,body,head=false){res.writeHead(code,{...headers,'Content-Type':type,'Content-Length':Buffer.byteLength(body)});res.end(head?undefined:body)}
// Rehearse publishing without a cloud account or private bucket. The release
// catalog is session-memory only and discarded on server exit.
const demoObjects=new Map();
const demoBucket={
 async list({prefix=''}){return {objects:[...demoObjects].filter(([key])=>key.startsWith(prefix)).map(([key,v])=>({key,size:v.size,customMetadata:v.customMetadata})),truncated:false}},
 async get(key){const v=demoObjects.get(key);return v?{...v,json:async()=>JSON.parse(v.data)}:null},
 async head(key){return demoObjects.get(key)||null},
 async put(key,data,opt={}){demoObjects.set(key,{data,size:Buffer.byteLength(data),customMetadata:opt.customMetadata})},
 async delete(key){demoObjects.delete(key)}
};
const server=createServer(async(req,res)=>{
 const head=req.method==='HEAD';
 try{
  // Reject non-loopback Host (including DNS rebinding). Only this local
  // server can accept same-origin release changes; no production keys.
  const authority=host+':'+server.address().port;
  if(req.headers.host!==authority){send(res,403,'text/plain','Loopback host required',head);return}
  const url=new URL(req.url,'http://'+authority),pathname=decodeURIComponent(url.pathname);
  if(pathname==='/studio/api/releases'||pathname==='/api/studio-games'||pathname.startsWith('/api/studio-games/')){
   const request=new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})});
   const result=await (pathname==='/studio/api/releases'?ownerReleases(request,demoBucket):publicReleases(request,demoBucket));
   const output=Buffer.from(await result.arrayBuffer());
   res.writeHead(result.status,{...headers,...Object.fromEntries(result.headers),'X-RPF-Local-Demo':'1','Content-Length':output.length});res.end(head?undefined:output);return
  }
  if(!head&&req.method!=='GET'){send(res,405,'text/plain','GET or HEAD only');return}
  if(pathname.includes('\\')||pathname.includes('\0')){send(res,400,'text/plain','Bad path',head);return}
  // Fail closed: even a copied production config is never served by this launcher.
  if(pathname==='/cloud-config.js'){send(res,200,types['.js'],"export const cloudConfig=Object.freeze({url:'',publishableKey:''});\n",head);return}
  if(pathname==='/turnstile-config.js'){send(res,200,types['.js'],"export const turnstileSiteKey='';\n",head);return}
  if(pathname==='/robots.txt'){send(res,200,types['.txt'],'User-agent: *\nDisallow: /\n',head);return}
  let file=resolve(root,'.'+pathname);
  if(file!==root&&!file.startsWith(root+sep)){send(res,403,'text/plain','Forbidden',head);return}
  if((await stat(file)).isDirectory())file=resolve(file,'index.html');
  file=await realpath(file);
  if(!file.startsWith(root+sep)){send(res,403,'text/plain','Forbidden',head);return}
  const data=await readFile(file);send(res,200,types[extname(file).toLowerCase()]||'application/octet-stream',data,head);
 }catch(e){send(res,e instanceof URIError?400:404,'text/plain; charset=utf-8','Demo file not found',head)}
});
function announce(){
 const url='http://'+host+':'+server.address().port+'/';
 console.log('\nRetroPlayForge LOCAL DEMO — no cloud accounts, no cloud scores, no public deployment. Local releases last only for this server session.\n'+url+'\nKeep this window open while playing. Press Ctrl+C to stop.\n');
 if(!noOpen){
  // Default browser on Windows/macOS/Linux. If opening fails, the URL still works.
  const command=process.platform==='win32'?'cmd.exe':process.platform==='darwin'?'open':'xdg-open';
  const args=process.platform==='win32'?['/d','/c','start','',url]:[url];
  const child=spawn(command,args,{stdio:'ignore',detached:true});child.on('error',()=>console.log('Open the URL above manually in Chrome.'));child.unref();
 }
}
let fallback=false;
server.on('error',err=>{if(err.code==='EADDRINUSE'&&!fallback){fallback=true;console.log('Port 8787 is busy; choosing an available local port.');server.listen(0,host)}else{console.error(err.message);process.exitCode=1}});
server.once('listening',announce);
server.listen(8787,host);
