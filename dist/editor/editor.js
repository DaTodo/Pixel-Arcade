// Editor screen. Game-specific knowledge lives in the mode objects, listed here.
import {dungeonMode} from './dungeon-mode.js';
import {bellMode} from './bell-mode.js';
import {History,boxCells,lineCells,sameCell} from './format.js';
import {savePlaytest} from '../playtest.js';
import {readDraft,writeDraft,clearDraft,fetchFiles,canSaveToFolder,saveToFolder,download} from './store.js';
const modes=[dungeonMode,bellMode];
const $=id=>document.getElementById(id),canvas=$('map'),ctx=canvas.getContext('2d');
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
const states=new Map();
let mode=null,s=null,cell=32,drag=null,enemyType=null,catalog=null;

// ===== DOCUMENT =====
// s.doc holds the parsed JSON files. Each edit changes it, then commit() records one undo step.
const snapshot=()=>JSON.stringify(s.doc),level=()=>mode.level(s.doc,s.level);
const texts=()=>Object.fromEntries(mode.files.map(f=>[f.key,mode.text(s.doc,f.key)]));
const isDirty=()=>mode.files.some(f=>mode.text(s.doc,f.key)!==s.base[f.key]);
const parse=(m,files)=>Object.fromEntries(m.files.map(f=>{const v=JSON.parse(files[f.key]);if(!m.accepts(f.key,v))throw Error(f.path+' is not in the expected format');return [f.key,v]}));
function commit(){
 if(s.history.push(snapshot()))s.stored=isDirty()?writeDraft(mode.id,{base:s.base,files:texts()}):(clearDraft(mode.id),true);
 if(!s.stored)notice('This browser could not keep a backup of your draft. Save your work before closing the tab.',{error:true});
 refresh();
}
function restore(state){if(state===null)return;s.doc=JSON.parse(state);s.level=Math.min(s.level,mode.levels(s.doc).length-1);s.selected=null;s.points=false;if(isDirty())writeDraft(mode.id,{base:s.base,files:texts()});else clearDraft(mode.id);refresh()}
function notice(text,{error=false,actions=[]}={}){
 const box=$('notice');box.replaceChildren(el('span',{textContent:text}),...actions.map(([label,fn])=>el('button',{type:'button',textContent:label,onclick:()=>{box.hidden=true;fn()}})),el('button',{type:'button',textContent:'Dismiss',onclick:()=>{box.hidden=true}}));
 box.classList.toggle('error',error);box.hidden=false;
}
async function load(m){
 if(!states.has(m.id)){
  catalog??=await fetch(new URL('../assets/3d/models/catalog.json',import.meta.url)).then(r=>r.ok?r.json():[]);m.useCatalog(catalog);
  const base=await fetchFiles(m),draft=readDraft(m.id);let doc=parse(m,base),kept=false;
  if(draft)try{doc=parse(m,draft.files);kept=true}catch{}
  const st={doc,base:kept?draft.base:base,level:0,tool:'select',box:false,selected:null,points:false,stored:true};
  states.set(m.id,st);st.history=new History(JSON.stringify(doc));
  st.live=base;st.stale=kept&&m.files.some(f=>draft.base[f.key]!==base[f.key]);st.kept=kept;
 }
 mode=m;s=states.get(m.id);enemyType=null;refresh();fit();
 if(s.kept){const reload=['Load the game files instead',()=>{s.base=s.live;s.doc=parse(mode,s.live);s.level=0;s.selected=null;s.history.push(snapshot());clearDraft(mode.id);refresh();fit()}];
  notice(s.stale?'You have an unsaved draft, but the game files have changed since you started it. Saving the draft would replace those changes.':'Your unsaved draft is back.',{actions:[reload],error:s.stale});s.kept=false}
}

