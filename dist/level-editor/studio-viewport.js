import {objectVisualSpec,buildObjectVisual,exitLabel} from '../studio-object-visual.js';
import {attachStudioCollision,decorationBox,collisionWarnings,objectPosition,snappedPosition} from '../studio-collision.js';
// Live design viewport: the same map coordinates, materials, GLBs and extra
// lights as the games, with independent editor camera and visible placement markers.
import {MaterialLibrary,MATERIALS} from '../assets/3d/material-library.js';
import {ModelLibrary} from '../assets/3d/model-library.js';
import {surfaceId} from '../level-assets.js';
import {compileStudio} from '../studio-data.js';
import {buildStudioExtras,fitDecoration,modelBounds} from '../studio-extras.js';
import {tiles} from '../level-schema.js';
import {eventActions,floorEvents} from '../studio-runtime.js';
import {studioBlocked} from '../studio-runtime.js';
import {groundHeight} from '../raycast.js';
import {placements} from './editor-core.js';
const THREE='https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// Match the world-space size of a CSS pixel at the camera's orbit target.
// Move opposite the drag in camera-right and camera-up directions so the
// scene follows the pointer, without changing the orbit angle or zoom.
export function panOffset(dx,dy,yaw,pitch,distance,fov,height){
 const scale=2*distance*Math.tan(fov*Math.PI/360)/Math.max(1,height);
 return {x:scale*(-dx*Math.cos(yaw)-dy*Math.sin(yaw)*Math.sin(pitch)),
         y:scale*(dx*Math.sin(yaw)-dy*Math.cos(yaw)*Math.sin(pitch)),
         height:scale*dy*Math.cos(pitch)};
}
const cameraHint=mode=>mode==='walk'?'WASD / arrows to walk · drag to look · click to edit':mode==='pan'?'Drag to pan · scroll to zoom · switch to Orbit to edit':'Drag to orbit · Shift + drag or middle drag to pan · scroll to zoom · click to edit';
const DEFAULTS={depths:{wall:'dungeon-cut-stone',floor:'dungeon-flagstone',ceiling:'dungeon-cut-stone',door:'dungeon-aged-wood'},bell:{wall:'school-painted-wall',floor:'school-terrazzo',ceiling:'school-acoustic-ceiling',door:'school-varnished-wood'}};
export class StudioViewport{
 constructor(host,status,onCell){this.host=host;this.status=status;this.onCell=onCell;this.mode='orbit';this.keys=new Set();this.active=false;this.epoch=0;this.yaw=.65;this.pitch=.75;this.distance=18;this.walkYaw=0;this.walkPitch=0;this.signature='';this.lightMode=false;this.logicOverlay=true;this.collisionOverlay=true;this.objectMove=false;this.selected=null}
 async open(){
  this.active=true;if(this.renderer){this.resize();return true}
  if(this.opening)return this.opening;
  this.status.textContent='Loading 3D workspace…';
  this.opening=(async()=>{try{
   const T=this.T=await import(THREE);if(!this.active)return false;
   const r=this.renderer=new T.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio||1,1.6));r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.15;
   this.host.replaceChildren(r.domElement);r.domElement.tabIndex=0;r.domElement.setAttribute('aria-label','Interactive 3D level view');
   this.scene=new T.Scene();this.scene.background=new T.Color(0x131c25);
   this.camera=new T.PerspectiveCamera(58,1,.025,300);this.box=new T.BoxGeometry(1,1,1);this.markerGeo=new T.SphereGeometry(.16,12,8);
   this.selectedMesh=new T.Mesh(new T.BoxGeometry(.96,.025,.96),new T.MeshBasicMaterial({color:0xd1fa64,transparent:true,opacity:.65,depthTest:false}));this.selectedMesh.renderOrder=20;this.selectedMesh.visible=false;this.scene.add(this.selectedMesh);
   this.fill=new T.HemisphereLight(0xd3e9ff,0x7a6252,2.0);this.scene.add(this.fill);this.sun=new T.DirectionalLight(0xffe4ca,1.5);this.sun.position.set(-12,20,9);this.scene.add(this.sun);
   this.models=new ModelLibrary(T);this.ray=new T.Raycaster();this.bind(r.domElement);this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.host);this.resize();
   let last=0;const frame=now=>{this.raf=requestAnimationFrame(frame);if(!this.active||!this.root)return;const dt=Math.min(.05,(now-last)/1000||0);last=now;this.move(dt);this.extras?.update(now*.001);this.cameraAt();r.render(this.scene,this.camera)};this.raf=requestAnimationFrame(frame);
   this.status.textContent=cameraHint(this.mode);return true;
  }catch(e){this.status.textContent='3D unavailable: '+e.message;this.dispose();return false}finally{this.opening=null}})();return this.opening;
 }
 resize(){if(!this.renderer)return;const w=this.host.clientWidth,h=this.host.clientHeight;if(w<2||h<2)return;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix()}
 updateCursor(){const el=this.renderer?.domElement;if(el)el.style.cursor=this.drag?.moved||this.drag?.pan?'grabbing':this.mode==='pan'?'grab':'crosshair'}
 cancelDrag(id){if(id!==undefined&&this.drag?.id!==id)return;for(const entry of this.drag?.preview||[])entry.node.position.copy(entry.original);this.drag=null;this.updateCursor()}
 pan(dx,dy){
  if(!this.center||!this.camera||this.mode==='walk')return;
  const height=this.renderer?.domElement.getBoundingClientRect().height||this.host.clientHeight||1;
  const shift=panOffset(dx,dy,this.yaw,this.pitch,this.distance,this.camera.fov,height);
  this.center.x+=shift.x;this.center.y+=shift.y;this.center.height=(this.center.height||0)+shift.height;this.cameraAt();
 }
 bind(el){
  el.style.touchAction='none';this.updateCursor();
  // Lock the gesture to its starting mode and pointer. Do not mistake a pan
  // or orbit drag for a terrain edit; a regular left click still picks cells.
  el.addEventListener('pointerdown',e=>{
   if(this.drag||![0,1,2].includes(e.button)||(e.button===1&&this.mode==='walk'))return;
   const pan=this.mode!=='walk'&&(this.mode==='pan'||e.shiftKey||e.button===1);
   const moving=this.objectMove&&!pan&&this.mode!=='walk'&&e.button===0;
   if(pan)e.preventDefault();el.focus();el.setPointerCapture(e.pointerId);
   const preview=moving?this.extras?.group.children.filter(n=>n.userData.placement?.index===this.selectedObject?.index).map(node=>({node,original:node.position.clone()}))||[]:[];
   if(moving){const mesh=this.collisionMeshes?.get(this.selectedObject?.index);if(mesh)preview.push({node:mesh,original:mesh.position.clone()})}
   this.drag={preview,id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,button:e.button,pan,moving,vertical:moving&&e.altKey};this.updateCursor();
  });
  el.addEventListener('pointermove',e=>{
   const d=this.drag;if(!d||e.pointerId!==d.id)return;
   if(!d.moved&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<5)return;
   const dx=e.clientX-d.x,dy=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;d.moved=true;this.updateCursor();
   if(d.moving){
    this.status.textContent=d.vertical?'Release to set object height':'Release to move object';
    if(d.preview.length){
     let offset;
     if(d.vertical){const v=(d.startY-e.clientY)*2*this.distance*Math.tan(this.camera.fov*Math.PI/360)/Math.max(1,el.clientHeight||this.host.clientHeight||1),obj=this.raw.decorations[this.selectedObject.index];offset=[0,clamp((obj.lift||0)+v,-.25,2)-(obj.lift||0),0]}
     else {const hit=this.hitAt(e,true);if(hit){const obj=this.raw.decorations[this.selectedObject.index],p=objectPosition(obj),q=objectPosition(snappedPosition(hit.x,hit.y,this.snap||0));if([0,5,6,7,8,9].includes(this.map[Math.floor(q.y)]?.[Math.floor(q.x)]))offset=[q.x-p.x,groundHeight(this.map,q.x,q.y)-groundHeight(this.map,p.x,p.y),q.y-p.y]}}
     if(offset)for(const {node,original} of d.preview)node.position.set(original.x+offset[0],original.y+offset[1],original.z+offset[2]);
    }
   }
   else if(d.pan)this.pan(dx,dy);
   else if(this.mode!=='walk'){this.yaw-=dx*.009;this.pitch=clamp(this.pitch+dy*.008,.24,1.5);this.cameraAt()}
   else{this.walkYaw-=dx*.007;this.walkPitch=clamp(this.walkPitch-dy*.006,-1.1,1.1);this.cameraAt()}
  });
  el.addEventListener('pointerup',e=>{const d=this.drag;if(!d||e.pointerId!==d.id)return;this.cancelDrag(e.pointerId);if(d.moving&&d.moved&&d.vertical){this.onCell(null,{liftDelta:(d.startY-e.clientY)*2*this.distance*Math.tan(this.camera.fov*Math.PI/360)/Math.max(1,el.clientHeight||this.host.clientHeight||1)});this.status.textContent=cameraHint(this.mode);return}if(d.moving&&d.moved){this.pick(e,true);this.status.textContent=cameraHint(this.mode);return}if(!d.moved&&!d.pan&&d.button===0&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<5)this.pick(e)});
  el.addEventListener('pointercancel',e=>this.cancelDrag(e.pointerId));el.addEventListener('lostpointercapture',e=>this.cancelDrag(e.pointerId));el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('wheel',e=>{e.preventDefault();if(this.mode!=='walk'){this.distance=clamp(this.distance*Math.exp(e.deltaY*.001),2,150);this.cameraAt()}},{passive:false});
  el.addEventListener('keydown',e=>{if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){this.keys.add(e.code);e.preventDefault()}});
  el.addEventListener('keyup',e=>this.keys.delete(e.code));el.addEventListener('blur',()=>{this.keys.clear();this.cancelDrag()});
 }
 move(dt){if(this.mode!=='walk'||!this.walk||!this.map)return;const has=(a,b)=>this.keys.has(a)||this.keys.has(b);const forward=Number(has('KeyW','ArrowUp'))-Number(has('KeyS','ArrowDown')),side=Number(has('KeyD','ArrowRight'))-Number(has('KeyA','ArrowLeft'));if(!forward&&!side)return;const dx=(Math.sin(this.walkYaw)*forward+Math.cos(this.walkYaw)*side)*dt*3,dy=(-Math.cos(this.walkYaw)*forward+Math.sin(this.walkYaw)*side)*dt*3;const allowed=(x,y)=>[0,5,6,7,8,9].includes(this.map[Math.floor(y)]?.[Math.floor(x)])&&!studioBlocked(this.map,x,y,.2);if(allowed(this.walk.x+dx,this.walk.y))this.walk.x+=dx;if(allowed(this.walk.x,this.walk.y+dy))this.walk.y+=dy}
 nudge(direction){if(this.mode!=='walk')return;const key={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD'}[direction];this.keys.add(key);this.move(.15);this.keys.delete(key);this.cameraAt()}
 cameraAt(){if(!this.camera||!this.center)return;if(this.mode!=='walk'){const d=this.distance,c=Math.cos(this.pitch),h=this.center.height||0;this.camera.position.set(this.center.x+d*c*Math.sin(this.yaw),h+d*Math.sin(this.pitch),this.center.y+d*c*Math.cos(this.yaw));this.camera.lookAt(this.center.x,h,this.center.y)}else if(this.walk){const {x,y}=this.walk,g=groundHeight(this.map,x,y);this.camera.position.set(x,g+.62,y);this.camera.lookAt(x+Math.sin(this.walkYaw)*Math.cos(this.walkPitch),g+.62+Math.sin(this.walkPitch),y-Math.cos(this.walkYaw)*Math.cos(this.walkPitch))}}
 setMode(mode){this.mode=mode;this.keys.clear();this.cancelDrag();if(this.roof)this.roof.visible=mode==='walk'&&this.raw?.environment!=='outdoor';this.status.textContent=cameraHint(mode);this.cameraAt();this.renderer?.domElement.focus()}
 setLighting(value){this.lightMode=value;if(this.fill){this.fill.intensity=value?(this.raw?.sceneSettings?.ambientIntensity??.20):2;this.fill.color.set(this.raw?.sceneSettings?.ambientColor??0xd3e9ff);this.sun.intensity=value ? 0 : 1.5}}
 resetCamera(){if(!this.map)return;this.center={x:this.map[0].length/2,y:this.map.length/2,height:0};this.distance=Math.max(this.map[0].length,this.map.length)*1.22;this.yaw=.65;this.pitch=.78;const s=this.raw?.spawn;this.walk={x:(s?.cell?.[0]??1)+.5,y:(s?.cell?.[1]??1)+.5};this.walkYaw=(s?.angle||0)+Math.PI/2;this.walkPitch=0;this.cameraAt()}
 select(cell){
  this.selected=cell;if(!this.selectedMesh)return;
  this.selectedMesh.visible=!!cell;if(cell)this.selectedMesh.position.set(cell[0]+.5,groundHeight(this.map||[],cell[0]+.5,cell[1]+.5)+.035,cell[1]+.5);
  for(const m of this.groupMarkers||[])m.removeFromParent();this.groupMarkers=[];
  for(const p of this.selectedObjects||[]){const o=this.raw?.[p.group]?.[p.index];if(!o?.cell)continue;const v=objectPosition(o),m=new this.T.Mesh(this.selectedMesh.geometry,this.selectedMesh.material);m.scale.set(.25,1,.25);m.position.set(v.x,groundHeight(this.map,v.x,v.y)+.075,v.y);m.renderOrder=21;this.scene.add(m);this.groupMarkers.push(m)}
 }
 async measureModel(pack,id,assets){
  // Works even with the 2D editor open; never requires a WebGL context.
  const T=this.T||await import(THREE),library=this.models||new ModelLibrary(T);
  try{return modelBounds(T,await library.create(pack,id,assets))}finally{if(library!==this.models)library.dispose()}
 }
 hitAt(e,groundOnly=false){
  if(!this.root||!this.active)return;this.cameraAt();this.camera.updateMatrixWorld();
  const r=this.renderer.domElement.getBoundingClientRect();this.ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},this.camera);
  for(const hit of this.ray.intersectObjects(this.pickables,true)){
   let node=hit.object;const cell=hit.instanceId!==undefined?node.userData.cells?.[hit.instanceId]:null;
   if(cell){const x=Math.max(cell[0]+.01,Math.min(cell[0]+.99,hit.point.x)),y=Math.max(cell[1]+.01,Math.min(cell[1]+.99,hit.point.z));return {cell:[...cell],x,y}}
   if(groundOnly||this.groundPick)continue;
   while(node&&!node.userData.cell)node=node.parent;
   if(node?.userData.cell){return {cell:[...node.userData.cell],x:hit.point.x,y:hit.point.z,placement:node.userData.placement}}
  }
 }
 pick(e,groundOnly=false){const hit=this.hitAt(e,groundOnly);if(hit)this.onCell(hit.cell,{...hit,additive:e.ctrlKey||e.metaKey})}

 clearRoot(){this.epoch++;this.extras?.dispose();this.extras=null;if(this.root){this.root.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.userData.studioLine)o.geometry.dispose()});this.root.removeFromParent()}this.root=null;for(const m of this.markMaterials||[])m.dispose();this.markMaterials=[];for(const g of this.markGeometries||[])g.dispose();for(const t of this.markTextures||[])t.dispose();this.markGeometries=[];this.markTextures=[]}
 async sync(project,raw,identity,cell){
  if(!this.active)return;const opened=await this.open();if(!opened||!this.active)return;
  const assets=project.campaign.assetLibrary||{};const sig=JSON.stringify([identity,raw,project.enemies,Object.keys(assets)]);if(sig===this.signature&&this.assets===project.campaign.assetLibrary){this.select(cell);return}this.signature=sig;
  const T=this.T,game=project.game,changed=this.identity!==identity;this.identity=identity;this.raw=raw;this.map=raw.map.map(row=>[...row].map(t=>tiles[t]??1));attachStudioCollision(this.map,raw.decorations);this.clearRoot();const epoch=this.epoch;this.root=new T.Group();this.scene.add(this.root);this.pickables=[];
  if(this.assets!==project.campaign.assetLibrary||!this.materials){this.materials?.dispose();this.materials=new MaterialLibrary(T,4,assets);this.assets=project.campaign.assetLibrary}
  const defaults=DEFAULTS[game],batches=new Map(),roof=new T.Group();this.roof=roof;this.root.add(roof);roof.visible=this.mode==='walk'&&raw.environment!=='outdoor';this.scene.background.set(raw.sceneSettings?.background??(raw.environment==='outdoor'?0x314957:0x131c25));
  const grass=new T.MeshStandardMaterial({color:0x65794a,roughness:1});this.markMaterials.push(grass);const material=(type,x,y)=>{const assigned=surfaceId(raw,type,x,y);if(type==='floor'&&raw.environment==='outdoor'&&!assigned)return grass;const id=assigned||defaults[type];return this.materials.material(Object.hasOwn(MATERIALS,id)||assets[id]?.kind==='material'?id:defaults[type])};
  const add=(mat,x,y,z,sx,sy,sz,cell,ceiling=false,rot=0)=>{const key=mat.uuid+ceiling;if(!batches.has(key))batches.set(key,{mat,ceiling,in:[]});batches.get(key).in.push({x,y,z,sx,sy,sz,cell,rot})};
  const h=game==='bell'?1.17:1,doors=new Set((raw.doors||[]).map(c=>c.join(',')));
  for(let y=0;y<this.map.length;y++)for(let x=0;x<this.map[y].length;x++){
   const tile=this.map[y][x],cx=x+.5,cy=y+.5,c=[x,y],ground=groundHeight(this.map,cx,cy);
   if(tile===1){add(material('wall',x,y),cx,h/2,cy,1,h,1,c);continue}
   add(material('floor',x,y),cx,ground-.05,cy,1,.1,1,c);add(material('ceiling',x,y),cx,h+.04,cy,1,.08,1,c,true);
   if(ground>0)add(material('wall',x,y),cx,ground/2-.01,cy,1,ground+.02,1,c);
   if(!raw.terrainStyles?.[c.join(',')]&&(tile===3||tile===4||tile===10))add(material(tile===3?'wall':'door',x,y),cx,tile===10?.21:.48,cy,tile===3?.66:.85,tile===10?.42:.96,tile===3?.66:.85,c);
   if(doors.has(c.join(','))&&!raw.doorStyles?.[c.join(',')]){const axis=this.map[y]?.[x-1]===0&&this.map[y]?.[x+1]===0;add(material('door',x,y),cx,.42*h,cy,.8,.84*h,.10,c,false,axis?Math.PI/2:0)}
  }
  const dummy=new T.Object3D();for(const {mat,ceiling,in:entries} of batches.values()){const mesh=new T.InstancedMesh(this.box,mat,entries.length);mesh.userData.cells=entries.map(o=>o.cell);entries.forEach((o,i)=>{dummy.position.set(o.x,o.y,o.z);dummy.scale.set(o.sx,o.sy,o.sz);dummy.rotation.y=o.rot;dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});(ceiling?roof:this.root).add(mesh);if(!ceiling)this.pickables.push(mesh)}
  const styled=(p,obj,kind,anchor,yaw=0)=>{
   const spec=objectVisualSpec(game,kind,obj.type),style={...obj.style,yaw:(obj.style.yaw||0)+yaw},holder=new T.Group();this.root.add(holder);holder.userData.cell=p.cell;if(p.group!=='terrain')holder.userData.placement={group:p.group,index:p.index};this.pickables.push(holder);
   const fallback=kind==='door'||kind==='exit'?material('door',...p.cell):this.materials.material(game==='bell'?'school-painted-steel':'dungeon-aged-wood');
   buildObjectVisual(T,holder,{style,...spec,anchor,baseOffset:spec.offset,baseLift:spec.lift,unit:1,geometry:this.box,material:fallback,models:this.models,assets,materialFor:id=>this.materials.material(id),alive:()=>this.epoch===epoch,exact:kind==='door',addLabel:(...args)=>exitLabel(T,...args,{materials:this.markMaterials,geometries:this.markGeometries,textures:this.markTextures})});
  };
  for(const [key,style] of Object.entries(raw.terrainStyles||{})){const c=key.split(',').map(Number),x=c[0]+.5,y=c[1]+.5;styled({group:'terrain',cell:c},{style,type:this.map[c[1]]?.[c[0]]},'terrain',[x,groundHeight(this.map,x,y),y])}
  for(const [index,c] of (raw.doors||[]).entries()){const style=raw.doorStyles?.[c.join(',')];if(!style)continue;const x=c[0]+.5,y=c[1]+.5,axis=this.map[c[1]]?.[c[0]-1]===0&&this.map[c[1]]?.[c[0]+1]===0;styled({group:'doors',index,cell:c},{style},'door',[x,groundHeight(this.map,x,y),y],axis?90:0)}
  const marker=(cell,color,height=.2,scale=1)=>{const mat=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.3});this.markMaterials.push(mat);const mesh=new T.Mesh(this.markerGeo,mat);mesh.scale.setScalar(scale);mesh.position.set(cell[0]+.5,groundHeight(this.map,cell[0]+.5,cell[1]+.5)+height,cell[1]+.5);mesh.userData.cell=cell;this.root.add(mesh);this.pickables.push(mesh);return mesh};
  for(const p of placements(raw)){
   if(['doors','decorations','lights'].includes(p.group)||p.group==='triggers'&&!this.logicOverlay)continue;
   const obj=p.group==='spawn'?raw.spawn:p.group==='exit'?{style:raw.exitStyle,offset:raw.exitOffset}:raw[p.group]?.[p.index],c=p.cell;if(!c||!this.map[c[1]]?.[c[0]]&&this.map[c[1]]?.[c[0]]!==0)continue;
   let model,pack,scale=.7;if(p.group==='enemies'){model=obj.model||project.enemies[obj.type]?.model;pack=game==='bell'?'characters':'monsters';scale=.78*(obj.visual?.scale||1)}
   else if(p.group==='props'){model={locker:'school-locker',desk:'school-desk',sign:'chalkboard'}[obj.type];pack='school';scale=obj.type==='locker'?.8:.5}
   else if(p.group==='chests'){model='treasure-chest';pack='dungeon';scale=.65}
   const color={spawn:0xd1fa64,exit:0xffcf5b,enemies:0xe97579,items:0x69c7ff,props:0xbb9ee7,chests:0xf3aa70,triggers:0x63e1cd}[p.group]||0xffffff;
   const mark=marker(c,color,p.group==='enemies'?.35:.2);mark.userData.placement={group:p.group,index:p.index};
   if(obj.style&&['exit','props','items','chests'].includes(p.group)){
    const x=c[0]+.5+(obj.offset?.[0]||0),y=c[1]+.5+(obj.offset?.[1]||0);
    styled(p,obj,{exit:'exit',props:'prop',items:'item',chests:'chest'}[p.group],[x,groundHeight(this.map,x,y)+(game==='bell'&&p.group==='items'?.14:0),y],p.group==='props'?(obj.rotation||0)*180/Math.PI:0);mark.visible=false;continue;
   }
   if(model){const holder=new T.Group();holder.position.set(c[0]+.5+(obj.offset?.[0]||0),groundHeight(this.map,c[0]+.5,c[1]+.5)+(obj.visual?.lift||0),c[1]+.5+(obj.offset?.[1]||0));holder.rotation.y=(obj.rotation||Math.PI/2-(obj.angle||0))+(obj.visual?.yaw||0)*Math.PI/180;holder.userData.cell=c;holder.userData.placement={group:p.group,index:p.index};this.root.add(holder);this.pickables.push(holder);(p.group==='enemies'?this.models.createCharacter(pack,model,assets):this.models.create(pack,model,assets)).then(root=>{if(this.epoch!==epoch)return;holder.add(fitDecoration(T,root,scale));mark.visible=false}).catch(()=>{})}
  }
  let extras={};try{extras=compileStudio({...raw,decorations:undefined,triggers:undefined},this.map,assets,game)}catch{};
  // Keep furniture visible while editing an invalid draft (validation still blocks playtest).
  extras.decorations=(raw.decorations||[]).filter(d=>this.map[d.cell?.[1]]?.[d.cell?.[0]]!==undefined).map(d=>({...d,...objectPosition(d),scale:d.scale??.8,rotation:d.rotation??0,lift:d.lift??0}));extras.assetLibrary=assets;
  this.extras=buildStudioExtras(T,this.root,extras,this.models,1,(x,y)=>groundHeight(this.map,x,y),{onFallback:(node,d)=>{const mat=new T.MeshStandardMaterial({color:0xc2936a,wireframe:true});this.markMaterials.push(mat);const mesh=new T.Mesh(this.box,mat);mesh.scale.setScalar(d.scale*.65);mesh.position.y=d.scale*.325;node.add(mesh);return mesh}});
  this.collisionMeshes=new Map();
  if(this.collisionOverlay){
   const warnings=collisionWarnings(raw.decorations||[],this.map),overlap=new Set(warnings.flatMap(w=>[w.a,w.b]));
   for(const [i,d] of (raw.decorations||[]).entries()){
    const b=decorationBox(d,this.map);if(!b)continue;
    const mat=new T.MeshBasicMaterial({color:overlap.has(i)?0xff6347:0x66d9ed,wireframe:true,transparent:true,opacity:.85,depthTest:false});this.markMaterials.push(mat);
    const mesh=new T.Mesh(this.box,mat);mesh.scale.set(b.width,b.height,b.depth);mesh.position.set(b.x,b.bottom+b.height/2,b.y);mesh.rotation.y=b.angle;mesh.renderOrder=10;this.root.add(mesh);this.collisionMeshes.set(i,mesh);
   }
  }
  if(this.logicOverlay){
   const lineMat=new T.LineBasicMaterial({color:0x63e1cd});this.markMaterials.push(lineMat);
   for(const e of floorEvents(raw))for(const a of eventActions(e))if(a.target){const points=[e.cell,a.target].map(c=>new T.Vector3(c[0]+.5,groundHeight(this.map,c[0]+.5,c[1]+.5)+.6,c[1]+.5));const line=new T.Line(new T.BufferGeometry().setFromPoints(points),lineMat);line.userData.studioLine=true;this.root.add(line)}
  }
  this.pickables.push(this.extras.group);for(const [index,l] of (extras.lights||[]).entries()){const m=marker(l.cell,parseInt(l.color.slice(1),16),l.height,.65);m.userData.placement={group:'lights',index};m.position.x=l.x;m.position.z=l.y}
  if(changed||!this.center)this.resetCamera();this.select(cell);this.setLighting(this.lightMode);this.resize();this.cameraAt();
 }
 hide(){this.active=false;this.keys.clear();this.cancelDrag()}
 dispose(){this.hide();cancelAnimationFrame(this.raf);this.observer?.disconnect();this.clearRoot();this.models?.dispose();this.materials?.dispose();this.materials=null;this.box?.dispose();this.markerGeo?.dispose();for(const m of this.groupMarkers||[])m.removeFromParent();this.groupMarkers=[];this.selectedMesh?.geometry.dispose();this.selectedMesh?.material.dispose();this.renderer?.dispose();this.renderer?.forceContextLoss();this.renderer=null;this.signature='';this.host.replaceChildren()}
}
