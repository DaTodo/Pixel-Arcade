// Shared map editing contract for Dungeon Depths and After the Bell.
export const tiles={'.':0,'#':1,P:3,C:4,'1':5,'2':6,'3':7,R:8,W:9,B:10,D:0};
export const check=(condition,label)=>{if(!condition)throw new Error('Level data: '+label)};
export const str=(v,label)=>{check(typeof v==='string'&&v.trim().length>0,label+' must be text');return v};
export const list=(v,label)=>{check(Array.isArray(v),label+' must be an array');return v};
export const num=(v,label,min=-Infinity,max=Infinity)=>{check(typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max,label+' must be a number in range');return v};
export const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export function compileGrid(f,at,{allowed=Object.keys(tiles),walkable=t=>[0,5,6,7,8,9].includes(t)}={}){
 const rows=list(f.map,at+' map');
 check(rows.length>=3&&rows.length<=80&&typeof rows[0]==='string'&&rows[0].length>=3&&rows[0].length<=80,at+' map size must be 3–80 rows/columns');
 const width=rows[0].length,marked=[];
 const map=rows.map((r,y)=>{
  check(typeof r==='string'&&r.length===width,at+' row '+y+' width mismatch');
  return [...r].map((t,x)=>{check(allowed.includes(t)&&own(tiles,t),at+' unsupported tile '+t+' at '+x+','+y);check((x!==0&&y!==0&&x!==width-1&&y!==rows.length-1)||t==='#',at+' outer border must be walls');if(t==='D')marked.push([x,y]);return tiles[t]});
 });
 const point=(cell,label,door=false,offset=[0,0])=>{
  check(Array.isArray(cell)&&cell.length===2&&cell.every(Number.isInteger),at+' '+label+' must be [x, y]');
  const [x,y]=cell;check(door?map[y]?.[x]===0:walkable(map[y]?.[x]),at+' '+label+' not on open terrain at '+cell);
  check(Array.isArray(offset)&&offset.length===2&&offset.every(n=>Number.isFinite(n)&&n>=-.5&&n<.5),at+' '+label+' offset must stay inside its cell');
  return {x:x+.5+offset[0],y:y+.5+offset[1]};
 };
 const doors=[],seen=new Set();
 for(const cell of [...list(f.doors??[],at+' doors'),...marked]){const p=point(cell,'door',true),key=cell.join(',');if(!seen.has(key)){doors.push(p);seen.add(key)}}
 return {map,point,doors};
}
export function compileChapters(campaign,compileFloor){
 const chapters=list(campaign?.chapters,'chapters').map(chapter=>{
  const title=str(chapter.title,'chapter title'),floors=list(chapter.floors,title+' floors').map((f,fi)=>compileFloor(f,title+' / floor '+(fi+1)));
  check(floors.length>0,title+' must contain at least one floor');
  return {id:str(chapter.id,'chapter ID'),title,opening:str(chapter.opening,title+' opening'),ending:str(chapter.ending,title+' ending'),floors};
 });
 check(chapters.length>0,'at least one chapter is required');return chapters;
}