// ===== MAP DRAWING =====
function draw(){
 const f=level(),[w,h]=mode.size(f),dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=w*cell*dpr;canvas.height=h*cell*dpr;canvas.style.width=w*cell+'px';canvas.style.height=h*cell+'px';
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.textAlign='center';ctx.textBaseline='middle';
 const tiles=new Map(mode.tiles.map(t=>[t.id,t]));
 const text=(t,x,y,size,color)=>{ctx.fillStyle=color;ctx.font='700 '+size+'px system-ui,sans-serif';ctx.fillText(t,x,y)};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const t=tiles.get(mode.tileAt(f,x,y))||{color:'#f0f',glyph:'?'};ctx.fillStyle=t.color;ctx.fillRect(x*cell,y*cell,cell,cell);
  if(t.glyph)text(t.glyph,(x+.5)*cell,(y+.5)*cell,cell*.5,'#ffffff9c');
  ctx.strokeStyle='#ffffff12';ctx.lineWidth=1;ctx.strokeRect(x*cell+.5,y*cell+.5,cell-1,cell-1);
 }
 const mid=c=>[(c[0]+.5)*cell,(c[1]+.5)*cell],objects=mode.objects(s.doc,f);
 const points=(o,active)=>{
  if(!o.points?.length)return;ctx.strokeStyle=o.color;ctx.globalAlpha=active?1:.4;ctx.lineWidth=active?3:2;ctx.setLineDash([6,5]);ctx.beginPath();
  if(o.loop)[o.cell,...o.points,o.cell].forEach((c,i)=>{const p=mid(c);i?ctx.lineTo(...p):ctx.moveTo(...p)});else for(const c of o.points){ctx.moveTo(...mid(o.cell));ctx.lineTo(...mid(c))}
  ctx.stroke();ctx.setLineDash([]);
  o.points.forEach((c,i)=>{const p=mid(c);ctx.fillStyle=o.color;ctx.beginPath();ctx.arc(...p,cell*(active?.22:.13),0,7);ctx.fill();if(active)text(i+1,...p,cell*.28,'#14161b')});ctx.globalAlpha=1;
 };
 // The selected object's points go on top so other objects never hide them.
 const owner=s.selected?.split('/').slice(0,2).join('/');for(const o of objects)if(o.ref!==owner)points(o,false);
 for(const o of objects){
  const [x,y]=mid([o.cell[0]+(o.offset?.[0]||0)*.8,o.cell[1]+(o.offset?.[1]||0)*.8]),r=cell*(o.small?.22:.36);ctx.fillStyle=o.color;ctx.beginPath();o.enemy?ctx.arc(x,y,r,0,7):ctx.roundRect(x-r,y-r,r*2,r*2,cell*.12);ctx.fill();ctx.strokeStyle='#14161b';ctx.lineWidth=1.5;ctx.stroke();
  if(o.angle!==undefined){ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+Math.cos(o.angle)*r*.75,y+Math.sin(o.angle)*r*.75);ctx.lineTo(x+Math.cos(o.angle)*cell*.49,y+Math.sin(o.angle)*cell*.49);ctx.stroke()}
  text(o.glyph,x,y+1,r*1.1,'#14161b');
 }
 for(const o of objects)if(o.ref===owner)points(o,true);
 const outline=(c,color)=>{ctx.strokeStyle=color;ctx.lineWidth=3;ctx.strokeRect(c[0]*cell+1.5,c[1]*cell+1.5,cell-3,cell-3)};
 for(const i of s.issues)if(i.level===s.level&&i.cell)outline(i.cell,i.severity==='error'?'#ff8f8f':'#ffcf82');
 const sel=selectedCell();if(sel)outline(sel,'#d1fa64');
 if(drag?.box){const [a,b]=[drag.from,drag.to];ctx.fillStyle='#d1fa6455';ctx.fillRect(Math.min(a[0],b[0])*cell,Math.min(a[1],b[1])*cell,(Math.abs(a[0]-b[0])+1)*cell,(Math.abs(a[1]-b[1])+1)*cell)}
}
function selectedCell(){
 if(!s.selected)return null;const parts=s.selected.split('/'),o=mode.objects(s.doc,level()).find(o=>o.ref===(parts[2]==='point'?parts.slice(0,2).join('/'):s.selected));
 return o?(parts[2]==='point'?o.points[parts[3]]:o.cell):null;
}
function fit(){const [w,h]=mode.size(level()),v=$('viewport');cell=Math.max(10,Math.min(64,Math.floor(Math.min((v.clientWidth-16)/w,(v.clientHeight-16)/h))));draw()}

