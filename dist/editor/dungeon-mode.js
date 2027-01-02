// Dungeon Depths mode: knows dungeon-data/*.json.
import {compileDungeonData,dungeonModule,dungeonReach,lootIds} from '../dungeon-schema.js';
import {walkableTile} from '../raycast.js';
import {itemInfo} from '../dungeon-inventory.js';
import {gridMode,facingField,textField,numberField,floors} from './grid-mode.js';

const TILES=[
 {id:'.',label:'Floor',color:'#4b4a52'},{id:'#',label:'Wall',color:'#171a20'},
 {id:'P',label:'Pillar',color:'#8b8f99',glyph:'●'},{id:'C',label:'Crates',color:'#96652f',glyph:'▦'},
 {id:'B',label:'Barricade',color:'#a8937c',glyph:'▬'},{id:'R',label:'Rubble (slow)',color:'#77624f',glyph:'∴'},
 {id:'W',label:'Water (slow)',color:'#35647a',glyph:'≈'},
 {id:'1',label:'Step, low',color:'#6d6350',glyph:'1'},{id:'2',label:'Step, middle',color:'#8a7c60',glyph:'2'},{id:'3',label:'Step, high',color:'#aa9872',glyph:'3'}
];
const ITEMS={potion:['Potion','♥','#df567d'],coins:['Coins','$','#ffd77a'],sigil:['Sigil','✦','#fec46a'],relic:['Relic','◆','#ff8a4d']};
const REQUIRED={sigil:'pick up the sigil',relic:'pick up the relic',wardenDefeated:'defeat the warden'};
const MODEL_COLORS={'hollow-shade':'#6cad9e','stone-sentinel':'#a2b1be','hollow-warden':'#b58ae0','ashbone-guard':'#e5dcc2','mirefang-crawler':'#8fc45a','rift-golem':'#e0778f'};
let models=[];
export const dungeonMode={
 ...gridMode,
 id:'depths',title:'Dungeon Depths',playUrl:'/games/dungeon-depths/?playtest=1',tiles:TILES,lists:['enemies','items','chests'],
 files:[{key:'campaign',path:'dungeon-data/campaign.json'},{key:'enemies',path:'dungeon-data/enemies.json'}],
 useCatalog(catalog){models=catalog.filter(m=>m.pack==='monsters').map(m=>[m.id,m.name])},
 compile:(campaign,enemies)=>compileDungeonData(campaign,enemies,models.length?new Set(models.map(m=>m[0])):null),
 generated(doc){return [{path:'dungeon-chapters.js',text:dungeonModule(this.compile(doc.campaign,doc.enemies))}]},
 objectTools(doc){return [
  {id:'spawn',label:'Player start',glyph:'▲',color:'#d1fa64'},{id:'exit',label:'Exit',glyph:'⇥',color:'#9cffa8'},{id:'door',label:'Door',glyph:'▯',color:'#d9a561'},
  {id:'chest',label:'Chest',glyph:'▣',color:'#e2a24e'},...Object.entries(ITEMS).map(([t,[label,glyph,color]])=>({id:'item:'+t,label,glyph,color})),
  ...Object.entries(doc.enemies).map(([t,e])=>({id:'enemy:'+t,label:e.name,glyph:(e.name||t)[0].toUpperCase(),color:MODEL_COLORS[e.model]||'#ed7e84',enemy:true}))
 ]},
 objects(doc,f){
  const make=this.drawable(doc),out=this.doorObjects(make,f);
  (f.chests||[]).forEach((c,i)=>out.push(make('chests/'+i,'chest',c.cell)));
  (f.items||[]).forEach((c,i)=>out.push(make('items/'+i,'item:'+c.type,c.cell)));
  out.push(make('exit','exit',f.exit),make('spawn','spawn',f.spawn.cell,{angle:f.spawn.angle||0}));
  (f.enemies||[]).forEach((e,i)=>out.push(make('enemies/'+i,'enemy:'+e.type,e.cell,{angle:e.angle||0,points:e.patrol||[],pointName:'patrol point',loop:true})));
  return out;
 },
 add(f,tool,cell){
  const done=this.addCommon(f,tool,cell);if(done!==undefined)return done;const [kind,type]=tool.split(':');
  return kind==='enemy'?this.push(f,'enemies',{type,cell,angle:0,patrol:[]}):kind==='item'?this.push(f,'items',{type,cell}):this.push(f,'chests',{cell,gold:20,heal:10,loot:null});
 },
 objectFields(doc,f,ref){
  const [kind,i]=ref.split('/');
  if(kind==='spawn')return [facingField(f.spawn)];
  if(kind==='enemies'){const e=f.enemies[i];return [{label:'Enemy type',type:'select',value:e.type,options:Object.entries(doc.enemies).map(([id,t])=>[id,t.name]),set:v=>{e.type=v}},facingField(e)]}
  if(kind==='items'){const e=f.items[i];return [{label:'Item',type:'select',value:e.type,options:Object.entries(ITEMS).map(([id,[n]])=>[id,n]),set:v=>{e.type=v}}]}
  if(kind==='chests'){const c=f.chests[i];return [{label:'Gold',type:'number',value:c.gold??0,min:0,set:v=>{c.gold=v}},{label:'Healing',type:'number',value:c.heal??0,min:0,set:v=>{c.heal=v}},
   {label:'Equipment',type:'select',value:c.loot||'',options:[['','None'],...lootIds.map(id=>[id,id==='tempered-weapon'?'Tempered weapon':itemInfo(id).name])],set:v=>{c.loot=v||null}}]}
  return [];
 },
 levelFields(doc,f){return [textField(f,'Name','name'),textField(f,'Story','story','area'),textField(f,'Goal shown to the player','goal'),
  {label:'Look',type:'select',value:f.theme,options:[['slate','Slate'],['ember','Ember']],set:v=>{f.theme=v}},...this.requiredFields(f,REQUIRED),textField(f,'Message when the exit is locked','lockedMessage')]},
 newLevel(doc){
  const row='#'+'.'.repeat(13)+'#';
  floors(doc).push({name:'New floor',story:'Describe what happens here.',theme:'slate',goal:'Find the exit',required:[],lockedMessage:'The way is sealed.',map:['#'.repeat(15),...Array(11).fill(row),'#'.repeat(15)],spawn:{cell:[2,2],angle:0},doors:[],enemies:[],items:[],chests:[],exit:[12,10]});
  return floors(doc).length-1;
 },
 duplicateLevel(doc,i){const copy=structuredClone(floors(doc)[i]);copy.name+=' copy';floors(doc).splice(i+1,0,copy);return i+1},
 removeLevel(doc,i){if(floors(doc).length<2)return false;floors(doc).splice(i,1);return true},
 moveLevel(doc,i,by){const list=floors(doc),to=i+by;if(to<0||to>=list.length)return i;list.splice(to,0,...list.splice(i,1));return to},
 enemyFields(doc,id){
  const e=doc.enemies[id];return [textField(e,'Name','name'),
   {label:'3D model',type:'select',value:e.model,options:models.length?models:[[e.model,e.model]],set:v=>{e.model=v}},
   {label:'Size and 2D backup look',type:'select',value:e.sprite,options:[['shade','Small (shade)'],['sentinel','Medium (sentinel)'],['warden','Large (warden)']],set:v=>{e.sprite=v}},
   ...[['Health','hp',1],['Armor (higher is harder to hit)','ac',1],['Attack bonus','attack',-20],['Damage die (sides)','damage',1],['Initiative','initiative',-20],['Movement per combat turn','movement',.25,.25],['Walking speed','speed',.01,.01],['XP reward','xp',0],['Score reward','score',0]].map(a=>numberField(e,...a))];
 },
 removeEnemyType(doc,id){return id==='warden'?'The warden is tied to the boss objective, so it has to stay.':gridMode.removeEnemyType(doc,id)},
 check(doc){return this.checkFloors(doc,this.compile,(f,built,warn)=>{
  const reach=dungeonReach(built.map,built.spawn),ok=c=>reach.has(c.join(','));
  for(const e of f.enemies||[]){const name=doc.enemies[e.type].name;
   if(!ok(e.cell))warn(name+' is shut away from the player',e.cell);
   const bad=(e.patrol||[]).find(c=>ok(c)!==ok(e.cell));if(bad)warn(name+' cannot reach a patrol point',bad)}
  for(const c of f.chests||[])if(!ok(c.cell))warn('Chest cannot be reached',c.cell);
  for(const c of f.items||[])if(!ok(c.cell))warn(ITEMS[c.type][0]+' cannot be reached',c.cell);
  this.doorWarnings(built,(x,y)=>walkableTile(built.map[y]?.[x]),warn);
  this.overlapWarnings(this.objects(doc,f).filter(o=>!/^(doors|tile)/.test(o.ref)),warn);
 })}
};
