// Live design viewport: the same map coordinates, materials, GLBs and extra
// lights as the games, with independent editor camera and visible placement markers.
import {MaterialLibrary,MATERIALS} from '../assets/3d/material-library.js';
import {ModelLibrary} from '../assets/3d/model-library.js';
import {surfaceId} from '../level-assets.js';
import {compileStudio} from '../studio-data.js';
import {buildStudioExtras,fitDecoration} from '../studio-extras.js';
import {tiles} from '../level-schema.js';
import {eventActions} from '../studio-runtime.js';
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
 constructor(host,status,onCell){this.host=host;this.status=status;this.onCell=onCell;this.mode='orbit';this.keys=new Set();this.active=false;this.epoch=0;this.yaw=.65;this.pitch=.75;this.distance=18;this.walkYaw=0;this.walkPitch=0;this.signature='';this.lightMode=false;this.logicOverlay=true;this.selected=null}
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
 cancelDrag(id){if(id!==undefined&&this.drag?.id!==id)return;this.drag=null;this.updateCursor()}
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
   if(pan)e.preventDefault();el.focus();el.setPointerCapture(e.pointerId);
   this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,button:e.button,pan};this.updateCursor();
  });
  el.addEventListener('pointermove',e=>{
   const d=this.drag;if(!d||e.pointerId!==d.id)return;
   if(!d.moved&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<5)return;
   const dx=e.clientX-d.x,dy=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;d.moved=true;this.updateCursor();
   if(d.pan)this.pan(dx,dy);
   else if(this.mode!=='walk'){this.yaw-=dx*.009;this.pitch=clamp(this.pitch+dy*.008,.24,1.5);this.cameraAt()}
   else{this.walkYaw-=dx*.007;this.walkPitch=clamp(this.walkPitch-dy*.006,-1.1,1.1);this.cameraAt()}
  });
  el.addEventListener('pointerup',e=>{const d=this.drag;if(!d||e.pointerId!==d.id)return;this.cancelDrag(e.pointerId);if(!d.moved&&!d.pan&&d.button===0&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<5)this.pick(e)});
  el.addEventListener('pointercancel',e=>this.cancelDrag(e.pointerId));el.addEventListener('lostpointercapture',e=>this.cancelDrag(e.pointerId));el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('wheel',e=>{e.preventDefault();if(this.mode!=='walk'){this.distance=clamp(this.distance*Math.exp(e.deltaY*.001),2,150);this.cameraAt()}},{passive:false});
  el.addEventListener('keydown',e=>{if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){this.keys.add(e.code);e.preventDefault()}});
  el.addEventListener('keyup',e=>this.keys.delete(e.code));el.addEventListener('blur',()=>{this.keys.clear();this.cancelDrag()});
 }
 move(dt){if(this.mode!=='walk'||!this.walk||!this.map)return;const has=(a,b)=>this.keys.has(a)||this.keys.has(b);const forward=Number(has('KeyW','ArrowUp'))-Number(has('KeyS','ArrowDown')),side=Number(has('KeyD','ArrowRight'))-Number(has('KeyA','ArrowLeft'));if(!forward&&!side)return;const dx=(Math.sin(this.walkYaw)*forward+Math.cos(this.walkYaw)*side)*dt*3,dy=(-Math.cos(this.walkYaw)*forward+Math.sin(this.walkYaw)*side)*dt*3;const allowed=(x,y)=>[0,5,6,7,8,9].includes(this.map[Math.floor(y)]?.[Math.floor(x)])&&!studioBlocked(this.map,x,y);if(allowed(this.walk.x+dx,this.walk.y))this.walk.x+=dx;if(allowed(this.walk.x,this.walk.y+dy))this.walk.y+=dy}
 nudge(direction){if(this.mode!=='walk')return;const key={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD'}[direction];this.keys.add(key);this.move(.15);this.keys.delete(key);this.cameraAt()}
 cameraAt(){if(!this.camera||!this.center)return;if(this.mode!=='walk'){const d=this.distance,c=Math.cos(this.pitch),h=this.center.height||0;this.camera.position.set(this.center.x+d*c*Math.sin(this.yaw),h+d*Math.sin(this.pitch),this.center.y+d*c*Math.cos(this.yaw));this.camera.lookAt(this.center.x,h,this.center.y)}else if(this.walk){const {x,y}=this.walk,g=groundHeight(this.map,x,y);this.camera.position.set(x,g+.62,y);this.camera.lookAt(x+Math.sin(this.walkYaw)*Math.cos(this.walkPitch),g+.62+Math.sin(this.walkPitch),y-Math.cos(this.walkYaw)*Math.cos(this.walkPitch))}}
 setMode(mode){this.mode=mode;this.keys.clear();this.cancelDrag();if(this.roof)this.roof.visible=mode==='walk'&&this.raw?.environment!=='outdoor';this.status.textContent=cameraHint(mode);this.cameraAt();this.renderer?.domElement.focus()}
 setLighting(value){this.lightMode=value;if(this.fill){this.fill.intensity=value ? .20 : 2;this.sun.intensity=value ? 0 : 1.5}}
 resetCamera(){if(!this.map)return;this.center={x:this.map[0].length/2,y:this.map.length/2,height:0};this.distance=Math.max(this.map[0].length,this.map.length)*1.22;this.yaw=.65;this.pitch=.78;const s=this.raw?.spawn;this.walk={x:(s?.cell?.[0]??1)+.5,y:(s?.cell?.[1]??1)+.5};this.walkYaw=(s?.angle||0)+Math.PI/2;this.walkPitch=0;this.cameraAt()}
 select(cell){this.selected=cell;if(!this.selectedMesh)return;this.selectedMesh.visible=!!cell;if(cell)this.selectedMesh.position.set(cell[0]+.5,groundHeight(this.map||[],cell[0]+.5,cell[1]+.5)+.035,cell[1]+.5)}
 pick(e){if(!this.root||!this.active)return;this.cameraAt();this.camera.updateMatrixWorld();const r=this.renderer.domElement.getBoundingClientRect();this.ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},this.camera);for(const hit of this.ray.intersectObjects(this.pickables,true)){let node=hit.object;const cell=hit.instanceId!==undefined?node.userData.cells?.[hit.instanceId]:null;if(cell){this.onCell([...cell]);return}while(node&&!node.userData.cell)node=node.parent;if(node?.userData.cell){this.onCell([...node.userData.cell]);return}}}
 clearRoot(){this.epoch++;this.extras?.dispose();this.extras=null;if(this.root){this.root.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.userData.studioLine)o.geometry.dispose()});this.root.removeFromParent()}this.root=null;for(const m of this.markMaterials||[])m.dispose();this.markMaterials=[]}
 async sync(project,raw,identity,cell){
  if(!this.active)return;const opened=await this.open();if(!opened||!this.active)return;
  const assets=project.campaign.assetLibrary||{};const sig=JSON.stringify([identity,raw,project.enemies,Object.keys(assets)]);if(sig===this.signature&&this.assets===project.campaign.assetLibrary){this.select(cell);return}this.signature=sig;
  const T=this.T,game=project.game,changed=this.identity!==identity;this.identity=identity;this.raw=raw;this.map=raw.map.map(row=>[...row].map(t=>tiles[t]??1));this.map.studioSolids=new Set((raw.decorations||[]).filter(d=>d.solid).map(d=>d.cell.join(",")));this.clearRoot();const epoch=this.epoch;this.root=new T.Group();this.scene.add(this.root);this.pickables=[];
  if(this.assets!==project.campaign.assetLibrary||!this.materials){this.materials?.dispose();this.materials=new MaterialLibrary(T,4,assets);this.assets=project.campaign.assetLibrary}
  const defaults=DEFAULTS[game],batches=new Map(),roof=new T.Group();this.roof=roof;this.root.add(roof);roof.visible=this.mode==='walk'&&raw.environment!=='outdoor';this.scene.background.set(raw.environment==='outdoor'?0x314957:0x131c25);
  const grass=new T.MeshStandardMaterial({color:0x65794a,roughness:1});this.markMaterials.push(grass);const material=(type,x,y)=>{const assigned=surfaceId(raw,type,x,y);if(type==='floor'&&raw.environment==='outdoor'&&!assigned)return grass;const id=assigned||defaults[type];return this.materials.material(Object.hasOwn(MATERIALS,id)||assets[id]?.kind==='material'?id:defaults[type])};
  const add=(mat,x,y,z,sx,sy,sz,cell,ceiling=false,rot=0)=>{const key=mat.uuid+ceiling;if(!batches.has(key))batches.set(key,{mat,ceiling,in:[]});batches.get(key).in.push({x,y,z,sx,sy,sz,cell,rot})};
  const h=game==='bell'?1.17:1,doors=new Set((raw.doors||[]).map(c=>c.join(',')));
  for(let y=0;y<this.map.length;y++)for(let x=0;x<this.map[y].length;x++){
   const tile=this.map[y][x],cx=x+.5,cy=y+.5,c=[x,y],ground=groundHeight(this.map,cx,cy);
   if(tile===1){add(material('wall',x,y),cx,h/2,cy,1,h,1,c);continue}
   add(material('floor',x,y),cx,ground-.05,cy,1,.1,1,c);add(material('ceiling',x,y),cx,h+.04,cy,1,.08,1,c,true);
   if(ground>0)add(material('wall',x,y),cx,ground/2-.01,cy,1,ground+.02,1,c);
   if(tile===3||tile===4||tile===10)add(material(tile===3?'wall':'door',x,y),cx,tile===10?.21:.48,cy,tile===3?.66:.85,tile===10?.42:.96,tile===3?.66:.85,c);
   if(doors.has(c.join(','))){const axis=this.map[y]?.[x-1]===0&&this.map[y]?.[x+1]===0;add(material('door',x,y),cx,.42*h,cy,.8,.84*h,.10,c,false,axis?Math.PI/2:0)}
  }
  const dummy=new T.Object3D();for(const {mat,ceiling,in:entries} of batches.values()){const mesh=new T.InstancedMesh(this.box,mat,entries.length);mesh.userData.cells=entries.map(o=>o.cell);entries.forEach((o,i)=>{dummy.position.set(o.x,o.y,o.z);dummy.scale.set(o.sx,o.sy,o.sz);dummy.rotation.y=o.rot;dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});(ceiling?roof:this.root).add(mesh);if(!ceiling)this.pickables.push(mesh)}
  const marker=(cell,color,height=.2,scale=1)=>{const mat=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.3});this.markMaterials.push(mat);const mesh=new T.Mesh(this.markerGeo,mat);mesh.scale.setScalar(scale);mesh.position.set(cell[0]+.5,groundHeight(this.map,cell[0]+.5,cell[1]+.5)+height,cell[1]+.5);mesh.userData.cell=cell;this.root.add(mesh);this.pickables.push(mesh);return mesh};
  for(const p of placements(raw)){
   if(['doors','decorations','lights'].includes(p.group)||p.group==='triggers'&&!this.logicOverlay)continue;
   const obj=p.group==='spawn'?raw.spawn:p.group==='exit'?{}:raw[p.group]?.[p.index],c=p.cell;if(!c||!this.map[c[1]]?.[c[0]]&&this.map[c[1]]?.[c[0]]!==0)continue;
   let model,pack,scale=.7;if(p.group==='enemies'){model=obj.model||project.enemies[obj.type]?.model;pack=game==='bell'?'characters':'monsters';scale=.78*(obj.visual?.scale||1)}
   else if(p.group==='props'){model={locker:'school-locker',desk:'school-desk',sign:'chalkboard'}[obj.type];pack='school';scale=obj.type==='locker'?.8:.5}
   else if(p.group==='chests'){model='treasure-chest';pack='dungeon';scale=.65}
   const color={spawn:0xd1fa64,exit:0xffcf5b,enemies:0xe97579,items:0x69c7ff,props:0xbb9ee7,chests:0xf3aa70,triggers:0x63e1cd}[p.group]||0xffffff;
   const mark=marker(c,color,p.group==='enemies'?.35:.2);
   if(model){const holder=new T.Group();holder.position.set(c[0]+.5+(obj.offset?.[0]||0),groundHeight(this.map,c[0]+.5,c[1]+.5)+(obj.visual?.lift||0),c[1]+.5+(obj.offset?.[1]||0));holder.rotation.y=(obj.rotation||Math.PI/2-(obj.angle||0))+(obj.visual?.yaw||0)*Math.PI/180;holder.userData.cell=c;this.root.add(holder);this.pickables.push(holder);this.models.create(pack,model,assets).then(root=>{if(this.epoch!==epoch)return;holder.add(fitDecoration(T,root,scale));mark.visible=false}).catch(()=>{})}
  }
  let extras={};try{extras=compileStudio({...raw,triggers:undefined},this.map,assets,game)}catch{};extras.assetLibrary=assets;
  this.extras=buildStudioExtras(T,this.root,extras,this.models,1,(x,y)=>groundHeight(this.map,x,y),{onFallback:(node,d)=>{const mat=new T.MeshStandardMaterial({color:0xc2936a,wireframe:true});this.markMaterials.push(mat);const mesh=new T.Mesh(this.box,mat);mesh.scale.setScalar(d.scale*.65);mesh.position.y=d.scale*.325;node.add(mesh);return mesh}});
  if(this.logicOverlay){
   const fill=new T.MeshBasicMaterial({color:0xff7652,transparent:true,opacity:.40,depthWrite:false});this.markMaterials.push(fill);
   for(const d of raw.decorations||[])if(d.solid){const mesh=new T.Mesh(this.box,fill);mesh.scale.set(.98,.035,.98);mesh.position.set(d.cell[0]+.5,groundHeight(this.map,d.cell[0]+.5,d.cell[1]+.5)+.025,d.cell[1]+.5);this.root.add(mesh)}
   const lineMat=new T.LineBasicMaterial({color:0x63e1cd});this.markMaterials.push(lineMat);
   for(const e of raw.triggers||[])for(const a of eventActions(e))if(a.target){const points=[e.cell,a.target].map(c=>new T.Vector3(c[0]+.5,groundHeight(this.map,c[0]+.5,c[1]+.5)+.6,c[1]+.5));const line=new T.Line(new T.BufferGeometry().setFromPoints(points),lineMat);line.userData.studioLine=true;this.root.add(line)}
  }
  this.pickables.push(this.extras.group);for(const l of extras.lights||[])marker(l.cell,parseInt(l.color.slice(1),16),l.height,.65);
  if(changed||!this.center)this.resetCamera();this.select(cell);this.setLighting(this.lightMode);this.resize();this.cameraAt();
 }
 hide(){this.active=false;this.keys.clear();this.cancelDrag()}
 dispose(){this.hide();cancelAnimationFrame(this.raf);this.observer?.disconnect();this.clearRoot();this.models?.dispose();this.materials?.dispose();this.materials=null;this.box?.dispose();this.markerGeo?.dispose();this.selectedMesh?.geometry.dispose();this.selectedMesh?.material.dispose();this.renderer?.dispose();this.renderer?.forceContextLoss();this.renderer=null;this.signature='';this.host.replaceChildren()}
}
