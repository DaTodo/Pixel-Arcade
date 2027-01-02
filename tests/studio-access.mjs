import assert from 'node:assert/strict';
import {studioRequest,authorizeStudio,studioPath,STUDIO_COOKIE} from '../src/studio-access.js';
const origin='https://retroplayforge.com',token='abc.def.ghi',config={url:'https://example.supabase.co',publishableKey:'public-test'};
const env={ASSETS:{fetch:async request=>new Response('asset '+new URL(request.url).pathname)}};
let called=0;
const allow=async (url,init)=>{called++;assert.equal(url,config.url+'/rest/v1/rpc/arcade_is_admin');assert.equal(init.headers.Authorization,'Bearer '+token);return Response.json(true)};
const deny=async()=>Response.json(false),failure=async()=>{throw Error('outage')};
const req=(path,opts={})=>new Request(origin+path,opts);
for(const path of ['/studio','/studio/','/studio/index.html','/level-editor/','/level-editor/editor.js','/level-editor/studio-viewport.js','/asset-gallery/','/studio-projects.js']) {
 assert(studioPath(path));const res=await studioRequest(req(path,{headers:{Accept:'text/html'}}),env,config,allow);assert.equal(res.status,401,path);assert.match(await res.text(),/Private Game Studio/);assert.equal(res.headers.get('Cache-Control'),'private, no-store');
}
assert.equal(called,0);
for(const path of ['/','/games/dungeon-depths/','/main.js','/level-editor/editor-core.js','/studio-runtime.js','/owner-session.js']){assert(!studioPath(path));assert.match(await (await studioRequest(req(path),env,config,allow)).text(),/^asset /)}
assert.equal((await studioRequest(req('/studio/session',{method:'POST',headers:{Origin:'https://evil.example',Authorization:'Bearer '+token}}),env,config,allow)).status,403);
const login=req('/studio/session',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token}});
assert.equal((await studioRequest(login,env,config,deny)).status,403);
const ok=await studioRequest(login,env,config,allow);assert.equal(ok.status,204);const cookie=ok.headers.get('Set-Cookie');for(const s of ['HttpOnly','Secure','SameSite=Strict','Path=/','Max-Age=600'])assert(cookie.includes(s));
const signed=req('/level-editor/editor.js',{headers:{Cookie:STUDIO_COOKIE+'='+token}});
assert.equal((await studioRequest(signed,env,config,allow)).status,200);
assert.equal((await studioRequest(signed,env,config,deny)).status,401);
assert.equal((await studioRequest(signed,env,config,failure)).status,401);
const out=await studioRequest(req('/studio/session',{method:'DELETE',headers:{Origin:origin}}),env,config,allow);assert.equal(out.status,204);assert.match(out.headers.get('Set-Cookie'),/Max-Age=0/);
assert.equal(await authorizeStudio('forged',config,allow),false);
console.log('Private Studio authorization: no session, non-admin, valid admin, expired/revoked session, outages, CSRF, cookie flags, and public-game bypass verified.');
