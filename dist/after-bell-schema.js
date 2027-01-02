// Same chapter, tile, cell, door, enemy and item contract as Dungeon Depths.
// School-specific fields add randomized pickups and positioned furniture.
import {check,str,list,num,own,compileGrid,compileChapters,reachableCells,cellOf,levelModule} from './level-schema.js';
export const bellReach=(map,start)=>reachableCells(map,start,(x,y,nx,ny)=>map[ny]?.[nx]===0);
export const bellModule=data=>levelModule('build-bell-data.mjs','after-bell-data',data);
// models is an optional Set of known character model IDs; the build script and editor pass it to catch typos.
export function compileBellData(campaign,definitions,models=null){
 check(definitions&&typeof definitions==='object'&&!Array.isArray(definitions),'enemies.json must be an object');
 const enemyStats=Object.create(null);
 for(const [id,e] of Object.entries(definitions)){
  check(/^[a-z][a-z0-9-]*$/.test(id)&&e&&typeof e==='object','invalid enemy '+id);
  const stats={name:str(e.name,id+' name'),model:str(e.model,id+' model')};
  check(!models||models.has(stats.model),id+' unknown model '+stats.model);
  for(const key of ['speed','chaseSpeed','searchSpeed','visionAngle','visionNear','visionFlashlight','visionCrouched','visionStanding','hearingRunning','hearingWalking','hearingDoor','memory','searchMemory','investigateSearchMemory','patrolPause','patrolPauseRandom','captureDistance'])stats[key]=num(e[key],id+' '+key,0,100);
  enemyStats[id]=stats;
 }
 const chapters=compileChapters(campaign,(f,at)=>{
  const {map,point,clear,doors}=compileGrid(f,at,{allowed:['#','.','D'],walkable:t=>t===0});
  const required=list(f.required??[],at+' required');check(required.every(k=>['key','fuse','power'].includes(k)),at+' unknown exit requirement');
  const enemies=list(f.enemies??[],at+' enemies').map(e=>{check(own(enemyStats,e.type),at+' unknown enemy '+e.type);const p=clear(e.cell,'enemy');return {type:e.type,...p,angle:num(e.angle??0,at+' enemy angle'),patrol:[p,...list(e.patrol??[],at+' patrol').map(c=>point(c,'patrol'))]}});
  check(enemies.length===1,at+' After the Bell currently requires exactly one hall monitor');
  const items=list(f.items??[],at+' items').map(e=>{check(['key','fuse','battery'].includes(e.type),at+' unknown item '+e.type);return {type:e.type,...clear(e.cell,'item'),alternates:list(e.alternates??[],at+' alternates').map(c=>clear(c,'alternate item'))}});
  check(new Set(items.map(i=>i.type)).size===items.length,at+' use alternates rather than duplicate item types');
  for(const key of ['key','fuse'])if(required.includes(key)||(key==='fuse'&&required.includes('power')))check(items.some(i=>i.type===key),at+' missing required '+key);
  const props=list(f.props??[],at+' props').map(p=>{check(['locker','desk','light','sign','breaker'].includes(p.type),at+' unknown prop '+p.type);return {type:p.type,...(['light','sign'].includes(p.type)?point(p.cell,p.type,false,p.offset??[0,0]):clear(p.cell,p.type,p.offset??[0,0])),rotation:num(p.rotation??0,at+' prop rotation'),...(p.type==='sign'?{text:str(p.text,at+' sign text')}:{})}});
  check(props.filter(p=>p.type==='breaker').length===1,at+' exactly one breaker is required');
  check(f.theme==='school',at+' unknown theme');
  const axisDoors=doors.map(d=>{const x=Math.floor(d.x),y=Math.floor(d.y);const across=map[y]?.[x-1]===0&&map[y]?.[x+1]===0,vertical=map[y-1]?.[x]===0&&map[y+1]?.[x]===0;check(across||vertical,at+' door must connect two walkable cells',{cell:[x,y]});return {...d,axis:across?'x':'y'}});
  const spawn={...clear(f.spawn?.cell,'spawn'),angle:num(f.spawn?.angle??0,at+' spawn angle')},exit=clear(f.exit,'exit',f.exitOffset??[0,0]);
  // Pickups choose one of their cells at random, so every possible cell has to be reachable.
  const reach=bellReach(map,spawn),need=(p,label)=>check(reach.has(cellOf(p).join(',')),at+' '+label+' cannot be reached from the player start',{cell:cellOf(p)});
  need(exit,'exit');for(const i of items)if(required.includes(i.type)||(i.type==='fuse'&&required.includes('power')))for(const p of [i,...i.alternates])need(p,i.type);
  if(required.includes('power'))need(props.find(p=>p.type==='breaker'),'breaker');
  return {name:str(f.name,at+' name'),story:str(f.story,at+' story'),goal:str(f.goal,at+' goal'),theme:f.theme,required,lockedMessage:f.lockedMessage??'Complete the objectives to unlock the exit.',map,spawn,doors:axisDoors,enemies,items,props,exit};
 });
 return {chapters,enemyStats};
}