// ===== PANELS =====
function field(d,after=commit){
 const change=v=>{d.set(v);after()};
 if(d.type==='check')return el('label',{className:'check'},el('input',{type:'checkbox',checked:!!d.value,onchange:e=>change(e.target.checked)}),d.label);
 let input;
 if(d.type==='select'){input=el('select',{},...d.options.map(([v,t])=>el('option',{value:v,textContent:t})));input.value=String(d.value);input.onchange=()=>change(d.options.find(o=>String(o[0])===input.value)[0])}
 else if(d.type==='area'){input=el('textarea',{value:d.value});input.onchange=()=>change(input.value)}
 else{input=el('input',{type:d.type,value:d.value});if(d.type==='number'){input.step=d.step||1;if(d.min!==undefined)input.min=d.min;if(d.max!==undefined)input.max=d.max}
  input.onchange=()=>{if(d.type!=='number')return change(input.value);if(input.value===''||!input.checkValidity()){input.reportValidity();return}change(Number(input.value))}}
 return el('label',{},d.label,input);
}
const button=(textContent,onclick,props={})=>el('button',{type:'button',textContent,onclick,...props});
function setTool(t){s.tool=t;s.points=false;if(t!=='select')s.selected=null;refresh()}
function renderTools(){
 const tool=(t,kind)=>{const b=button('',()=>setTool(kind+':'+t.id),{className:'tool'});b.setAttribute('aria-pressed',s.tool===kind+':'+t.id);const sw=el('span',{className:'swatch'+(kind==='tile'?' tile':t.enemy?' round':''),textContent:t.glyph||''});sw.style.background=t.color;sw.setAttribute('aria-hidden','true');b.append(sw,t.label);return b};
 const select=button('Select and move',()=>setTool('select'),{className:'tool'});select.setAttribute('aria-pressed',s.tool==='select');
 const box=button('Fill a box',()=>{s.box=!s.box;refresh()},{className:'tool'});box.setAttribute('aria-pressed',s.box);
 const objects=mode.objectTools(s.doc);
 $('tools').replaceChildren(el('div',{className:'toolList'},select),el('h2',{textContent:'Paint'}),el('div',{className:'toolList'},box,...mode.tiles.map(t=>tool(t,'tile'))),
  el('h2',{textContent:'Enemies'}),el('div',{className:'toolList'},...objects.filter(t=>t.enemy).map(t=>tool(t,'object'))),el('h2',{textContent:'Objects'}),el('div',{className:'toolList'},...objects.filter(t=>!t.enemy).map(t=>tool(t,'object'))));
}
function section(key,title,...kids){const d=el('details',{open:!!s.open?.[key]},el('summary',{textContent:title}),...kids);d.ontoggle=()=>{(s.open??={})[key]=d.open};return d}
function renderDetails(){
 const f=level(),out=[],owner=s.selected?.split('/').slice(0,2).join('/'),isPoint=s.selected?.includes('/point/'),o=s.selected&&mode.objects(s.doc,f).find(o=>o.ref===(isPoint?owner:s.selected));
 if(o){
  out.push(el('h2',{textContent:isPoint?o.label+': '+o.pointName+' '+(Number(s.selected.split('/')[3])+1):o.label}));
  if(!isPoint)out.push(...mode.objectFields(s.doc,f,s.selected).map(d=>field(d)));
  const row=el('div',{className:'row'});
  if(o.points){const b=button(s.points?'Finish adding':'Add '+o.pointName+'s',()=>{s.points=!s.points;s.selected=owner;refresh()});b.setAttribute('aria-pressed',s.points);row.append(b);if(o.points.length&&!isPoint)row.append(button('Clear '+o.pointName+'s',()=>{mode.clearPoints(f,owner);commit()}))}
  if(mode.removable(f,s.selected))row.append(button(isPoint?'Delete point':'Delete',removeSelected));
  out.push(row);
 }
 const [w,h]=mode.size(f),size={w,h},resize=()=>{const gone=mode.resize(f,size.w,size.h);s.selected=null;commit();fit();if(gone)notice(gone+' object'+(gone===1?' was':'s were')+' outside the smaller map and got removed. Undo brings '+(gone===1?'it':'them')+' back.')};
 s.open??={level:true};
 out.push(section('level','Level settings',el('div',{className:'pair'},field({label:'Width',type:'number',value:w,min:5,max:80,set:v=>{size.w=v}},resize),field({label:'Height',type:'number',value:h,min:5,max:80,set:v=>{size.h=v}},resize)),...mode.levelFields(s.doc,f).map(d=>field(d))));
 if(mode.enemyTypes){
  const types=mode.enemyTypes(s.doc);if(!types.some(t=>t.id===enemyType))enemyType=types[0].id;
  out.push(section('enemies','Enemy types',el('p',{className:'muted',textContent:'Changes apply to every enemy of this type, on all levels.'}),field({label:'Type',type:'select',value:enemyType,options:types.map(t=>[t.id,t.name]),set:v=>{enemyType=v}},renderDetails),
   el('div',{className:'row'},button('Duplicate as new type',()=>{enemyType=mode.addEnemyType(s.doc,enemyType);commit()}),button('Delete type',()=>{const why=mode.removeEnemyType(s.doc,enemyType);if(why)notice(why,{error:true});else commit()})),...mode.enemyFields(s.doc,enemyType).map(d=>field(d))));
 }
 if(mode.projectFields)out.push(section('project','Story',...mode.projectFields(s.doc).map(d=>field(d))));
 $('details').replaceChildren(...out);
}
function refresh(){
 s.issues=mode.check(s.doc);
 $('games').replaceChildren(...modes.map(m=>{const b=button(m.title,()=>switchTo(m));b.setAttribute('aria-pressed',m===mode);return b}));
 const names=mode.levels(s.doc);$('level').replaceChildren(...names.map((n,i)=>el('option',{value:i,textContent:(i+1)+'. '+n})));$('level').value=s.level;
 for(const id of ['addLevel','copyLevel','upLevel','downLevel','deleteLevel'])$(id).hidden=!mode.newLevel;
 $('upLevel').disabled=s.level===0;$('downLevel').disabled=s.level===names.length-1;$('deleteLevel').disabled=names.length<2;
 $('undo').disabled=!s.history.past.length;$('redo').disabled=!s.history.future.length;
 const dirty=isDirty();$('save').textContent=dirty?'Save changes':'Saved';$('save').disabled=!dirty;
 canvas.classList.toggle('select',s.tool==='select');
 $('hint').textContent=s.points?s.selected?.startsWith('enemies')?'Click the map to add patrol points in order. The enemy walks the loop back to where it starts.':'Click the map to add other spots. The game picks one of them at random each run.':s.tool==='select'?'Click something to edit it, or drag it to move it.':s.tool.startsWith('tile')?(s.box?'Drag a box to fill it.':'Click or drag to paint.'):'Click the map to place it.';
 $('issues').replaceChildren(...(s.issues.length?s.issues.map(i=>button((i.severity==='error'?'Fix: ':'Check: ')+(i.level===undefined?'':names[i.level]+' · ')+i.message,()=>{if(i.level!==undefined&&i.level!==s.level){s.level=i.level;s.selected=null;refresh();fit()}},{className:'issue '+i.severity})):[el('span',{className:'ok',textContent:'No problems found.'})]));
 renderTools();renderDetails();draw();
}
function removeSelected(){if(!s.selected)return;const parts=s.selected.split('/');if(!mode.remove(level(),s.selected))return;s.selected=parts[2]==='point'?parts.slice(0,2).join('/'):null;commit()}

