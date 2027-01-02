// Editor-only furniture groups. Metadata stays on the raw records, so group
// membership survives saving, export and array reorder/delete without changing
// either game's compiled schema or runtime collision.
import {clone,placements,getPlacement,compileProject} from './editor-core.js';
import {MAX_DECOR,MAX_LIGHTS} from '../studio-data.js';
import {objectPosition,snappedPosition} from '../studio-collision.js';
const same=(a,b)=>a?.group===b?.group&&a?.index===b?.index;
const cellEq=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
export function groupable(f,p){
 const o=getPlacement(f,p);return !!o&&(['decorations','lights'].includes(p.group)||p.group==='props'&&['locker','desk','light','sign'].includes(o.type));
}
export function furnitureInCell(f,cell){return placements(f).filter(p=>cellEq(p.cell,cell)&&groupable(f,p))}
export function groupMembers(f,p){
 const id=groupable(f,p)&&getPlacement(f,p).studioGroup;
 return id?placements(f).filter(q=>groupable(f,q)&&getPlacement(f,q).studioGroup===id):[];
}
const validMembers=(f,refs)=>refs.filter((p,i)=>groupable(f,p)&&refs.findIndex(q=>same(p,q))===i);
export function nameGroup(f,refs,name,id=crypto.randomUUID()){
 const members=validMembers(f,refs);if(members.length<2)throw Error('Select at least two furniture objects.');
 for(const p of members)Object.assign(getPlacement(f,p),{studioGroup:id,studioGroupName:String(name||'Furniture group').trim().slice(0,64)||'Furniture group'});
 return members;
}
export function ungroup(f,refs){for(const p of validMembers(f,refs)){const o=getPlacement(f,p);delete o.studioGroup;delete o.studioGroupName}}
export function groupPivot(f,refs){const a=validMembers(f,refs).map(p=>objectPosition(getPlacement(f,p)));if(!a.length)throw Error('Select furniture first.');return {x:a.reduce((n,p)=>n+p.x,0)/a.length,y:a.reduce((n,p)=>n+p.y,0)/a.length}}
const clear=(f,c)=>'.123RW'.includes(f.map[c[1]]?.[c[0]]||'?')&&!f.doors.some(d=>cellEq(d,c));
function checkOrigin(f,p){if(!clear(f,p.cell))throw Error('Furniture destination '+p.cell.join(', ')+' is not walkable floor. Nothing was moved or copied.')}
function positionFor(group,x,y){
 const p=snappedPosition(x,y,0);
 // Existing point light schema permits only +/-0.49 offsets.
 if(group==='lights')p.offset=p.offset.map(n=>Math.max(-.49,Math.min(.49,n)));
 return p;
}
const degrees=n=>((n+180)%360+360)%360-180;
export function transformGroup(f,refs,{dx=0,dy=0,rotation=0,pivot=groupPivot(f,refs)}={}){
 if(![dx,dy,rotation,pivot.x,pivot.y].every(Number.isFinite))throw Error('Invalid transform.');
 const a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const plan=validMembers(f,refs).map(p=>{
  const old=getPlacement(f,p),o=clone(old),v=objectPosition(old),x=v.x-pivot.x,y=v.y-pivot.y;
  Object.assign(o,positionFor(p.group,pivot.x+x*c+y*s+dx,pivot.y-x*s+y*c+dy));
  if(rotation&&p.group==='decorations')o.rotation=degrees((o.rotation||0)+rotation);
  if(rotation&&p.group==='props')o.rotation=(o.rotation||0)+a;
  checkOrigin(f,o);return {p,o};
 });
 if(!plan.length)throw Error('Select furniture first.');
 for(const {p,o} of plan)Object.assign(getPlacement(f,p),o);
 return plan.map(({p,o})=>({...p,cell:[...o.cell]}));
}
// A snapshot uses an integer anchor cell and preserves each member's exact
// subcell offsets, model, scale, collision and other properties.
export function captureGroup(project,f,refs,anchor,name='Furniture group'){
 const members=validMembers(f,refs);if(!members.length)throw Error('No furniture in the selected cell or group.');
 const assets={},entries=members.map(p=>{
  const o=clone(getPlacement(f,p));delete o.studioGroup;delete o.studioGroupName;
  for(const id of [o.model,o.style?.model,o.style?.material,...(o.components?.interaction?.actions||[]).map(a=>a.asset)])if(id&&project.campaign.assetLibrary?.[id])assets[id]=clone(project.campaign.assetLibrary[id]);
  o.cell=[o.cell[0]-anchor[0],o.cell[1]-anchor[1]];return {group:p.group,object:o};
 });
 return {group:'assembly',name,entries,assets};
}
export function placeGroup(project,f,prefab,cell,{validate=false,id=crypto.randomUUID()}={}){
 if(prefab.group!=='assembly'||!Array.isArray(prefab.entries)||!prefab.entries.length)throw Error('Invalid furniture prefab.');
 const plan=prefab.entries.map(({group,object})=>{
  if(!['decorations','lights','props'].includes(group)||group==='props'&&(project.game!=='bell'||!['locker','desk','light','sign'].includes(object.type)))throw Error('This furniture prefab is not compatible with this game.');
  const o=clone(object);o.cell=[cell[0]+o.cell[0],cell[1]+o.cell[1]];
  if(prefab.entries.length>1)Object.assign(o,{studioGroup:id,studioGroupName:String(prefab.name||'Furniture group').slice(0,64)});
  checkOrigin(f,o);return {group,o};
 });
 for(const [group,limit] of Object.entries({decorations:MAX_DECOR,lights:MAX_LIGHTS,props:1000})){
  if((f[group]?.length||0)+plan.filter(p=>p.group===group).length>limit)throw Error('Object limit reached for '+group+'. Nothing was copied.');
 }
 const oldAssets=project.campaign.assetLibrary,assets={...oldAssets};
 for(const [key,asset] of Object.entries(prefab.assets||{})){
  if(assets[key]&&JSON.stringify(assets[key])!==JSON.stringify(asset))throw Error('Prefab asset ID conflict: '+key);
  assets[key]=clone(asset);
 }
 const original=new Map(),refs=[];
 try{
  if(Object.keys(prefab.assets||{}).length)project.campaign.assetLibrary=assets;
  for(const {group,o} of plan){if(!original.has(group))original.set(group,f[group]);if(f[group]===original.get(group))f[group]=[...(f[group]||[])];refs.push({group,index:f[group].length,cell:[...o.cell]});f[group].push(o)}
  if(validate)compileProject(project);
  return refs;
 }catch(e){for(const [group,arr] of original){if(arr===undefined)delete f[group];else f[group]=arr}if(oldAssets===undefined)delete project.campaign.assetLibrary;else project.campaign.assetLibrary=oldAssets;throw e}
}
