// End-to-end HTTP release rehearsal using the real local launcher. Does not
// require R2 or touch the live arcade.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createGameProject} from '../dist/studio-projects.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../dist/'+p,import.meta.url)));
const project=createGameProject({game:'depths',campaign:read('dungeon-data/campaign.json'),enemies:read('dungeon-data/enemies.json')},'Local demo release','exploration');
const child=spawn(process.execPath,[fileURLToPath(new URL('../scripts/demo-server.mjs',import.meta.url)),'--no-open'],{stdio:['ignore','pipe','pipe']});
try{
 const base=await new Promise((resolve,reject)=>{let output='';const timeout=setTimeout(()=>reject(Error('Demo server did not start')),10000);child.stdout.on('data',b=>{output+=b;const m=output.match(/http:\/\/127\.0\.0\.1:\d+/);if(m){clearTimeout(timeout);resolve(m[0])}});child.on('error',e=>{clearTimeout(timeout);reject(e)});child.once('exit',code=>{clearTimeout(timeout);reject(Error('Demo exited '+code))})});
 for(const path of ['/level-editor/','/play/','/play/player.js','/play/player.css','/play/catalog.js'])assert.equal((await fetch(base+path)).status,200,path);
 const id='local-release-test',r=await fetch(base+'/studio/api/releases',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({id,project,confirmPublic:true})});
 assert.equal(r.status,201,await r.clone().text());assert.equal(r.headers.get('X-RPF-Local-Demo'),'1');
 assert.equal((await(await fetch(base+'/api/studio-games')).json()).games.length,1);
 assert.equal((await(await fetch(base+'/api/studio-games/'+id)).json()).project.title,project.title);
 assert.equal((await fetch(base+'/studio/api/releases?id='+id,{method:'DELETE',headers:{Origin:'https://example.org'}})).status,403);
 assert.equal((await fetch(base+'/studio/api/releases?id='+id,{method:'DELETE',headers:{Origin:base}})).status,200);
 assert.equal((await fetch(base+'/api/studio-games/'+id)).status,404);
 console.log('Local loopback demo HTTP: Studio, player, temporary publication, catalog, CSRF and removal verified.');
}finally{child.kill()}