// ===== POINTER AND KEYBOARD =====
const cellAt=e=>{const r=canvas.getBoundingClientRect(),[w,h]=mode.size(level());return [Math.max(0,Math.min(w-1,Math.floor((e.clientX-r.left)/cell))),Math.max(0,Math.min(h-1,Math.floor((e.clientY-r.top)/cell)))]};
// Everything selectable in a cell, topmost first. Clicking again steps through a shared cell.
function hits(c){
 const objects=mode.objects(s.doc,level()),owner=objects.find(o=>o.ref===s.selected?.split('/').slice(0,2).join('/'));
 const found=objects.filter(o=>sameCell(o.cell,c)).reverse().map(o=>o.ref),point=owner?.points?.findIndex(p=>sameCell(p,c))??-1;
 return point>=0?[...found,owner.ref+'/point/'+point]:found;
}
canvas.onpointerdown=e=>{
 if(e.button||drag)return;const c=cellAt(e),f=level();
 if(s.points){mode.addPoint(f,s.selected,c);commit();return}
 if(s.tool==='select'){const list=hits(c),again=list.includes(s.selected);if(!again){s.selected=list[0]||null;$('details').parentElement.scrollTop=0}drag=s.selected?{move:true,at:c,next:again&&list.length>1?list[(list.indexOf(s.selected)+1)%list.length]:null}:null;refresh()}
 else if(s.tool.startsWith('object:')){const ref=mode.add(f,s.tool.slice(7),c);if(ref)s.selected=ref;else notice('The outer wall has to stay solid.');commit();return}
 else if(s.box)drag={box:true,from:c,to:c};
 else{drag={paint:true,at:c};mode.paint(f,[c],s.tool.slice(5))}
 if(drag)canvas.setPointerCapture(e.pointerId);draw();
};
canvas.onpointermove=e=>{
 if(!drag)return;const c=cellAt(e);if(sameCell(c,drag.at||drag.to))return;
 if(drag.box)drag.to=c;else if(drag.paint){mode.paint(level(),lineCells(drag.at,c),s.tool.slice(5));drag.at=c}else{s.selected=mode.move(level(),s.selected,c);drag.at=c;drag.next=null}
 draw();
};
const finish=()=>{if(!drag)return;const d=drag;drag=null;if(d.box)mode.paint(level(),boxCells(d.from,d.to),s.tool.slice(5));if(d.next)s.selected=d.next;commit()};
canvas.onpointerup=finish;canvas.onpointercancel=finish;
canvas.onkeydown=e=>{
 const by={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],at=selectedCell();
 if(by&&at){e.preventDefault();s.selected=mode.move(level(),s.selected,[at[0]+by[0],at[1]+by[1]]);commit()}
 if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeSelected()}
};
addEventListener('keydown',e=>{
 if(!s)return;const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName),key=e.key.toLowerCase();
 if(e.key==='Escape'&&!typing)setTool('select');
 if((e.ctrlKey||e.metaKey)&&key==='s'){e.preventDefault();document.activeElement?.blur();if(!$('save').disabled)save()}
 if(!typing&&(e.ctrlKey||e.metaKey)&&(key==='z'||key==='y')){e.preventDefault();restore(key==='y'||e.shiftKey?s.history.redo():s.history.undo())}
});

