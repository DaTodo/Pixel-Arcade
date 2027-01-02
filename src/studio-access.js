import {ownerReleases,publicReleases} from './studio-releases.js';
import {studioStorage} from './studio-storage.js';
// Fail-closed, server-side access gate for the owner's Studio.
// Supabase validates each token and the existing administrator/session RPC
// verifies the current database role. No secret/service-role key is used.
export const STUDIO_COOKIE='__Host-rpf-studio';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'};
const privatePaths=['/studio','/level-editor','/asset-gallery'];
export function studioPath(path){
 let clean;try{clean=decodeURIComponent(path).replace(/\\/g,'/').replace(/\/{2,}/g,'/')}catch{return false}
 // Public game code imports this data compiler; it contains no owner data.
 if(clean==='/level-editor/editor-core.js')return false;
 return clean==='/studio-projects.js'||privatePaths.some(p=>clean===p||clean.startsWith(p+'/'));
}
const cookie=(value,maxAge)=>STUDIO_COOKIE+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+maxAge;
const tokenOk=t=>typeof t==='string'&&t.length<=3500&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t);
function getToken(request){return (request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(v=>v.startsWith(STUDIO_COOKIE+'='))?.split('=')[1]}
export async function authorizeStudio(token,config,fetcher=fetch){
 if(!tokenOk(token))return false;
 try{
  const result=await fetcher(config.url.replace(/\/$/,'')+'/rest/v1/rpc/arcade_is_admin',{method:'POST',headers:{apikey:config.publishableKey,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)});
  return result.ok&&(await result.json())===true;
 }catch{return false}
}
const gate='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Private Game Studio | RetroPlayForge</title><style>body{margin:0;background:#111319;color:#f3f4f6;font:16px system-ui,sans-serif;display:grid;min-height:100vh;place-items:center}main{width:min(450px,calc(100% - 48px));padding:24px;background:#1b202a;border:1px solid #373f4c;border-radius:16px}small{color:#bfe85c;font-weight:700}h1{margin:12px 0;font-size:28px}p{color:#b6c0cb;line-height:1.5}button,a{font:inherit}button{display:block;background:#d1fa64;color:#111319;border:0;padding:12px 20px;border-radius:8px;font-weight:700;cursor:pointer;width:100%}a{color:#d1fa64}button:disabled{opacity:.55}</style></head><body><main><small>RETROPLAYFORGE · OWNER ACCESS</small><h1>Private Game Studio</h1><p>The editor, projects and asset library are reserved for the arcade owner. Sign into your existing RetroPlayForge administrator account before opening Studio.</p><button id="unlockStudio">Open Studio</button><p id="ownerStatus" role="status"></p><p><a href="/#account">Sign in to RetroPlayForge</a> · <a href="/">Return to arcade</a></p></main><script type="module" src="/owner-session.js"></script></body></html>';
function deny(request){const accept=request.headers.get('Accept')||'';const html=accept.includes('text/html')||request.headers.get('Sec-Fetch-Dest')==='document';return new Response(request.method==='HEAD'?null:html?gate:'Studio owner authorization required.',{status:401,headers:{...headers,'Content-Type':html?'text/html; charset=utf-8':'text/plain; charset=utf-8'}})}
function protect(response){const h=new Headers(response.headers);for(const [k,v] of Object.entries(headers))h.set(k,v);return new Response(response.body,{status:response.status,statusText:response.statusText,headers:h})}
export async function studioRequest(request,env,config,fetcher=fetch){
 const url=new URL(request.url),path=url.pathname;
 if(path==='/api/studio-games'||path.startsWith('/api/studio-games/'))return publicReleases(request,env.STUDIO_ASSETS);
 if(!studioPath(path))return env.ASSETS.fetch(request);
 if(path==='/studio/session'){
  // The cookie grants owner access only on this exact origin. Never accept
  // cross-origin credential exchange or mutate session state via GET.
  if(request.headers.get('Origin')!==url.origin)return new Response('Forbidden',{status:403,headers});
  if(request.method==='DELETE')return new Response(null,{status:204,headers:{...headers,'Set-Cookie':cookie('',0)}});
  if(request.method!=='POST')return new Response('Method not allowed',{status:405,headers:{...headers,Allow:'POST, DELETE'}});
  const token=request.headers.get('Authorization')?.replace(/^Bearer /,'');
  if(!await authorizeStudio(token,config,fetcher))return new Response('Administrator account required.',{status:403,headers:{...headers,'Set-Cookie':cookie('',0)}});
  return new Response(null,{status:204,headers:{...headers,'Set-Cookie':cookie(token,600)}});
 }
 if(path.startsWith('/studio/api/')){
  if(!await authorizeStudio(getToken(request),config,fetcher))return deny(request);
  if(path==='/studio/api/releases')return protect(await ownerReleases(request,env.STUDIO_ASSETS));
  return protect(await studioStorage(request,env));
 }
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers});
 if(!await authorizeStudio(getToken(request),config,fetcher))return deny(request);
 return protect(await env.ASSETS.fetch(request));
}
