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