// ===== TOOLBAR =====
const blocked=()=>{const bad=s.issues.find(i=>i.severity==='error');if(bad)notice('Fix this first: '+(bad.level===undefined?'':mode.levels(s.doc)[bad.level]+': ')+bad.message+'.',{error:true});return !!bad};
async function save(){
 if(blocked())return;
 // Hold on to this game's state: the folder prompt can stay open while the tab changes.
 const m=mode,st=s,now=texts(),outputs=[...m.files.map(f=>({path:f.path,text:now[f.key],base:st.base[f.key]})),...(m.generated?.(st.doc)||[])];
 const saved=()=>{st.base=now;if(m.files.every(f=>m.text(st.doc,f.key)===now[f.key]))clearDraft(m.id);else writeDraft(m.id,{base:now,files:Object.fromEntries(m.files.map(f=>[f.key,m.text(st.doc,f.key)]))});refresh()};
 if(!canSaveToFolder()){outputs.forEach(o=>download(o.path,o.text));notice('Downloaded '+outputs.map(o=>o.path.split('/').at(-1)).join(', ')+'. Put them in the dist folder of Pixel-Arcade, keeping the same subfolders.',{actions:[['They are in place',saved]]});return}
 try{
  if(await saveToFolder(m,outputs,paths=>confirm('These files in the folder are different from the ones you started from:\n\n'+paths.join('\n')+'\n\nReplace them with your version?'))){saved();notice('Saved to your folder. Commit and push the changes to publish them.')}
 }catch(e){if(e.name!=='AbortError')notice('Nothing was marked as saved: '+e.message,{error:true})}
}
$('save').onclick=save;
$('play').onclick=()=>{
 if(blocked())return;
 try{savePlaytest(mode.id,mode.playtest(s.doc,s.level))}catch{notice('This browser is blocking storage, so the level cannot be handed to the game.',{error:true});return}
 window.open(mode.playUrl,'rpf-playtest');
};
$('undo').onclick=()=>restore(s.history.undo());$('redo').onclick=()=>restore(s.history.redo());
$('open').onclick=()=>$('files').click();
$('files').onchange=async e=>{
 const picked=[...e.target.files];e.target.value='';const next={...s.doc},loaded=[];
 try{for(const file of picked){const f=mode.files.find(f=>f.path.endsWith('/'+file.name));if(!f)throw Error(file.name+' is not one of: '+mode.files.map(f=>f.path.split('/').at(-1)).join(', '));const v=JSON.parse(await file.text());if(!mode.accepts(f.key,v))throw Error(file.name+' is not in the expected format');next[f.key]=v;loaded.push(file.name)}}
 catch(err){notice('Could not open that: '+err.message,{error:true});return}
 if(!loaded.length)return;s.doc=next;s.level=0;s.selected=null;commit();fit();notice('Opened '+loaded.join(', ')+'.');
};
$('level').onchange=e=>{s.level=Number(e.target.value);s.selected=null;s.points=false;refresh();fit()};
const levelAction=fn=>()=>{const to=fn();if(typeof to==='number')s.level=to;s.selected=null;s.points=false;commit();fit()};
$('addLevel').onclick=levelAction(()=>mode.newLevel(s.doc));$('copyLevel').onclick=levelAction(()=>mode.duplicateLevel(s.doc,s.level));
$('upLevel').onclick=levelAction(()=>mode.moveLevel(s.doc,s.level,-1));$('downLevel').onclick=levelAction(()=>mode.moveLevel(s.doc,s.level,1));
$('deleteLevel').onclick=levelAction(()=>{const name=mode.levels(s.doc)[s.level];if(mode.removeLevel(s.doc,s.level))notice('Deleted '+name+'. Undo brings it back.');return Math.min(s.level,mode.levels(s.doc).length-1)});
const zoom=by=>{cell=Math.max(8,Math.min(72,Math.round(cell*by)));draw()};
$('zoomIn').onclick=()=>zoom(1.25);$('zoomOut').onclick=()=>zoom(.8);$('zoomFit').onclick=fit;
async function switchTo(m){try{await load(m)}catch(e){notice('Could not open '+m.title+': '+e.message,{error:true})}}
await switchTo(modes.find(m=>m.id===new URLSearchParams(location.search).get('game'))||modes[0]);
