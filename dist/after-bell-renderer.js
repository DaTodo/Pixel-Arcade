import {objectVisualSpec,buildObjectVisual,updateStyledExit,exitLabel} from './studio-object-visual.js';
import {studioPose} from './assets/3d/studio-animation.js';
import {buildStudioExtras} from './studio-extras.js';
import {surfaceId} from './level-assets.js';
// Three.js is loaded only when this optional 3D game is started.
// Pinned MIT-licensed release; no other arcade game requires this CDN.
import {UNIT,doorLeaf} from './after-bell.js';
import {monitorRig,poseMonitor} from './assets/3d/monitor-animation.js';
import {ModelLibrary} from './assets/3d/model-library.js';
import {MaterialLibrary} from './assets/3d/material-library.js';
import {placeSchoolProp} from './assets/3d/prefabs/school-props.js';
// Pinned dependency; loaded only when someone starts After the Bell.
export const THREE_URL='https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
export async function loadThree(){return import(THREE_URL)}
const rand=(seed)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
// ===== THREE.JS SCENE =====
// Rendering reads the model; it does not decide gameplay, movement or collisions.
const surface=(renderer,key,x,y,fallback)=>{const id=surfaceId(renderer.model.floor,key,x,y);return id?renderer.assets.material(id):fallback};
export class BellRenderer{
 // Create camera, GPU renderer, lighting, materials, scene and reusable meshes.
 constructor(T,host,model){
  this.T=T;this.host=host;this.model=model;this.scene=new T.Scene();this.scene.background=new T.Color(0x080d11);this.scene.fog=new T.Fog(0x090e12,10,34);
  this.camera=new T.PerspectiveCamera(68,5/3,.045,65);this.camera.rotation.order='YXZ';
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.domElement.id='bellScene';this.renderer.domElement.dataset.monitorModel='fallback';this.renderer.domElement.setAttribute('aria-hidden','true');this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.2;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  host.prepend(this.renderer.domElement);this.materials=[];this.textures=[];this.geometries=[];this.batches=new Map();this.unitGeometry=new T.BoxGeometry(1,1,1);this.geometries.push(this.unitGeometry);
  this.assets=new MaterialLibrary(T,this.renderer.capabilities.getMaxAnisotropy(),model.floor?.assetLibrary);
  this.models=new ModelLibrary(T);this.disposed=false;
  const scene=model.floor.sceneSettings||{};if(scene.background)this.scene.background.set(scene.background);if(scene.fogColor)this.scene.fog.color.set(scene.fogColor);this.scene.add(new T.HemisphereLight(scene.ambientColor??0x7999ac,0x453c32,scene.ambientIntensity??.46));
  this.flashlight=new T.SpotLight(0xffefd3,125,20,.50,.72,2);this.flashlight.castShadow=true;this.flashlight.shadow.mapSize.set(512,512);this.flashlight.shadow.bias=-.00045;this.flashlight.shadow.normalBias=.025;this.scene.add(this.flashlight,this.flashlight.target);
  this.ambient=new T.PointLight(0x9bb7cd,2.8,4,2);this.scene.add(this.ambient);
  this.lights=[];this.build(model.map);this.makeDoors(model);this.makeEnemy();if(model.enemy.visual)this.enemy.scale.setScalar(model.enemy.visual.scale);this.monitorRig=monitorRig(this.enemy,{head:this.head,arms:this.arms,legs:this.legs});this.lastMonitorTime=0;this.loadMonitorModel();this.makeItems(model);this.makeFlashlight();this.scene.add(this.camera);this.quality='medium';this.size='';if(model.floor?.decorations?.length||model.floor?.lights?.length)this.studioExtras=buildStudioExtras(T,this.scene,model.floor,this.models,UNIT);
 }
 // ===== FALLBACK PROCEDURAL TEXTURES =====
 // Keep the original generated texture available until the shared PBR maps load.
 texture(kind){
  const T=this.T,c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),r=rand(kind==='wall'?7381:kind==='floor'?1938:90831);
  if(kind==='wall'){g.fillStyle='#a8aaa0';g.fillRect(0,0,512,512);g.fillStyle='#637e77';g.fillRect(0,310,512,202);g.fillStyle='#364b49';g.fillRect(0,304,512,8);g.fillStyle='#3e4e4d';g.fillRect(0,490,512,22)}
  else if(kind==='floor'){for(let y=0;y<4;y++)for(let x=0;x<4;x++){const n=82+Math.floor(r()*20),c=(x+y)%3===0?0:8;g.fillStyle='rgb('+[n+c,n+7+c,n+6+c].join(',')+')';g.fillRect(x*128,y*128,128,128);g.fillStyle='#303c3d';g.fillRect(x*128,y*128,512,2);g.fillRect(x*128,y*128,2,128)}}
  else{g.fillStyle='#767f80';g.fillRect(0,0,512,512);g.fillStyle='#3b474b';for(let i=0;i<512;i+=256){g.fillRect(i,0,3,512);g.fillRect(0,i,512,3)}}
  for(let i=0;i<8500;i++){const a=r()*.15;g.fillStyle=r()>.5?'rgba(255,255,255,'+a+')':'rgba(0,0,0,'+a+')';const x=r()*512,y=r()*512;g.fillRect(x,y,1+r()*3,1+r()*3)}
  if(kind==='wall'){for(let i=0;i<100;i++){const x=r()*512,y=320+r()*175;g.strokeStyle='rgba(29,38,39,'+(r()*.25)+')';g.beginPath();g.moveTo(x,y);g.lineTo(x+r()*32,y+r()*12);g.stroke()}}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());this.textures.push(t);return t;
 }
 // Register materials so dispose() can release them.
 mat(color,opt={}){const m=new this.T.MeshStandardMaterial({color,roughness:.83,...opt});this.materials.push(m);return m}
 // Queue repeated box geometry into batches grouped by material and shadow behavior.
 put(m,x,y,z,sx,sy,sz,ry=0,cast=true){
  const key=m.uuid+(cast?'s':'n');if(!this.batches.has(key))this.batches.set(key,{mat:m,cast,items:[]});this.batches.get(key).items.push([x,y,z,sx,sy,sz,ry])
 }
 // Convert each batch to an InstancedMesh to reduce GPU draw calls.
 flush(){
  const T=this.T,d=new T.Object3D();for(const {mat,cast,items} of this.batches.values()){const mesh=new T.InstancedMesh(this.unitGeometry,mat,items.length);items.forEach((p,i)=>{d.position.set(...p.slice(0,3));d.scale.set(...p.slice(3,6));d.rotation.set(0,p[6],0);d.updateMatrix();mesh.setMatrixAt(i,d.matrix)});mesh.castShadow=cast;mesh.receiveShadow=true;this.scene.add(mesh)}this.batches.clear()
 }
 // Draw a label on a canvas texture and attach it to a flat plane.
 sign(text,x,y,z,ry=0,color='#b9cfc1'){
  const T=this.T,c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#1d292b';g.fillRect(0,0,512,128);g.strokeStyle='#637677';g.lineWidth=7;g.strokeRect(5,5,502,118);g.fillStyle=color;g.font='bold 48px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,64);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;this.textures.push(tex);const mat=new T.MeshBasicMaterial({map:tex});this.materials.push(mat);const geo=new T.PlaneGeometry(1.65,.42);this.geometries.push(geo);const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.rotation.y=ry;this.scene.add(mesh);
 }
 styled(parent,style,kind,type,anchor,material,exact=false){
  const spec=objectVisualSpec('bell',kind,type);
  return buildObjectVisual(this.T,parent,{style,...spec,anchor,baseOffset:spec.offset,baseLift:spec.lift,unit:UNIT,geometry:this.unitGeometry,material,models:this.models,assets:this.model.floor.assetLibrary,materialFor:id=>this.assets.material(id),alive:()=>!this.disposed,exact,addLabel:(...args)=>exitLabel(this.T,...args,this)});
 }
 // ===== SCHOOL GEOMETRY =====
 // For each open cell, create floor/ceiling and only walls adjacent to solid cells.
 build(map){
  const U=UNIT,wall=this.assets.material('school-painted-wall',{fallbackMap:this.texture('wall')}),floor=this.assets.material('school-terrazzo',{fallbackMap:this.texture('floor')}),ceil=this.assets.material('school-acoustic-ceiling',{fallbackMap:this.texture('ceiling')}),trim=this.mat(0x394749),metal=this.assets.material('school-painted-steel'),dark=this.mat(0x27353a),wood=this.assets.material('school-varnished-wood'),paper=this.mat(0xbcc0b0),lamp=this.mat(0xacc6bc,{emissive:0x7eaaa2,emissiveIntensity:1.1});
  for(let y=0;y<map.length;y++)for(let x=0;x<map[y].length;x++){if(map[y][x])continue;const X=(x+.5)*U,Z=(y+.5)*U;this.put(surface(this,'floor',x,y,floor),X,-.08,Z,U,.16,U,0,false);this.put(surface(this,'ceiling',x,y,ceil),X,3.18,Z,U,.13,U,0,false);
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(map[y+dy]?.[x+dx]!==0){const wx=X+dx*U/2,wz=Z+dy*U/2;this.put(surface(this,'wall',x+dx,y+dy,wall),wx,1.56,wz,U,3.12,.14,dx?Math.PI/2:0);this.put(trim,wx,.09,wz,U,.13,.18,dx?Math.PI/2:0)}
  }
  for(const {x,y,style} of this.model.props.filter(p=>p.type==='light')){
   const X=x*U,Z=y*U;if(!style){this.put(dark,X,3.05,Z,1.3,.14,.38);this.put(lamp,X,2.97,Z,1.13,.045,.24,0,false)}
   const light=new this.T.PointLight(0x91c3b3,8,7,2);light.position.set(X,2.82,Z);this.scene.add(light);this.lights.push(light);
  }
  for(const l of this.model.lockers.filter(p=>!p.style))placeSchoolProp(this,'locker',{metal,dark,trim},l.x*U,l.y*U,l.rotation);
  // The same fixture positions drive physics and visual placement.
  for(const {x,y,style} of this.model.props.filter(p=>p.type==='desk'))if(!style)placeSchoolProp(this,'desk',{wood,trim,paper},x*U,y*U);
  for(const p of this.model.props.filter(p=>p.type==='sign'&&!p.style))this.sign(p.text,p.x*U,2.18,p.y*U,p.rotation);
  const exit=this.model.exit;if(exit.style){this.styledExit=this.styled(this.scene,exit.style,'exit',null,[exit.x*U,0,exit.y*U],dark)}else{this.put(dark,exit.x*U,1.26,(exit.y-.21)*U,1.8,2.52,.19);this.put(metal,exit.x*U+.6,1.02,(exit.y-.10)*U,.11,.30,.12);this.sign('EXIT',exit.x*U,2.80,(exit.y-.07)*U,0,'#a4ffae')}
  const b=this.model.breaker;if(!b.style){this.put(dark,b.x*U,1.15,b.y*U,.52,.76,.30);this.sign('POWER',b.x*U,1.83,b.y*U+.16,0,'#ffd294')}for(const p of this.model.props.filter(p=>p.style))this.styled(this.scene,{...p.style,yaw:(p.style.yaw||0)+(p.rotation||0)*180/Math.PI},'prop',p.type,[p.x*U,0,p.y*U],p.type==='desk'?wood:metal);this.flush();
 }
 // ===== HINGED DOOR MODELS =====
 // The mesh group is positioned at the hinge; frames remain static.
 makeDoors(model){
  const T=this.T,U=UNIT,frame=this.mat(0x354340),wood=this.assets.material('school-varnished-wood'),plate=this.mat(0x788987,{metalness:.6,roughness:.4}),windowMat=this.mat(0x172b30,{roughness:.35});
  this.doorMeshes=[];
  // Read the same leaf endpoints as collision to match the visible door angle.
  for(const d of model.doors){
   const [h]=doorLeaf(d,0),g=new T.Group();g.position.set(h.x*U,0,h.y*U);this.scene.add(g);
   const width=.68*U;
   if(d.style){this.styled(g,d.style,'door',null,[width/2,0,0],surface(this,'door',d.x,d.y,wood),true)}else{this.mesh(new T.BoxGeometry(width,2.45,.10),surface(this,'door',d.x,d.y,wood),g,width/2,1.225,0);
   this.mesh(new T.BoxGeometry(.35,.58,.112),windowMat,g,width*.72,1.75,0);
   for(const z of [-.085,.085])this.mesh(new T.BoxGeometry(.19,.06,.10),plate,g,width*.86,1.08,z)}
   this.doorMeshes.push(g);
   // Jambs and transom never move with the leaf.
   const ry=d.axis==='x'?Math.PI/2:0;
   for(const side of [-1,1]){const x=d.x*U+(d.axis==='y'?side*.42*U:0),z=d.y*U+(d.axis==='x'?side*.42*U:0);this.put(frame,x,1.55,z,.16*U,3.1,.19,ry)}
   this.put(frame,d.x*U,2.79,d.y*U,U,.65,.19,ry);
  }
  this.flush();
 }
 mesh(geo,mat,parent,x,y,z){this.geometries.push(geo);const p=new this.T.Mesh(geo,mat);p.position.set(x,y,z);p.castShadow=true;p.receiveShadow=true;parent.add(p);return p}
 // ===== HALL MONITOR MODEL =====
 // Assemble grouped body parts so limbs and head can animate independently.
 makeEnemy(){
  const T=this.T,root=new T.Group();this.enemy=root;this.scene.add(root);const coat=this.mat(0x182127),skin=this.mat(0x89918a),pants=this.mat(0x20282d),shoe=this.mat(0x10191e);
  this.mesh(new T.CapsuleGeometry(.34,.63,4,12),coat,root,0,1.35,0).scale.set(1,.98,.62);
  const face=new T.Group();face.position.set(0,2.10,0);root.add(face);this.head=face;const neck=this.mesh(new T.CylinderGeometry(.10,.12,.22,10),skin,root,0,2.0,0);
  const head=this.mesh(new T.SphereGeometry(.225,18,14),skin,face,0,.09,0);head.scale.set(.86,1.25,.87);
  const eye=this.mat(0x1b1519,{emissive:0x381722,emissiveIntensity:.25});for(const x of [-.075,.075])this.mesh(new T.SphereGeometry(.036,8,6),eye,face,x,.12,.177);
  this.arms=[];this.legs=[];for(const side of [-1,1]){const arm=new T.Group();arm.position.set(side*.34,1.77,0);root.add(arm);this.mesh(new T.CapsuleGeometry(.105,.58,4,10),coat,arm,0,-.34,0);this.mesh(new T.SphereGeometry(.105,10,8),skin,arm,0,-.72,0);this.arms.push(arm);const leg=new T.Group();leg.position.set(side*.16,.94,0);root.add(leg);this.mesh(new T.CapsuleGeometry(.13,.66,4,10),pants,leg,0,-.43,0);this.mesh(new T.BoxGeometry(.24,.14,.37),shoe,leg,0,-.88,.065);this.legs.push(leg)}
 }
 // Load the original GLB character after scene startup. Keep the old model
 // visible until all five animation pivots are available; no gameplay changes.
 async loadMonitorModel(){
  try{
   const root=await this.models.create('characters',this.model.enemy.stats.model,this.model.floor.assetLibrary);
   if(this.disposed)return;
   const custom=this.model.enemy.stats.model.startsWith('custom-');
   let rig=monitorRig(root);
   if(custom){ // Normalize imported static models to the default monitor height.
    const box=new this.T.Box3().setFromObject(root),size=box.getSize(new this.T.Vector3()),center=box.getCenter(new this.T.Vector3());
    if(!Number.isFinite(size.y)||size.y<=0)throw Error('Empty character');
    const scale=2.35/size.y;root.scale.setScalar(scale);root.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);const holder=new this.T.Group();holder.add(root);root.name=this.model.enemy.stats.model;
    holder.position.copy(this.enemy.position);holder.rotation.copy(this.enemy.rotation);holder.scale.copy(this.enemy.scale);this.scene.remove(this.enemy);this.scene.add(holder);this.enemy=holder;this.monitorRig=null;this.renderer.domElement.dataset.monitorModel=root.name;return;
   }
   if(!rig)throw new Error('Hall monitor is missing animation pivots');
   root.position.copy(this.enemy.position);root.rotation.copy(this.enemy.rotation);root.scale.copy(this.enemy.scale);root.rotation.x=0;
   this.scene.remove(this.enemy);this.scene.add(root);this.enemy=root;this.monitorRig=rig;this.head=rig.head;this.arms=rig.arms;this.legs=rig.legs;this.renderer.domElement.dataset.monitorModel=root.name;
  }catch(error){
   // Preserve gameplay, but expose restoration failures to browser diagnostics.
   if(!this.disposed){this.renderer.domElement.dataset.monitorModel='fallback-error';console.warn('After the Bell: 3D hall monitor failed to load',error)}
  }
 }
 // ===== PICKUPS =====
 // Each collectible has its own 3D mesh group keyed by item ID.
 makeItems(model){
  const T=this.T;this.items=new Map();for(const i of model.items){const g=new T.Group();g.position.set(i.x*UNIT,.64,i.y*UNIT);if(i.visual&&!i.style)g.scale.setScalar(i.visual.scale);this.scene.add(g);this.items.set(i.id,g);const color=i.id==='key'?0xffc777:i.id==='fuse'?0x81dce0:0xa8e8a3,mat=this.mat(color,{metalness:.35,emissive:color,emissiveIntensity:.25});
   if(i.style){this.styled(g,i.style,'item',i.id,[0,-.25,0],mat);continue}if(i.id==='key'){this.mesh(new T.TorusGeometry(.15,.045,8,20),mat,g,0,.1,0);this.mesh(new T.BoxGeometry(.065,.36,.065),mat,g,0,-.2,0);this.mesh(new T.BoxGeometry(.14,.06,.07),mat,g,.05,-.31,0)}
   else if(i.id==='fuse'){this.mesh(new T.CylinderGeometry(.095,.095,.40,16),mat,g,0,0,0);for(const y of [-.21,.21])this.mesh(new T.CylinderGeometry(.115,.115,.10,16),this.mat(0x777e81,{metalness:.6}),g,0,y,0)}
   else this.mesh(new T.BoxGeometry(.22,.39,.16),mat,g,0,0,0);
  }
 }
 // Place a physical flashlight model relative to the first-person camera.
 makeFlashlight(){
  const T=this.T,g=new T.Group();g.position.set(.34,-.25,-.61);g.rotation.x=Math.PI/2;this.camera.add(g);const body=this.mat(0x303638,{metalness:.4,roughness:.54}),lens=this.mat(0xeee2be,{emissive:0x958760,emissiveIntensity:.22});this.mesh(new T.CylinderGeometry(.065,.067,.32,16),body,g,0,0,0);this.mesh(new T.CylinderGeometry(.087,.07,.10,16),body,g,0,-.19,0);this.mesh(new T.CylinderGeometry(.078,.078,.018,16),lens,g,0,-.247,0)
 }
 // ===== GRAPHICS QUALITY AND RESOLUTION =====
 // Cap the render buffer by quality; keep the HUD resolution in sync with WebGL.
 resize(quality){
  const r=this.host.getBoundingClientRect();if(r.width<=0||r.height<=0)return;const w=Math.max(1,Math.floor(Math.min(r.width,r.height*5/3))),h=Math.max(1,Math.round(w*3/5));const dpr=Math.min(window.devicePixelRatio||1,quality==='high'?2:quality==='medium'?1.5:1,quality==='high'?1920/w:quality==='medium'?1400/w:900/w);
  const key=w+','+h+','+dpr+','+quality;if(key===this.size)return;this.size=key;this.renderer.setPixelRatio(dpr);this.renderer.setSize(w,h,false);this.renderer.shadowMap.enabled=quality!=='low';this.flashlight.castShadow=quality!=='low';this.camera.aspect=5/3;this.camera.updateProjectionMatrix();
  const c=this.host.querySelector('#playfield'),cw=Math.round(w*dpr),ch=Math.round(h*dpr);if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch}
 }
 // ===== PER-FRAME RENDER =====
 // Update the camera, shadows/lights, door transformations, animated enemy and pickups.
 render(model){
  this.resize(model.quality);const T=this.T,p=model.p,t=model.elapsed,U=UNIT;const bob=!model.hidden&&Math.hypot(Number(model.keys.has('KeyW'))-Number(model.keys.has('KeyS')),Number(model.keys.has('KeyD'))-Number(model.keys.has('KeyA')))?Math.sin(t*(model.running?15:10))*(model.running?.075:.035):0;
  // Convert 2D map coordinates to world X/Z; eye height and bob simulate walking/crouching.
  this.camera.position.set(p.x*U,(model.crouched?1.13:1.68)+bob,p.y*U);this.camera.rotation.set(p.pitch,-p.angle-Math.PI/2,0,'YXZ');const dir=new T.Vector3();this.camera.getWorldDirection(dir);
  // Aim the light using the camera direction; power/battery affect brightness.
  this.flashlight.position.copy(this.camera.position);this.flashlight.target.position.copy(this.camera.position).addScaledVector(dir,10);this.flashlight.intensity=model.flashlight&&!model.hidden?125*(model.battery<15?.75+.25*Math.sin(t*17):1):0;this.ambient.position.copy(this.camera.position);this.ambient.intensity=model.hidden?0:2.0;
  // Environment light and flicker respond to restored power and threat level.
  this.lights.forEach((l,i)=>{l.intensity=(model.power?40:i%3===0?10:3.5)*(i%4===0?.76+.24*Math.sin(t*2+i):1)*(model.tension>.65&&i%3===0?.65+.35*Math.sin(t*4+i)**2:1)});
  if(this.styledExit)updateStyledExit(this.styledExit,(!model.floor.requireStudioGoal||model.studio.goal)&&model.floor.required.every(k=>model[k]===true),Math.max(0,Math.min(.1,t-(this.lastExitTime??t))));this.lastExitTime=t;
  for(const d of model.doors){const [a,b]=doorLeaf(d);this.doorMeshes[d.index].rotation.y=-Math.atan2(b.y-a.y,b.x-a.x);}
  // Distance-driven stride plus eased articulated poses. Navigation, collisions
  // and enemy state are still calculated entirely by AfterBell.enemyStep().
  const e=model.enemy,dt=Math.max(0,Math.min(.1,t-this.lastMonitorTime));this.lastMonitorTime=t;this.studioExtras?.update(t,model.map.studioLightStates,model.map.studioConsumed);
  const heading=Math.PI/2-e.angle+(e.visual?.yaw||0)*Math.PI/180;
  if(!this.monitorRig)this.enemy.rotation.y=heading;
  const height=poseMonitor(this.monitorRig,studioPose({time:t,distance:e.walk,moving:e.moving,state:e.state,look:e.look,caught:!!model.caught,heading},e.visual),dt);
  this.enemy.position.set(e.x*U,height+(e.visual?.lift||0)*U,e.y*U);
  for(const i of model.items){const g=this.items.get(i.id);g.visible=!i.taken;g.rotation.y=t*.8+(i.style?0:i.visual?.yaw||0)*Math.PI/180;g.position.y=.62+Math.sin(t*1.6)*.05+(i.style?0:i.visual?.lift||0)*UNIT}
  this.renderer.render(this.scene,this.camera);
 }
 // ===== GPU CLEANUP =====
 // Dispose materials, textures, geometry and DOM canvas, preventing leaks on restart.
 dispose(){this.disposed=true;this.studioExtras?.dispose();this.models.dispose();this.assets.dispose();for(const m of this.materials)m.dispose();for(const t of this.textures)t.dispose();for(const g of this.geometries)g.dispose();this.renderer.dispose();this.renderer.domElement.remove()}
}
