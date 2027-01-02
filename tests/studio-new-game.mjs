import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newProject,createGameProject,checkProject} from '../dist/studio-projects.js';
import {blankFloor,compileProject,previewProject} from '../dist/level-editor/editor-core.js';
import {DungeonDepths} from '../dist/dungeon-depths.js';
import {compileGameProfile} from '../dist/engine/game-profile.js';
import {studioRequest,STUDIO_COOKIE} from '../src/studio-access.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../dist/'+p,import.meta.url)));
const source={game:'depths',campaign:read('dungeon-data/campaign.json'),enemies:read('dungeon-data/enemies.json')},original=JSON.stringify(source);
const make=(preset='exploration')=>createGameProject(source,'The Workshop',preset);
const finish=[],chapters=[],api={keys:new Set(),fx(){},hud(){},finish:(s,r)=>finish.push(r),chapter:(...a)=>chapters.push(a)};
for(const preset of ['exploration','escape','action','rpg']){
 const p=make(preset);assert.equal(p.campaign.chapters[0].floors[0].enemies.length,0);assert.deepEqual(p.campaign.chapters[0].floors[0].required,[]);assert(p.gameSettings);assert.equal(JSON.stringify(source),original);
 assert(compileProject(previewProject(p,0,0)).gameSettings);
}
const exploration=make(),floor=exploration.campaign.chapters[0].floors[0];floor.spawn.cell=[2,2];floor.exit=[4,2];
floor.decorations=[{cell:[3,2],pack:'outdoor',model:'boulder',components:{interaction:{prompt:'Collect badge',once:true,consume:true,actions:[{action:'grant-item',key:'custom-badge',itemName:'Badge',amount:1},{action:'award-score',amount:5}]}}}];
floor.objectiveConditions=[{type:'item',key:'custom-badge',value:1}];
exploration.gameSettings.maxHealth=33;exploration.gameSettings.walkSpeed=3;
exploration.campaign.chapters.push({id:'next',title:'Next chapter',opening:'Continue',ending:'Finished',floors:[blankFloor('depths')]});
let run=new DungeonDepths(api,()=>.5,{data:compileProject(exploration)});
assert.equal(run.hp,33);assert.equal(run.maxHp,33);assert(!run.requestStrike());
Object.assign(run.p,run.exit);run.update(.01);assert.equal(run.chapterIndex,0);assert(!run.over);
Object.assign(run.p,{x:2.5,y:2.5,angle:0});assert(run.interact());assert.equal(run.inventory.count('custom-badge'),1);assert.equal(run.score,5);
Object.assign(run.p,run.exit);run.update(.01);assert.equal(run.chapterIndex,1);assert.equal(run.inventory.count('custom-badge'),1);assert.equal(chapters.length,1);
Object.assign(run.p,run.exit);run.update(.01);assert(run.over);assert(finish.at(-1).won);
const action=make('action'),af=action.campaign.chapters[0].floors[0],type=Object.keys(action.enemies)[0];
af.enemies=[{type,cell:[3,2],patrol:[],angle:0}];action.gameSettings.attackDamage=1000;action.gameSettings.attackInterval=1;
af.objectiveConditions=[{type:'counter',key:'defeated-enemies',value:1}];
run=new DungeonDepths(api,()=>.5,{data:compileProject(action)});assert(run.requestStrike());assert.equal(run.enemies[0].hp,0);assert(!run.requestStrike());assert(run.studio.objectiveReady());assert(!run.encounter);
const escape=make('escape'),ef=escape.campaign.chapters[0].floors[0];ef.enemies=[{type,cell:[3,2],patrol:[],angle:Math.PI}];
run=new DungeonDepths(api,()=>.5,{data:compileProject(escape)});assert(!run.requestStrike());run.update(.01);assert(run.over);assert(!finish.at(-1).won);
const trap=make(),tf=trap.campaign.chapters[0].floors[0];tf.triggers=[{cell:tf.spawn.cell,action:'damage-player',amount:1000}];run=new DungeonDepths(api,()=>.5,{data:compileProject(trap)});run.update(.01);assert(run.over);
assert.throws(()=>compileGameProfile({attackRange:50}),/attackRange/);assert.throws(()=>compileGameProfile({combat:'code'}),/combat/);
assert.throws(()=>compileGameProfile({combat:'turns',enemyAttack:'off'}),/damage/);
// Simulate the actual Cloudflare owner route and R2 public delivery.
class Bucket{
 constructor(){this.objects=new Map}
 async list({prefix='',include=[]}){return {objects:[...this.objects].filter(([k])=>k.startsWith(prefix)).map(([key,v])=>({key,size:v.size,customMetadata:v.customMetadata})),truncated:false}}
 async head(k){return this.objects.get(k)||null}
 async get(k){const v=this.objects.get(k);return v?{...v,body:new Blob([v.bytes]).stream(),json:async()=>JSON.parse(new TextDecoder().decode(v.bytes))}:null}
 async put(k,d,opt={}){const bytes=typeof d==='string'?new TextEncoder().encode(d):new Uint8Array(d);this.objects.set(k,{bytes,size:bytes.length,customMetadata:opt.customMetadata})}
 async delete(k){this.objects.delete(k)}
}
const bucket=new Bucket(),env={STUDIO_ASSETS:bucket,ASSETS:{fetch:async()=>new Response('static')}},origin='https://retroplayforge.com',config={url:'https://example.supabase.co',publishableKey:'test'},ok=async()=>Response.json(true),deny=async()=>Response.json(false);
const go=(path,{method='GET',auth=false,body,sourceOrigin=origin,authFn=ok}={})=>studioRequest(new Request(origin+path,{method,headers:{...(auth?{Cookie:STUDIO_COOKIE+'=abc.def.ghi'}:{}),...(method!=='GET'?{Origin:sourceOrigin}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env,config,authFn);
const id='my-workshop',asset='a'.repeat(64)+'.webp',privateAsset='b'.repeat(64)+'.webp';
await bucket.put('blobs/'+asset,new Uint8Array([1,2,3]));await bucket.put('blobs/'+privateAsset,new Uint8Array([4,5,6]));
const p=make();p.campaign.assetLibrary={'custom-brick':{kind:'material',name:'Brick',color:'/studio/api/blob/'+asset},'custom-unused':{kind:'material',name:'Private unused',color:'/studio/api/blob/'+privateAsset}};
p.campaign.chapters[0].floors[0].appearance={wall:'custom-brick'};
const body={id,project:p,confirmPublic:true};
assert.equal((await go('/studio/api/releases',{method:'POST',body})).status,401);
assert.equal((await go('/studio/api/releases',{method:'POST',body,auth:true,authFn:deny})).status,401);
assert.equal((await go('/studio/api/releases',{method:'POST',body,auth:true,sourceOrigin:'https://bad.test'})).status,403);
assert.equal((await go('/studio/api/releases',{method:'POST',body:{...body,confirmPublic:false},auth:true})).status,400);
assert.equal((await go('/api/studio-games/'+id)).status,404);
let response=await go('/studio/api/releases',{method:'POST',body,auth:true});assert.equal(response.status,201,await response.clone().text());
assert.equal((await go('/studio/api/releases',{method:'POST',body,auth:true})).status,409);
const catalog=(await (await go('/api/studio-games')).json()).games;assert.equal(catalog.length,1);assert.equal(catalog[0].id,id);
const publicData=(await (await go('/api/studio-games/'+id)).json()).project;assert.equal(Object.keys(publicData.campaign.assetLibrary).length,1);assert(!JSON.stringify(publicData).includes('/studio/api/blob/'));assert(compileProject(publicData).gameSettings);
assert.deepEqual(new Uint8Array(await (await go('/api/studio-games/'+id+'/asset/'+asset)).arrayBuffer()),new Uint8Array([1,2,3]));
assert.equal((await go('/api/studio-games/'+id+'/asset/'+privateAsset)).status,404);
assert.equal((await go('/studio/api/blob/'+asset)).status,401);
assert.equal((await go('/studio/api/releases?id='+id,{method:'DELETE'})).status,401);
assert.equal((await go('/studio/api/releases?id='+id,{method:'DELETE',auth:true})).status,200);
assert.equal((await go('/api/studio-games/'+id+'/asset/'+asset)).status,404);assert(bucket.objects.has('blobs/'+asset));
console.log('New game workflow: four configurable presets, quest gates, two chapters, realtime and escape combat, hazards, score events, owner publication, public asset allowlist, private asset isolation, unpublish passed.');
