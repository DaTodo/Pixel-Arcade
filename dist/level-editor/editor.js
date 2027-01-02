import {compileGameProfile,presetProfile} from '../engine/game-profile.js';
import {groupable,furnitureInCell,groupMembers,nameGroup,ungroup,groupPivot,transformGroup,captureGroup,placeGroup} from './studio-groups.js';
import {snappedPosition} from '../studio-collision.js';
import {decorationBox,collisionMode,collisionWarnings,boxCorners,objectPosition} from '../studio-collision.js';
import {tiles} from '../level-schema.js';
import {eventActions,floorEvents} from '../studio-runtime.js';
import {listProjects,getProject,saveProject,deleteProject,newProject as makeProject,createIndependentProject,newGameFloor,checkProject,rememberStudioDestination,readStudioDestination,chooseStudioDestination,studioDestinationURL,playableProject,listPrefabs,savePrefab,deletePrefab as removePrefab} from '../studio-projects.js';
import {TRIGGER_CONDITIONS} from '../studio-data.js';
import {StudioViewport} from './studio-viewport.js';
import {AssetPreview} from './asset-preview.js';
import {shelfList,shelfSave,shelfRemove} from './shared-assets.js';
import {MATERIALS} from '../assets/3d/material-library.js';
import {SURFACES,EVENTS,MAX_EMBEDDED,MAX_ASSET_BYTES,validateAssetLibrary,materialId,dataBytes,cloudRef,hasPrivateAssets,ASSET_SLOTS} from '../level-assets.js';
import {unpackZip,classify,optimizeAsset,fileData,makeZip} from './asset-import.js';
import {cloudStatus,cloudAssets,uploadAsset} from './cloud-assets.js';
import {LevelSound} from '../level-sound.js';
import {decodeCustomPack} from '../assets/3d/model-library.js';
import {GAME,TILE,PROPS,clone,floorAt,normalizeProject,blankFloor,paint,brush,applyPrefab,placements,getPlacement,place,remove,moveDoor,duplicateObject,moveDecoration,resize,validate,previewProject,storageKey,playtestKey,compileProject} from './editor-core.js';
import {gamePath} from '../game-pages.js';
import {getModelCatalog} from '../assets/3d/model-library.js';
const $=id=>document.getElementById(id),canvas=$('map'),ctx=canvas.getContext('2d');
let viewMode=innerWidth>1000?'split':'map';
let multi=[],stamp=null;
let projectId=null,projectQueue=Promise.resolve(),prefabs=[],publishedSnapshot=null;
let loading=false,project,game=new URLSearchParams(location.search).get('game')==='bell'?'bell':'depths',chapter=0,floorIndex=0,tool='select',tile='#',selection=null,zoom=32,undo=[],redo=[],stroke=null,models=[],loadEpoch=0,selectedCell=null;
const f=()=>floorAt(project,chapter,floorIndex),current=()=>getPlacement(f(),selection);
const same=(a,b)=>a?.group===b?.group&&a?.index===b?.index;
const studio=new StudioViewport($('studioScene'),$('sceneStatus'),(c,hit)=>clickCell(c,hit));
const cellEq=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
// Multi-selection is transient; group membership itself is stored on furniture.
const selectedMembers=()=>selection?multi.filter(p=>groupable(f(),p)):[];
const isSelected=p=>same(p,selection)||selectedMembers().some(q=>same(p,q));
function chooseMembers(refs,cell){
 multi=refs;selection=refs[0]||null;selectedCell=cell||selection?.cell||null;tool='select';
}
function chooseObject(p,additive=false){
 if(additive&&!groupable(f(),p))return;
 if(additive&&p&&groupable(f(),p)){
  const refs=selectedMembers().length?[...selectedMembers()]:selection&&groupable(f(),selection)?[selection]:[];
  const i=refs.findIndex(q=>same(q,p));if(i>=0)refs.splice(i,1);else refs.push(p);
  chooseMembers(refs,p.cell);if(i<0)selection=p;else if(refs.length)selection=refs.at(-1);
 }else{const members=p?groupMembers(f(),p):[];multi=members.length>1?members:[];selection=p;selectedCell=p?.cell||selectedCell;tool='select'}
}
function cellFurniture(copy=false){
 if(!project||loading||!selectedCell)return;
 const refs=furnitureInCell(f(),selectedCell);if(!refs.length){message('No furniture in this cell.',true);return}
 if(copy){stamp=captureGroup(project,f(),refs,selectedCell,'Cell furniture');setTool('stamp');message('Click a destination cell to copy '+refs.length+' furniture objects. Enable repeat placement for multiple cells.')}
 else{chooseMembers(refs,selectedCell);refresh()}
}
function groupName(){const refs=selectedMembers();const o=refs.length?getPlacement(f(),refs[0]):null;return o?.studioGroupName||'Furniture group'}
function makeGroup(){const refs=selectedMembers();if(refs.length<2)return;const name=prompt('Group name',groupName());if(!name?.trim())return;change(()=>{multi=nameGroup(f(),refs,name);selection=multi[0]})}
function groupStamp(){const refs=selectedMembers();if(refs.length<2)return;stamp=captureGroup(project,f(),refs,selectedCell||refs[0].cell,groupName());setTool('stamp')}
async function saveGroupPrefab(){
 const refs=selectedMembers();if(refs.length<2)return;const name=prompt('Prefab name',groupName());if(!name?.trim())return;
 const prefab=captureGroup(project,f(),refs,selectedCell||refs[0].cell,name.trim().slice(0,64));
 await savePrefab({...prefab,id:crypto.randomUUID()});await refreshPrefabs();message('Furniture group saved to your private prefab shelf.');
}
function groupTransform(opts){change(()=>{const refs=transformGroup(f(),selectedMembers(),opts);compileProject(project);chooseMembers(refs,refs[0].cell)})}

function options(el,values,selected){el.replaceChildren();for(const v of values){const o=document.createElement('option');o.value=typeof v==='string'?v:v.value;o.textContent=typeof v==='string'?v:v.label;el.append(o)}if([...el.options].some(o=>o.value===String(selected)))el.value=selected}
function message(s,bad=false){$('validation').textContent=s;$('validation').classList.toggle('bad',bad)}
function save(){if(!project||project.game!==game)return;
 if(projectId){const id=projectId,record={id,project:clone(project),chapter,floorIndex,updated:Date.now()};$('saveStatus').textContent='Saving project…';projectQueue=projectQueue.catch(()=>{}).then(()=>saveProject(record)).then(()=>{if(projectId===id)$('saveStatus').textContent='Project saved locally'}).catch(()=>{if(projectId===id)$('saveStatus').textContent='Project save failed — export your work'});return}
 try{localStorage.setItem(storageKey(game),JSON.stringify({project,chapter,floorIndex}));$('saveStatus').textContent='Draft saved locally'}catch{$('saveStatus').textContent='Local save unavailable — export your work'}
}
async function refreshProjects(){try{await projectQueue;const records=await listProjects();options($('projectList'),[{value:'',label:'Select a saved game'},...records.sort((a,b)=>b.updated-a.updated).map(r=>({value:r.id,label:r.project.title||'Untitled game'}))],projectId||'');$('projectStatus').textContent=records.length+' independent game'+(records.length===1?'':'s')+' · stored in this browser'}catch(e){$('projectStatus').textContent='Project library unavailable: '+e.message}}
function projectHeader(){
 const named=!!projectId,title=named?(project.title||'Untitled game'):GAME[game].name;
 $('gameSettingsButton').hidden=!named||project.game!=='depths';$('activeProjectName').textContent=title+(named?' · independent game':' · official draft');
 $('activeProjectName').classList.toggle('independent-project',named);$('renameProject').disabled=!named;$('reset').disabled=named;
 options($('game'),named?[{value:game,label:title}]:Object.entries(GAME).map(([value,g])=>({value,label:g.name})),game);$('game').disabled=named;
 $('gameSelectorLabel').textContent=named?'Active independent game':'Official game';$('workspaceContext').textContent=named?'Editing only '+title+'. Chapters and levels below belong to this game.':'Editing an official game draft. To build a separate game, choose Create new game.';
}
function remember(destination){rememberStudioDestination(localStorage,destination);history.replaceState(null,'',studioDestinationURL(location.href,destination))}
function activateNamed(record){
 const next=normalizeProject(clone(record.project));if(!GAME[next.game]||!next.campaign.chapters.length||next.campaign.chapters.some(c=>!c.floors.length))throw Error('Invalid project structure. Import a backup.');
 project=next;projectId=record.id;game=project.game;chapter=Math.min(Math.max(0,record.chapter||0),project.campaign.chapters.length-1);floorIndex=Math.min(Math.max(0,record.floorIndex||0),project.campaign.chapters[chapter].floors.length-1);
 undo=[];redo=[];selection=null;multi=[];stamp=null;selectedCell=null;tool='select';publishedSnapshot=null;studio.signature='';studio.identity=null;assetPreview.close();previewSound.stop();
 remember({type:'named',id:projectId});loading=false;document.querySelector('.workspace').inert=false;document.querySelector('.lower').inert=false;document.querySelector('.topbar').inert=false;$('playtest').disabled=false;
 refresh();save();refreshProjects()
}
async function openNamed(id){if(loading)return;save();loading=true;try{await projectQueue;const record=await getProject(id);if(!record)throw Error('Saved game not found on this browser. Open another saved game or import a backup.');activateNamed(record)}finally{loading=false}}
async function newNamed(blank,name,preset){
 if(loading||(!blank&&!project))return;
 name=blank?name:prompt('Name your independent copy',(project.title||GAME[game].name)+' remix');if(!name?.trim())return;
 save();loading=true;$('createGameSubmit').disabled=true;$('newGameStatus').textContent='Creating and saving an independent game…';
 try{await projectQueue;const p=blank?createIndependentProject(name,preset):makeProject(project,name,false);checkProject(p);const record={id:crypto.randomUUID(),project:p,chapter:0,floorIndex:0,updated:Date.now()};
  // Save a distinct record first. Storage failure must leave the current
  // workspace and official draft untouched, rather than open an unsaved game.
  await saveProject(record);activateNamed(record);if(blank)$('newGameDialog').close();message('Created independent game: '+p.title+'. Use Game settings to customize its rules.');
 }catch(e){$('newGameStatus').textContent=e.message;message('Could not create game: '+e.message,true)}
 finally{loading=false;$('createGameSubmit').disabled=false}
}
$('newProject').onclick=()=>{if(loading)return;$('newGameTitle').value='';$('newGameStatus').textContent='';$('newGameDialog').showModal()};$('cancelNewGame').onclick=()=>{if(!loading)$('newGameDialog').close()};
$('newGameDialog').addEventListener('cancel',e=>{if(loading)e.preventDefault()});
$('newGameForm').onsubmit=e=>{e.preventDefault();newNamed(true,$('newGameTitle').value,$('projectTemplate').value)};
$('forkProject').onclick=()=>newNamed(false);
function gameSettingsFields(){
 const root=$('gameSettingsFields');root.replaceChildren();$('gameSettingsStatus').textContent='';if(!project?.gameSettings)return;
 const p=project.gameSettings,update=(key,value)=>{try{const next=compileGameProfile({...p,[key]:value,...(key==='combat'&&value==='turns'?{enemyAttack:'damage'}:{})});change(()=>project.gameSettings=next);gameSettingsFields()}catch(e){gameSettingsFields();$('gameSettingsStatus').textContent=e.message}};
 field(root,'Player name',p.playerName,v=>update('playerName',v));field(root,'Game description',p.description,v=>update('description',v),{type:'textarea'});
 field(root,'Combat system',p.combat,v=>update('combat',v),{values:[{value:'none',label:'No player combat'},{value:'realtime',label:'Real-time attack'},{value:'turns',label:'Turn-based dice combat'}]});
 if(p.combat!=='turns')field(root,'Enemy contact',p.enemyAttack,v=>update('enemyAttack',v),{values:[{value:'off',label:'No damage'},{value:'damage',label:'Contact damage'},{value:'capture',label:'Instant defeat'}]});
 else field(root,'Character class',p.classId,v=>update('classId',v),{values:['warrior','rogue','mage','ranger','cleric','bard']});
 field(root,'Light type',p.light,v=>update('light',v),{values:['daylight','torch','orb']});
 const numeric=[['maxHealth','Starting health',1,10000],['walkSpeed','Walk speed',.2,6],['crouchSpeed','Crouch speed',.1,4],['sprintSpeed','Sprint speed',.2,8],['stamina','Stamina (0 disables sprint)',0,1000],['lightRadius','Light radius (cells)',2,30],['transitionHeal','Heal between floors',0,1000]];
 if(p.combat==='realtime')numeric.push(['attackDamage','Attack damage',1,1000],['attackRange','Attack range (cells)',.5,6],['attackInterval','Attack cooldown (sec)',.1,5]);
 if(p.enemyAttack==='damage'&&p.combat!=='turns')numeric.push(['enemyInterval','Enemy attack cooldown (sec)',.2,10]);
 for(const [key,label,min,max] of numeric)field(root,label,p[key],v=>update(key,v),{type:'number',min,max,step:.1});
 for(const [key,label] of [['map','Minimap'],['health','Health display'],['inventory','Inventory button'],['score','Score display'],['progression','XP and leveling']])field(root,label,p.hud[key]?'on':'off',v=>update('hud',{...p.hud,[key]:v==='on'}),{values:['on','off']});
}
$('gameSettingsButton').onclick=()=>{if(!projectId||project.game!=='depths')return;if(!project.gameSettings){if(!confirm('Convert this independent project to configurable gameplay? The official game is not changed.'))return;change(()=>project.gameSettings=presetProfile('rpg'))}gameSettingsFields();$('gameSettingsDialog').showModal()};
$('closeGameSettings').onclick=()=>$('gameSettingsDialog').close();
$('openProject').onclick=()=>{const id=$('projectList').value;if(!id){message('Choose a saved game from the list or open an official draft.',true);return}openNamed(id).catch(e=>message(e.message,true))};
$('officialProject').onclick=()=>{if(loading)return;save();load(game)};
$('renameProject').onclick=()=>{if(!projectId)return;const name=prompt('Project name',project.title);if(name?.trim()){change(()=>project.title=name.trim().slice(0,80));refreshProjects()}};
$('removeProject').onclick=async()=>{const id=$('projectList').value;if(!id||!confirm('Delete this saved browser project? Export a backup first.'))return;try{await projectQueue;await deleteProject(id);if(id===projectId){projectId=null;await load(game)}await refreshProjects()}catch(e){message(e.message,true)}};
const localDemo=['127.0.0.1','localhost'].includes(location.hostname);if(localDemo){$('publishLive').textContent='Release to local demo';$('releaseConsent').parentElement.lastChild.textContent=' I understand this release is only for this local demo session.'}
const slug=name=>name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60).replace(/-$/,'');
async function releaseRequest(method='GET',payload,id){const response=await fetch('/studio/api/releases'+(id?'?id='+encodeURIComponent(id):''),{method,credentials:'same-origin',...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});let data;try{data=await response.json()}catch{throw Error('Sign into Studio or connect the R2 bucket to publish.')}if(!response.ok)throw Error(data.error||'Release request failed');return data}
async function refreshReleases(){
 const root=$('releaseList');root.textContent='Loading published releases…';
 try{const {games}=await releaseRequest();root.replaceChildren();if(!games.length)root.textContent='No public Studio games yet.';for(const g of games){const row=document.createElement('div');row.className='asset-row';const link=document.createElement('a');link.href='/play/?game='+encodeURIComponent(g.id);link.textContent=g.title;link.target='_blank';link.rel='noopener';row.append(link,button('Use URL',()=>{$('releaseId').value=g.id}),button('Unpublish',async()=>{if(!confirm('Remove '+g.title+' from the public arcade? The saved draft is unaffected.'))return;try{await releaseRequest('DELETE',null,g.id);refreshReleases()}catch(e){$('publishStatus').textContent=e.message}},'danger'));root.append(row)}}
 catch(e){root.textContent=e.message}
}
$('publishProject').onclick=()=>{if(!project||loading)return;try{publishedSnapshot=checkProject(clone(project));$('publishStatus').textContent=localDemo?'Local demo release only — not published online. Playtest first.':'Validated snapshot ready. Playtest before releasing.';$('testFullGame').hidden=!project.gameSettings;$('releaseTools').hidden=!projectId||(!project.gameSettings&&project.game!=='bell');$('releaseId').value=slug(project.title||'my-game');$('releaseConsent').checked=false;$('publishDialog').showModal();if(!$('releaseTools').hidden)refreshReleases()}catch(e){message(e.message,true)}};
$('closePublish').onclick=()=>$('publishDialog').close();
async function openPreview(p){save();await projectQueue;sessionStorage.setItem(playtestKey,JSON.stringify(p));const back=projectId?'&project='+encodeURIComponent(projectId):'';location.assign(projectId||p.gameSettings?'/play/?preview=1'+back:gamePath(p.game)+'?playtest=1'+back)}
$('openShare').onclick=async()=>{try{if(publishedSnapshot)await openPreview(playableProject(publishedSnapshot,chapter,floorIndex))}catch(e){$('publishStatus').textContent=e.message}};
$('testFullGame').onclick=async()=>{try{if(publishedSnapshot?.gameSettings)await openPreview(publishedSnapshot);else await openPreview(playableProject(publishedSnapshot,chapter,floorIndex))}catch(e){$('publishStatus').textContent=e.message}};
$('refreshReleases').onclick=refreshReleases;
$('publishLive').onclick=async()=>{const b=$('publishLive');if(!publishedSnapshot||!projectId)return;if(!$('releaseConsent').checked){$('publishStatus').textContent='Confirm that you have redistribution permission first.';return}
 const id=$('releaseId').value.trim();if(!/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(id)){$('publishStatus').textContent='Choose a 3–60 character lowercase URL ID (letters, digits, hyphens).';return}
 b.disabled=true;
 try{const {games}=await releaseRequest(),replace=games.some(g=>g.id===id);if(!confirm((replace?'Replace the existing release at ':localDemo?'Release a local demo game at ':'Publish a new public game at ')+'/play/?game='+id+'?'))return;
  const result=await releaseRequest('POST',{id,project:publishedSnapshot,confirmPublic:true,replace});$('publishStatus').replaceChildren(document.createTextNode(localDemo?'Released to local demo only (until the server closes). ':'Published successfully. '));const a=document.createElement('a');a.href=result.url;a.textContent='Open '+result.game.title;a.target='_blank';a.rel='noopener';$('publishStatus').append(a);refreshReleases()
 }catch(e){$('publishStatus').textContent=e.message}finally{b.disabled=false}
};
$('downloadGame').onclick=async()=>{if(!publishedSnapshot)return;const b=$('downloadGame');b.disabled=true;try{
 if(!hasPrivateAssets(publishedSnapshot.campaign.assetLibrary)){download('studio-game.json',publishedSnapshot);return}
 $('publishStatus').textContent='Collecting private assets into a release ZIP…';await releaseZip(publishedSnapshot);$('publishStatus').textContent='Release ZIP downloaded. Nothing was published; review licenses and deploy the files deliberately.';
 }catch(e){$('publishStatus').textContent='Release export failed: '+e.message}finally{b.disabled=false}};
