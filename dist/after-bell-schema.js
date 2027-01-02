import {validateAssetLibrary,compileAppearance,compileVisual,compileObjectStyle,compileDoorStyles,modelId,compileAudio} from './level-assets.js';
// Same chapter, tile, cell, door, enemy and item contract as Dungeon Depths.
// School-specific fields add randomized pickups and positioned furniture.
import {check,str,list,num,own,compileGrid,compileChapters} from './level-schema.js';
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
  const enemies=list(f.enemies??[],at+' enemies').map(e=>{check(own(enemyStats,e.type),at+' unknown enemy '+e.type);const p=point(e.cell,'enemy',false,e.offset??[0,0]);return {type:e.type,...p,...compileVisual(e.visual),...(e.model?{model:modelId(e.model,assets)}:{}),...(e.audio?{audio:compileAudio(e.audio,assets,'bell')}:{}),angle:num(e.angle??0,at+' enemy angle'),patrol:[p,...list(e.patrol??[],at+' patrol').map(c=>point(c,'patrol'))]}});
  check(enemies.length===1,at+' After the Bell currently requires exactly one hall monitor');
  const items=list(f.items??[],at+' items').map(e=>{check(['key','fuse','battery'].includes(e.type),at+' unknown item '+e.type);return {type:e.type,...point(e.cell,'item',false,e.offset??[0,0]),...compileVisual(e.visual),...compileObjectStyle(e.style,assets),alternates:list(e.alternates??[],at+' alternates').map(c=>point(c,'alternate item'))}});
  check(new Set(items.map(i=>i.type)).size===items.length,at+' use alternates rather than duplicate item types');
  for(const key of ['key','fuse'])if(required.includes(key)||(key==='fuse'&&required.includes('power')))check(items.some(i=>i.type===key),at+' missing required '+key);
  const props=list(f.props??[],at+' props').map(p=>{check(['locker','desk','light','sign','breaker'].includes(p.type),at+' unknown prop '+p.type);return {type:p.type,...point(p.cell,'prop',false,p.offset??[0,0]),rotation:num(p.rotation??0,at+' prop rotation'),...compileObjectStyle(p.style,assets),...(p.type==='sign'?{text:str(p.text,at+' sign text')}:{})}});
  check(props.filter(p=>p.type==='breaker').length===1,at+' exactly one breaker is required');
  check(f.theme==='school',at+' unknown theme');
  const axisDoors=doors.map(d=>{const x=Math.floor(d.x),y=Math.floor(d.y);const across=map[y]?.[x-1]===0&&map[y]?.[x+1]===0,vertical=map[y-1]?.[x]===0&&map[y+1]?.[x]===0;check(across||vertical,at+' door must connect two walkable cells');return {...d,axis:across?'x':'y'}});
  return {...compileAppearance(f,map,assets,'bell'),name:str(f.name,at+' name'),story:str(f.story,at+' story'),goal:str(f.goal,at+' goal'),theme:f.theme,required,lockedMessage:f.lockedMessage??'Complete the objectives to unlock the exit.',map,spawn:{...point(f.spawn?.cell,'spawn'),angle:num(f.spawn?.angle??0,at+' spawn angle')},doors:compileDoorStyles(f,axisDoors,assets),enemies,items,props,exit:{...point(f.exit,'exit',false,f.exitOffset??[0,0]),...compileObjectStyle(f.exitStyle,assets,'exit')}};
 });
 return {chapters,enemyStats};
}
