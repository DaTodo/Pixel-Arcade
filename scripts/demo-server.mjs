// Dependency-free local demo server. Never publishes or runs a Cloudflare deploy.
// Only the dist directory is served; listen on IPv4 loopback (not LAN/public IP).
import {createServer} from 'node:http';
import {readFile, stat, realpath} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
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
const server=createServer(async(req,res)=>{
 const head=req.method==='HEAD';if(!head&&req.method!=='GET'){send(res,405,'text/plain','GET or HEAD only');return}
 try{
  const url=new URL(req.url,'http://'+host),pathname=decodeURIComponent(url.pathname);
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
 console.log('\nRetroPlayForge LOCAL DEMO — no cloud accounts, no cloud scores, no public deployment.\n'+url+'\nKeep this window open while playing. Press Ctrl+C to stop.\n');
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