async function refreshPrefabs(){try{prefabs=await listPrefabs();options($('prefabList'),prefabs.map(p=>({value:p.id,label:p.name})),$('prefabList').value);$('placePrefab').disabled=$('deletePrefab').disabled=!prefabs.length}catch{}}
$('placePrefab').onclick=()=>{if($('prefabList').value)setTool('prefab')};
$('deletePrefab').onclick=async()=>{if($('prefabList').value&&confirm('Remove this prefab from the shelf?')){await removePrefab($('prefabList').value);refreshPrefabs()}};
async function capturePrefab(){const obj=current();if(!obj)return;const name=prompt('Prefab name',obj.name||obj.model||selection.group);if(!name?.trim())return;const assets={};for(const id of [obj.model,obj.style?.model,obj.style?.material,...(obj.components?.interaction?.actions||[]).map(a=>a.asset)])if(id&&project.campaign.assetLibrary?.[id])assets[id]=clone(project.campaign.assetLibrary[id]);await savePrefab({id:crypto.randomUUID(),name:name.trim().slice(0,64),group:selection.group,object:clone(obj),assets});await refreshPrefabs();message('Prefab saved to the shared shelf.')}

function validateNow(){if(!project)return;const v=validate(project);message(v.message,!v.ok);$('validation').classList.toggle('warning',!!v.warnings?.length);return v.ok}
function beginEdit(){undo.push(clone(project));if(undo.length>(Object.keys(project.campaign.assetLibrary||{}).length?15:50))undo.shift();redo=[]}
function change(fn){if(!project||loading)return;const old=clone(project),oldSelection=selection,oldMulti=multi,oldCell=selectedCell,oldTool=tool;try{fn();undo.push(old);if(undo.length>(Object.keys(project.campaign.assetLibrary||{}).length?15:50))undo.shift();redo=[];refresh();save()}catch(e){project=old;selection=oldSelection;multi=oldMulti;selectedCell=oldCell;tool=oldTool;refresh();message(e.message,true)}}
function restore(from,to){if(!from.length)return;to.push(clone(project));project=from.pop();chapter=Math.min(chapter,project.campaign.chapters.length-1);floorIndex=Math.min(floorIndex,project.campaign.chapters[chapter].floors.length-1);selection=null;multi=[];stamp=null;selectedCell=null;refresh();save()}
async function load(gameId,force=false){
 projectId=null;publishedSnapshot=null;
 assetPreview.close();previewSound.stop();studio.signature='';studio.identity=null;
 const token=++loadEpoch;loading=true;document.querySelector('.workspace').inert=true;document.querySelector('.lower').inert=true;document.querySelector('.topbar').inert=true;game=gameId;$('game').value=game;$('saveStatus').textContent='Loading…';$('playtest').disabled=true;
 try{
  let draft;try{draft=!force&&JSON.parse(localStorage.getItem(storageKey(game))||'null')}catch{}
  if(draft?.project?.game===game){project=normalizeProject(draft.project);chapter=Math.min(draft.chapter||0,project.campaign.chapters.length-1);floorIndex=Math.min(draft.floorIndex||0,project.campaign.chapters[chapter].floors.length-1)}
  else{const get=async name=>{const r=await fetch('../'+GAME[gameId].folder+'/'+name+'.json',{cache:'no-cache'});if(!r.ok)throw Error(name+' HTTP '+r.status);return r.json()};const [campaign,enemies]=await Promise.all([get('campaign'),get('enemies')]);if(token!==loadEpoch)return;project=normalizeProject({game:gameId,campaign,enemies});compileProject(project);chapter=floorIndex=0}
  if(token!==loadEpoch)return;
  selection=null;multi=[];stamp=null;selectedCell=null;tool='select';undo=[];redo=[];remember({type:'official',game:gameId});refresh();save();$('playtest').disabled=false;loading=false;document.querySelector('.workspace').inert=false;document.querySelector('.lower').inert=false;document.querySelector('.topbar').inert=false;await refreshProjects();
 }catch(e){if(token!==loadEpoch)return;loading=false;project=null;message('Could not load level: '+e.message,true);$('saveStatus').textContent='Load failed. Import a project or reload.'}
}
function button(label,fn,cls=''){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.onclick=fn;return b}
function setTool(t){if(!project||loading)return;if(t!=='stamp')stamp=null;tool=t;renderTools();draw()}
function renderTools(){
 $('duplicateCell').disabled=$('selectCellFurniture').disabled=!selectedCell||!furnitureInCell(f(),selectedCell).length;
 studio.selectedObject=selection;studio.selectedObjects=selectedMembers();studio.snap=+$('placementSnap').value;studio.objectMove=tool==='move'&&selection?.group==='decorations';studio.groundPick=studio.objectMove||tool==='decorations'||tool==='duplicate'||tool==='prefab'||tool==='stamp'||tool==='groupMove';
 $('selectTool').setAttribute('aria-pressed',String(tool==='select'));$('panTool').setAttribute('aria-pressed',String(tool==='pan'));canvas.style.touchAction=tool==='pan'?'pan-x pan-y':'none';canvas.style.cursor=tool==='pan'?'grab':'crosshair';$('terrain').replaceChildren();for(const symbol of GAME[game].tiles){const b=button(TILE[symbol][0],()=>{tile=symbol;setTool('paint')},'tool');const sw=document.createElement('span');sw.className='swatch';sw.style.background=TILE[symbol][1];sw.textContent=symbol;b.prepend(sw);b.setAttribute('aria-pressed',String(tool==='paint'&&tile===symbol));$('terrain').append(b)}
 $('objects').replaceChildren();const group=[['spawn','Player spawn'],['exit','Exit'],['enemies','Enemy'],['items','Item'],['decorations','Decoration'],['lights','Point light'],['triggers','Event trigger'],...(game==='bell'?[['props','School prop']]:[['chests','Treasure chest']])];for(const [key,label] of group){const b=button(label,()=>setTool(key),'tool');b.setAttribute('aria-pressed',String(tool===key));$('objects').append(b)}
 const types=tool==='enemies'?Object.keys(project.enemies):tool==='items'?GAME[game].items:tool==='props'?PROPS:tool==='decorations'?decorationOptions():[];$('typeLabel').hidden=!types.length;if(types.length)options($('type'),types,$('type').value);
 $('activeTool').textContent=tool==='paint'?TILE[tile][0]:tool==='patrol'?'Add patrol point':tool==='alternate'?'Add pickup location':tool==='move'?'Click / drag to move · Alt+drag height (3D)':tool==='stamp'?'Click cell to stamp all furniture':tool==='groupMove'?'Click destination to move group':tool==='duplicate'?'Click destination to duplicate':tool==='targetDoor'?'Click target door':tool==='prefab'?'Click to place prefab':tool==='select'?'Select':tool;
}
function field(parent,label,value,commit,{type='text',values,min,max,step}={}){
 const wrapper=document.createElement('label');wrapper.textContent=label;const input=document.createElement(values?'select':type==='textarea'?'textarea':'input');if(values)options(input,values,value);else{if(type!=='textarea')input.type=type;input.value=value??'';if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;if(step!==undefined)input.step=step}
 input.onchange=()=>{const v=type==='number'?Number(input.value):input.value;if(type==='number'&&(!input.value||!Number.isFinite(v))){message('Enter a valid number.',true);return}commit(v)};wrapper.append(input);parent.append(wrapper);return input;
}
// Reusable rule builder for object interactions, level events and exit gates.
function ruleFields(root,rules,mode,commit,label='Conditions'){
 const section=document.createElement('div');section.className='logic-card fields';root.append(section);
 const h=document.createElement('h4');h.textContent=label;section.append(h);
 field(section,'Match',mode||'all',v=>commit(rules,v),{values:[{value:'all',label:'All conditions'},{value:'any',label:'Any condition'}]});
 const modify=fn=>{const next=clone(rules);fn(next);commit(next,mode||'all')};
 rules.forEach((r,i)=>{
  const card=document.createElement('div');card.className='fields';section.append(card);
  field(card,'Condition '+(i+1),r.type,v=>modify(a=>a[i]=v==='elapsed'?{type:v,value:10}:v==='flag'?{type:v,key:'switch',value:true}:v==='item'?{type:v,key:'custom-key',value:1}:{type:v,key:'collected',value:1}),{values:[{value:'flag',label:'Flag is set / clear'},{value:'counter',label:'Counter reaches value'},{value:'elapsed',label:'Seconds since level start'},{value:'item',label:'Player has quest item'}]});
  if(r.type!=='elapsed')field(card,r.type==='item'?'Quest item ID (custom-…)':'Name',r.key,v=>modify(a=>a[i].key=v.trim()));
  if(r.type==='flag')field(card,'Value',String(r.value),v=>modify(a=>a[i].value=v==='true'),{values:['true','false']});
  else field(card,r.type==='elapsed'?'Seconds':'At least',r.value,v=>modify(a=>a[i].value=v),{type:'number',min:r.type==='item'?1:0,max:1000000,step:1});
  card.append(button('Remove condition',()=>modify(a=>a.splice(i,1))));
 });
 if(rules.length<8)section.append(button('+ Add condition',()=>modify(a=>a.push({type:'flag',key:'switch',value:true}))));
}
async function fitSelectedCollision(){
 if(selection?.group!=='decorations')return;
 const capturedProject=project,captured=current(),{pack,model}=captured;
 message('Measuring model geometry…');
 try{const size=await studio.measureModel(pack,model,project.campaign.assetLibrary||{});
  if(project!==capturedProject||current()!==captured||captured.pack!==pack||captured.model!==model)return;
  change(()=>{captured.solid=true;captured.collision={mode:'model',size,offset:[0,0,0]}});
 }catch(e){if(project===capturedProject&&current()===captured)message('Cannot measure model: '+e.message+'. Choose a custom box instead.',true)}
}
function selectedPanel(){
 const root=$('selected');root.replaceChildren();const obj=current(),refs=selectedMembers();
 if(refs.length>1){
  const title=document.createElement('strong');title.textContent=groupName()+' · '+refs.length+' objects';root.append(title);
  const actions=document.createElement('div');actions.className='subactions group-actions';root.append(actions);
  actions.append(button('Group / rename',makeGroup),button('Duplicate group',groupStamp),button('Move group',()=>setTool('groupMove')),button('Save group prefab',()=>saveGroupPrefab().catch(e=>message(e.message,true))),button('Ungroup',()=>change(()=>ungroup(f(),refs))));
  const pivot=groupPivot(f(),refs),fields=document.createElement('div');fields.className='fields two';root.append(fields);
  field(fields,'Group center X',+pivot.x.toFixed(4),v=>groupTransform({dx:v-pivot.x}),{type:'number',step:.05});
  field(fields,'Group center Z',+pivot.y.toFixed(4),v=>groupTransform({dy:v-pivot.y}),{type:'number',step:.05});
  field(fields,'Rotate group ° (relative)',0,v=>groupTransform({rotation:v}),{type:'number',step:5,min:-360,max:360});
  actions.append(button('Rotate −90°',()=>groupTransform({rotation:-90})),button('Rotate +90°',()=>groupTransform({rotation:90})));
  const note=document.createElement('p');note.className='help';note.textContent='Edit an individual member without breaking its group:';root.append(note);
  for(const p of refs){const o=getPlacement(f(),p);root.append(button(o.name||o.model||o.type||p.group,()=>{multi=[];selection=p;selectedCell=o.cell;tool='select';refresh()},'tool'))}
  return;
 }
 if(!obj){const p=document.createElement('p');p.className='help';p.textContent='Select a cell or object in either view.';root.append(p);return}
 const heading=document.createElement('strong');heading.textContent=placements(f()).find(p=>same(p,selection))?.name||'Object';root.append(heading);
 if(groupMembers(f(),selection).length>1)root.append(button('Select entire group',()=>{chooseMembers(groupMembers(f(),selection),obj.cell);refresh()}));
 const fields=document.createElement('div');fields.className='fields two';root.append(fields);
 const update=(key,v)=>change(()=>{if(selection.group==='exit'){if(key==='cell')f().exit=v;else if(key==='offset')f().exitOffset=v}else if(selection.group==='doors'){moveDoor(f(),selection.index,v)}else current()[key]=v});
 for(let i=0;i<2;i++)field(fields,i===0?'X':'Y',obj.cell[i],v=>{const c=[...obj.cell];c[i]=v;update('cell',c)},{type:'number',min:0,max:79,step:1});
 // Built-in interactive objects can keep their behavior while replacing their appearance.
 if(['exit','doors','items','chests','props'].includes(selection.group)){
  const kind=selection.group==='doors'?'door':selection.group==='exit'?'exit':'object',style=obj.style;
  const assign=v=>change(()=>{if(kind==='exit'){if(v)f().exitStyle=v;else delete f().exitStyle}else if(kind==='door'){f().doorStyles??={};const key=f().doors[selection.index].join(',');if(v)f().doorStyles[key]=v;else delete f().doorStyles[key]}else{if(v)current().style=v;else delete current().style}});
  const modify=(k,v)=>assign({...style,[k]:v});
  const card=document.createElement('div');card.className='fields two';root.append(card);
  const h=document.createElement('h4');h.textContent='Object appearance';root.append(h);root.append(card);
  field(card,'Appearance',style?'custom':'default',v=>assign(v==='custom'?(kind==='exit'?{label:'EXIT',prompt:'Open exit',animation:'none'}:{}):null),{values:[{value:'default',label:'Game default'},{value:'custom',label:'Custom asset / material'}]});
  if(style){
   field(card,'3D model',style.model?style.pack+':'+style.model:'',v=>{const [pack,model]=v.split(':');assign({...style,model:model||undefined,pack:pack||undefined})},{values:[{value:'',label:'Textured panel / primitive'},...decorationOptions()]});
   field(card,'Material',style.material||'',v=>modify('material',v||undefined),{values:surfaceOptions()});
   if(kind!=='door'){
    field(card,'Asset scale',style.scale??1,v=>modify('scale',Math.max(.1,Math.min(3,v))),{type:'number',min:.1,max:3,step:.05});
    field(card,'Asset rotation °',style.yaw??0,v=>modify('yaw',Math.max(-180,Math.min(180,v))),{type:'number',min:-180,max:180,step:5});
    field(card,'Asset height offset',style.lift??0,v=>modify('lift',Math.max(-.5,Math.min(2,v))),{type:'number',min:-.5,max:2,step:.05});
    for(const [i,label] of ['Visual offset X','Visual offset Z'].entries())field(card,label,style.offset?.[i]||0,v=>{const a=[...(style.offset||[0,0])];a[i]=Math.max(-1,Math.min(1,v));modify('offset',a)},{type:'number',min:-1,max:1,step:.05});
   }
   if(kind==='exit'){
    field(card,'Exit sign (blank hides)',style.label??'EXIT',v=>modify('label',v.slice(0,32)));
    if(game==='bell')field(card,'Interaction prompt',style.prompt??'Open exit',v=>modify('prompt',v.trim().slice(0,64)||'Open exit'));
    field(card,'Animation on unlock',style.animation??'none',v=>modify('animation',v),{values:[{value:'none',label:'Stationary'},{value:'swing',label:'Swing open'},{value:'slide',label:'Slide sideways'},{value:'lift',label:'Raise up'}]});
   }
   const note=document.createElement('p');note.className='help';note.textContent=kind==='door'?'The replacement leaf fits the original hinge and collision geometry. Cell door material is used unless overridden.':'Appearance only. The interaction position, gameplay role and existing collision stay unchanged. Visual offsets do not move the interaction point.';root.append(note);
  }
 }
 if(selection.group==='enemies'){field(fields,'Character model',obj.model||'',v=>change(()=>{if(v)current().model=v;else delete current().model}),{values:[{value:'',label:'Inherit enemy type'},...modelOptions()]});field(fields,'Enemy type',obj.type,v=>update('type',v),{values:Object.keys(project.enemies)});field(fields,'Angle (degrees)',Math.round((obj.angle||0)*180/Math.PI),v=>update('angle',v*Math.PI/180),{type:'number',step:1})}
 if(['enemies','items','chests'].includes(selection.group)&&!obj.style){
  const adjust=(key,value)=>{change(()=>{current().visual={scale:1,yaw:0,lift:0,...current().visual,[key]:value}});if(selection?.group==='enemies')assetPreview.setVisual(current().model||project.enemies[current().type]?.model,current().visual)};
  field(fields,'Visual scale',obj.visual?.scale??1,v=>adjust('scale',Math.max(.4,Math.min(2.5,v))),{type:'number',min:.4,max:2.5,step:.1});
  field(fields,'Model yaw °',obj.visual?.yaw??0,v=>adjust('yaw',Math.max(-180,Math.min(180,v))),{type:'number',min:-180,max:180,step:5});
  field(fields,'Height offset',obj.visual?.lift??0,v=>adjust('lift',Math.max(-.25,Math.min(.5,v))),{type:'number',min:-.25,max:.5,step:.05});
  if(selection.group==='enemies')root.append(button('Preview selected model',()=>{const id=obj.model||project.enemies[obj.type]?.model;$('previewAsset').value='model:'+id;showPreview(id,obj.visual);$('assetStage').scrollIntoView({block:'nearest'})}));
 }
 if(selection.group==='spawn')field(fields,'Angle (degrees)',Math.round((obj.angle||0)*180/Math.PI),v=>update('angle',v*Math.PI/180),{type:'number',step:1});
 if(selection.group==='items')field(fields,'Item type',obj.type,v=>update('type',v),{values:GAME[game].items});
 if(selection.group==='props'){
  field(fields,'Prop type',obj.type,v=>update('type',v),{values:PROPS});
  field(fields,'Rotation (degrees)',Math.round((obj.rotation||0)*180/Math.PI),v=>update('rotation',v*Math.PI/180),{type:'number',step:1});
  if(obj.type==='sign')field(fields,'Sign text',obj.text||'ROOM',v=>update('text',v));
 }
 if(['props','enemies','items','chests','lights'].includes(selection.group)||selection.group==='exit')for(let i=0;i<2;i++)field(fields,i?'Offset Y':'Offset X',obj.offset?.[i]||0,v=>{const a=[...(obj.offset||[0,0])];a[i]=v;update('offset',a)},{type:'number',step:.05,min:-.5,max:.49});
 if(['decorations','lights','triggers'].includes(selection.group))field(fields,'Object name',obj.name||'',v=>update('name',v.trim().slice(0,64)||undefined));
 if(selection.group==='decorations'){
  const mode=collisionMode(obj),pos=objectPosition(obj),snap=+$('placementSnap').value;
  for(const axis of ['x','y'])field(fields,axis==='x'?'World X':'World Z',+pos[axis].toFixed(4),v=>change(()=>{selectedCell=moveDecoration(f(),current(),axis==='x'?v:pos.x,axis==='y'?v:pos.y,0)}),{type:'number',step:snap>0&&snap<1?snap:.01});
  field(fields,'Collision',mode,v=>{
   if(v==='model'){fitSelectedCollision();return}
   change(()=>{const d=current(),b=decorationBox(d);d.solid=v!=='none';d.collision=v==='box'?{mode:v,size:b?[b.width,b.height,b.depth]:[d.scale??.8,d.scale??.8,d.scale??.8],offset:[...(d.collision?.offset||[0,0,0])]}:{mode:v}})
  },{values:[{value:'none',label:'None (visual only)'},{value:'model',label:'Model bounds (automatic)'},{value:'box',label:'Custom box'},{value:'cell',label:'Legacy full cell'}]});
  if(mode==='model'||mode==='box'){
   const c=obj.collision,b=decorationBox(obj);
   for(const [i,label] of ['Width','Height','Depth'].entries())field(fields,label+' (cells)',+[b.width,b.height,b.depth][i].toFixed(4),v=>change(()=>{const d=current(),old=decorationBox(d),size=[old.width,old.height,old.depth];size[i]=Math.max(.001,Math.min(6,v));d.collision={mode:'box',size,offset:[...(d.collision.offset||[0,0,0])]};d.solid=true}),{type:'number',min:.001,max:6,step:.01});
   for(const [i,label] of ['Box local X','Box vertical','Box local Z'].entries())field(fields,label,c.offset?.[i]||0,v=>change(()=>{const d=current();d.collision.offset??=[0,0,0];d.collision.offset[i]=Math.max(-3,Math.min(3,v))}),{type:'number',min:-3,max:3,step:.01});
  }
  root.append(button('Fit collision to model',fitSelectedCollision));
  const note=document.createElement('p');note.className='help';note.textContent='Cyan = collision bounds; orange = overlapping furniture. Overlap is a warning, not a publishing error. Model bounds resize with scale; editing dimensions switches to a custom box.';root.append(note);
  field(fields,'Model',obj.pack+':'+obj.model,v=>{const wasModel=mode==='model';change(()=>{const [pack,model]=v.split(':');current().pack=pack;current().model=model;if(wasModel){current().collision={mode:'none'};current().solid=false}});if(wasModel)fitSelectedCollision()},{values:decorationOptions()});
  field(fields,'Scale (cells)',obj.scale??.8,v=>update('scale',Math.max(.1,Math.min(3,v))),{type:'number',min:.1,max:3,step:.1});
  field(fields,'Rotation °',obj.rotation??0,v=>update('rotation',Math.max(-180,Math.min(180,v))),{type:'number',min:-180,max:180,step:5});
  field(fields,'Height offset',obj.lift??0,v=>update('lift',Math.max(-.25,Math.min(2,v))),{type:'number',min:-.25,max:2,step:.05});
  field(fields,'Animation component',obj.components?.animation||'none',v=>change(()=>{const d=current();d.components??={};if(v==='none')delete d.components.animation;else {d.components.animation=v;d.collision={mode:'none'};d.solid=false}}),{values:['none','spin','bob']});
  field(fields,'Interaction component',obj.components?.interaction?'enabled':'none',v=>change(()=>{const d=current();d.components??={};if(v==='none')delete d.components.interaction;else d.components.interaction={prompt:'Use object',range:1.2,once:true,actions:[{action:'message',message:'Object activated'}]}}),{values:[{value:'none',label:'None'},{value:'enabled',label:'Interactive object'}]});

 }
 if(selection.group==='lights'){
  field(fields,'Light color',obj.color||'#ffb66a',v=>update('color',v),{type:'color'});
  field(fields,'Brightness',obj.intensity??18,v=>update('intensity',Math.max(0,Math.min(100,v))),{type:'number',min:0,max:100,step:2});
  field(fields,'Range (cells)',obj.range??4,v=>update('range',Math.max(1,Math.min(12,v))),{type:'number',min:1,max:12,step:.5});
  field(fields,'Height (cells)',obj.height??.8,v=>update('height',Math.max(.1,Math.min(2,v))),{type:'number',min:.1,max:2,step:.05});
  field(fields,'Flicker (%)',Math.round((obj.flicker??0)*100),v=>update('flicker',Math.max(0,Math.min(100,v))/100),{type:'number',min:0,max:100,step:5});
 }
 if(selection.group==='enemies'){
  if(game==='depths')field(fields,'Spawn mode',obj.dormant?'trigger':'start',v=>update('dormant',v==='trigger'),{values:[{value:'start',label:'Active on level start'},{value:'trigger',label:'Dormant — event spawns enemy'}]});
  const behavior=(k,v)=>change(()=>{current().behavior={...current().behavior,[k]:v}});
  field(fields,'AI behavior',obj.behavior?.mode||'default',v=>behavior('mode',v),{values:[{value:'default',label:'Default patrol / chase'},{value:'sentry',label:'Sentry — guard position'},{value:'passive',label:'Passive — no pursuit'},{value:'alert',label:'Alert — all-direction vision'}]});
  for(const [key,label,min] of [['speedScale','Movement multiplier',.25],['visionScale','Vision multiplier',.25],['hearingScale','Hearing multiplier',0]])field(fields,label,obj.behavior?.[key]??1,v=>behavior(key,Math.max(min,Math.min(3,v))),{type:'number',min,max:3,step:.1});
  fields.append(button('Reset AI behavior',()=>change(()=>delete current().behavior)));
  const tune=(k,v)=>change(()=>{current().visual={...current().visual,[k]:v}});
  field(fields,'Animation speed',obj.visual?.animationSpeed??1,v=>tune('animationSpeed',Math.max(.25,Math.min(3,v))),{type:'number',min:.25,max:3,step:.1});
  field(fields,'Animation style',obj.visual?.animationStyle||'normal',v=>tune('animationStyle',v),{values:[{value:'normal',label:'Normal articulated'},{value:'stiff',label:'Stiff / mechanical'},{value:'still',label:'Static pose'}]});
 }
 if(selection.group==='triggers'||selection.group==='decorations'&&obj.components?.interaction){
  const isObject=selection.group==='decorations',logic=isObject?obj.components.interaction:obj,getLogic=()=>isObject?current().components.interaction:current(),setLogic=(k,v)=>change(()=>getLogic()[k]=v);
  // A visual, ordered event chain. Each card compiles to a declarative
  // action, so no arbitrary JavaScript is executed by the game.
  const event=document.createElement('div');event.className='logic-card fields';root.append(event);
  const title=document.createElement('h4');title.textContent='EVENT';event.append(title);
  if(isObject){
   field(event,'Use prompt',logic.prompt,v=>setLogic('prompt',v.slice(0,44)));
   field(event,'Interaction distance',logic.range??1.2,v=>setLogic('range',v),{type:'number',min:.3,max:3,step:.1});
   field(event,'Hide collectible after use',logic.consume?'yes':'no',v=>change(()=>{getLogic().consume=v==='yes';if(v==='yes'){getLogic().once=true;current().collision={mode:'none'};current().solid=false}}),{values:['no','yes']});
  }else{
   field(event,'When',logic.on||'enter',v=>setLogic('on',v),{values:[{value:'enter',label:'Player enters cell'},{value:'start',label:'Level starts / condition reached'},{value:'timer',label:'After delay'}]});
   if(logic.on==='timer')field(event,'Delay (seconds)',logic.delay??5,v=>setLogic('delay',v),{type:'number',min:0,max:3600,step:1});
  }
  if(!isObject)field(event,'Built-in condition',logic.condition||'',v=>setLogic('condition',v),{values:[{value:'',label:'Always'},...[...TRIGGER_CONDITIONS[game],'studioGoal'].map(k=>({value:k,label:'Requires '+k}))]});
  if((isObject&&!logic.consume)||!isObject&&(!logic.on||logic.on==='enter'))field(event,'Activation',logic.once===false?'repeat':'once',v=>setLogic('once',v==='once'),{values:[{value:'once',label:'Once per run'},{value:'repeat',label:'Repeat'}]});
  ruleFields(root,logic.conditions||[],logic.match,(conditions,match)=>change(()=>Object.assign(getLogic(),{conditions,match})));
  const actionList=eventActions(logic),kinds=[{value:'message',label:'Show message'},{value:'open-door',label:'Unlock and open door'},{value:'play-sound',label:'Play imported sound'},{value:'set-light',label:'Turn point light on/off'},{value:'complete-objective',label:'Complete custom objective'},{value:'set-flag',label:'Set named flag'},{value:'add-counter',label:'Add to named counter'},{value:'grant-item',label:'Give quest item'},{value:'spend-item',label:'Consume quest item'},{value:'heal-player',label:'Heal player'},{value:'award-score',label:'Award score'},...(game==='depths'?[{value:'spawn-enemy',label:'Activate dormant enemy'},{value:'damage-player',label:'Damage player / hazard'}]:[])];
  const defaults=kind=>({action:kind,message:kind==='message'?'You found a hidden passage.':'',...(kind==='open-door'?{target:f().doors[0]?[...f().doors[0]]:null,lockOnStart:false}:kind==='set-light'?{target:f().lights?.[0]?.cell||null,enabled:true}:kind==='spawn-enemy'?{target:f().enemies.find(e=>e.dormant)?.cell||null}:kind==='play-sound'?{asset:Object.keys(project.campaign.assetLibrary||{}).find(k=>project.campaign.assetLibrary[k].kind==='sound')||'',volume:1}:kind==='set-flag'?{key:'switch',value:true}:kind==='add-counter'?{key:'collected',amount:1}:kind==='grant-item'?{key:'custom-key',itemName:'Quest key',amount:1}:kind==='spend-item'?{key:'custom-key',amount:1}:['heal-player','damage-player','award-score'].includes(kind)?{amount:10}:{})});
  const editActions=fn=>change(()=>{const o=getLogic();const arr=o.actions?o.actions: [{action:o.action||'message',message:o.message||'',...(o.target?{target:o.target}:{}),...(o.lockOnStart?{lockOnStart:true}:{}),...(o.asset?{asset:o.asset,volume:o.volume}:{}),...(o.enabled!==undefined?{enabled:o.enabled}:{}),...(o.key!==undefined?{key:o.key}:{}),...(o.value!==undefined?{value:o.value}:{}),...(o.amount!==undefined?{amount:o.amount}:{}),...(o.itemName!==undefined?{itemName:o.itemName}:{})}];o.actions=arr;for(const k of ['action','target','message','lockOnStart','asset','volume','enabled','key','value','amount','itemName'])delete o[k];fn(arr)});
  actionList.forEach((a,i)=>{
   const arrow=document.createElement('div');arrow.className='logic-arrow';arrow.textContent='↓';root.append(arrow);
   const card=document.createElement('div');card.className='logic-card fields';root.append(card);const h=document.createElement('h4');h.textContent='ACTION '+(i+1);card.append(h);
   const updateAction=(key,val)=>editActions(arr=>arr[i][key]=val);
   field(card,'Action',a.action||'message',v=>editActions(arr=>arr[i]=defaults(v)),{values:kinds});
   if(['open-door','set-light','spawn-enemy'].includes(a.action)){
    const targets=a.action==='open-door'?f().doors:a.action==='set-light'?(f().lights||[]).map(l=>l.cell):f().enemies.filter(e=>e.dormant).map(e=>e.cell);
    field(card,'Target cell',a.target?.join(',')||'',v=>updateAction('target',v?v.split(',').map(Number):null),{values:[{value:'',label:'Choose target'},...targets.map(c=>({value:c.join(','),label:'Cell ['+c.join(', ')+']'}))]});
   }
   if(a.action==='open-door')field(card,'Door starts locked',a.lockOnStart?'yes':'no',v=>updateAction('lockOnStart',v==='yes'),{values:[{value:'no',label:'No'},{value:'yes',label:'Yes — trigger unlocks'}]});
   if(a.action==='set-light')field(card,'Light state',a.enabled===false?'off':'on',v=>updateAction('enabled',v==='on'),{values:[{value:'on',label:'On'},{value:'off',label:'Off'}]});
   if(a.action==='play-sound'){
    field(card,'Sound',a.asset||'',v=>updateAction('asset',v),{values:[{value:'',label:'Choose imported sound'},...Object.entries(project.campaign.assetLibrary||{}).filter(([,a])=>a.kind==='sound').map(([value,a])=>({value,label:a.name}))]});
    field(card,'Volume %',Math.round((a.volume??1)*100),v=>updateAction('volume',Math.max(0,Math.min(100,v))/100),{type:'number',min:0,max:100,step:5});
   }
   if(['set-flag','add-counter'].includes(a.action))field(card,'Name',a.key||'',v=>updateAction('key',v.trim()));
   if(a.action==='set-flag')field(card,'State',String(a.value),v=>updateAction('value',v==='true'),{values:['true','false']});
   if(['grant-item','spend-item'].includes(a.action))field(card,'Quest item ID (custom-…)',a.key||'',v=>updateAction('key',v.trim()));
   if(a.action==='grant-item')field(card,'Item display name',a.itemName||'',v=>updateAction('itemName',v.trim().slice(0,64)));
   if(['add-counter','heal-player','damage-player','award-score','grant-item','spend-item'].includes(a.action))field(card,'Amount',a.amount??1,v=>updateAction('amount',v),{type:'number',min:a.action==='add-counter'?-10000:1,max:a.action==='add-counter'?10000:1000,step:1});
   field(card,'Message (optional except message action)',a.message||'',v=>updateAction('message',v.slice(0,44)));
   const controls=document.createElement('div');controls.className='logic-actions';card.append(controls);
   if(i>0)controls.append(button('↑ Move up',()=>editActions(arr=>[arr[i-1],arr[i]]=[arr[i],arr[i-1]])));
   if(i<actionList.length-1)controls.append(button('↓ Move down',()=>editActions(arr=>[arr[i+1],arr[i]]=[arr[i],arr[i+1]])));
   if(actionList.length>1)controls.append(button('Remove action',()=>editActions(arr=>arr.splice(i,1)),'danger'));
  });
  if(actionList.length<12)root.append(button('+ Add action',()=>editActions(arr=>arr.push(defaults('message')))));
 }
 if(selection.group==='chests'){for(const k of ['gold','heal'])field(fields,k,obj[k],v=>update(k,v),{type:'number',min:0,step:1});field(fields,'Loot ID',obj.loot||'',v=>update('loot',v||null))}
 const actions=document.createElement('div');actions.className='subactions';root.append(actions);actions.append(button(selection.group==='decorations'?'Move freely (2D / 3D)':'Move on map',()=>setTool('move')));
 if(['decorations','lights','chests'].includes(selection.group))actions.append(button('Save prefab',()=>capturePrefab().catch(e=>message(e.message,true))));
 if(['decorations','lights','triggers','chests'].includes(selection.group))actions.append(button('Duplicate',()=>setTool('duplicate')));
 if(!['spawn','exit'].includes(selection.group))actions.append(button('Delete',()=>change(()=>{remove(f(),selection);selection=null;multi=[];stamp=null;selectedCell=null;tool='select'}),'danger'));
 const array=selection.group==='enemies'?'patrol':selection.group==='items'&&game==='bell'?'alternates':null;
 if(array){actions.append(button(array==='patrol'?'+ Patrol point':'+ Alternate location',()=>setTool(array==='patrol'?'patrol':'alternate')));const p=document.createElement('p');p.className='help';p.textContent=array==='patrol'?'Patrol loops through these points:':'One pickup location is chosen per run:';root.append(p);for(const [i,c] of (obj[array]||[]).entries()){const b=button((i+1)+'. ['+c.join(', ')+'] ×',()=>change(()=>current()[array].splice(i,1)));b.className='tool';root.append(b)}}
}
function floorFields(){
 const root=$('floorFields');root.replaceChildren();root.className='fields';const ch=$('chapterFields');ch.replaceChildren();for(const [key,label] of [['title','Chapter title'],['opening','Opening story'],['ending','Ending story']])field(ch,label,project.campaign.chapters[chapter][key],v=>change(()=>project.campaign.chapters[chapter][key]=v),{type:key==='title'?'text':'textarea'});
 for(const [k,label] of [['name','Floor name'],['story','Story'],['goal','Objective text'],['lockedMessage','Locked exit message']])field(root,label,f()[k],v=>change(()=>f()[k]=v),{type:k==='story'?'textarea':'text'});
 if(game==='depths')field(root,'Environment',f().environment||'interior',v=>change(()=>f().environment=v),{values:[{value:'interior',label:'Indoor dungeon'},{value:'outdoor',label:'Open-air terrain'}]});
 field(root,'Custom objective required',f().requireStudioGoal?'yes':'no',v=>change(()=>f().requireStudioGoal=v==='yes'),{values:[{value:'no',label:'No'},{value:'yes',label:'Yes — event completes objective'}]});
 ruleFields(root,f().objectiveConditions||[],f().objectiveMatch,(conditions,match)=>change(()=>Object.assign(f(),{objectiveConditions:conditions,objectiveMatch:match})),'Additional exit requirements');
 if(game==='depths')field(root,'Exit destination',String(f().exitTarget??'next'),v=>change(()=>{if(v==='next')delete f().exitTarget;else f().exitTarget=v==='finish'?v:Number(v)}),{values:[{value:'next',label:'Next floor / finish'},{value:'finish',label:'Finish chapter'},...project.campaign.chapters[chapter].floors.flatMap((floor,i)=>i>floorIndex?[{value:String(i),label:'Floor '+(i+1)+' · '+floor.name}]:[])]});
 const player=f().playerSettings||{},defaults=game==='bell'?{walkSpeed:1.28,crouchSpeed:.7,sprintSpeed:2.2,interactionRange:.93,batteryDrain:.4}:{walkSpeed:project.gameSettings?.walkSpeed??2.45,crouchSpeed:project.gameSettings?.crouchSpeed??1.04,interactionRange:1.5};
 const playerPanel=document.createElement('div');playerPanel.className='logic-card fields';root.append(playerPanel);
 const playerTitle=document.createElement('h4');playerTitle.textContent='PLAYER CONTROLLER';playerPanel.append(playerTitle);
 for(const [k,value] of Object.entries(defaults))field(playerPanel,k.replace(/([A-Z])/g,' $1'),player[k]??value,v=>change(()=>{f().playerSettings={...player,[k]:v}}),{type:'number',min:k==='batteryDrain'?0:k==='interactionRange'?.3:k==='crouchSpeed'?.1:.2,max:k==='batteryDrain'?10:k==='interactionRange'?3:k==='crouchSpeed'?4:k==='sprintSpeed'?8:6,step:.05});
 playerPanel.append(button('Reset controller defaults',()=>change(()=>delete f().playerSettings)));
 const scene=f().sceneSettings||{},setScene=(key,val)=>change(()=>{f().sceneSettings={...scene,[key]:val}}),outdoor=f().environment==='outdoor';
 const sceneDefaults=game==='bell'?{background:'#080d11',fogColor:'#090e12',ambientColor:'#7999ac',ambientIntensity:.46}:{background:outdoor?'#314957':'#050508',fogColor:outdoor?'#314957':'#050508',ambientColor:'#9da7b6',ambientIntensity:outdoor?.75:.12};
 for(const [k,label] of [['background','Background color'],['fogColor','Fog color'],['ambientColor','Ambient light color']])field(root,label,scene[k]??sceneDefaults[k],v=>setScene(k,v),{type:'color'});
 field(root,'Ambient light intensity',scene.ambientIntensity??sceneDefaults.ambientIntensity,v=>setScene('ambientIntensity',Math.max(0,Math.min(3,v))),{type:'number',min:0,max:3,step:.05});
 if(game==='depths')field(root,'Automatic wall torches',scene.autoTorches===false?'off':'on',v=>setScene('autoTorches',v==='on'),{values:[{value:'on',label:'Enabled (game default)'},{value:'off',label:'Disabled — design your own lighting'}]});
 root.append(button('Reset scene appearance',()=>change(()=>delete f().sceneSettings)));
 field(root,'Theme',f().theme,v=>change(()=>f().theme=v),{values:game==='bell'?['school']:['slate','ember']});
 for(const k of GAME[game].requirements){const l=document.createElement('label');l.className='check';const cb=document.createElement('input');cb.type='checkbox';cb.checked=f().required.includes(k);cb.onchange=()=>change(()=>{f().required=cb.checked?[...f().required,k]:f().required.filter(x=>x!==k)});l.append(cb,document.createTextNode('Require '+k));root.append(l)}
}
function enemyFields(){
 const id=$('enemyType').value,root=$('enemyFields');root.replaceChildren();if(!project.enemies[id])return;
 for(const [key,value] of Object.entries(project.enemies[id])){
  const available=modelOptions().map(m=>m.value),values=key==='model'&&available.length?[...new Set([value,...available])]:key==='sprite'?['shade','sentinel','warden']:undefined;
  field(root,key.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()),value,v=>change(()=>project.enemies[id][key]=v),{type:typeof value==='number'?'number':'text',step:'any',values});
 }
}
// Searchable scene hierarchy, independent from map painting.
function renderHierarchy(){
 if(!project)return;const list=$('placements'),query=$('objectSearch').value.trim().toLowerCase(),filter=$('objectFilter').value;list.replaceChildren();
 for(const p of placements(f()).filter(p=>(!filter||p.group===filter)&&(!query||(p.name+' '+p.group+' '+p.cell.join(',')).toLowerCase().includes(query)))){
  const b=button(marker[p.group]?.[0]+' · '+p.name,e=>{chooseObject(p,e.ctrlKey||e.metaKey||$('multiSelect').checked);refresh()});
  const pos=document.createElement('span');pos.textContent=p.cell.join(', ');b.append(pos);b.setAttribute('aria-pressed',String(isSelected(p)));list.append(b)
 }
 if(!list.children.length)list.textContent='No matching objects';
}
$('objectSearch').oninput=renderHierarchy;$('objectFilter').onchange=renderHierarchy;
function refresh(){
 if(!project)return;projectHeader();const floor=f();$('deleteChapter').disabled=project.campaign.chapters.length<=1;options($('chapter'),project.campaign.chapters.map((c,i)=>({value:i,label:c.title})),chapter);options($('floor'),project.campaign.chapters[chapter].floors.map((f,i)=>({value:i,label:f.name})),floorIndex);$('addFloor').hidden=game==='bell';$('deleteFloor').hidden=game==='bell';$('deleteFloor').disabled=project.campaign.chapters[chapter].floors.length===1;$('width').value=floor.map[0].length;$('height').value=floor.map.length;$('mapTitle').textContent=floor.name;$('dimensions').textContent=floor.map[0].length+' × '+floor.map.length+' cells';
 if(selection&&!current()){selection=null;multi=[]}if(selectedCell&&!floor.map[selectedCell[1]]?.[selectedCell[0]])selectedCell=null;renderTools();selectedPanel();renderHierarchy();
 floorFields();assetPanel();options($('enemyType'),Object.keys(project.enemies),$('enemyType').value);enemyFields();$('jsonPreview').textContent=JSON.stringify(project.campaign,(k,v)=>typeof v==='string'&&v.startsWith('data:')?'[embedded file — included in export]':v,2);$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;draw();validateNow();refreshStudio();
}
const marker={spawn:['S','#d1fa64'],exit:['X','#ffcf5b'],enemies:['E','#ef7779'],items:['I','#70b9f5'],props:['P','#c7a3ed'],chests:['C','#e9ad62'],decorations:['D','#9dbcee'],lights:['L','#ffe680'],triggers:['T','#63e1cd']};
function draw(){
 if(!project)return;const floor=f(),w=floor.map[0].length,h=floor.map.length,dpr=Math.min(2,devicePixelRatio||1);canvas.style.width=(w*zoom)+'px';canvas.style.height=(h*zoom)+'px';canvas.width=Math.round(w*zoom*dpr);canvas.height=Math.round(h*zoom*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const symbol=floor.doors.some(c=>cellEq(c,[x,y]))?'D':floor.map[y][x];ctx.fillStyle=TILE[symbol]?.[1]||'#c94444';ctx.fillRect(x*zoom,y*zoom,zoom-1,zoom-1);if(symbol!=='.'&&zoom>=24){ctx.fillStyle='#14191c';ctx.font='bold '+Math.round(zoom*.46)+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(symbol,x*zoom+zoom/2,y*zoom+zoom/2)}}
 for(const e of floor.enemies){const points=[e.cell,...(e.patrol||[])];if(points.length>1){ctx.strokeStyle='#f88f8f';ctx.lineWidth=2;ctx.setLineDash([4,4]);ctx.beginPath();for(const [i,c] of [...points,points[0]].entries()){const x=(c[0]+.5)*zoom,y=(c[1]+.5)*zoom;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();ctx.setLineDash([]);for(const [i,c] of points.slice(1).entries()){ctx.fillStyle='#f88f8f';ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillText(i+1,(c[0]+.5)*zoom,(c[1]+.5)*zoom)}}}
 if($('collisionOverlay').checked){
  const numeric=floor.map.map(row=>[...row].map(t=>tiles[t]??1)),warnings=collisionWarnings(floor.decorations||[],numeric),overlap=new Set(warnings.flatMap(w=>[w.a,w.b]));
  for(const [i,d] of (floor.decorations||[]).entries()){const b=decorationBox(d,numeric);if(!b)continue;ctx.beginPath();boxCorners(b).forEach(([x,y],j)=>j?ctx.lineTo(x*zoom,y*zoom):ctx.moveTo(x*zoom,y*zoom));ctx.closePath();ctx.fillStyle=overlap.has(i)?'#ff704650':'#66d9ed35';ctx.strokeStyle=overlap.has(i)?'#ff906d':'#66d9ed';ctx.lineWidth=2;ctx.fill();ctx.stroke()}
 }
 if($('logicOverlay').checked){
  for(const e of floorEvents(floor))for(const a of eventActions(e))if(a.target){ctx.strokeStyle='#63e1cd';ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo((e.cell[0]+.5)*zoom,(e.cell[1]+.5)*zoom);ctx.lineTo((a.target[0]+.5)*zoom,(a.target[1]+.5)*zoom);ctx.stroke();ctx.setLineDash([])}
 }
 const groups=new Map();for(const p of placements(floor)){if(p.group==='doors')continue;const key=p.cell.join(',');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
 for(const p of groups.values()){const shown=p.find(v=>same(v,selection))||p[0];const [x,y]=shown.cell;const [label,color]=marker[shown.group];ctx.beginPath();ctx.arc((x+.5)*zoom,(y+.5)*zoom,zoom*.35,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.fillStyle='#11161a';ctx.font='bold '+Math.max(9,Math.round(zoom*.44))+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.length>1?label+'+':label,(x+.5)*zoom,(y+.5)*zoom)}
 for(const i of floor.items)for(const c of i.alternates||[]){ctx.strokeStyle='#70b9f5';ctx.lineWidth=2;ctx.strokeRect((c[0]+.2)*zoom,(c[1]+.2)*zoom,.6*zoom,.6*zoom)}
 for(const z of floor.soundZones||[]){ctx.strokeStyle='#75d9ed88';ctx.lineWidth=1.5;ctx.setLineDash([4,4]);ctx.beginPath();ctx.arc((z.cell[0]+.5)*zoom,(z.cell[1]+.5)*zoom,z.range*zoom,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#75d9ed';ctx.beginPath();ctx.arc((z.cell[0]+.5)*zoom,(z.cell[1]+.5)*zoom,4,0,Math.PI*2);ctx.fill()}
 if(selection?.group==='lights'&&current()){const l=current();ctx.strokeStyle=l.color+'a0';ctx.setLineDash([4,4]);ctx.beginPath();ctx.arc((l.cell[0]+.5)*zoom,(l.cell[1]+.5)*zoom,(l.range||4)*zoom,0,Math.PI*2);ctx.stroke();ctx.setLineDash([])}
 for(const p of selectedMembers()){const o=getPlacement(f(),p),pos=objectPosition(o);ctx.strokeStyle='#d1fa64';ctx.lineWidth=2;ctx.beginPath();ctx.arc(pos.x*zoom,pos.y*zoom,Math.max(4,zoom*.14),0,Math.PI*2);ctx.stroke()}
 const obj=current()||(selectedCell?{cell:selectedCell}:null);if(obj){ctx.strokeStyle='#e8ffab';ctx.lineWidth=3;ctx.strokeRect(obj.cell[0]*zoom+1,obj.cell[1]*zoom+1,zoom-3,zoom-3)}
}
function coords(e){const r=canvas.getBoundingClientRect();return [Math.floor((e.clientX-r.left)/zoom),Math.floor((e.clientY-r.top)/zoom)]}
const paintBrush=c=>brush(f(),game,c,tile,tile==='D'?0:+$('brushRadius').value,$('brushShape').value);
function clickCell(c,hit){
 if(hit?.liftDelta!==undefined&&tool==='move'&&selection?.group==='decorations'){change(()=>{const d=current();d.lift=Math.max(-.25,Math.min(2,Math.round(((d.lift||0)+hit.liftDelta)*100)/100));tool='select'});return}
 if(!project||loading||!f().map[c[1]]?.[c[0]]||tool==='pan')return;
 if(tool==='paint'){change(()=>paintBrush(c));return;}
 if(tool==='select'){selectedCell=c;const additive=hit?.additive||$('multiSelect').checked;const list=placements(f()).filter(p=>cellEq(p.cell,c)&&(!additive||groupable(f(),p)));const p=hit?.placement?placements(f()).find(p=>same(p,hit.placement)):list[(list.findIndex(p=>same(p,selection))+1)%list.length]||null;chooseObject(p,additive);refresh();return}
 if(tool==='targetDoor'){if(!f().doors.some(d=>cellEq(d,c))){message('Choose a door cell.',true);return}change(()=>{current().target=c;tool='select'});return}
 if(tool==='stamp'){change(()=>{const refs=placeGroup(project,f(),stamp,c);compileProject(project);chooseMembers(refs,c);if($('repeatPlacement').checked)tool='stamp'});return}
 if(tool==='groupMove'){const refs=selectedMembers(),pivot=groupPivot(f(),refs),pos=objectPosition(snappedPosition(hit?.x??c[0]+.5,hit?.y??c[1]+.5,+$('placementSnap').value));groupTransform({dx:pos.x-pivot.x,dy:pos.y-pivot.y});return}
 const precise=()=>{const d=current();if(selection.group==='decorations'&&hit&&Number.isFinite(hit.x)&&Number.isFinite(hit.y))selectedCell=moveDecoration(f(),d,hit.x,hit.y,+$('placementSnap').value)};
 const repeat=$('repeatPlacement').checked;
 if(tool==='prefab'){change(()=>{const p=prefabs.find(v=>v.id===$('prefabList').value);if(!p)throw Error('Choose a prefab.');if(p.group==='assembly'){chooseMembers(placeGroup(project,f(),p,c,{validate:true}),c);if(repeat)tool='prefab'}else{multi=[];selection=applyPrefab(project,f(),p,c,hit&&{...hit,snap:+$('placementSnap').value});selectedCell=c;precise();if(!repeat)tool='select'}});return}
 if(tool==='duplicate'){change(()=>{multi=[];selection=duplicateObject(f(),selection,c);selectedCell=c;precise();if(!repeat)tool='select'});return}
 if(tool==='move'||tool==='patrol'||tool==='alternate'){
  if(!current())return;change(()=>{if(!'.123RW'.includes(f().map[c[1]][c[0]]))throw Error('Choose a walkable cell.');if(tool==='move'){if(selection.group==='exit')f().exit=c;else if(selection.group==='doors'){if(f().map[c[1]][c[0]]!=='.')throw Error('Door needs floor.');moveDoor(f(),selection.index,c)}else if(selection.group==='decorations'){selectedCell=c;precise();if(!hit)current().cell=c}else current().cell=c;tool='select'}else{const k=tool==='patrol'?'patrol':'alternates';current()[k]??=[];current()[k].push(c)}});return
 }
 change(()=>{multi=[];selection=place(f(),game,tool,c,$('type').value);selectedCell=c;precise();if(!repeat||!['decorations','lights','props','chests'].includes(tool))tool='select'});
}
canvas.addEventListener('pointerdown',e=>{if(!project||loading||e.button!==0||tool==='pan')return;e.preventDefault();const c=coords(e);if(tool==='paint'){canvas.setPointerCapture(e.pointerId);stroke={id:e.pointerId,last:c,old:clone(project),changed:paintBrush(c)};draw()}else{const r=canvas.getBoundingClientRect();clickCell(c,{x:(e.clientX-r.left)/zoom,y:(e.clientY-r.top)/zoom,additive:e.ctrlKey||e.metaKey})}});
canvas.addEventListener('pointermove',e=>{if(!project)return;const c=coords(e);$('cursor').textContent='Cell ['+c.join(', ')+']';if(stroke?.id!==e.pointerId)return;const [x,y]=stroke.last,dx=c[0]-x,dy=c[1]-y,n=Math.max(Math.abs(dx),Math.abs(dy),1);for(let j=1;j<=n;j++)stroke.changed=paintBrush([Math.round(x+dx*j/n),Math.round(y+dy*j/n)])||stroke.changed;stroke.last=c;draw()});
function endStroke(e){if(stroke?.id!==e.pointerId)return;if(stroke.changed){undo.push(stroke.old);if(undo.length>(Object.keys(project.campaign.assetLibrary||{}).length?15:50))undo.shift();redo=[];refresh();save()}stroke=null}
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,endStroke);
$('selectCellFurniture').onclick=()=>cellFurniture();$('duplicateCell').onclick=()=>cellFurniture(true);$('selectTool').onclick=()=>setTool('select');$('panTool').onclick=()=>setTool('pan');$('game').onchange=()=>{save();load($('game').value)};$('chapter').onchange=()=>{chapter=+$('chapter').value;floorIndex=0;selection=null;multi=[];stamp=null;selectedCell=null;refresh();save()};$('floor').onchange=()=>{floorIndex=+$('floor').value;selection=null;multi=[];stamp=null;selectedCell=null;refresh();save()};
$('addChapter').onclick=()=>change(()=>{const title=prompt('Chapter title','New chapter');if(!title?.trim())return;const map=newGameFloor(project);project.campaign.chapters.push({id:'chapter-'+crypto.randomUUID().slice(0,8),title:title.trim().slice(0,80),opening:'Explore the chapter.',ending:'Chapter complete.',floors:[map]});chapter=project.campaign.chapters.length-1;floorIndex=0;selection=null;multi=[];stamp=null;selectedCell=null;tool='select'});
$('deleteChapter').onclick=()=>{if(project.campaign.chapters.length<=1)return;if(confirm('Delete this chapter and all its floors? You can undo this.'))change(()=>{project.campaign.chapters.splice(chapter,1);chapter=Math.max(0,chapter-1);floorIndex=0;selection=null;multi=[];stamp=null;selectedCell=null;tool='select'})};
$('addFloor').onclick=()=>change(()=>{const a=project.campaign.chapters[chapter].floors;a.push(newGameFloor(project));floorIndex=a.length-1;selection=null;multi=[];stamp=null;selectedCell=null;tool='select'});
$('deleteFloor').onclick=()=>{if(!project||game==='bell'||project.campaign.chapters[chapter].floors.length<=1)return;if(confirm('Delete this floor? You can undo this.'))change(()=>{const floors=project.campaign.chapters[chapter].floors;for(const floor of floors)if(floor.exitTarget===floorIndex)delete floor.exitTarget;else if(Number.isInteger(floor.exitTarget)&&floor.exitTarget>floorIndex)floor.exitTarget--;floors.splice(floorIndex,1);floorIndex=Math.max(0,floorIndex-1);selection=null;multi=[];stamp=null;selectedCell=null;tool='select'})};
$('newFloor').onclick=()=>{if(confirm('Replace the selected floor with a blank one? You can undo this.'))change(()=>{const a=project.campaign.chapters[chapter].floors;a[floorIndex]=newGameFloor(project);selection=null;multi=[];stamp=null;selectedCell=null;tool='select'})};
$('reset').onclick=()=>{if(confirm('Discard this browser draft and reload the published JSON?'))load(game,true)};
$('resize').onclick=()=>change(()=>resize(f(),+$('width').value,+$('height').value));$('undo').onclick=()=>restore(undo,redo);$('redo').onclick=()=>restore(redo,undo);$('zoomIn').onclick=()=>{zoom=Math.min(72,zoom+8);draw()};$('zoomOut').onclick=()=>{zoom=Math.max(12,zoom-8);draw()};$('enemyType').onchange=enemyFields;$('copyEnemy').onclick=()=>{if(!project)return;const id=$('enemyType').value,newId=prompt('New enemy ID (lowercase letters, digits, hyphens):',id+'-variant');if(!newId)return;if(!/^[a-z][a-z0-9-]*$/.test(newId)||Object.hasOwn(project.enemies,newId)){message('Choose a unique lowercase enemy ID.',true);return}change(()=>{project.enemies[newId]=clone(project.enemies[id]);project.enemies[newId].name+=' variant'});$('enemyType').value=newId;enemyFields()};$('validate').onclick=validateNow;
function saveBlob(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function download(name,data){saveBlob(name,new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}))}
async function releaseZip(snapshot){
 const copy=clone(snapshot),files=new Map(),enc=new TextEncoder();let total=0;
 for(const a of Object.values(copy.campaign.assetLibrary||{}))for(const slot of ASSET_SLOTS[a.kind]||[]){const ref=a[slot];if(!cloudRef(ref))continue;const filename=ref.split('/').pop(),path='dist/assets/studio-releases/'+filename;
  if(!files.has(path)){const r=await fetch(ref,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('Asset unavailable: '+a.name);const data=new Uint8Array(await r.arrayBuffer());total+=data.length;if(total>64*1024*1024)throw Error('Release asset ZIP exceeds 64 MiB; split the project.');files.set(path,data)}
  a[slot]='/assets/studio-releases/'+filename;
 }
 const add=(name,value)=>files.set(name,enc.encode(JSON.stringify(value,null,2)+'\n'));
 checkProject(copy);add('studio-game.json',copy);add('campaign.json',copy.campaign);add('enemies.json',copy.enemies);
 add('asset-licenses.json',Object.entries(copy.campaign.assetLibrary||{}).map(([id,asset])=>({id,name:asset.name,source:asset.source||cloudRecords.find(r=>r.id===id)?.source||'',license:asset.license||cloudRecords.find(r=>r.id===id)?.license||''})));
 files.set('README.txt',enc.encode('Private release package — not published. Review licenses and the target game campaign before copying dist/assets/studio-releases into the repository. The JSON paths point to published static assets only after that deliberate deployment. Do not overwrite an existing official campaign unless intended. Asset licenses must permit browser redistribution.\n'));
 saveBlob('studio-release.zip',makeZip([...files].map(([name,data])=>({name,data}))));
}
$('export').onclick=()=>{if(project&&!loading)download((projectId?slug(project.title):game)+'-project.json',project)};$('exportCampaign').onclick=()=>{if(project&&!loading)download('campaign.json',project.campaign)};$('exportEnemies').onclick=()=>{if(project&&!loading)download('enemies.json',project.enemies)};$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{try{if(loading)throw Error('Wait for the current game to load.');const file=$('file').files[0];if(!file)return;const data=JSON.parse(await file.text());let next;
 if(data.game&&data.campaign&&data.enemies){checkProject(data);if(confirm('Import this file as a new independent project?')){save();activateNamed({id:crypto.randomUUID(),project:{...data,title:data.title||file.name.replace(/\.json$/i,'')},chapter:0,floorIndex:0})}return}else if(!project)throw Error('Import a complete project when the published files cannot load.');else if(data.chapters){next={...clone(project),campaign:data}}else next={...clone(project),enemies:data};compileProject(next);normalizeProject(next);if(!confirm('Replace the current draft with the imported file?'))return;if(next.game!==game){save();game=next.game;$('game').value=game;undo=[];redo=[]}else if(project)beginEdit();project=next;chapter=floorIndex=0;selection=null;multi=[];stamp=null;selectedCell=null;tool='select';document.querySelector('.workspace').inert=false;document.querySelector('.lower').inert=false;$('playtest').disabled=false;refresh();save()}catch(e){message('Import failed: '+e.message,true)}finally{$('file').value=''}};
$('playtest').onclick=async()=>{try{await openPreview(previewProject(project,chapter,floorIndex))}catch(e){message('Cannot playtest: '+e.message,true)}};
window.addEventListener('keydown',e=>{if(!project||loading||document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='g'&&selectedMembers().length>1){e.preventDefault();makeGroup();return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'&&selectedMembers().length>1){e.preventDefault();groupStamp();return}if(e.key==='Escape'){multi=[];$('multiSelect').checked=false;setTool('select');refresh();return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?restore(redo,undo):restore(undo,redo)}});
// ===== ASSET IMPORT AND INDIVIDUAL ASSIGNMENT =====
function decorationOptions(){return [...models.map(m=>({value:m.pack+':'+m.id,label:m.name||m.id})),...Object.entries(project?.campaign.assetLibrary||{}).filter(([,a])=>a.kind==='character').map(([id,a])=>({value:'outdoor:'+id,label:a.name+' (imported)'}))]}
function refreshStudio(){if(!project||viewMode==='map')return;studio.sync(project,f(),(projectId||'official:'+game)+':'+chapter+':'+floorIndex,current()?.cell||selectedCell).catch(e=>{$('sceneStatus').textContent='3D design preview: '+e.message})}
function setView(mode){viewMode=mode;$('studioViews').className='studio-views '+(mode==='3d'?'scene':mode);$('mapScroll').hidden=mode==='3d';$('sceneWrap').hidden=mode==='map';for(const [id,v] of [['viewMap','map'],['view3D','3d'],['viewSplit','split']])$(id).setAttribute('aria-pressed',String(mode===v));if(mode==='map')studio.hide();else{studio.active=true;refreshStudio()}}
for(const [id,v] of [['viewMap','map'],['view3D','3d'],['viewSplit','split']])$(id).onclick=()=>setView(v);
function cameraMode(mode){studio.setMode(mode);$('orbitView').setAttribute('aria-pressed',String(mode==='orbit'));$('panView').setAttribute('aria-pressed',String(mode==='pan'));$('walkView').setAttribute('aria-pressed',String(mode==='walk'));$('walkControls').hidden=mode!=='walk';if(viewMode==='map')setView('3d')}
$('orbitView').onclick=()=>cameraMode('orbit');$('panView').onclick=()=>cameraMode('pan');$('walkView').onclick=()=>cameraMode('walk');$('resetCamera').onclick=()=>studio.resetCamera();$('lightingMode').onchange=()=>studio.setLighting($('lightingMode').checked);$('collisionOverlay').onchange=()=>{studio.collisionOverlay=$('collisionOverlay').checked;studio.signature='';draw();refreshStudio()};$('placementSnap').onchange=()=>{studio.snap=+$('placementSnap').value;selectedPanel()};$('logicOverlay').onchange=()=>{studio.logicOverlay=$('logicOverlay').checked;studio.signature='';draw();refreshStudio()};
for(const b of $('walkControls').querySelectorAll('button'))b.onclick=()=>studio.nudge(b.dataset.nudge);
function selectedModel(){const [kind,id]=$('previewAsset').value.split(':');if(kind!=='model'||!id)return null;return (models.find(m=>m.id===id)?.pack||'outdoor')+':'+id}
function pickDecoration(id){if(!id){message('Select a model, not a material, to place a decoration.',true);return false}setTool('decorations');$('type').value=id;message('Click a walkable cell to place the model.');return true}
$('placePreview').onclick=()=>pickDecoration(selectedModel());$('placePreview').ondragstart=e=>{const id=selectedModel();if(!id){e.preventDefault();return}e.dataTransfer.setData('application/x-rpf-model',id);e.dataTransfer.effectAllowed='copy'};
for(const target of [canvas,$('studioScene')]){target.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('application/x-rpf-model'))e.preventDefault()});target.addEventListener('drop',e=>{const id=e.dataTransfer.getData('application/x-rpf-model');if(!id)return;e.preventDefault();if(!pickDecoration(id))return;if(target===canvas)clickCell(coords(e));else studio.pick(e)})}
const previewSound=new LevelSound();
const assetPreview=new AssetPreview($('assetStage'),$('previewStatus'));
let shelf=[];
const imported=()=>project?.campaign.assetLibrary||{};
const labelId=id=>id.replaceAll('-',' ');
const customOptions=kind=>Object.entries(imported()).filter(([,a])=>a.kind===kind).map(([value,a])=>({value,label:a.name+' (imported)'}));
const modelOptions=()=>[...models.filter(m=>project?.gameSettings?['characters','monsters'].includes(m.pack):m.pack===(game==='bell'?'characters':'monsters')).map(m=>({value:m.id,label:m.name||labelId(m.id)})),...customOptions('character')];
const surfaceOptions=()=>[{value:'',label:'Inherit / game default'},...Object.keys(MATERIALS).map(value=>({value,label:labelId(value)})),...customOptions('material')];
const activeCell=()=>current()?.cell||selectedCell;
function settingAtCell(create=false){
 const cell=activeCell();if(!cell)return null;
 if(!create)return f().surfaces?.[cell.join(',')];
 f().surfaces??={};return f().surfaces[cell.join(',')]??={};
}
function setSurface(scope,key,value){change(()=>{const dest=scope==='floor'?(f().appearance??={}):(settingAtCell(true).materials??={});if(value)dest[key]=value;else delete dest[key]})}
function assetPanel(){
 const level=$('levelMaterials');level.replaceChildren();for(const key of SURFACES)field(level,labelId(key),f().appearance?.[key]||'',v=>setSurface('floor',key,v),{values:surfaceOptions()});
 const root=$('cellAssets');root.replaceChildren();const cell=activeCell();
 if(cell){const p=document.createElement('p');p.textContent='Cell ['+cell.join(', ')+'] · overrides floor defaults';p.className='help';root.append(p);
  const isDoor=f().doors.some(d=>cellEq(d,cell)),tile=f().map[cell[1]]?.[cell[0]],keys=isDoor?['door','floor','ceiling']:tile==='#'?['wall']:['floor','ceiling',...(game==='depths'&&'123'.includes(tile)?['wall']:[])];
  for(const key of keys)field(root,labelId(key),settingAtCell()?.materials?.[key]||'',v=>setSurface('cell',key,v),{values:surfaceOptions()});
  if(game==='depths'&&'PCRWB'.includes(tile)){
   const style=f().terrainStyles?.[cell.join(',')],assign=v=>change(()=>{f().terrainStyles??={};if(v)f().terrainStyles[cell.join(',')]=v;else delete f().terrainStyles[cell.join(',')]});
   field(root,'Terrain asset',style?'custom':'default',v=>assign(v==='custom'?{}:null),{values:[{value:'default',label:'Game default'},{value:'custom',label:'Custom model / material'}]});
   if(style){
    const modify=(k,v)=>assign({...style,[k]:v});
    field(root,'3D model',style.model?style.pack+':'+style.model:'',v=>{const [pack,model]=v.split(':');assign({...style,pack:pack||undefined,model:model||undefined})},{values:[{value:'',label:'Textured primitive'},...decorationOptions()]});
    field(root,'Material',style.material||'',v=>modify('material',v||undefined),{values:surfaceOptions()});
    field(root,'Asset scale',style.scale??1,v=>modify('scale',Math.max(.1,Math.min(3,v))),{type:'number',min:.1,max:3,step:.05});
    field(root,'Asset rotation °',style.yaw??0,v=>modify('yaw',Math.max(-180,Math.min(180,v))),{type:'number',min:-180,max:180,step:5});
    field(root,'Asset height offset',style.lift??0,v=>modify('lift',Math.max(-.5,Math.min(2,v))),{type:'number',min:-.5,max:2,step:.05});
   }
  }

 }else{root.textContent='Select a map cell to customize its material.'}
 const assets=$('assetList');assets.replaceChildren();const list=Object.entries(imported());$('assetUsage').textContent=Math.round(JSON.stringify(imported()).length/1024)+' KB / '+Math.round(MAX_EMBEDDED/1024)+' KB embedded budget · '+list.length+' imported assets';
 for(const [id,a] of list){const row=document.createElement('div');row.className='asset-row';if(a.kind==='material'){const img=document.createElement('img');img.src=a.color;img.alt='';row.append(img)}const label=document.createElement('div');label.textContent=a.name;const detail=document.createElement('small');detail.textContent=' · '+a.kind+(Object.values(a).some(cloudRef)?' · cloud':' · embedded');label.append(detail);row.append(label);if(a.kind==='sound')row.append(button('▶',()=>{previewSound.stop();previewSound.play({asset:id,volume:1,pitch:1},imported())}));row.append(button('Save to shelf',async()=>{try{await shelfSave(id,a);await refreshShelf();message('Saved '+a.name+' to the shared browser shelf.')}catch(e){message('Shelf save failed: '+e.message,true)}}));row.append(button('Remove',()=>{if(!confirm('Remove '+a.name+'? Assigned references must be changed first.'))return;change(()=>{const old=imported()[id];delete imported()[id];try{compileProject(project)}catch(e){imported()[id]=old;throw Error('Cannot remove: '+e.message)}})},'danger'));assets.append(row)}
 options($('soundEvent'),Object.entries(EVENTS[game]).map(([value,label])=>({value,label})),$('soundEvent').value);if(!cell)$('soundScope').value='level';$('soundScope').options[1].disabled=!cell;const enemy=game==='bell'&&selection?.group==='enemies';$('soundScope').options[2].disabled=!enemy;if(!enemy&&$('soundScope').value==='enemy')$('soundScope').value='level';soundFields();zonePanel();previewOptions();renderShelf();renderCloudAssets();
}
function soundFields(){
 if(!project)return;const root=$('soundFields'),scope=$('soundScope').value;const events=Object.entries(EVENTS[game]).filter(([id])=>scope!=='enemy'||['enemyStep','spotted','caught'].includes(id));options($('soundEvent'),events.map(([value,label])=>({value,label})),$('soundEvent').value);const event=$('soundEvent').value;root.replaceChildren();if(!event)return;
 const existing=(scope==='enemy'?current()?.audio:scope==='cell'?settingAtCell()?.audio:f().audio)?.[event];const config=existing||{asset:'',volume:1,pitch:1};
 const update=(key,value)=>change(()=>{const dest=scope==='enemy'?(current().audio??={}):scope==='cell'?(settingAtCell(true).audio??={}):(f().audio??={});const next={asset:'default',volume:1,pitch:1,...existing,[key]:value};if(!next.asset)delete dest[event];else dest[event]=next});
 field(root,'Sound effect',config.asset,v=>update('asset',v),{values:[{value:'',label:scope!=='level'?'Inherit level / cell sound':'Game default'},{value:'default',label:'Original game sound'},{value:'mute',label:'Mute event'},...customOptions('sound')]});
 if(imported()[config.asset]?.kind==='sound'){field(root,'Volume (0–100%)',Math.round(config.volume*100),v=>update('volume',Math.max(0,Math.min(100,v))/100),{type:'number',min:0,max:100,step:5});field(root,'Pitch / playback speed',config.pitch,v=>update('pitch',Math.max(.5,Math.min(2,v))),{type:'number',min:.5,max:2,step:.05});field(root,'Hearing radius (cells; 0 = anywhere)',config.range??0,v=>update('range',Math.max(0,Math.min(40,v))),{type:'number',min:0,max:40,step:1});field(root,'Random pitch variation (%)',Math.round((config.variation??0)*100),v=>update('variation',Math.max(0,Math.min(25,v))/100),{type:'number',min:0,max:25,step:5});field(root,'Alternate sound (random)',config.alternate||'',v=>update('alternate',v||undefined),{values:[{value:'',label:'None'},...customOptions('sound')]});root.append(button('▶ Preview sound',()=>{previewSound.stop();previewSound.play(config,imported())}))}
 else{const p=document.createElement('p');p.className='help';p.textContent='Import a sound to adjust volume and pitch, or mute this event. Game sounds use their existing settings.';root.append(p)}
}
$('soundEvent').onchange=soundFields;$('soundScope').onchange=soundFields;
let cloudReady=false,cloudRecords=[],cloudBusy=false,cloudRenderKey="";
const displayBytes=n=>n>=1e9?(n/1e9).toFixed(2)+' GB':n>=1e6?(n/1e6).toFixed(2)+' MB':Math.round(n/1024)+' KB';
async function refreshCloud(){
 try{
  const [status,records]=await Promise.all([cloudStatus(),cloudAssets()]);cloudReady=true;cloudRecords=records;
  $('cloudAssetStatus').textContent=displayBytes(status.bytes)+' used / '+displayBytes(status.limit)+' Studio target · '+records.length+' assets. Account-wide billing is shown in Cloudflare.';
  const meter=$('cloudAssetMeter');meter.hidden=false;meter.max=status.limit;meter.value=status.bytes;
 }catch(e){cloudReady=false;cloudRecords=[];$('cloudAssetStatus').textContent=e.message;$('cloudAssetMeter').hidden=true;if(e.status===503)$('assetDestination').value='local'}
 renderCloudAssets();
}
function renderCloudAssets(){
 const root=$('cloudAssetList'),query=$('cloudAssetSearch').value.toLowerCase();const key=JSON.stringify([cloudReady,cloudRecords.map(r=>r.id),Object.keys(imported()),query,!!project]);if(key===cloudRenderKey)return;cloudRenderKey=key;root.replaceChildren();
 if(!cloudReady){root.textContent='Cloud library unavailable. Connect R2 to enable reuse across computers.';return}
 const list=cloudRecords.filter(r=>[r.asset.name,r.asset.kind,r.license,r.source].join(' ').toLowerCase().includes(query));
 if(!list.length){root.textContent=query?'No matching assets.':'No cloud assets yet.';return}
 for(const {id,asset,bytes,source,license} of list){const row=document.createElement('div');row.className='asset-row';
  if(asset.kind==='material'){const img=document.createElement('img');img.src=asset.color;img.alt='';img.loading='lazy';row.append(img)}
  const label=document.createElement('div');label.textContent=asset.name;const small=document.createElement('small');small.textContent=' · '+asset.kind+' · '+displayBytes(bytes)+(license?' · '+license:' · license not recorded');small.title=source||'';label.append(small);row.append(label);
  const add=button(Object.hasOwn(imported(),id)?'In project':'Use in project',()=>{if(!project||loading)return;try{validateAssetLibrary({...imported(),[id]:asset});change(()=>{project.campaign.assetLibrary??={};project.campaign.assetLibrary[id]=clone(asset)})}catch(e){message(e.message,true)}});add.disabled=!project||Object.hasOwn(imported(),id);row.append(add);
  if(asset.kind==='sound')row.append(button('▶',()=>{previewSound.stop();previewSound.play({asset:id,volume:1,pitch:1},{[id]:asset})}));
  root.append(row)
 }
}
$('refreshCloudAssets').onclick=refreshCloud;$('cloudAssetSearch').oninput=renderCloudAssets;
async function checkModel(item){
 const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');const pack=await decodeCustomPack(await item.files.data.arrayBuffer(),T);try{const size=new T.Box3().setFromObject(pack.root).getSize(new T.Vector3());if(!Number.isFinite(size.y)||size.y<=0)throw Error('GLB has no visible geometry')}finally{pack.dispose()}
}
async function importItems(items,owner,note,meta={}){
 if(cloudBusy)throw Error('Another import is running.');
 cloudBusy=true;const destination=$('assetDestination').value,quality=$('assetQuality').value;let before=0,after=0,count=0,duplicates=0;const failures=[];
 try{
  if(destination==='cloud'&&!cloudReady)throw Error('Cloud storage unavailable. Refresh or select Project only.');
  for(const item of items){
   if(project!==owner||loading){failures.push('Project changed. Remaining files were not imported.');break}
   note.textContent='Optimizing '+(count+failures.length+1)+' / '+items.length+': '+item.name;
   try{
    const optimized=await optimizeAsset(item,quality);if(optimized.kind==='character')await checkModel(optimized);
    if(project!==owner||loading)throw Error('Project changed during import.');
    let id,asset;
    if(destination==='cloud'){
     const result=await uploadAsset(optimized,meta);({id,asset}=result.record);if(result.duplicate)duplicates++;
    }else{
     // Keep offline fallback compatible with existing project and file budgets.
     asset={kind:optimized.kind,name:optimized.name,...(meta.source?{source:meta.source.slice(0,240)}:{}),...(meta.license?{license:meta.license.slice(0,120)}:{})};for(const [slot,file] of Object.entries(optimized.files)){if(file.size>MAX_ASSET_BYTES[asset.kind])throw Error(file.name+' is still too large to embed; use cloud storage or a smaller source.');asset[slot]=await fileData(file)}
     id='custom-'+(asset.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,44)||asset.kind)+'-'+Math.random().toString(36).slice(2,8);
    }
    if(project!==owner||loading)throw Error('Project changed during upload. Cloud asset remains in your library.');
    validateAssetLibrary({...imported(),[id]:asset});
    if(!Object.hasOwn(imported(),id))change(()=>{project.campaign.assetLibrary??={};project.campaign.assetLibrary[id]=asset});
    count++;before+=optimized.before;after+=optimized.after;
   }catch(e){failures.push(item.name+': '+e.message)}
  }
  note.textContent=count+' of '+items.length+' imported · '+displayBytes(before)+' → '+displayBytes(after)+(before?' ('+Math.max(0,Math.round((1-after/before)*100))+'% smaller)':'')+(duplicates?' · '+duplicates+' reused from storage':'')+(failures.length?' · '+failures.join(' | '):'');
  message(count+' assets imported. '+(failures.length?'Review skipped items in the importer.':'Assign assets using the editor dropdowns.'),!count);
 }finally{cloudBusy=false;if(destination==='cloud')await refreshCloud()}
}
function metadataFields(root){const source=field(root,'Source URL / creator','',()=>{}),license=field(root,'License (e.g. CC0, CC-BY)','',()=>{});return ()=>({source:source.value,license:license.value})}
function importForm(kind,prefilled={}){
 if(!project||loading||cloudBusy)return;const root=$('importForm');root.hidden=false;root.replaceChildren();const owner=project;
 const initial=prefilled[kind==='material'?'color':'data'];const name=field(root,'Asset name',initial?.name.replace(/\.[^.]+$/,'')||'',()=>{}),files={};
 const addFile=(key,label,accept)=>{const wrapper=document.createElement('label');wrapper.textContent=label;const input=document.createElement('input');input.type='file';input.accept=accept;wrapper.append(input);if(prefilled[key]){const note=document.createElement('small');note.textContent='Selected: '+prefilled[key].name;wrapper.append(note)}root.append(wrapper);files[key]=input};
 if(kind==='material'){for(const [key,label] of [['color','Color / albedo (required)'],['normal','NormalGL (optional)'],['roughness','Roughness (optional)'],['metalness','Metalness (optional)']])addFile(key,label,'image/png,image/jpeg,image/webp')}
 else if(kind==='character')addFile('data','GLB model — static or rigged, Y up','.glb,model/gltf-binary');
 else addFile('data','Sound clip (WAV, MP3, OGG)','audio/wav,audio/mpeg,audio/ogg,.wav,.mp3,.ogg');
 const meta=metadataFields(root),note=document.createElement('p');note.className='help';note.textContent='Files are optimized before upload. GLB models must be self-contained; uncompressed static and rigged models are supported. Only import files you are licensed to use.';root.append(note);
 const b=button('Optimize & import',async()=>{b.disabled=true;try{const selected=Object.fromEntries(Object.entries(files).map(([key,input])=>[key,input.files[0]||prefilled[key]]).filter(([,v])=>v));
 const required=selected[kind==='material'?'color':'data'];if(!required)throw Error('Choose a file first.');
 await importItems([{kind,name:(name.value.trim()||required.name.replace(/\.[^.]+$/,'')).slice(0,100),files:selected}],owner,note,meta());
 }catch(e){note.textContent=e.message}finally{b.disabled=false}});root.append(b,button('Close',()=>{if(!cloudBusy)root.hidden=true}));
}
function reviewImport(items,ignored,owner){
 const root=$('importForm');root.hidden=false;root.replaceChildren();const title=document.createElement('h3');title.textContent='Review '+items.length+' detected assets';root.append(title);
 const info=document.createElement('p');info.className='help';info.textContent='Only selected assets will be imported. ZIP files themselves are not uploaded. NormalGL is preferred; unsupported maps and application project files are skipped.';root.append(info);
 const wrap=document.createElement('div');wrap.className='asset-import-review';root.append(wrap);
 const choices=items.map(item=>{const label=document.createElement('label');label.className='asset-import-item';const check=document.createElement('input');check.type='checkbox';check.checked=true;const text=document.createElement('span');text.textContent=item.name+' · '+item.kind+' · '+Object.keys(item.files).join(', ');label.append(check,text);wrap.append(label);return {item,check}});
 if(ignored.length){const d=document.createElement('details'),summary=document.createElement('summary');summary.textContent=ignored.length+' ignored files / maps';const p=document.createElement('p');p.className='help';p.textContent=ignored.slice(0,100).join(' · ');d.append(summary,p);root.append(d)}
 const meta=metadataFields(root),note=document.createElement('p');note.className='help';note.setAttribute('role','status');root.append(note);
 const b=button('Optimize & import selected',async()=>{b.disabled=true;try{const selected=choices.filter(c=>c.check.checked).map(c=>c.item);if(!selected.length)throw Error('Select at least one asset.');await importItems(selected,owner,note,meta())}catch(e){note.textContent=e.message}finally{b.disabled=false}});b.disabled=!items.length;root.append(b,button('Close',()=>{if(!cloudBusy)root.hidden=true}));
}
// ===== REUSABLE SHELF, PREVIEWS, DROP IMPORT AND AMBIENT ZONES =====
function previewOptions(){
 const list=[...Object.keys(MATERIALS).map(id=>({value:'material:'+id,label:labelId(id)})),...models.map(m=>({value:'model:'+m.id,label:m.name||labelId(m.id)})),...Object.entries(imported()).filter(([,a])=>a.kind!=='sound').map(([id,a])=>({value:(a.kind==='material'?'material:':'model:')+id,label:a.name+' (imported)'}))];options($('previewAsset'),list,$('previewAsset').value);$('placePreview').disabled=!selectedModel();
}
function showPreview(id,visual){const [kind,selected]=$('previewAsset').value.split(':');const target=id||selected;if(!target)return;const a=imported()[target],built=models.find(m=>m.id===target);assetPreview.show({kind:a?.kind==='material'||(!a&&kind==='material'&&!id)?'material':'model',id:target,pack:built?.pack||(game==='bell'?'characters':'monsters'),assets:imported(),visual,pose:$('previewPose').value})}
$('previewPose').onchange=()=>assetPreview.setPose($('previewPose').value);$('previewAsset').onchange=()=>{$('placePreview').disabled=!selectedModel()};$('showPreview').onclick=()=>showPreview();$('closePreview').onclick=()=>assetPreview.close();
async function refreshShelf(){try{shelf=await shelfList();if(project)renderShelf()}catch{$('sharedAssets').textContent='Browser storage unavailable.'}}
function renderShelf(){
 const root=$('sharedAssets');root.replaceChildren();if(!shelf.length){root.textContent='No saved assets yet.';return}
 for(const {id,asset} of shelf){const row=document.createElement('div');row.className='asset-row';const name=document.createElement('span');name.textContent=asset.name+' · '+asset.kind;row.append(name);
 const add=button(Object.hasOwn(imported(),id)?'In project':'Use in project',()=>{try{validateAssetLibrary({...imported(),[id]:asset});change(()=>{project.campaign.assetLibrary??={};project.campaign.assetLibrary[id]=clone(asset)})}catch(e){message(e.message,true)}});add.disabled=Object.hasOwn(imported(),id);row.append(add,button('Remove',async()=>{if(!confirm('Remove from shelf? Existing project copies are unaffected.'))return;try{await shelfRemove(id);await refreshShelf()}catch(e){message(e.message,true)}},'danger'));root.append(row)}
}
async function dropFiles(list){
 if(!project||loading||cloudBusy)return;const files=[...list],owner=project;if(!files.length)return;
 const root=$('importForm');root.hidden=false;root.textContent='Reading asset pack…';const entries=[],ignored=[];let archive=false;
 try{for(const file of files){if(/\.zip$/i.test(file.name)){archive=true;const result=await unpackZip(file);entries.push(...result.entries);ignored.push(...result.ignored);if(entries.reduce((n,e)=>n+e.file.size,0)>128*1024*1024)throw Error('Combined pack contents exceed 128 MiB. Import one smaller ZIP at a time.')}else entries.push({path:file.name,file})}
  if(project!==owner||loading)throw Error('Project changed during import.');const result=classify(entries,{archive});reviewImport(result.items,[...ignored,...result.ignored],owner);
 }catch(e){root.textContent='Import failed: '+e.message;message(e.message,true)}
}
const drop=$('assetDrop');drop.onclick=()=>$('assetFiles').click();drop.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('assetFiles').click()}};drop.ondragover=e=>{e.preventDefault();drop.classList.add('dragging')};drop.ondragleave=()=>drop.classList.remove('dragging');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('dragging');dropFiles(e.dataTransfer.files)};$('assetFiles').onchange=()=>{dropFiles($('assetFiles').files);$('assetFiles').value=''};
function zonePanel(){
 const root=$('soundZones');root.replaceChildren();const cell=activeCell(),sound=customOptions('sound');$('addZone').disabled=!cell||!sound.length||(f().soundZones?.length||0)>=24;
 for(const [i,z] of (f().soundZones||[]).entries()){const d=document.createElement('details');d.open=cellEq(z.cell,cell);const summary=document.createElement('summary');summary.textContent='Zone '+(i+1)+' · ['+z.cell.join(', ')+'] · '+z.range+' cells';d.append(summary);const fields=document.createElement('div');fields.className='fields';d.append(fields);
 const upd=(key,value)=>change(()=>f().soundZones[i][key]=value);field(fields,'Loop sound',z.asset,v=>upd('asset',v),{values:sound});field(fields,'Radius (cells)',z.range,v=>upd('range',Math.max(1,Math.min(40,v))),{type:'number',min:1,max:40,step:1});field(fields,'Volume (%)',Math.round(z.volume*100),v=>upd('volume',Math.max(0,Math.min(100,v))/100),{type:'number',min:0,max:100,step:5});field(fields,'Pitch',z.pitch,v=>upd('pitch',Math.max(.5,Math.min(2,v))),{type:'number',min:.5,max:2,step:.05});
 d.append(button('Move to selected cell',()=>{if(activeCell())upd('cell',[...activeCell()])}),button('Remove zone',()=>change(()=>f().soundZones.splice(i,1)),'danger'));root.append(d)}
}
$('addZone').onclick=()=>{if(!project||!activeCell()||!customOptions('sound').length)return;change(()=>{f().soundZones??=[];f().soundZones.push({cell:[...activeCell()],asset:customOptions('sound')[0].value,range:5,volume:.5,pitch:1})})};
refreshShelf();refreshCloud();
$('addMaterial').onclick=()=>importForm('material');$('addCharacter').onclick=()=>importForm('character');$('addSound').onclick=()=>importForm('sound');
getModelCatalog().then(c=>{models=c;if(project)refresh()}).catch(()=>{});
$('orbitView').setAttribute('aria-pressed','true');$('panView').setAttribute('aria-pressed','false');$('walkView').setAttribute('aria-pressed','false');setView(viewMode);refreshPrefabs();
async function startStudio(){
 loading=true;document.querySelector('.workspace').inert=true;document.querySelector('.lower').inert=true;document.querySelector('.topbar').inert=true;$('playtest').disabled=true;
 try{
  const params=new URLSearchParams(location.search);let records=[];
  if(params.get('official')!=='1'||params.has('project'))records=await listProjects();
  const destination=chooseStudioDestination(params,readStudioDestination(localStorage),records);
  if(destination.type==='named'){const r=records.find(record=>record.id===destination.id);if(!r)throw Error('Saved game is not available in this browser. Import a backup or choose another game.');activateNamed(r)}
  else await load(destination.game);
 }catch(e){loading=false;project=null;projectId=null;$('activeProjectName').textContent='No game open';$('workspaceContext').textContent='Choose a saved game, create a new game or open an official draft.';$('saveStatus').textContent='No game open';message(e.message,true);await refreshProjects();$('projectStatus').textContent=e.message}
}
startStudio();
