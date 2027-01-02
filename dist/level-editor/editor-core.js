import {compileGameProfile} from '../engine/game-profile.js';
import {collisionWarnings,snappedPosition} from '../studio-collision.js';
import {tiles} from '../level-schema.js';
import {eventActions,floorEvents} from '../studio-runtime.js';
import {MAX_DECOR,MAX_LIGHTS,MAX_TRIGGERS} from '../studio-data.js';
// Pure level-editing operations. The games' own compilers validate the result.
import {compileDungeonData} from '../dungeon-schema.js';
import {compileBellData} from '../after-bell-schema.js';
export const GAME={depths:{name:'Dungeon Depths',folder:'dungeon-data',tiles:'.#DPC123RWB',items:['potion','coins','sigil','relic'],requirements:['sigil','relic','wardenDefeated']},bell:{name:'After the Bell',folder:'after-bell-data',tiles:'.#D',items:['key','fuse','battery'],requirements:['key','fuse','power']}};
export const TILE={'.':['Floor','#343c42'],'#':['Wall','#78838c'],D:['Door','#bb9154'],P:['Pillar','#a0a6af'],C:['Crates','#80533a'],'1':['Step 1','#5a716e'],'2':['Step 2','#718c84'],'3':['Step 3','#9cbcaf'],R:['Rubble','#88786c'],W:['Water','#326d9a'],B:['Barricade','#94765c']};
export const PROPS=['locker','desk','light','sign','breaker'];
const equal=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
export const floorAt=(p,c=0,f=0)=>p.campaign.chapters[c].floors[f];
export function compileProject(p){
 if(!['depths','bell'].includes(p.game))throw Error('Unknown game engine');
 if(p.game==='bell'&&p.gameSettings!==undefined)throw Error('Custom game settings require the common adventure profile');
 const data=(p.game==='bell'?compileBellData:compileDungeonData)(p.campaign,p.enemies),gameSettings=compileGameProfile(p.gameSettings);
 return {...data,...(gameSettings?{gameSettings}:{})};
}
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
 const old=f.map[y][x];const door=f.doors.some(c=>equal(c,cell));if(door&&tile!=='D'&&floorEvents(f).some(e=>eventActions(e).some(a=>a.action==='open-door'&&equal(a.target,cell))))return false;if(old===(tile==='D'?'.':tile)&&door===(tile==='D'))return false;
 if(f.terrainStyles&&old!==tile)delete f.terrainStyles[cell.join(',')];
 f.map[y]=f.map[y].slice(0,x)+(tile==='D'?'.':tile)+f.map[y].slice(x+1);
 if(tile==='D'){if(!door)f.doors.push(cell)}else {f.doors=f.doors.filter(c=>!equal(c,cell));if(f.doorStyles)delete f.doorStyles[cell.join(',')]}
 return true;
}
export function placements(f){
 return [{group:'spawn',index:0,name:'Player spawn',cell:f.spawn.cell},{group:'exit',index:0,name:'Exit',cell:f.exit},...['doors','enemies','items','props','chests','decorations','lights','triggers'].flatMap(group=>(f[group]||[]).map((v,index)=>({group,index,name:v.name||(group==='doors'?'Door':group==='chests'?'Chest':group==='decorations'?v.model:group==='lights'?'Point light':group==='triggers'?'Trigger':v.type),cell:group==='doors'?v:v.cell})))];
}
export function getPlacement(f,s){if(!s)return null;if(s.group==='spawn')return f.spawn;if(s.group==='exit')return {cell:f.exit,offset:f.exitOffset,style:f.exitStyle};if(s.group==='doors')return {cell:f.doors[s.index],style:f.doorStyles?.[f.doors[s.index]?.join(',')]};return f[s.group]?.[s.index]}
export function place(f,game,tool,cell,type){
 const [x,y]=cell,tile=f.map[y]?.[x];if(!tile||!'.123RW'.includes(tile)||f.doors.some(c=>equal(c,cell)))throw Error('Choose a walkable cell, not a door.');
 if(tool==='spawn'){f.spawn.cell=cell;return {group:'spawn',index:0}}
 if(tool==='exit'){f.exit=cell;return {group:'exit',index:0}}
 const group=tool;
 if(group==='decorations'){const [pack,model]=String(type).split(':');if(!pack||!model)throw Error('Select a model first.');f.decorations??=[];if(f.decorations.length>=MAX_DECOR)throw Error('Decoration limit reached.');f.decorations.push({cell,pack,model,scale:.8,rotation:0,lift:0,offset:[0,0]});return {group,index:f.decorations.length-1}}
 if(group==='triggers'){f.triggers??=[];if(f.triggers.length>=MAX_TRIGGERS)throw Error('Trigger limit reached.');f.triggers.push({cell,name:'Trigger '+(f.triggers.length+1),action:'message',message:'You found a hidden passage.',condition:'',once:true});return {group,index:f.triggers.length-1}}
 if(group==='lights'){f.lights??=[];if(f.lights.length>=MAX_LIGHTS)throw Error('Light limit reached.');f.lights.push({cell,color:'#ffb66a',intensity:18,range:4,height:.8,flicker:0,offset:[0,0]});return {group,index:f.lights.length-1}}
 f[group]??=[];
 if(group==='enemies'&&game==='bell'&&f.enemies.length){f.enemies[0].cell=cell;f.enemies[0].type=type;return {group,index:0}}
 if(group==='items'&&game==='bell'){const existing=f.items.findIndex(i=>i.type===type);if(existing>=0){f.items[existing].cell=cell;return {group,index:existing}}}
 if(group==='props'&&type==='breaker'){const i=f.props.findIndex(p=>p.type==='breaker');if(i>=0){f.props[i].cell=cell;return {group,index:i}}}
 const item={cell,...(group==='chests'?{gold:25,heal:10,loot:'field-armor'}:{type}),...(group==='enemies'?{angle:0,patrol:[]}:{}),...(group==='items'&&game==='bell'?{alternates:[]}:{}),...(group==='props'&&type==='sign'?{text:'ROOM'}:{})};
 f[group].push(item);return {group,index:f[group].length-1};
}
export function moveDoor(f,index,cell){const old=f.doors[index];if(f.doorStyles?.[old.join(',')]){f.doorStyles[cell.join(',')]=f.doorStyles[old.join(',')];if(!equal(old,cell))delete f.doorStyles[old.join(',')]}f.doors[index]=cell;for(const event of floorEvents(f))for(const a of eventActions(event))if(a.action==='open-door'&&equal(a.target,old))a.target=[...cell]}
export function remove(f,s){if(!s||['spawn','exit'].includes(s.group))return false;if(s.group==='doors'&&floorEvents(f).some(e=>eventActions(e).some(a=>a.action==='open-door'&&equal(a.target,f.doors[s.index]))))throw Error('Change the trigger target before deleting this door.');if(s.group==='doors'&&f.doorStyles)delete f.doorStyles[f.doors[s.index].join(',')];f[s.group].splice(s.index,1);return true}
export function duplicateObject(f,s,cell){
 if(!['decorations','lights','triggers','chests'].includes(s?.group))throw Error('This object cannot be duplicated.');
 if(!'.123RW'.includes(f.map[cell[1]]?.[cell[0]]||'?')||f.doors.some(c=>equal(c,cell)))throw Error('Choose a clear floor cell.');
 const limit={decorations:MAX_DECOR,lights:MAX_LIGHTS,triggers:MAX_TRIGGERS}[s.group]??100;
 if(f[s.group].length>=limit)throw Error('Object limit reached.');
 const copy={...clone(getPlacement(f,s)),cell:[...cell]};delete copy.studioGroup;delete copy.studioGroupName;if(copy.name)copy.name=(copy.name.slice(0,59)+' copy');f[s.group].push(copy);return {group:s.group,index:f[s.group].length-1};
}
export function resize(f,w,h){
 if(!Number.isInteger(w)||!Number.isInteger(h)||Math.min(w,h)<5||Math.max(w,h)>80)throw Error('Use 5–80 cells in each direction.');
 const original=f.map;
 f.map=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>x===0||y===0||x===w-1||y===h-1?'#':original[y]?.[x]??'#').join(''));
 // Never silently delete placements. Validate and move any out-of-bounds objects.
}
export function moveDecoration(f,object,x,y,snap=0,lift){
 const pos=snappedPosition(x,y,snap),[cx,cy]=pos.cell;
 if(!'.123RW'.includes(f.map[cy]?.[cx]||'?')||f.doors.some(c=>equal(c,pos.cell)))throw Error('Choose walkable floor for the object origin.');
 Object.assign(object,pos);if(lift!==undefined)object.lift=Math.max(-.25,Math.min(2,lift));
 return pos.cell;
}
export function validate(p){
 try{compileProject(p);const warnings=p.campaign.chapters.flatMap(c=>c.floors.flatMap(f=>collisionWarnings(f.decorations||[],f.map.map(row=>[...row].map(t=>tiles[t]??1))).map(w=>f.name+': '+w.message)));return {ok:true,warnings,message:warnings.length?'Format valid · '+warnings.length+' furniture overlap warning(s): '+warnings.slice(0,3).join('; ')+(warnings.length>3?' …':'')+'. Playtest before publishing.':'Format valid. Playtest to verify paths and objectives.'}}catch(e){return {ok:false,message:e.message}}
}
export function previewProject(p,c,f){
 const project=clone(p);const chapter=project.campaign.chapters[c];project.campaign.chapters=[{...chapter,floors:[chapter.floors[f]]}];if(project.game==='depths')delete project.campaign.chapters[0].floors[0].exitTarget;compileProject(project);return project;
}
export const storageKey=game=>'rpf-level-draft-v1:'+game;
export const playtestKey='rpf-level-playtest-v1';
export function readPlaytest(game,storage){const data=JSON.parse(storage.getItem(playtestKey)||'null');if(!data||data.game!==game)throw Error('No matching editor playtest. Return to the level editor and start again.');return compileProject(data)}

