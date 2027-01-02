import {GAME,TILE,PROPS,clone,floorAt,normalizeProject,blankFloor,paint,placements,getPlacement,place,remove,resize,validate,previewProject,storageKey,playtestKey,compileProject} from './editor-core.js';
import {gamePath} from '../game-pages.js';
import {getModelCatalog} from '../assets/3d/model-library.js';
const $=id=>document.getElementById(id),canvas=$('map'),ctx=canvas.getContext('2d');
let loading=false,project,game=new URLSearchParams(location.search).get('game')==='bell'?'bell':'depths',chapter=0,floorIndex=0,tool='select',tile='#',selection=null,zoom=32,undo=[],redo=[],stroke=null,models=[],loadEpoch=0;
const f=()=>floorAt(project,chapter,floorIndex),current=()=>getPlacement(f(),selection);
const same=(a,b)=>a?.group===b?.group&&a?.index===b?.index;
const cellEq=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
function options(el,values,selected){el.replaceChildren();for(const v of values){const o=document.createElement('option');o.value=typeof v==='string'?v:v.value;o.textContent=typeof v==='string'?v:v.label;el.append(o)}if([...el.options].some(o=>o.value===String(selected)))el.value=selected}
function message(s,bad=false){$('validation').textContent=s;$('validation').classList.toggle('bad',bad)}
function save(){if(!project||project.game!==game)return;try{localStorage.setItem(storageKey(game),JSON.stringify({project,chapter,floorIndex}));$('saveStatus').textContent='Draft saved locally'}catch{$('saveStatus').textContent='Local save unavailable — export your work'}}
function validateNow(){if(!project)return;const v=validate(project);message(v.message,!v.ok);return v.ok}
function beginEdit(){undo.push(clone(project));if(undo.length>50)undo.shift();redo=[]}
function change(fn){if(!project||loading)return;const old=clone(project);try{fn();undo.push(old);if(undo.length>50)undo.shift();redo=[];refresh();save()}catch(e){project=old;refresh();message(e.message,true)}}
function restore(from,to){if(!from.length)return;to.push(clone(project));project=from.pop();chapter=Math.min(chapter,project.campaign.chapters.length-1);floorIndex=Math.min(floorIndex,project.campaign.chapters[chapter].floors.length-1);selection=null;refresh();save()}
async function load(gameId,force=false){
 const token=++loadEpoch;loading=true;document.querySelector('.workspace').inert=true;document.querySelector('.lower').inert=true;game=gameId;$('game').value=game;$('saveStatus').textContent='Loading…';$('playtest').disabled=true;
 try{
  let draft;try{draft=!force&&JSON.parse(localStorage.getItem(storageKey(game))||'null')}catch{}
  if(draft?.project?.game===game){project=normalizeProject(draft.project);chapter=Math.min(draft.chapter||0,project.campaign.chapters.length-1);floorIndex=Math.min(draft.floorIndex||0,project.campaign.chapters[chapter].floors.length-1)}
  else{const get=async name=>{const r=await fetch('../'+GAME[gameId].folder+'/'+name+'.json',{cache:'no-cache'});if(!r.ok)throw Error(name+' HTTP '+r.status);return r.json()};const [campaign,enemies]=await Promise.all([get('campaign'),get('enemies')]);if(token!==loadEpoch)return;project=normalizeProject({game:gameId,campaign,enemies});compileProject(project);chapter=floorIndex=0}
  if(token!==loadEpoch)return;
  selection=null;tool='select';undo=[];redo=[];refresh();save();$('playtest').disabled=false;loading=false;document.querySelector('.workspace').inert=false;document.querySelector('.lower').inert=false;
 }catch(e){if(token!==loadEpoch)return;loading=false;project=null;message('Could not load level: '+e.message,true);$('saveStatus').textContent='Load failed. Import a project or reload.'}
}
function button(label,fn,cls=''){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.onclick=fn;return b}
function setTool(t){if(!project||loading)return;tool=t;renderTools();draw()}
function renderTools(){
 $('selectTool').setAttribute('aria-pressed',String(tool==='select'));$('panTool').setAttribute('aria-pressed',String(tool==='pan'));canvas.style.touchAction=tool==='pan'?'pan-x pan-y':'none';canvas.style.cursor=tool==='pan'?'grab':'crosshair';$('terrain').replaceChildren();for(const symbol of GAME[game].tiles){const b=button(TILE[symbol][0],()=>{tile=symbol;setTool('paint')},'tool');const sw=document.createElement('span');sw.className='swatch';sw.style.background=TILE[symbol][1];sw.textContent=symbol;b.prepend(sw);b.setAttribute('aria-pressed',String(tool==='paint'&&tile===symbol));$('terrain').append(b)}
 $('objects').replaceChildren();const group=[['spawn','Player spawn'],['exit','Exit'],['enemies','Enemy'],['items','Item'],...(game==='bell'?[['props','School prop']]:[['chests','Treasure chest']])];for(const [key,label] of group){const b=button(label,()=>setTool(key),'tool');b.setAttribute('aria-pressed',String(tool===key));$('objects').append(b)}
 const types=tool==='enemies'?Object.keys(project.enemies):tool==='items'?GAME[game].items:tool==='props'?PROPS:[];$('typeLabel').hidden=!types.length;if(types.length)options($('type'),types,$('type').value);
 $('activeTool').textContent=tool==='paint'?TILE[tile][0]:tool==='patrol'?'Add patrol point':tool==='alternate'?'Add pickup location':tool==='move'?'Move selected object':tool==='select'?'Select':tool;
}
function field(parent,label,value,commit,{type='text',values,min,max,step}={}){
 const wrapper=document.createElement('label');wrapper.textContent=label;const input=document.createElement(values?'select':type==='textarea'?'textarea':'input');if(values)options(input,values,value);else{if(type!=='textarea')input.type=type;input.value=value??'';if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;if(step!==undefined)input.step=step}
 input.onchange=()=>{const v=type==='number'?Number(input.value):input.value;if(type==='number'&&(!input.value||!Number.isFinite(v))){message('Enter a valid number.',true);return}commit(v)};wrapper.append(input);parent.append(wrapper);return input;
}
function selectedPanel(){
 const root=$('selected');root.replaceChildren();const obj=current();
 if(!obj){const p=document.createElement('p');p.className='help';p.textContent='Select an object on the map or in the list below.';root.append(p);return}
 const heading=document.createElement('strong');heading.textContent=placements(f()).find(p=>same(p,selection))?.name||'Object';root.append(heading);
 const fields=document.createElement('div');fields.className='fields two';root.append(fields);
 const update=(key,v)=>change(()=>{if(selection.group==='exit'){if(key==='cell')f().exit=v;else if(key==='offset')f().exitOffset=v}else if(selection.group==='doors'){f().doors[selection.index]=v}else current()[key]=v});
 for(let i=0;i<2;i++)field(fields,i===0?'X':'Y',obj.cell[i],v=>{const c=[...obj.cell];c[i]=v;update('cell',c)},{type:'number',min:0,max:79,step:1});
 if(selection.group==='enemies'){field(fields,'Enemy type',obj.type,v=>update('type',v),{values:Object.keys(project.enemies)});field(fields,'Angle (degrees)',Math.round((obj.angle||0)*180/Math.PI),v=>update('angle',v*Math.PI/180),{type:'number',step:1})}
 if(selection.group==='spawn')field(fields,'Angle (degrees)',Math.round((obj.angle||0)*180/Math.PI),v=>update('angle',v*Math.PI/180),{type:'number',step:1});
 if(selection.group==='items')field(fields,'Item type',obj.type,v=>update('type',v),{values:GAME[game].items});
 if(selection.group==='props'){
  field(fields,'Prop type',obj.type,v=>update('type',v),{values:PROPS});
  field(fields,'Rotation (degrees)',Math.round((obj.rotation||0)*180/Math.PI),v=>update('rotation',v*Math.PI/180),{type:'number',step:1});
  if(obj.type==='sign')field(fields,'Sign text',obj.text||'ROOM',v=>update('text',v));
 }
 if(selection.group==='props'||(selection.group==='exit'&&game==='bell'))for(let i=0;i<2;i++)field(fields,i?'Offset Y':'Offset X',obj.offset?.[i]||0,v=>{const a=[...(obj.offset||[0,0])];a[i]=v;update('offset',a)},{type:'number',step:.05,min:-.5,max:.49});
 if(selection.group==='chests'){for(const k of ['gold','heal'])field(fields,k,obj[k],v=>update(k,v),{type:'number',min:0,step:1});field(fields,'Loot ID',obj.loot||'',v=>update('loot',v||null))}
 const actions=document.createElement('div');actions.className='subactions';root.append(actions);actions.append(button('Move on map',()=>setTool('move')));
 if(!['spawn','exit'].includes(selection.group))actions.append(button('Delete',()=>change(()=>{remove(f(),selection);selection=null;tool='select'}),'danger'));
 const array=selection.group==='enemies'?'patrol':selection.group==='items'&&game==='bell'?'alternates':null;
 if(array){actions.append(button(array==='patrol'?'+ Patrol point':'+ Alternate location',()=>setTool(array==='patrol'?'patrol':'alternate')));const p=document.createElement('p');p.className='help';p.textContent=array==='patrol'?'Patrol loops through these points:':'One pickup location is chosen per run:';root.append(p);for(const [i,c] of (obj[array]||[]).entries()){const b=button((i+1)+'. ['+c.join(', ')+'] ×',()=>change(()=>current()[array].splice(i,1)));b.className='tool';root.append(b)}}
}
function floorFields(){
 const root=$('floorFields');root.replaceChildren();root.className='fields';const ch=$('chapterFields');ch.replaceChildren();for(const [key,label] of [['title','Chapter title'],['opening','Opening story'],['ending','Ending story']])field(ch,label,project.campaign.chapters[chapter][key],v=>change(()=>project.campaign.chapters[chapter][key]=v),{type:key==='title'?'text':'textarea'});
 for(const [k,label] of [['name','Floor name'],['story','Story'],['goal','Objective text'],['lockedMessage','Locked exit message']])field(root,label,f()[k],v=>change(()=>f()[k]=v),{type:k==='story'?'textarea':'text'});
 field(root,'Theme',f().theme,v=>change(()=>f().theme=v),{values:game==='bell'?['school']:['slate','ember']});
 for(const k of GAME[game].requirements){const l=document.createElement('label');l.className='check';const cb=document.createElement('input');cb.type='checkbox';cb.checked=f().required.includes(k);cb.onchange=()=>change(()=>{f().required=cb.checked?[...f().required,k]:f().required.filter(x=>x!==k)});l.append(cb,document.createTextNode('Require '+k));root.append(l)}
}
function enemyFields(){
 const id=$('enemyType').value,root=$('enemyFields');root.replaceChildren();if(!project.enemies[id])return;
 for(const [key,value] of Object.entries(project.enemies[id])){
  const pack=game==='bell'?'characters':'monsters',available=models.filter(m=>m.pack===pack).map(m=>m.id),values=key==='model'&&available.length?[...new Set([value,...available])]:key==='sprite'?['shade','sentinel','warden']:undefined;
  field(root,key.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()),value,v=>change(()=>project.enemies[id][key]=v),{type:typeof value==='number'?'number':'text',step:'any',values});
 }
}
function refresh(){
 if(!project)return;const floor=f();options($('chapter'),project.campaign.chapters.map((c,i)=>({value:i,label:c.title})),chapter);options($('floor'),project.campaign.chapters[chapter].floors.map((f,i)=>({value:i,label:f.name})),floorIndex);$('addFloor').hidden=game==='bell';$('deleteFloor').hidden=game==='bell';$('deleteFloor').disabled=project.campaign.chapters[chapter].floors.length===1;$('width').value=floor.map[0].length;$('height').value=floor.map.length;$('mapTitle').textContent=floor.name;$('dimensions').textContent=floor.map[0].length+' × '+floor.map.length+' cells';
 if(selection&&!current())selection=null;renderTools();selectedPanel();const list=$('placements');list.replaceChildren();for(const p of placements(floor)){const b=button(p.name,()=>{selection=p;tool='select';refresh()});const pos=document.createElement('span');pos.textContent=p.cell.join(', ');b.append(pos);b.setAttribute('aria-pressed',String(same(p,selection)));list.append(b)}
 floorFields();options($('enemyType'),Object.keys(project.enemies),$('enemyType').value);enemyFields();$('jsonPreview').textContent=JSON.stringify(project.campaign,null,2);$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;draw();validateNow();
}
const marker={spawn:['S','#d1fa64'],exit:['X','#ffcf5b'],enemies:['E','#ef7779'],items:['I','#70b9f5'],props:['P','#c7a3ed'],chests:['C','#e9ad62']};
function draw(){
 if(!project)return;const floor=f(),w=floor.map[0].length,h=floor.map.length,dpr=Math.min(2,devicePixelRatio||1);canvas.style.width=(w*zoom)+'px';canvas.style.height=(h*zoom)+'px';canvas.width=Math.round(w*zoom*dpr);canvas.height=Math.round(h*zoom*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const symbol=floor.doors.some(c=>cellEq(c,[x,y]))?'D':floor.map[y][x];ctx.fillStyle=TILE[symbol]?.[1]||'#c94444';ctx.fillRect(x*zoom,y*zoom,zoom-1,zoom-1);if(symbol!=='.'&&zoom>=24){ctx.fillStyle='#14191c';ctx.font='bold '+Math.round(zoom*.46)+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(symbol,x*zoom+zoom/2,y*zoom+zoom/2)}}
 for(const e of floor.enemies){const points=[e.cell,...(e.patrol||[])];if(points.length>1){ctx.strokeStyle='#f88f8f';ctx.lineWidth=2;ctx.setLineDash([4,4]);ctx.beginPath();for(const [i,c] of [...points,points[0]].entries()){const x=(c[0]+.5)*zoom,y=(c[1]+.5)*zoom;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();ctx.setLineDash([]);for(const [i,c] of points.slice(1).entries()){ctx.fillStyle='#f88f8f';ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillText(i+1,(c[0]+.5)*zoom,(c[1]+.5)*zoom)}}}
 const groups=new Map();for(const p of placements(floor)){if(p.group==='doors')continue;const key=p.cell.join(',');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
 for(const p of groups.values()){const shown=p.find(v=>same(v,selection))||p[0];const [x,y]=shown.cell;const [label,color]=marker[shown.group];ctx.beginPath();ctx.arc((x+.5)*zoom,(y+.5)*zoom,zoom*.35,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.fillStyle='#11161a';ctx.font='bold '+Math.max(9,Math.round(zoom*.44))+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.length>1?label+'+':label,(x+.5)*zoom,(y+.5)*zoom)}
 for(const i of floor.items)for(const c of i.alternates||[]){ctx.strokeStyle='#70b9f5';ctx.lineWidth=2;ctx.strokeRect((c[0]+.2)*zoom,(c[1]+.2)*zoom,.6*zoom,.6*zoom)}
 const obj=current();if(obj){ctx.strokeStyle='#e8ffab';ctx.lineWidth=3;ctx.strokeRect(obj.cell[0]*zoom+1,obj.cell[1]*zoom+1,zoom-3,zoom-3)}
}
function coords(e){const r=canvas.getBoundingClientRect();return [Math.floor((e.clientX-r.left)/zoom),Math.floor((e.clientY-r.top)/zoom)]}
function clickCell(c){
 if(!project||!f().map[c[1]]?.[c[0]])return;
 if(tool==='select'){const list=placements(f()).filter(p=>cellEq(p.cell,c));selection=list[(list.findIndex(p=>same(p,selection))+1)%list.length]||null;refresh();return}
 if(tool==='move'||tool==='patrol'||tool==='alternate'){
  if(!current())return;change(()=>{if(!'.123RW'.includes(f().map[c[1]][c[0]]))throw Error('Choose a walkable cell.');if(tool==='move'){if(selection.group==='exit')f().exit=c;else if(selection.group==='doors'){if(f().map[c[1]][c[0]]!=='.')throw Error('Door needs floor.');f().doors[selection.index]=c}else current().cell=c;tool='select'}else{const k=tool==='patrol'?'patrol':'alternates';current()[k]??=[];current()[k].push(c)}});return
 }
 change(()=>{selection=place(f(),game,tool,c,$('type').value);tool='select'});
}
canvas.addEventListener('pointerdown',e=>{if(!project||loading||e.button!==0||tool==='pan')return;e.preventDefault();const c=coords(e);if(tool==='paint'){canvas.setPointerCapture(e.pointerId);stroke={id:e.pointerId,last:c,old:clone(project),changed:paint(f(),game,c,tile)};draw()}else clickCell(c)});
canvas.addEventListener('pointermove',e=>{if(!project)return;const c=coords(e);$('cursor').textContent='Cell ['+c.join(', ')+']';if(stroke?.id!==e.pointerId)return;const [x,y]=stroke.last,dx=c[0]-x,dy=c[1]-y,n=Math.max(Math.abs(dx),Math.abs(dy),1);for(let j=1;j<=n;j++)stroke.changed=paint(f(),game,[Math.round(x+dx*j/n),Math.round(y+dy*j/n)],tile)||stroke.changed;stroke.last=c;draw()});
function endStroke(e){if(stroke?.id!==e.pointerId)return;if(stroke.changed){undo.push(stroke.old);if(undo.length>50)undo.shift();redo=[];refresh();save()}stroke=null}
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,endStroke);
$('selectTool').onclick=()=>setTool('select');$('panTool').onclick=()=>setTool('pan');$('game').onchange=()=>{save();load($('game').value)};$('chapter').onchange=()=>{chapter=+$('chapter').value;floorIndex=0;selection=null;refresh();save()};$('floor').onchange=()=>{floorIndex=+$('floor').value;selection=null;refresh();save()};
$('addFloor').onclick=()=>change(()=>{const a=project.campaign.chapters[chapter].floors;a.push(blankFloor(game));floorIndex=a.length-1;selection=null;tool='select'});
$('deleteFloor').onclick=()=>{if(!project||game==='bell'||project.campaign.chapters[chapter].floors.length<=1)return;if(confirm('Delete this floor? You can undo this.'))change(()=>{project.campaign.chapters[chapter].floors.splice(floorIndex,1);floorIndex=Math.max(0,floorIndex-1);selection=null;tool='select'})};
$('newFloor').onclick=()=>{if(confirm('Replace the selected floor with a blank one? You can undo this.'))change(()=>{const a=project.campaign.chapters[chapter].floors;a[floorIndex]=blankFloor(game);if(game==='bell'&&!project.enemies['hall-monitor'])a[floorIndex].enemies[0].type=Object.keys(project.enemies)[0];selection=null;tool='select'})};
$('reset').onclick=()=>{if(confirm('Discard this browser draft and reload the published JSON?'))load(game,true)};
$('resize').onclick=()=>change(()=>resize(f(),+$('width').value,+$('height').value));$('undo').onclick=()=>restore(undo,redo);$('redo').onclick=()=>restore(redo,undo);$('zoomIn').onclick=()=>{zoom=Math.min(72,zoom+8);draw()};$('zoomOut').onclick=()=>{zoom=Math.max(12,zoom-8);draw()};$('enemyType').onchange=enemyFields;$('copyEnemy').onclick=()=>{if(!project)return;const id=$('enemyType').value,newId=prompt('New enemy ID (lowercase letters, digits, hyphens):',id+'-variant');if(!newId)return;if(!/^[a-z][a-z0-9-]*$/.test(newId)||Object.hasOwn(project.enemies,newId)){message('Choose a unique lowercase enemy ID.',true);return}change(()=>{project.enemies[newId]=clone(project.enemies[id]);project.enemies[newId].name+=' variant'});$('enemyType').value=newId;enemyFields()};$('validate').onclick=validateNow;
function download(name,data){const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('export').onclick=()=>{if(project&&!loading)download(game+'-project.json',project)};$('exportCampaign').onclick=()=>{if(project&&!loading)download('campaign.json',project.campaign)};$('exportEnemies').onclick=()=>{if(project&&!loading)download('enemies.json',project.enemies)};$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{try{if(loading)throw Error('Wait for the current game to load.');const file=$('file').files[0];if(!file)return;const data=JSON.parse(await file.text());let next;
 if(data.game&&data.campaign&&data.enemies){if(!GAME[data.game])throw Error('Unsupported game');next=data}else if(!project)throw Error('Import a complete project when the published files cannot load.');else if(data.chapters){next={...clone(project),campaign:data}}else next={...clone(project),enemies:data};compileProject(next);normalizeProject(next);if(!confirm('Replace the current draft with the imported file?'))return;if(next.game!==game){save();game=next.game;$('game').value=game;undo=[];redo=[]}else if(project)beginEdit();project=next;chapter=floorIndex=0;selection=null;tool='select';document.querySelector('.workspace').inert=false;document.querySelector('.lower').inert=false;$('playtest').disabled=false;refresh();save()}catch(e){message('Import failed: '+e.message,true)}finally{$('file').value=''}};
$('playtest').onclick=()=>{try{const p=previewProject(project,chapter,floorIndex);save();sessionStorage.setItem(playtestKey,JSON.stringify(p));location.assign(gamePath(game)+'?playtest=1')}catch(e){message('Cannot playtest: '+e.message,true)}};
window.addEventListener('keydown',e=>{if(!project||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?restore(redo,undo):restore(undo,redo)}});
getModelCatalog().then(c=>{models=c;if(project)enemyFields()}).catch(()=>{});
load(game);
