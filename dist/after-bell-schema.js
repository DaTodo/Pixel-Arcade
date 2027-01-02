import {compileEngineFloor,compileEnemyPlacement,compileItemPlacement} from './engine/schema.js';
import {validateAssetLibrary,compileObjectStyle,modelId} from './level-assets.js';
// Same chapter, tile, cell, door, enemy and item contract as Dungeon Depths.
// School-specific fields add randomized pickups and positioned furniture.
import {check,str,list,num,compileGrid,compileChapters} from './level-schema.js';
export function compileBellData(campaign,definitions){
 check(definitions&&typeof definitions==='object'&&!Array.isArray(definitions),'enemies.json must be an object');
 const enemyStats=Object.create(null);
 for(const [id,e] of Object.entries(definitions)){
  check(/^[a-z][a-z0-9-]*$/.test(id)&&e&&typeof e==='object','invalid enemy '+id);
  const stats={name:str(e.name,id+' name'),model:str(e.model,id+' model')};
  for(const key of ['speed','chaseSpeed','searchSpeed','visionAngle','visionNear','visionFlashlight','visionCrouched','visionStanding','hearingRunning','hearingWalking','hearingDoor','memory','searchMemory','investigateSearchMemory','patrolPause','patrolPauseRandom','captureDistance'])stats[key]=num(e[key],id+' '+key,0,100);
  enemyStats[id]=stats;
 }
 const assets=validateAssetLibrary(campaign.assetLibrary);
 for(const stat of Object.values(enemyStats))modelId(stat.model,assets);
 const chapters=compileChapters(campaign,(f,at)=>{
  const {map,point,doors}=compileGrid(f,at,{allowed:['#','.','D'],walkable:t=>t===0});
  const required=list(f.required??[],at+' required');check(required.every(k=>['key','fuse','power'].includes(k)),at+' unknown exit requirement');
  const enemies=list(f.enemies??[],at+' enemies').map(e=>compileEnemyPlacement(e,at,{point,assets,enemyStats,audioGame:'bell'}));
  check(enemies.length===1,at+' After the Bell currently requires exactly one hall monitor');
  const items=list(f.items??[],at+' items').map(e=>compileItemPlacement(e,at,{types:['key','fuse','battery'],point,assets,alternates:true}));
  check(new Set(items.map(i=>i.type)).size===items.length,at+' use alternates rather than duplicate item types');
  for(const key of ['key','fuse'])if(required.includes(key)||(key==='fuse'&&required.includes('power')))check(items.some(i=>i.type===key),at+' missing required '+key);
  const props=list(f.props??[],at+' props').map(p=>{check(['locker','desk','light','sign','breaker'].includes(p.type),at+' unknown prop '+p.type);return {type:p.type,...point(p.cell,'prop',false,p.offset??[0,0]),rotation:num(p.rotation??0,at+' prop rotation'),...compileObjectStyle(p.style,assets),...(p.type==='sign'?{text:str(p.text,at+' sign text')}:{})}});
  check(props.filter(p=>p.type==='breaker').length===1,at+' exactly one breaker is required');
  check(f.theme==='school',at+' unknown theme');
  const axisDoors=doors.map(d=>{const x=Math.floor(d.x),y=Math.floor(d.y);const across=map[y]?.[x-1]===0&&map[y]?.[x+1]===0,vertical=map[y-1]?.[x]===0&&map[y+1]?.[x]===0;check(across||vertical,at+' door must connect two walkable cells');return {...d,axis:across?'x':'y'}});
  return {...compileEngineFloor(f,at,{game:'bell',map,point,doors:axisDoors,assets,required,lockedMessage:'Complete the objectives to unlock the exit.'}),enemies,items,props};
 });
 return {chapters,enemyStats};
}