export function brush(f,game,cell,tile,radius=0,shape='square'){
 let changed=false;for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
  if(shape==='circle'&&dx*dx+dy*dy>radius*radius)continue;
  changed=paint(f,game,[cell[0]+dx,cell[1]+dy],tile)||changed;
 }return changed;
}
export function applyPrefab(project,f,prefab,cell,position){
 if(!['decorations','lights','chests'].includes(prefab.group)||prefab.group==='chests'&&project.game!=='depths')throw Error('Prefab is not compatible with this engine.');
 if(!'.123RW'.includes(f.map[cell[1]]?.[cell[0]]||'?')||f.doors.some(c=>equal(c,cell)))throw Error('Choose a clear cell.');
 const group=prefab.group,limit={decorations:MAX_DECOR,lights:MAX_LIGHTS,chests:100}[group];
 f[group]??=[];if(f[group].length>=limit)throw Error('Object limit reached.');
 for(const [id,asset] of Object.entries(prefab.assets||{})){project.campaign.assetLibrary??={};const current=project.campaign.assetLibrary[id];if(current&&JSON.stringify(current)!==JSON.stringify(asset))throw Error('Prefab asset ID conflict');project.campaign.assetLibrary[id]=clone(asset)}
 const object={...clone(prefab.object),cell:[...cell]};delete object.studioGroup;delete object.studioGroupName;f[group].push(object);
 if(group==='decorations'&&position)moveDecoration(f,f[group].at(-1),position.x,position.y,position.snap);
 compileProject(project);return {group,index:f[group].length-1};
}
