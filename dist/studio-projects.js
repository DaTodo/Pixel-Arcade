import {presetProfile} from './engine/game-profile.js';
// Browser-local project library and portable, unranked published games.
// Projects and prefabs stay on the owner’s device. Exports are reviewed before release.
import {compileProject,clone,blankFloor} from './level-editor/editor-core.js';
export const MAX_PROJECT_BYTES=3_000_000;
const encoder=new TextEncoder();
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(id);
export function checkProject(p){
 if(!p||!['depths','bell'].includes(p.game)||!p.campaign||!p.enemies||encoder.encode(JSON.stringify(p)).length>MAX_PROJECT_BYTES)throw Error('Invalid or oversized project (3 MB limit).');
 if(!Array.isArray(p.campaign.chapters)||p.campaign.chapters.length>20||p.campaign.chapters.some(c=>!Array.isArray(c.floors)||c.floors.length>20))throw Error('Maximum 20 chapters and 20 floors per chapter.');
 compileProject(p);return p;
}
export function newProject(source,name,blank=false){
 const p=clone(source);p.title=String(name).trim().slice(0,80)||'Untitled game';
 if(blank){const floor=blankFloor(p.game);if(p.game==='bell'&&!p.enemies['hall-monitor'])floor.enemies[0].type=Object.keys(p.enemies)[0];p.campaign.chapters=[{id:'chapter-1',title:p.title,opening:'Explore your new world.',ending:'Adventure complete',floors:[floor]}];delete p.campaign.assetLibrary}
 // Keep asset library when imported definitions reference it.
 if(blank&&Object.values(p.enemies).some(e=>e.model?.startsWith('custom-')))p.campaign.assetLibrary=clone(source.campaign.assetLibrary||{});
 return p;
}
// Templates are normal editable project snapshots; never modify the official campaign.
export function newTemplate(source,name,template){
 const engine=template==='horror'?'bell':'depths';
 if(!['blank','dungeon','horror','adventure'].includes(template)||source.game!==engine)throw Error('Template engine mismatch');
 const p=newProject(source,name,true),f=p.campaign.chapters[0].floors[0];p.template=template;
 if(template==='adventure'){f.environment='outdoor';f.sceneSettings={autoTorches:false};f.goal='Explore the grounds and reach the exit'}
 if(template==='blank'){f.sceneSettings={ambientIntensity:.6,autoTorches:false}}
 if(template==='dungeon'){
  f.enemies=[{type:Object.keys(p.enemies)[0],cell:[8,5],patrol:[[8,7]],angle:0}];
  f.chests=[{cell:[5,4],gold:10,heal:5}];f.items=[{type:'sigil',cell:[9,7]}];f.required=['sigil'];f.goal='Recover the sigil and reach the exit';
 }
 return checkProject(p);
}
// New independent games use the common adventure runtime, without required
// school-specific items, monsters, or dungeon quest flags.
// A brand-new independent game no longer borrows any campaign, assets or
// enemy definitions from the official Dungeon Depths JSON. 'depths' remains
// the internal common-engine compatibility identifier, not the game's name.
export function createIndependentProject(name,preset='exploration'){
 const title=String(name).trim().slice(0,80)||'Untitled game';
 const p={game:'depths',title,template:preset,gameSettings:presetProfile(preset),
  campaign:{chapters:[]},enemies:{enemy:{name:'Enemy template',sprite:'shade',model:'hollow-shade',initiative:0,attack:1,hp:10,ac:10,damage:3,movement:3,speed:1,xp:0,score:0}}};
 const floor=newGameFloor(p);floor.name='Level 1';
 p.campaign.chapters=[{id:'chapter-1',title:'Chapter 1',opening:'Your adventure begins.',ending:'Adventure complete.',floors:[floor]}];
 return checkProject(p);
}
// Retain the previous public helper signature for external tools and tests.
export function createGameProject(source,name,preset='exploration'){
 if(source?.game!=='depths')throw Error('Choose the common 3D engine');
 return createIndependentProject(name,preset);
}
// Last active workspace is independent of the official per-game local drafts.
// Older installations with saved games but no pointer open their newest game.
const ACTIVE_KEY='rpf-studio-active-project-v1';
export function rememberStudioDestination(storage,destination){
 try{storage.setItem(ACTIVE_KEY,JSON.stringify(destination))}catch{/* Draft persistence can be unavailable independently of IndexedDB. */}
}
export function readStudioDestination(storage){
 try{return JSON.parse(storage.getItem(ACTIVE_KEY)||'null')}catch{return null}
}
export function chooseStudioDestination(params,remembered,records=[]){
 const game=params.get('game')==='bell'?'bell':'depths',id=params.get('project');
 if(id)return {type:'named',id};
 if(params.get('official')==='1')return {type:'official',game};
 if(remembered?.type==='named'&&records.some(r=>r.id===remembered.id))return {type:'named',id:remembered.id};
 if(remembered?.type==='official'&&['depths','bell'].includes(remembered.game))return {type:'official',game:remembered.game};
 const latest=[...records].sort((a,b)=>b.updated-a.updated)[0];return latest?{type:'named',id:latest.id}:{type:'official',game};
}
export function studioDestinationURL(current,destination){
 const url=new URL(current);url.searchParams.delete('project');url.searchParams.delete('official');
 if(destination.type==='named'){url.searchParams.set('project',destination.id);url.searchParams.delete('game')}
 else {url.searchParams.set('game',destination.game);url.searchParams.set('official','1')}
 return url;
}
export function newGameFloor(project){
 const f=blankFloor(project.game);if(project.game==='bell'&&!project.enemies['hall-monitor'])f.enemies[0].type=Object.keys(project.enemies)[0];
 if(project.gameSettings){f.sceneSettings={ambientIntensity:project.gameSettings.light==='daylight'?1.4:.15,autoTorches:false};f.story='Your adventure begins.';f.goal='Reach the exit';f.lockedMessage='Complete the objective first.'}
 return f
}
export function playableProject(project,chapter=0,floor=0){
 checkProject(project);const p=clone(project),c=p.campaign.chapters[chapter];if(!c||!c.floors[floor])throw Error('Choose a valid chapter and floor.');
 p.campaign.chapters=[{...c,floors:p.game==='bell'?[c.floors[floor]]:c.floors}];return checkProject(p);
}
const DB='rpf-studio-projects-v1';
function db(){return new Promise((resolve,reject)=>{const request=indexedDB.open(DB,1);request.onupgradeneeded=()=>{request.result.createObjectStore('projects',{keyPath:'id'});request.result.createObjectStore('prefabs',{keyPath:'id'})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
async function operation(store,mode,fn){const database=await db();return new Promise((resolve,reject)=>{const tx=database.transaction(store,mode),req=fn(tx.objectStore(store));let value;req.onsuccess=()=>value=req.result;tx.oncomplete=()=>{database.close();resolve(value)};tx.onerror=tx.onabort=()=>{database.close();reject(tx.error||req.error)}})}
export const listProjects=()=>operation('projects','readonly',s=>s.getAll());
export const getProject=id=>operation('projects','readonly',s=>s.get(id));
export function saveProject(record){if(!validId(record.id))throw Error('Invalid project ID');return operation('projects','readwrite',s=>s.put(clone(record)))}
export const deleteProject=id=>operation('projects','readwrite',s=>s.delete(id));
export const listPrefabs=()=>operation('prefabs','readonly',s=>s.getAll());
export const savePrefab=record=>operation('prefabs','readwrite',s=>s.put(clone(record)));
export const deletePrefab=id=>operation('prefabs','readwrite',s=>s.delete(id));
