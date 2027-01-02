import {MATERIALS,MaterialLibrary} from '../assets/3d/material-library.js';
import {monsterRig,poseMonster} from '../assets/3d/monster-animation.js';
import {monitorRig,poseMonitor} from '../assets/3d/monitor-animation.js';
import {ModelLibrary,getModelCatalog} from '../assets/3d/model-library.js';
const $=id=>document.getElementById(id),stage=$('stage'),categories={all:'All assets',dungeon:'Dungeon',school:'School',outdoor:'Outdoor',characters:'Hall monitors',monsters:'Dungeon monsters',materials:'PBR materials'};
let T,renderer,scene,camera,library,current,selected,collection,catalog=[],epoch=0,auto=true,yaw=.7,pitch=.38,distance=5,target=new Array(3).fill(0),radius=1,last=0,drag=null,pointers=new Map(),lastPinch=0;
let rig=null,poseDistance=0,poseTime=0,poseMode='IDLE',materialLibrary,materialGeo;
const materialAssets=Object.keys(MATERIALS).map(id=>({id,pack:'materials',name:id.replace(/^(school|dungeon)-/,'').replaceAll('-',' ').replace(/^./,c=>c.toUpperCase()),description:(id.startsWith('school')?'School':'Dungeon')+' · original color, normal and roughness textures'}));
const mapUrl=(id,map)=>'../assets/3d/materials/'+id+'/'+map+'.webp';
function showError(e){$('status').textContent='Preview unavailable. '+e.message+' — downloads are still available.'}
function selectCategory(key){collection=key;for(const b of $('categories').children)b.setAttribute('aria-pressed',String(b.dataset.key===key));$('collectionName').textContent=categories[key];renderList(true)}
function renderList(pick=false){
 const q=$('search').value.trim().toLowerCase();const items=catalog.filter(a=>(collection==='all'||a.pack===collection)&&[a.id,a.name,a.description,a.pack].some(v=>v.toLowerCase().includes(q)));
 $('count').textContent=items.length+' assets';$('assets').replaceChildren();
 for(const item of items){const b=document.createElement('button');b.className='asset';b.dataset.id=item.id;b.textContent=item.name;const d=document.createElement('small');d.textContent=item.description;b.append(d);if(item.pack==='materials'){const img=document.createElement('img');img.src=mapUrl(item.id,'color');img.alt='';img.loading='lazy';b.prepend(img)}b.setAttribute('aria-pressed',String(selected?.id===item.id));b.onclick=()=>select(item);$('assets').append(b)}
 if(pick&&items.length&&!items.some(a=>a.id===selected?.id))select(items[0]);
 if(!items.length){const p=document.createElement('p');p.textContent='No matching assets.';$('assets').append(p)}
}
function mapsFor(item){
 const root=$('materialMaps');root.replaceChildren();root.hidden=item.pack!=='materials';if(root.hidden)return;
 for(const [key,label] of [['color','Base color'],['normal','Normal'],['roughness','Roughness']]){const a=document.createElement('a');a.href=mapUrl(item.id,key);a.download=item.id+'-'+key+'.webp';const img=document.createElement('img');img.src=a.href;img.alt=label+' texture';const span=document.createElement('span');span.textContent=label+' ↓';a.append(img,span);root.append(a)}
}
async function select(item){
 if(!item)return;selected=item;const token=++epoch;for(const b of $('assets').children)b.setAttribute('aria-pressed',String(b.dataset.id===item.id));$('name').textContent=item.name;$('description').textContent=item.description;$('assetId').textContent=item.pack+' / '+item.id;$('copyStatus').textContent='';$('download').href=item.pack==='materials'?mapUrl(item.id,'color'):'../assets/3d/models/'+item.pack+'.glb';$('download').textContent=item.pack==='materials'?'Download color map':'Download GLB pack';mapsFor(item);
 $('poseControls').hidden=true;rig=null;if(!library)return;
 $('status').textContent='Loading '+item.name+'…';try{
  const model=item.pack==='materials'?new T.Mesh(materialGeo,materialLibrary.material(item.id)):await library.create(item.pack,item.id);
  if(token!==epoch)return;if(current)scene.remove(current);current=model;scene.add(model);
  if(item.pack==='materials')model.position.y=.9;
  rig=item.pack==='characters'?monitorRig(model):item.pack==='monsters'?monsterRig(model):null;poseTime=poseDistance=0;poseMode='IDLE';$('pose').value=poseMode;$('poseControls').hidden=!rig;$('attackPose').hidden=item.pack!=='monsters';
  const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());target=center.toArray();radius=Math.max(size.x,size.y,size.z,.15);reset();$('status').textContent='';
 }catch(e){if(token===epoch)showError(e)}
}
$('search').oninput=()=>renderList(true);
$('copyId').onclick=async()=>{if(!selected)return;try{await navigator.clipboard.writeText(selected.id);$('copyStatus').textContent='Copied '+selected.id}catch{$('copyStatus').textContent='Asset ID: '+selected.id+' (select and copy the ID above)'}};
function reset(){yaw=.7;pitch=.38;distance=radius*2.55;updateCamera()}
function updateCamera(){if(!camera)return;camera.position.set(target[0]+distance*Math.sin(yaw)*Math.cos(pitch),target[1]+distance*Math.sin(pitch),target[2]+distance*Math.cos(yaw)*Math.cos(pitch));camera.lookAt(...target)}
function zoom(factor){distance=Math.max(radius*.8,Math.min(radius*7,distance*factor));updateCamera()}
$('pose').onchange=()=>{poseMode=$('pose').value};
$('reset').onclick=reset;$('spin').onclick=()=>{auto=!auto;$('spin').setAttribute('aria-pressed',String(auto))};
stage.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,[e.clientX,e.clientY]);stage.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];auto=false;$('spin').setAttribute('aria-pressed','false');lastPinch=0});
stage.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(lastPinch)zoom(lastPinch/d);lastPinch=d;drag=[e.clientX,e.clientY];return}if(drag){yaw-=(e.clientX-drag[0])*.008;pitch=Math.max(-.35,Math.min(1.1,pitch+(e.clientY-drag[1])*.008));drag=[e.clientX,e.clientY];updateCamera()}});
function release(e){pointers.delete(e.pointerId);drag=pointers.size?[...pointers.values()][0]:null;lastPinch=0}
stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);stage.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))},{passive:false});
async function boot(){try{catalog=[...await getModelCatalog(),...materialAssets];for(const [key,label] of Object.entries(categories)){const b=document.createElement('button');b.dataset.key=key;b.textContent=label;b.onclick=()=>selectCategory(key);$('categories').append(b)}const params=new URLSearchParams(location.search),initial=params.get('collection');selectCategory(Object.hasOwn(categories,initial)?initial:'dungeon');const chosen=catalog.find(a=>a.id===params.get('asset'));if(chosen){selectCategory(chosen.pack);select(chosen)}
 T=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');renderer=new T.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;stage.prepend(renderer.domElement);scene=new T.Scene();camera=new T.PerspectiveCamera(42,1,.01,100);library=new ModelLibrary(T);materialLibrary=new MaterialLibrary(T,renderer.capabilities.getMaxAnisotropy());materialGeo=new T.SphereGeometry(.9,48,32);
 scene.add(new T.HemisphereLight(0xc8def6,0x6c5f4c,2));const key=new T.DirectionalLight(0xffe6ca,3);key.position.set(4,6,5);scene.add(key);const rim=new T.DirectionalLight(0x9acaff,1.5);rim.position.set(-3,3,-4);scene.add(rim);
 const grid=new T.GridHelper(20,40,0x46535e,0x28343d);grid.position.y=-.015;scene.add(grid);
 const resize=()=>{const {width,height}=stage.getBoundingClientRect();renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix()};new ResizeObserver(resize).observe(stage);resize();
 await select(selected);renderer.setAnimationLoop(t=>{const dt=Math.min(.05,(t-last)/1000);last=t;if(auto){yaw+=dt*.32;updateCamera()}if(rig){poseTime+=dt;const moving=poseMode==='PATROL'||poseMode==='CHASE';poseDistance+=dt*(moving?(poseMode==='CHASE'?2:1):0);const pose=selected?.pack==='monsters'?poseMonster:poseMonitor;const bob=pose(rig,{time:poseTime,distance:poseDistance,moving,state:poseMode,look:poseMode==='SEARCH'?Math.sin(poseTime*1.7)*.8:0},dt);current.position.y=bob}renderer.render(scene,camera)});
 window.addEventListener('pagehide',()=>{renderer.setAnimationLoop(null);library.dispose();materialLibrary.dispose();materialGeo.dispose();renderer.dispose()},{once:true});
 }catch(e){showError(e)}}
boot();
