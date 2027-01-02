// Convert human-editable JSON into the simulation's numeric tile grid and centered coordinates.
// No DOM or network dependencies: the same validation runs in the browser and Node.
import {walkableTile} from './raycast.js';
const tiles={'.':0,'#':1,P:3,C:4,'1':5,'2':6,'3':7,R:8,W:9,B:10,D:0};
const check=(condition,label)=>{if(!condition)throw new Error('Dungeon data: '+label)};
const str=(v,label)=>{check(typeof v==='string'&&v.trim().length>0,label+' must be text');return v};
const list=(v,label)=>{check(Array.isArray(v),label+' must be an array');return v};
const num=(v,label,min=-Infinity,max=Infinity)=>{check(typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max,label+' must be a number in range');return v};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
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
 const chapters=list(campaign?.chapters,'chapters').map((chapter,ci)=>{
  const title=str(chapter.title,'chapter title'),floors=list(chapter.floors,title+' floors').map((f,fi)=>{
   const at=title+' / floor '+(fi+1),rows=list(f.map,at+' map');
   check(rows.length>=3&&rows.length<=80&&typeof rows[0]==='string'&&rows[0].length>=3&&rows[0].length<=80,at+' map size must be 3–80 rows/columns');
   const width=rows[0].length,marked=[];
   const map=rows.map((r,y)=>{
    check(typeof r==='string'&&r.length===width,at+' row '+y+' width mismatch');
    return [...r].map((t,x)=>{check(own(tiles,t),at+' unknown tile '+t+' at '+x+','+y);check((x!==0&&y!==0&&x!==width-1&&y!==rows.length-1)||t==='#',at+' outer border must be walls');if(t==='D')marked.push([x,y]);return tiles[t]});
   });
   const point=(cell,label,door=false)=>{
    check(Array.isArray(cell)&&cell.length===2&&cell.every(Number.isInteger),at+' '+label+' must be [x, y]');
    const [x,y]=cell;check(door?map[y]?.[x]===0:walkableTile(map[y]?.[x]),at+' '+label+' not on open terrain at '+cell);return {x:x+.5,y:y+.5};
   };
   // D in a map is shorthand for a door; the separate array preserves existing placement order.
   const doors=[],seen=new Set();for(const cell of [...list(f.doors??[],at+' doors'),...marked]){const p=point(cell,'door',true),key=cell.join(',');if(!seen.has(key)){doors.push(p);seen.add(key)}}
   const required=list(f.required??[],at+' required');check(required.every(k=>['sigil','relic','wardenDefeated'].includes(k)),at+' unknown exit requirement');
   const items=list(f.items??[],at+' items').map(e=>{check(['potion','coins','sigil','relic'].includes(e.type),at+' unknown item '+e.type);return {type:e.type,...point(e.cell,'item')}});
   const enemies=list(f.enemies??[],at+' enemies').map(e=>{check(own(enemyStats,e.type),at+' unknown enemy '+e.type);const p=point(e.cell,'enemy');return {type:e.type,...p,angle:num(e.angle??0,at+' enemy angle'),patrol:[p,...list(e.patrol??[],at+' patrol').map(c=>point(c,'patrol'))]}});
   for(const k of ['sigil','relic'])if(required.includes(k))check(items.some(e=>e.type===k),at+' missing required '+k);
   if(required.includes('wardenDefeated'))check(enemies.some(e=>e.type==='warden'),at+' missing required warden');
   check(['slate','ember'].includes(f.theme),at+' unknown theme');
   return {name:str(f.name,at+' name'),story:str(f.story,at+' story'),map,spawn:{...point(f.spawn?.cell,'spawn'),angle:num(f.spawn?.angle??0,at+' spawn angle')},enemies,items,doors,chests:list(f.chests??[],at+' chests').map(e=>({...point(e.cell,'chest'),gold:num(e.gold??0,at+' chest gold',0),heal:num(e.heal??0,at+' chest heal',0),loot:e.loot??null})),exit:point(f.exit,'exit'),theme:f.theme,goal:str(f.goal,at+' goal'),required,lockedMessage:f.lockedMessage??'Complete the floor objective to unlock the exit.'};
  });
  check(floors.length>0,title+' must contain at least one floor');
  return {id:str(chapter.id,'chapter ID'),title,opening:str(chapter.opening,title+' opening'),ending:str(chapter.ending,title+' ending'),floors};
 });
 check(chapters.length>0,'at least one chapter is required');
 return {chapters,enemyStats};
}
