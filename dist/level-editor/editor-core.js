import {MAX_DECOR,MAX_LIGHTS} from '../studio-data.js';
// Pure level-editing operations. The games' own compilers validate the result.
import {compileDungeonData} from '../dungeon-schema.js';
import {compileBellData} from '../after-bell-schema.js';
export const GAME={depths:{name:'Dungeon Depths',folder:'dungeon-data',tiles:'.#DPC123RWB',items:['potion','coins','sigil','relic'],requirements:['sigil','relic','wardenDefeated']},bell:{name:'After the Bell',folder:'after-bell-data',tiles:'.#D',items:['key','fuse','battery'],requirements:['key','fuse','power']}};
export const TILE={'.':['Floor','#343c42'],'#':['Wall','#78838c'],D:['Door','#bb9154'],P:['Pillar','#a0a6af'],C:['Crates','#80533a'],'1':['Step 1','#5a716e'],'2':['Step 2','#718c84'],'3':['Step 3','#9cbcaf'],R:['Rubble','#88786c'],W:['Water','#326d9a'],B:['Barricade','#94765c']};
export const PROPS=['locker','desk','light','sign','breaker'];
const equal=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
export const floorAt=(p,c=0,f=0)=>p.campaign.chapters[c].floors[f];
export const compileProject=p=>(p.game==='bell'?compileBellData:compileDungeonData)(p.campaign,p.enemies);
export const clone=p=>structuredClone(p);
export function normalizeFloor(f){
 // Preserve existing order; allow both door notations on import, render as D.
 f.doors??=[];f.enemies??=[];f.items??=[];f.required??=[];
 for(let y=0;y<f.map.length;y++)for(let x=0;x<f.map[y].length;x++)if(f.map[y][x]==='D'&&!f.doors.some(c=>equal(c,[x,y])))f.doors.push([x,y]);
 f.map=f.map.map(r=>r.replaceAll('D','.'));
}
export function normalizeProject(p){for(const c of p.campaign.chapters)for(const f of c.floors)normalizeFloor(f);return p}
export function blankFloor(game,w=15,h=13){
 const f={name:'New level',story:'Explore the level.',theme:game==='bell'?'school':'slate',goal:'Find the exit',required:[],lockedMessage:'Complete the objective.',map:Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>x===0||x===w-1||y===0||y===h-1?'#':'.').join('')),spawn:{cell:[2,2],angle:0},doors:[],enemies:[],items:[],exit:[w-3,h-3]};
 if(game==='bell'){f.enemies=[{type:'hall-monitor',cell:[w-3,2],angle:Math.PI/2,patrol:[]}];f.props=[{type:'breaker',cell:[2,h-3]}]}else f.chests=[];
 return f;
}
export function paint(f,game,cell,tile){
 const [x,y]=cell; if(!GAME[game].tiles.includes(tile)||x<=0||y<=0||y>=f.map.length-1||x>=f.map[0].length-1)return false;
 const old=f.map[y][x];const door=f.doors.some(c=>equal(c,cell));if(old===(tile==='D'?'.':tile)&&door===(tile==='D'))return false;
 f.map[y]=f.map[y].slice(0,x)+(tile==='D'?'.':tile)+f.map[y].slice(x+1);
 if(tile==='D'){if(!door)f.doors.push(cell)}else f.doors=f.doors.filter(c=>!equal(c,cell));
 return true;
}
export function placements(f){
 return [{group:'spawn',index:0,name:'Player spawn',cell:f.spawn.cell},{group:'exit',index:0,name:'Exit',cell:f.exit},...['doors','enemies','items','props','chests','decorations','lights'].flatMap(group=>(f[group]||[]).map((v,index)=>({group,index,name:group==='doors'?'Door':group==='chests'?'Chest':group==='decorations'?v.model:group==='lights'?'Point light':v.type,cell:group==='doors'?v:v.cell})))];
}
export function getPlacement(f,s){if(!s)return null;if(s.group==='spawn')return f.spawn;if(s.group==='exit')return {cell:f.exit,offset:f.exitOffset};if(s.group==='doors')return {cell:f.doors[s.index]};return f[s.group]?.[s.index]}
export function place(f,game,tool,cell,type){
 const [x,y]=cell,tile=f.map[y]?.[x];if(!tile||!'.123RW'.includes(tile)||f.doors.some(c=>equal(c,cell)))throw Error('Choose a walkable cell, not a door.');
 if(tool==='spawn'){f.spawn.cell=cell;return {group:'spawn',index:0}}
 if(tool==='exit'){f.exit=cell;return {group:'exit',index:0}}
 const group=tool;
 if(group==='decorations'){const [pack,model]=String(type).split(':');if(!pack||!model)throw Error('Select a model first.');f.decorations??=[];if(f.decorations.length>=MAX_DECOR)throw Error('Decoration limit reached.');f.decorations.push({cell,pack,model,scale:.8,rotation:0,lift:0,offset:[0,0]});return {group,index:f.decorations.length-1}}
 if(group==='lights'){f.lights??=[];if(f.lights.length>=MAX_LIGHTS)throw Error('Light limit reached.');f.lights.push({cell,color:'#ffb66a',intensity:18,range:4,height:.8,flicker:0,offset:[0,0]});return {group,index:f.lights.length-1}}
 f[group]??=[];
 if(group==='enemies'&&game==='bell'&&f.enemies.length){f.enemies[0].cell=cell;f.enemies[0].type=type;return {group,index:0}}
 if(group==='items'&&game==='bell'){const existing=f.items.findIndex(i=>i.type===type);if(existing>=0){f.items[existing].cell=cell;return {group,index:existing}}}
 if(group==='props'&&type==='breaker'){const i=f.props.findIndex(p=>p.type==='breaker');if(i>=0){f.props[i].cell=cell;return {group,index:i}}}
 const item={cell,...(group==='chests'?{gold:25,heal:10,loot:'field-armor'}:{type}),...(group==='enemies'?{angle:0,patrol:[]}:{}),...(group==='items'&&game==='bell'?{alternates:[]}:{}),...(group==='props'&&type==='sign'?{text:'ROOM'}:{})};
 f[group].push(item);return {group,index:f[group].length-1};
}
export function remove(f,s){if(!s||['spawn','exit'].includes(s.group))return false;f[s.group].splice(s.index,1);return true}
export function resize(f,w,h){
 if(!Number.isInteger(w)||!Number.isInteger(h)||Math.min(w,h)<5||Math.max(w,h)>80)throw Error('Use 5–80 cells in each direction.');
 const original=f.map;
 f.map=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>x===0||y===0||x===w-1||y===h-1?'#':original[y]?.[x]??'#').join(''));
 // Never silently delete placements. Validate and move any out-of-bounds objects.
}
export function validate(p){
 try{compileProject(p);return {ok:true,message:'Format valid. Playtest to verify paths and objectives.'}}catch(e){return {ok:false,message:e.message}}
}
export function previewProject(p,c,f){
 const project=clone(p);const chapter=project.campaign.chapters[c];project.campaign.chapters=[{...chapter,floors:[chapter.floors[f]]}];compileProject(project);return project;
}
export const storageKey=game=>'rpf-level-draft-v1:'+game;
export const playtestKey='rpf-level-playtest-v1';
export function readPlaytest(game,storage){const data=JSON.parse(storage.getItem(playtestKey)||'null');if(!data||data.game!==game)throw Error('No matching editor playtest. Return to the level editor and start again.');return compileProject(data)}
