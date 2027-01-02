// After the Bell mode: knows after-bell-data/*.json.
import {compileBellData,bellModule,bellReach} from '../after-bell-schema.js';
import {fixtureBlocked,doorBlocked} from '../after-bell.js';
import {gridMode,facingField,textField,numberField,floors,inner} from './grid-mode.js';
const TILES=[{id:'.',label:'Floor',color:'#5b6a68'},{id:'#',label:'Wall',color:'#1a2226'}];
const ITEMS={key:['Office key','⚷','#ffd77a'],fuse:['Fuse','↯','#ff9d6c'],battery:['Battery','▮','#9cd3ff']};
const PROPS={locker:['Locker (hide here)','L','#7ea3b5'],desk:['Desk','▬','#c59a62'],light:['Ceiling light','☼','#e8f5c8'],sign:['Sign','T','#b9cfc1'],breaker:['Breaker','⌁','#ffd294']};
const REQUIRED={key:'find the office key',power:'restore the power'};
// Where a prop sits in its cell. Lockers and signs also turn to face the room.
const WALLS=[['west','West wall',-1,0,Math.PI/2],['east','East wall',1,0,-Math.PI/2],['north','North wall',0,-1,0],['south','South wall',0,1,Math.PI]];
const DEPTH={locker:.36,sign:.42,desk:.34,breaker:.35};
const tidy=n=>Math.round(n*100)/100;
function setWall(p,id){
 const w=WALLS.find(w=>w[0]===id);if(!w){delete p.offset;return}
 p.offset=[w[2]*DEPTH[p.type],w[3]*DEPTH[p.type]];if(p.type==='locker'||p.type==='sign')p.rotation=w[4];
}
const wallOf=p=>{const [x,y]=p.offset||[0,0];if(!x&&!y)return 'middle';const d=DEPTH[p.type];return WALLS.find(w=>w[2]?x===w[2]*d:y===w[3]*d&&!x)?.[0]||'custom'};
const nearWall=(f,[x,y])=>WALLS.find(w=>f.map[y+w[3]]?.[x+w[2]]==='#')?.[0];
let models=[];
export const bellMode={
 ...gridMode,
 id:'bell',title:'After the Bell',playUrl:'/games/after-the-bell/?playtest=1',tiles:TILES,lists:['enemies','items','props'],
 files:[{key:'campaign',path:'after-bell-data/campaign.json'},{key:'enemies',path:'after-bell-data/enemies.json'}],
 useCatalog(catalog){models=catalog.filter(m=>m.pack==='characters').map(m=>[m.id,m.name])},
 compile:(campaign,enemies)=>compileBellData(campaign,enemies,models.length?new Set(models.map(m=>m[0])):null),
 generated(doc){return [{path:'after-bell-chapters.js',text:bellModule(this.compile(doc.campaign,doc.enemies))}]},
 objectTools(doc){return [
  {id:'spawn',label:'Player start',glyph:'▲',color:'#d1fa64'},{id:'exit',label:'Exit',glyph:'⇥',color:'#9cffa8'},{id:'door',label:'Door',glyph:'▯',color:'#d9a561'},
  ...Object.entries(ITEMS).map(([t,[label,glyph,color]])=>({id:'item:'+t,label,glyph,color})),...Object.entries(PROPS).map(([t,[label,glyph,color]])=>({id:'prop:'+t,label,glyph,color})),
  ...Object.entries(doc.enemies).map(([t,e])=>({id:'enemy:'+t,label:e.name,glyph:(e.name||t)[0].toUpperCase(),color:'#ed7e84',enemy:true}))
 ]},
 objects(doc,f){
  const make=this.drawable(doc),out=this.doorObjects(make,f);
  const props=(f.props||[]).map((p,i)=>make('props/'+i,'prop:'+p.type,p.cell,{offset:p.offset,small:true,flat:p.type==='light'}));
  out.push(...props.filter(p=>p.flat),...props.filter(p=>!p.flat));
  (f.items||[]).forEach((c,i)=>out.push(make('items/'+i,'item:'+c.type,c.cell,{points:c.alternates||[],pointName:'possible spot'})));
  out.push(make('exit','exit',f.exit),make('spawn','spawn',f.spawn.cell,{angle:f.spawn.angle||0}));
  (f.enemies||[]).forEach((e,i)=>out.push(make('enemies/'+i,'enemy:'+e.type,e.cell,{angle:e.angle||0,points:e.patrol||[],pointName:'patrol point',loop:true})));
  return out;
 },
 // The game has one hall monitor, one breaker and one of each pickup, so placing those again moves them.
 add(f,tool,cell){
  const done=this.addCommon(f,tool,cell);if(done!==undefined)return done;const [kind,type]=tool.split(':');
  if(kind==='enemy'){const e=f.enemies?.[0];if(!e)return this.push(f,'enemies',{type,cell,angle:0,patrol:[]});e.type=type;e.cell=cell;return 'enemies/0'}
  if(kind==='item'){const i=(f.items||[]).findIndex(i=>i.type===type);if(i<0)return this.push(f,'items',{type,cell,alternates:[]});f.items[i].cell=cell;return 'items/'+i}
  const p={type,cell},near=nearWall(f,cell);if(type==='sign')Object.assign(p,{text:'ROOM',rotation:0});if(type!=='light'&&near)setWall(p,near);
  const old=type==='breaker'?(f.props||[]).findIndex(p=>p.type==='breaker'):-1;if(old>=0){f.props[old]=p;return 'props/'+old}
  return this.push(f,'props',p);
 },
 removable(f,ref){return gridMode.removable(f,ref)&&!(ref.startsWith('enemies/')&&!ref.includes('/point/'))&&f.props?.[ref.split('/')[1]*(ref.startsWith('props/')?1:NaN)]?.type!=='breaker'},
 objectFields(doc,f,ref){
  const [kind,i]=ref.split('/');
  if(kind==='spawn')return [facingField(f.spawn)];
  if(kind==='enemies'){const e=f.enemies[i];return [{label:'Enemy type',type:'select',value:e.type,options:Object.entries(doc.enemies).map(([id,t])=>[id,t.name]),set:v=>{e.type=v}},facingField(e)]}
  if(kind==='props'){
   const p=f.props[i],at=wallOf(p),shift=(label,n)=>({label,type:'number',value:tidy(p.offset?.[n]??0),min:-.5,max:.49,step:.01,set:v=>{p.offset=[...(p.offset||[0,0])];p.offset[n]=v}});
   return [...(p.type==='sign'?[textField(p,'Text','text')]:[]),...(p.type==='light'?[]:[{label:'Position in the cell',type:'select',value:at,options:[['middle','Middle'],...WALLS.map(w=>[w[0],w[1]]),...(at==='custom'?[['custom','Custom']]:[])],set:v=>{if(v!=='custom')setWall(p,v)}}]),shift('Shift east (+) or west (−)',0),shift('Shift south (+) or north (−)',1)];
  }
  return [];
 },
 levelFields(doc,f){return [textField(f,'Name','name'),textField(f,'Message at the start','story','area'),textField(f,'Goal','goal'),...this.requiredFields(f,REQUIRED),textField(f,'Message when the exit is locked','lockedMessage')]},
 enemyFields(doc,id){
  const e=doc.enemies[id];return [textField(e,'Name','name'),{label:'3D model',type:'select',value:e.model,options:models.length?models:[[e.model,e.model]],set:v=>{e.model=v}},
   ...[['Patrol speed','speed',0,.01],['Chase speed (you run at 2.2)','chaseSpeed',0,.01],['Search speed','searchSpeed',0,.01],['Sees you with the flashlight on, cells','visionFlashlight',0,.1],['Sees you standing in the dark, cells','visionStanding',0,.1],['Sees you crouching in the dark, cells','visionCrouched',0,.1],['Notices you from any side, cells','visionNear',0,.05],['Width of view, radians to each side','visionAngle',0,.05],['Hears running, cells','hearingRunning',0,.1],['Hears walking, cells','hearingWalking',0,.1],['Hears doors, cells','hearingDoor',0,.1],['Keeps chasing for, seconds','memory',0,.5],['Keeps searching for, seconds','searchMemory',0,.5],['Searches after a noise for, seconds','investigateSearchMemory',0,.5],['Shortest patrol pause, seconds','patrolPause',0,.1],['Extra random pause, seconds','patrolPauseRandom',0,.1],['Catches you within, cells','captureDistance',0,.01]].map(([label,key,min,step])=>numberField(e,label,key,min,step,100))];
 },
 check(doc){return this.checkFloors(doc,this.compile,(f,built,warn)=>{
  const reach=bellReach(built.map,built.spawn),ok=c=>reach.has(c.join(',')),at=p=>[Math.floor(p.x),Math.floor(p.y)];
  const e=f.enemies[0];if(!ok(e.cell))warn(doc.enemies[e.type].name+' is shut away from the player',e.cell);
  const bad=(e.patrol||[]).find(c=>ok(c)!==ok(e.cell));if(bad)warn(doc.enemies[e.type].name+' cannot reach a patrol point',bad);
  // Furniture is solid, so walk the level with the real collision shapes as well.
  const walked=walkable(built),near=p=>walked.some(w=>Math.hypot(w[0]-p.x,w[1]-p.y)<.75);
  const targets=[['Exit',built.exit],...built.items.flatMap(i=>[i,...i.alternates].map(p=>[ITEMS[i.type][0],p])),...built.props.filter(p=>['locker','breaker'].includes(p.type)).map(p=>[p.type==='locker'?'Locker':'Breaker',p])];
  for(const [name,p] of targets)if(!ok(at(p)))warn(name+' cannot be reached',at(p));else if(!near(p))warn(name+' is blocked by furniture',at(p));
  this.doorWarnings(built,(x,y)=>built.map[y]?.[x]===0,warn);
  const [x,y]=f.exit;if(f.map[y-1]?.[x]!=='#')warn('The exit door is drawn facing south, so put it below a wall',f.exit);
  this.overlapWarnings(this.objects(doc,f).filter(o=>!/^(doors|tile|props)/.test(o.ref)),warn);
  const lights=built.props.filter(p=>p.type==='light').length;if(lights>16)warn(lights+' ceiling lights may run slowly. Try 16 or fewer');
  if(floors(doc).indexOf(f)>0)warn('Only the first floor is played');
 })}
};
// Sample positions a player can stand in, connected to the start, with every door open.
const SUB=8,RADIUS=.2;
function walkable({map,spawn,doors,props}){
 const w=map[0].length*SUB,pick=t=>props.filter(p=>p.type===t),seen=new Uint8Array(w*map.length*SUB),out=[],cache=new Map();
 const around=(x,y)=>{const k=Math.floor(x)+','+Math.floor(y);if(!cache.has(k)){const near=p=>Math.abs(p.x-x)<1.6&&Math.abs(p.y-y)<1.6;cache.set(k,{fixtures:{lockers:pick('locker').filter(near),desks:pick('desk').filter(near).map(p=>[p.x,p.y])},doors:doors.filter(near)})}return cache.get(k)};
 const free=(i,j)=>{const x=(i+.5)/SUB,y=(j+.5)/SUB;if([[-1,-1],[-1,1],[1,-1],[1,1]].some(([a,b])=>map[Math.floor(y+b*RADIUS)]?.[Math.floor(x+a*RADIUS)]!==0))return false;const n=around(x,y);return !fixtureBlocked(x,y,RADIUS,true,n.fixtures)&&!n.doors.some(d=>doorBlocked(d,x,y,RADIUS,1))};
 const queue=[[Math.floor(spawn.x*SUB),Math.floor(spawn.y*SUB)]];seen[queue[0][1]*w+queue[0][0]]=1;
 for(let q=0;q<queue.length;q++){const [i,j]=queue[q];out.push([(i+.5)/SUB,(j+.5)/SUB]);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=(j+b)*w+i+a;if(seen[k])continue;seen[k]=1;if(free(i+a,j+b))queue.push([i+a,j+b])}}
 return out;
}
