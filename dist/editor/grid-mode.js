// Behaviour every grid game shares: floors, painting, doors, resizing, selection and patrols.
// The editor screen only talks to this interface. A game adds its own tiles, objects, fields and checks.
import {serialize,sameCell,slug} from './format.js';
export const FACINGS=[['East',0],['South-east',Math.PI/4],['South',Math.PI/2],['South-west',3*Math.PI/4],['West',Math.PI],['North-west',-3*Math.PI/4],['North',-Math.PI/2],['North-east',-Math.PI/4]];
const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const facingIndex=a=>FACINGS.reduce((best,f,i)=>turn(f[1],a||0)<turn(FACINGS[best][1],a||0)?i:best,0);
export const facingField=o=>({label:'Facing',type:'select',value:facingIndex(o.angle),options:FACINGS.map(([n],i)=>[i,n]),set:v=>{o.angle=FACINGS[v][1]}});
export const textField=(o,label,key,type='text')=>({label,type,value:o[key]??'',set:v=>{o[key]=v}});
export const numberField=(o,label,key,min,step=1,max)=>({label,type:'number',value:o[key],min,max,step,set:v=>{o[key]=v}});
export const put=(f,x,y,t)=>{f.map[y]=f.map[y].slice(0,x)+t+f.map[y].slice(x+1)};
export const inner=(f,[x,y])=>x>0&&y>0&&x<f.map[0].length-1&&y<f.map.length-1;
export const floors=doc=>doc.campaign.chapters[0].floors;
export const dropDoor=(f,cell)=>{f.doors=(f.doors||[]).filter(d=>!sameCell(d,cell));if(f.map[cell[1]]?.[cell[0]]==='D')put(f,...cell,'.')};
// points: the key holding an object's extra cells, such as an enemy's patrol or a pickup's other spots.
const pointsOf=(f,kind,i)=>f[kind][i][kind==='enemies'?'patrol':'alternates']??=[];
export const gridMode={
 accepts(key,value){return key==='campaign'?Array.isArray(value?.chapters?.[0]?.floors)&&value.chapters[0].floors.length>0&&value.chapters[0].floors.every(f=>f?.spawn&&f.exit&&Array.isArray(f.map)&&f.map.length>0&&f.map.every(r=>typeof r==='string')):!!value&&typeof value==='object'&&!Array.isArray(value)},
 levels:doc=>floors(doc).map(f=>f.name||'Untitled'),
 level:(doc,i)=>floors(doc)[i],
 size:f=>[f.map[0].length,f.map.length],
 tileAt:(f,x,y)=>f.map[y]?.[x]==='D'?'.':f.map[y]?.[x],
 // The outer border always stays solid, which the games require.
 paint(f,cells,tile){for(const cell of cells){if(!inner(f,cell))continue;if(tile!=='.')dropDoor(f,cell);else if(f.map[cell[1]][cell[0]]==='D')continue;put(f,...cell,tile)}},
 // Keep the layout in the top-left corner. New space starts solid, ready to carve.
 resize(f,width,height){
  const old=f.map,[w,h]=this.size(f);let removed=0;
  f.map=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>x===0||y===0||x===width-1||y===height-1?'#':x<w-1&&y<h-1?old[y][x]:'#').join(''));
  const keep=c=>inner(f,c);
  for(const k of ['doors',...this.lists])if(f[k]){const before=f[k].length;f[k]=f[k].filter(o=>keep(k==='doors'?o:o.cell));removed+=before-f[k].length}
  for(const o of [...(f.enemies||[]),...(f.items||[])])for(const k of ['patrol','alternates'])if(o[k])o[k]=o[k].filter(keep);
  const clamp=([x,y])=>[Math.min(x,width-2),Math.min(y,height-2)];f.spawn.cell=clamp(f.spawn.cell);f.exit=clamp(f.exit);
  return removed;
 },
 drawable(doc){const tools=new Map(this.objectTools(doc).map(t=>[t.id,t]));return (ref,tool,cell,more={})=>({ref,cell,...(tools.get(tool)||{label:'Unknown '+tool,glyph:'?',color:'#ff5c5c'}),...more})},
 doorObjects(make,f){
  const out=(f.doors||[]).map((c,i)=>make('doors/'+i,'door',c));
  f.map.forEach((r,y)=>[...r].forEach((t,x)=>{if(t==='D'&&!(f.doors||[]).some(d=>sameCell(d,[x,y])))out.push(make('tile/'+x+'/'+y,'door',[x,y]))}));return out;
 },
 // Returns the new object's ref, null when the cell is not allowed, undefined when the game must handle the tool.
 addCommon(f,tool,cell){
  if(!inner(f,cell))return null;
  if(tool==='spawn'){f.spawn.cell=cell;return 'spawn'}
  if(tool==='exit'){f.exit=cell;return 'exit'}
  if(tool==='door'){put(f,...cell,'.');dropDoor(f,cell);f.doors.push(cell);return 'doors/'+(f.doors.length-1)}
 },
 push(f,key,value){(f[key]??=[]).push(value);return key+'/'+(f[key].length-1)},
 move(f,ref,cell){
  if(!inner(f,cell))return ref;const [kind,i,sub,j]=ref.split('/');
  if(kind==='spawn')f.spawn.cell=cell;else if(kind==='exit')f.exit=cell;
  else if(kind==='tile'){dropDoor(f,[+i,+sub]);return this.addCommon(f,'door',cell)}
  else if(kind==='doors'){if((f.doors||[]).some((d,n)=>n!==+i&&sameCell(d,cell)))return ref;put(f,...cell,'.');f.doors[i]=cell}
  else if(sub==='point')pointsOf(f,kind,i)[j]=cell;
  else f[kind][i].cell=cell;
  return ref;
 },
 removable:(f,ref)=>!['spawn','exit'].includes(ref),
 remove(f,ref){
  if(!this.removable(f,ref))return false;const [kind,i,sub,j]=ref.split('/');
  if(kind==='tile')dropDoor(f,[+i,+sub]);else if(sub==='point')pointsOf(f,kind,i).splice(+j,1);else f[kind].splice(+i,1);
  return true;
 },
 addPoint(f,ref,cell){const [kind,i]=ref.split('/');if(inner(f,cell))pointsOf(f,kind,i).push(cell)},
 clearPoints(f,ref){const [kind,i]=ref.split('/');pointsOf(f,kind,i).length=0},
 requiredFields:(f,options)=>Object.entries(options).map(([k,label])=>({label:'To unlock the exit: '+label,type:'check',value:(f.required||[]).includes(k),set:v=>{f.required=Object.keys(options).filter(r=>r===k?v:(f.required||[]).includes(r))}})),
 projectFields(doc){const c=doc.campaign.chapters[0];return [textField(c,'Title','title'),textField(c,'Opening text','opening','area'),textField(c,'Ending text','ending','area')]},
 enemyTypes:doc=>Object.entries(doc.enemies).map(([id,e])=>({id,name:e.name})),
 addEnemyType(doc,from){
  const base=doc.enemies[from];let name=base.name+' copy',id=slug(name)||'enemy',n=2;while(Object.hasOwn(doc.enemies,id))id=slug(name)+'-'+n++;
  doc.enemies[id]={...base,name};return id;
 },
 removeEnemyType(doc,id){
  if(Object.keys(doc.enemies).length<2)return 'Keep at least one enemy type.';
  const used=doc.campaign.chapters.flatMap(c=>c.floors).filter(f=>(f.enemies||[]).some(e=>e.type===id)).map(f=>f.name);
  if(used.length)return 'Still used on: '+used.join(', ')+'.';
  delete doc.enemies[id];return '';
 },
 // Errors stop Play and Save. Warnings are allowed but probably not what the designer meant.
 // Each floor is compiled alone so one bad floor does not hide problems on the others.
 checkFloors(doc,compile,inspect){
  const out=[],clean=e=>e.message.replace(/^Level data: /,'').replace(/^.* \/ floor \d+ /,''),chapter=doc.campaign.chapters[0];
  floors(doc).forEach((f,i)=>{
   const issue=(severity,message,cell)=>out.push({severity,message:message[0].toUpperCase()+message.slice(1),level:i,cell});let built;
   try{built=compile({chapters:[{...chapter,floors:[f]}]},doc.enemies).chapters[0].floors[0]}catch(e){issue('error',clean(e),e.cell);return}
   inspect(f,built,(message,cell)=>issue('warning',message,cell));
  });
  if(!out.some(o=>o.severity==='error'))try{compile(doc.campaign,doc.enemies)}catch(e){out.push({severity:'error',message:clean(e)})}
  return out;
 },
 doorWarnings(built,open,warn){for(const d of built.doors){const x=Math.floor(d.x),y=Math.floor(d.y),ew=open(x-1,y)&&open(x+1,y),ns=open(x,y-1)&&open(x,y+1);
  if(ew===ns||(ew?open(x,y-1)||open(x,y+1):open(x-1,y)||open(x+1,y)))warn('Door needs a wall on two opposite sides and floor on the others',[x,y])}},
 overlapWarnings(objects,warn){const seen=new Set();for(const o of objects){const k=o.cell.join(',');if(seen.has(k))warn(o.label+' shares a cell with something else',o.cell);seen.add(k)}},
 playtest:(doc,level)=>({campaign:doc.campaign,enemies:doc.enemies,floor:level}),
 text:(doc,key)=>serialize(doc[key])
};
