// Convert human-editable JSON into the simulation's numeric tile grid and centered coordinates.
// No DOM or network dependencies: the same validation runs in the browser and Node.
import {check,str,list,num,own,compileGrid,compileChapters,reachableCells,cellOf,levelModule} from './level-schema.js';
import {walkableTile,stepAllowed} from './raycast.js';
import {gear} from './dungeon-inventory.js';
export const lootIds=Object.freeze(['tempered-weapon',...Object.keys(gear)]);
// Walls, cover and tall steps stop a walker.
export const dungeonReach=(map,start)=>reachableCells(map,start,(x,y,nx,ny)=>walkableTile(map[ny]?.[nx])&&stepAllowed(map,x,y,nx,ny));
export const dungeonModule=data=>levelModule('build-dungeon-data.mjs','dungeon-data',data);
// models is an optional Set of known monster model IDs; the build script and editor pass it to catch typos.
export function compileDungeonData(campaign,definitions,models=null){
 check(definitions&&typeof definitions==='object'&&!Array.isArray(definitions),'enemies.json must be an object');
 const enemyStats=Object.create(null);
 for(const [id,e] of Object.entries(definitions)){
  check(/^[a-z][a-z0-9-]*$/.test(id),'invalid enemy ID '+id);
  check(e&&typeof e==='object','invalid enemy '+id);
  const stat={name:str(e.name,id+' name'),sprite:str(e.sprite,id+' sprite'),model:str(e.model,id+' model')};
  check(!models||models.has(stat.model),id+' unknown model '+stat.model);
  check(['shade','sentinel','warden'].includes(stat.sprite),id+' unknown fallback sprite');
  for(const k of ['initiative','attack'])stat[k]=num(e[k],id+' '+k,-20,100);
  for(const k of ['hp','ac','damage','movement','speed','xp','score'])stat[k]=num(e[k],id+' '+k,k==='xp'||k==='score'?0:.01,100000);
  enemyStats[id]=stat;
 }
 const chapters=compileChapters(campaign,(f,at)=>{
   const {map,point,clear,doors}=compileGrid(f,at);
   const spawn={...clear(f.spawn?.cell,'spawn'),angle:num(f.spawn?.angle??0,at+' spawn angle')},exit=clear(f.exit,'exit');
   const required=list(f.required??[],at+' required');check(required.every(k=>['sigil','relic','wardenDefeated'].includes(k)),at+' unknown exit requirement');
   const items=list(f.items??[],at+' items').map(e=>{check(['potion','coins','sigil','relic'].includes(e.type),at+' unknown item '+e.type);return {type:e.type,...clear(e.cell,'item')}});
   const enemies=list(f.enemies??[],at+' enemies').map(e=>{check(own(enemyStats,e.type),at+' unknown enemy '+e.type);const p=clear(e.cell,'enemy');return {type:e.type,...p,angle:num(e.angle??0,at+' enemy angle'),patrol:[p,...list(e.patrol??[],at+' patrol').map(c=>point(c,'patrol'))]}});
   for(const k of ['sigil','relic'])if(required.includes(k))check(items.some(e=>e.type===k),at+' missing required '+k);
   if(required.includes('wardenDefeated'))check(enemies.some(e=>e.type==='warden'),at+' missing required warden');
   // A floor must be finishable: the exit and everything it requires have to be reachable.
   const reach=dungeonReach(map,spawn),need=(found,label)=>check(found.some(p=>reach.has(cellOf(p).join(','))),at+' '+label+' cannot be reached from the player start',{cell:cellOf(found[0])});
   need([exit],'exit');
   for(const k of ['sigil','relic'])if(required.includes(k))need(items.filter(e=>e.type===k),k);
   if(required.includes('wardenDefeated'))need(enemies.filter(e=>e.type==='warden'),'warden');
   check(['slate','ember'].includes(f.theme),at+' unknown theme');
   return {name:str(f.name,at+' name'),story:str(f.story,at+' story'),map,spawn,enemies,items,doors,chests:list(f.chests??[],at+' chests').map(e=>{const p=clear(e.cell,'chest');check(e.loot==null||lootIds.includes(e.loot),at+' unknown chest loot '+e.loot,{cell:e.cell});return {...p,gold:num(e.gold??0,at+' chest gold',0),heal:num(e.heal??0,at+' chest heal',0),loot:e.loot??null}}),exit,theme:f.theme,goal:str(f.goal,at+' goal'),required,lockedMessage:f.lockedMessage??'Complete the floor objective to unlock the exit.'};
 });
 return {chapters,enemyStats};
}
