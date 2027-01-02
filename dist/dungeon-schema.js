import {validateAssetLibrary,compileAppearance,compileVisual,compileObjectStyle,compileDoorStyles,modelId} from './level-assets.js';
// Convert human-editable JSON into the simulation's numeric tile grid and centered coordinates.
// No DOM or network dependencies: the same validation runs in the browser and Node.
import {check,str,list,num,own,compileGrid,compileChapters} from './level-schema.js';
export function compileDungeonData(campaign,definitions){
 check(definitions&&typeof definitions==='object'&&!Array.isArray(definitions),'enemies.json must be an object');
 const enemyStats=Object.create(null);
 for(const [id,e] of Object.entries(definitions)){
  check(/^[a-z][a-z0-9-]*$/.test(id),'invalid enemy ID '+id);
  check(e&&typeof e==='object','invalid enemy '+id);
  const stat={name:str(e.name,id+' name'),sprite:str(e.sprite,id+' sprite'),model:str(e.model,id+' model')};
  check(['shade','sentinel','warden'].includes(stat.sprite),id+' unknown fallback sprite');
  for(const k of ['initiative','attack'])stat[k]=num(e[k],id+' '+k,-20,100);
  for(const k of ['hp','ac','damage','movement','speed','xp','score'])stat[k]=num(e[k],id+' '+k,k==='xp'||k==='score'?0:.01,100000);
  enemyStats[id]=stat;
 }
 const assets=validateAssetLibrary(campaign.assetLibrary);
 for(const stat of Object.values(enemyStats))modelId(stat.model,assets);
 const chapters=compileChapters(campaign,(f,at)=>{
   const {map,point,doors}=compileGrid(f,at);
   const required=list(f.required??[],at+' required');check(required.every(k=>['sigil','relic','wardenDefeated'].includes(k)),at+' unknown exit requirement');
   const items=list(f.items??[],at+' items').map(e=>{check(['potion','coins','sigil','relic'].includes(e.type),at+' unknown item '+e.type);return {type:e.type,...point(e.cell,'item',false,e.offset??[0,0]),...compileVisual(e.visual),...compileObjectStyle(e.style,assets)}});
   const enemies=list(f.enemies??[],at+' enemies').map(e=>{check(own(enemyStats,e.type),at+' unknown enemy '+e.type);const p=point(e.cell,'enemy',false,e.offset??[0,0]);check(e.dormant===undefined||typeof e.dormant==='boolean',at+' invalid dormant flag');return {type:e.type,...(e.dormant?{dormant:true}:{}),...p,...compileVisual(e.visual),...(e.model?{model:modelId(e.model,assets)}:{}),angle:num(e.angle??0,at+' enemy angle'),patrol:[p,...list(e.patrol??[],at+' patrol').map(c=>point(c,'patrol'))]}});
   for(const k of ['sigil','relic'])if(required.includes(k))check(items.some(e=>e.type===k),at+' missing required '+k);
   if(required.includes('wardenDefeated'))check(enemies.some(e=>e.type==='warden'),at+' missing required warden');
   check(['slate','ember'].includes(f.theme),at+' unknown theme');
   return {...compileAppearance(f,map,assets,'depths'),name:str(f.name,at+' name'),story:str(f.story,at+' story'),map,spawn:{...point(f.spawn?.cell,'spawn'),angle:num(f.spawn?.angle??0,at+' spawn angle')},enemies,items,doors:compileDoorStyles(f,doors,assets),chests:list(f.chests??[],at+' chests').map(e=>({...point(e.cell,'chest',false,e.offset??[0,0]),...compileVisual(e.visual),...compileObjectStyle(e.style,assets),gold:num(e.gold??0,at+' chest gold',0),heal:num(e.heal??0,at+' chest heal',0),loot:e.loot??null})),exit:{...point(f.exit,'exit',false,f.exitOffset??[0,0]),...compileObjectStyle(f.exitStyle,assets,'exit')},theme:f.theme,goal:str(f.goal,at+' goal'),required,lockedMessage:f.lockedMessage??'Complete the floor objective to unlock the exit.'};
 });
 for(const c of chapters)for(const [i,f] of c.floors.entries())if(Number.isInteger(f.exitTarget))check(f.exitTarget>i&&f.exitTarget<c.floors.length,c.title+' exit destination must be a later floor');
 return {chapters,enemyStats};
}
