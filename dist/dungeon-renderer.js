import {objectVisualSpec,buildObjectVisual,updateStyledExit,exitLabel} from './studio-object-visual.js';
import {studioPose} from './assets/3d/studio-animation.js';
import {buildStudioExtras} from './studio-extras.js';
import {surfaceId} from './level-assets.js';
import {MaterialLibrary} from './assets/3d/material-library.js';
// Real-time Three.js environment for Dungeon Depths. The existing RPG model
// remains authoritative for collisions, doors, elevation, stealth and combat.
import {FOV_PLANE,groundHeight,walkableTile,surfaceHeight,doorSegments,clamp} from './raycast.js';
import {lightFlicker,lightStrength,lightProfiles} from './dungeon-lighting.js';
import {ModelLibrary} from './assets/3d/model-library.js';
import {monsterRig,poseMonster} from './assets/3d/monster-animation.js';
export const DUNGEON_UNIT=2.4,VIEW_W=640,VIEW_H=300,HUD_H=384;
const U=DUNGEON_UNIT;
const IDS={shade:'hollow-shade',sentinel:'stone-sentinel',warden:'hollow-warden'};
const ENEMY_SIZE={shade:[.68,.84],sentinel:[.77,.93],warden:[1.03,1.06]};
const next=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
// Same coordinates/projection as cameraPoint() so the existing clickable
// target regions, damage text, crosshair, and movement map stay aligned.
export function configureDungeonCamera(camera){
 camera.fov=2*Math.atan(.5)*180/Math.PI;camera.aspect=VIEW_W/VIEW_H;
 camera.updateProjectionMatrix();camera.projectionMatrix.elements[0]=1/FOV_PLANE;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
export function doorVisual(door){
 return doorSegments(door).map(seg=>({kind:seg.kind,x:(seg.a.x+seg.b.x)*U/2,z:(seg.a.y+seg.b.y)*U/2,length:Math.hypot(seg.b.x-seg.a.x,seg.b.y-seg.a.y)*U,yaw:-Math.atan2(seg.b.y-seg.a.y,seg.b.x-seg.a.x),height:(seg.kind==='lintel'?.22:seg.kind==='panel'?.78:1)*U,y:seg.kind==='lintel'?.89*U:seg.kind==='panel'?.39*U:.5*U}));
}
function texture(T,kind){
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');if(!ctx)return null;
 const random=next(kind==='stone'?7723:kind==='floor'?5139:4892);
 if(kind==='wood'){
  ctx.fillStyle='#624832';ctx.fillRect(0,0,256,256);
  for(let i=0;i<8;i++){const x=i*32;ctx.fillStyle=i%2?'#6c5139':'#76583d';ctx.fillRect(x+1,0,30,256);ctx.fillStyle='#30281e';ctx.fillRect(x,0,2,256)}
  for(let i=0;i<270;i++){ctx.fillStyle=random()<.5?'#382c2480':'#b68c533d';ctx.fillRect(random()*256,random()*256,1+random()*2,10+random()*75)}
 }else{
  const stone=kind==='stone',rows=stone?5:3,sy=256/rows,sx=stone?128:256/3;
  ctx.fillStyle=stone?'#38383b':'#343338';ctx.fillRect(0,0,256,256);
  for(let y=0;y<rows;y++)for(let n=-1;n<4;n++){
   const x=n*sx+(stone&&y%2?sx/2:0),v=stone?104+Math.floor(random()*23):76+Math.floor(random()*24);
   ctx.fillStyle='rgb('+[v,v-3,v-7].join(',')+')';ctx.fillRect(x+2,y*sy+2,sx-4,sy-4);
   ctx.fillStyle='#e0d6b92b';ctx.fillRect(x+3,y*sy+2,sx-6,2);ctx.fillStyle='#211f253f';ctx.fillRect(x+3,y*sy+sy-4,sx-6,2);
  }
  for(let i=0;i<4500;i++){const x=random()*256,y=random()*256;ctx.fillStyle=random()<.5?'#d7cbb524':'#1c1b2225';ctx.fillRect(x,y,1+random()*3,1+random()*2)}
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
}
// Scene-only component: testable outside WebGL. Static boxes are instanced by
// material, while imported GLB meshes and moving doors are independent groups.
export class DungeonWorld{
 constructor(T,game,{library=null}={}){
  this.T=T;this.scene=new T.Scene();this.scene.background=new T.Color(0x050508);this.scene.fog=new T.Fog(0x050508,1,10);
  this.camera=new T.PerspectiveCamera(53.13,VIEW_W/VIEW_H,.035,Math.max(12,10*U));this.scene.add(this.camera);configureDungeonCamera(this.camera);
  this.models=library||new ModelLibrary(T);this.disposed=false;this.epoch=0;this.materials=[];this.geometries=[];this.textures=[];this.floorMap=null;this.objects=new Map();this.doors=[];this.enemies=new Map();this.pending=[];this.batches=new Map();
  this.box=new T.BoxGeometry(1,1,1);this.geometries.push(this.box);
  this.sphere=new T.SphereGeometry(1,12,8);this.geometries.push(this.sphere);
  this.cylinder=new T.CylinderGeometry(1,1,1,9);this.geometries.push(this.cylinder);
  this.stone=this.mat(0xb2a79a,{texture:'stone'});this.floorMat=this.mat(0xb4abab,{texture:'floor'});this.ceiling=this.mat(0x5e5d60,{texture:'stone'});this.wood=this.mat(0xd1b49b,{texture:'wood'});this.rubble=this.mat(0x6e6b64);this.water=this.mat(0x385b62,{roughness:.3,metalness:.2});this.iron=this.mat(0x37363a,{roughness:.48,metalness:.65});this.gold=this.mat(0xc89951,{roughness:.3,metalness:.65});this.pale=this.mat(0xcfd5d2);this.red=this.mat(0xc34658,{emissive:0x3a0e0c});this.green=this.mat(0x4cca9b,{emissive:0x2d8360,emissiveIntensity:.65});this.fire=this.mat(0xffb442,{emissive:0xff7020,emissiveIntensity:1.7});this.orb=this.mat(0x96d9ff,{emissive:0x57a9ff,emissiveIntensity:1.5});this.dark=this.mat(0x262b32);
  this.skyLight=new T.HemisphereLight(0x9da7b6,0x4b3e31,.12);this.scene.add(this.skyLight);this.grass=this.mat(0x65794a);
  this.light=new T.PointLight(0xffc56f,35,game.light.radius*U,2);this.scene.add(this.light);
  this.light.castShadow=true;this.light.shadow.mapSize.set(512,512);this.light.shadow.bias=-.001;this.light.shadow.normalBias=.019;this.light.shadow.camera.near=.15;
  this.held=new T.Group();this.camera.add(this.held);this.buildHeld(game);
  this.loadFloor(game);
 }
 mat(color,{texture:kind,...options}={}){
  const T=this.T,map=kind?texture(T,kind):null;if(map)this.textures.push(map);
  const m=new T.MeshStandardMaterial({color,roughness:.83,map,...options});this.materials.push(m);return m;
 }
 cube(parent,mat,x,y,z,w,h,d,yaw=0,cast=true){
  const m=new this.T.Mesh(this.box,mat);m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.y=yaw;m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;
 }
 ball(parent,mat,x,y,z,w,h,d){const m=new this.T.Mesh(this.sphere,mat);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m}
 rod(parent,mat,x,y,z,r,h){const m=new this.T.Mesh(this.cylinder,mat);m.position.set(x,y,z);m.scale.set(r,h,r);m.castShadow=true;parent.add(m);return m}
 batch(mat,x,y,z,w,h,d,cast=true){
  const key=mat.uuid+cast;if(!this.batches.has(key))this.batches.set(key,{mat,cast,items:[]});this.batches.get(key).items.push([x,y,z,w,h,d]);
 }
 flush(){
  const T=this.T,o=new T.Object3D();for(const {mat,cast,items} of this.batches.values()){
   const mesh=new T.InstancedMesh(this.box,mat,items.length);
   items.forEach(([x,y,z,w,h,d],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});mesh.castShadow=cast;mesh.receiveShadow=true;this.level.add(mesh);
  }this.batches.clear();
 }
 // Fit GLB props into the EXACT visual grid footprint. Do not move their
 // gameplay anchors, and do not unload a shared model while clones use it.
 fit(model,w,h,d,uniform=false){
  const T=this.T,box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
  if(size.x<=0||size.y<=0||size.z<=0)throw Error('Empty model');
  const sx=w/size.x,sy=h/size.y,sz=d/size.z;
  if(uniform){const scale=Math.min(sx,sy,sz);model.scale.setScalar(scale)}else model.scale.set(sx,sy,sz);
  model.position.set(-center.x*model.scale.x,-box.min.y*model.scale.y,-center.z*model.scale.z);
  const container=new T.Group();container.add(model);return container;
 }
 useAsset(holder,pack,id,w,h,d,uniform=false,onReady=null){
  const epoch=this.epoch;
  const job=this.models.create(pack,id,this.assetLibrary).then(root=>{
   if(this.disposed||epoch!==this.epoch)return false;
   const fitted=this.fit(root,w,h,d,uniform);holder.clear();holder.add(fitted);if(onReady)onReady(root);return true;
  }).catch(()=>false);this.pending.push(job);
 }
 prop(id,x,z,y,w,h,d,fallback,uniform=false){
  const holder=new this.T.Group();holder.position.set(x,y,z);this.level.add(holder);this.cube(holder,fallback,0,h/2,0,w,h,d);this.useAsset(holder,'dungeon',id,w,h,d,uniform);return holder;
 }
 styled(parent,style,kind,anchor,material,exact=false,type){
  const epoch=this.epoch,spec=objectVisualSpec('depths',kind,type);
  const entry=buildObjectVisual(this.T,parent,{style,...spec,anchor,baseOffset:spec.offset,baseLift:spec.lift,unit:U,geometry:this.box,material,models:this.models,assets:this.assetLibrary,materialFor:id=>{this.surfaceLibrary??=new MaterialLibrary(this.T,4,this.assetLibrary);return this.surfaceLibrary.material(id)},alive:()=>!this.disposed&&this.epoch===epoch,exact,addLabel:(...args)=>exitLabel(this.T,...args,this)});
  this.pending.push(entry.ready);return entry;
 }
 loadFloor(game){
  this.epoch++;this.studioExtras?.dispose();this.studioExtras=null;this.floorMap=game.map;this.assetLibrary=game.floor?.assetLibrary;this.surfaceLibrary?.dispose();this.surfaceLibrary=null;
  const surf=(key,x,y,fallback)=>{const id=surfaceId(game.floor,key,x,y);if(!id)return fallback;this.surfaceLibrary??=new MaterialLibrary(this.T,4,this.assetLibrary);return this.surfaceLibrary.material(id)};
  if(this.level)this.scene.remove(this.level);this.level=new this.T.Group();this.scene.add(this.level);this.objects.clear();this.enemies.clear();this.doors=[];this.pending=[];this.batches.clear();
  const outdoor=game.floor.environment==='outdoor';const scene=game.floor.sceneSettings||{};this.scene.background.set(scene.background??(outdoor?0x314957:0x050508));this.scene.fog.color.set(scene.fogColor??this.scene.background);this.skyLight.color.set(scene.ambientColor??0x9da7b6);this.skyLight.intensity=scene.ambientIntensity??(outdoor?.75:.12);
  const map=game.map,open=(x,y)=>walkableTile(map[y]?.[x])||[2,10].includes(map[y]?.[x]);
  // Draw solid wall cells only when adjacent to reachable space. Floor risers
  // follow groundHeight() and barricades follow surfaceHeight().
  for(let y=0;y<map.length;y++)for(let x=0;x<map[y].length;x++){
   const tile=map[y][x],X=(x+.5)*U,Z=(y+.5)*U,e=groundHeight(map,x+.5,y+.5)*U,style=game.floor.terrainStyles?.[x+','+y];
   if(open(x,y)){
    this.batch(surf('floor',x,y,outdoor?this.grass:this.floorMat),X,e-.075,Z,U,.15,U,false);if(!outdoor)this.batch(surf('ceiling',x,y,this.ceiling),X,U+.075,Z,U,.15,U,false);
    if(e>0)this.batch(surf('wall',x,y,this.stone),X,e/2-.035,Z,U,e+.07,U);
    if(!style&&tile===8)this.prop('stone-rubble',X,Z,.015,U*.78,U*.16,U*.76,this.rubble,true);
    if(!style&&tile===9)this.batch(this.water,X,.015,Z,U*.98,.03,U*.98,false);
    if(!style&&tile===10)this.prop('dungeon-crate',X,Z,0,U*.98,surfaceHeight(map,x+.5,y+.5)*U,U*.98,this.wood);
   }else if([3,4].includes(tile)){
    if(!style)this.prop(tile===3?'stone-pillar':'dungeon-crate',X,Z,0,U,U,U,tile===3?this.stone:this.wood);
    if(!outdoor)this.batch(surf('ceiling',x,y,this.ceiling),X,U+.075,Z,U,.15,U,false);
   }else if(tile===1&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>open(x+dx,y+dy)))this.batch(surf('wall',x,y,this.stone),X,U*.5,Z,U,U,U);
   if(style)this.styled(this.level,style,'terrain',[X,e,Z],tile===9?this.water:tile===4||tile===10?this.wood:this.stone,false,tile);
  }
  this.flush();
  for(const d of game.doors){
   const group=new this.T.Group();this.level.add(group);
   const segments=doorVisual(d).map(seg=>{
    if(seg.kind==='panel'&&d.style){const root=new this.T.Group();group.add(root);root.position.set(seg.x,seg.y,seg.z);root.rotation.y=seg.yaw;this.styled(root,d.style,'door',[0,-seg.height/2,0],surf('door',d.x,d.y,this.wood),true);return root}
    const box=this.cube(group,seg.kind==='panel'?surf('door',d.x,d.y,this.wood):this.stone,seg.x,seg.y,seg.z,seg.length,seg.height,seg.kind==='panel'?.045*U:.16*U,seg.yaw);
    if(seg.kind==='panel'){for(const v of [-.10,.15])this.cube(box,this.iron,0,v,.58,.92,.055,.22,0,false);this.ball(box,this.gold,.34,.01,.75,.04,.04,.24)}
    return box;
   });this.doors.push({model:d,segments});
  }
  for(const chest of game.chests)this.makeChest(chest);
  for(const item of game.items)this.makeItem(item);
  for(const torch of game.torches){
   const holder=this.prop('wall-torch',torch.x*U,torch.y*U,groundHeight(map,torch.x,torch.y)*U+.16*U,.22*U,.56*U,.21*U,this.wood,true);
   holder.rotation.y=0;
  }
  const exit=game.exit;this.styledExit=null;this.exitGate=null;this.exitGlow=null;if(exit.style){this.styledExit=this.styled(this.level,exit.style,'exit',[exit.x*U,groundHeight(map,exit.x,exit.y)*U,exit.y*U],this.wood)}else{this.exitRoot=new this.T.Group();this.exitRoot.position.set(exit.x*U,groundHeight(map,exit.x,exit.y)*U,exit.y*U);this.level.add(this.exitRoot);
  this.exitArch=new this.T.Group();this.exitRoot.add(this.exitArch);this.cube(this.exitArch,this.stone,-.31*U,.46*U,0,.12*U,.92*U,.17*U);this.cube(this.exitArch,this.stone,.31*U,.46*U,0,.12*U,.92*U,.17*U);this.cube(this.exitArch,this.stone,0,.88*U,0,.74*U,.12*U,.17*U);
  this.useAsset(this.exitArch,'dungeon','stone-arch',.88*U,.96*U,.22*U,false);
  this.exitGate=new this.T.Group();this.exitRoot.add(this.exitGate);
  for(let i=-3;i<=3;i++)this.cube(this.exitGate,this.iron,i*.10*U,.41*U,0,.033*U,.82*U,.04*U);this.cube(this.exitGate,this.gold,0,.52*U,.07*U,.68*U,.048*U,.05*U);
  this.exitGlow=this.ball(this.exitRoot,this.green,0,.35*U,.04*U,.11*U,.11*U,.11*U);this.exitGlow.visible=false}
  for(const e of game.enemies)this.makeEnemy(e);
  if(game.floor?.decorations?.length||game.floor?.lights?.length)this.studioExtras=buildStudioExtras(this.T,this.level,game.floor,this.models,U,(x,y)=>groundHeight(game.map,x,y));
 }
 makeChest(chest){
  const holder=new this.T.Group();holder.position.set(chest.x*U,groundHeight(this.floorMap,chest.x,chest.y)*U,chest.y*U);this.level.add(holder);if(chest.visual&&!chest.style){holder.scale.setScalar(chest.visual.scale);holder.rotation.y=chest.visual.yaw*Math.PI/180;holder.position.y+=chest.visual.lift*U}
  const body=new this.T.Group();holder.add(body);if(chest.style){this.styled(body,chest.style,'chest',[0,0,0],this.wood);this.objects.set(chest,{holder,body,customChest:true});return}this.cube(body,this.wood,0,.15*U,0,.65*U,.30*U,.40*U);
  this.useAsset(body,'dungeon','treasure-chest',.65*U,.41*U,.40*U,false);
  const opened=new this.T.Group();holder.add(opened);opened.visible=false;this.cube(opened,this.wood,0,.12*U,0,.65*U,.24*U,.40*U);const lid=this.cube(opened,this.wood,0,.37*U,-.13*U,.65*U,.10*U,.4*U);lid.rotation.x=.84;
  this.objects.set(chest,{holder,body,opened});
 }
 makeItem(item){
  const g=new this.T.Group();g.position.set(item.x*U,groundHeight(this.floorMap,item.x,item.y)*U,item.y*U);this.level.add(g);if(item.visual&&!item.style){g.scale.setScalar(item.visual.scale);g.position.y+=item.visual.lift*U}
  const color=item.type==='potion'?this.red:item.type==='relic'?this.fire:this.gold;
  if(item.style){this.styled(g,item.style,'item',[0,0,0],color);this.objects.set(item,{holder:g,item:true});return}if(item.type==='potion'){this.ball(g,color,0,.16*U,0,.11*U,.16*U,.11*U);this.rod(g,this.wood,0,.32*U,0,.045*U,.09*U)}
  else if(item.type==='coins'){for(let i=0;i<4;i++)this.rod(g,color,(i%2-.5)*.11*U,.025*U+i*.018*U,((i>>1)-.5)*.10*U,.068*U,.035*U)}
  else{const jewel=this.cube(g,color,0,.22*U,0,.16*U,.28*U,.10*U);jewel.rotation.z=Math.PI/4}
  this.objects.set(item,{holder:g,item:true});
 }
 makeEnemy(e){
  const holder=new this.T.Group();this.level.add(holder);const [w,h]=ENEMY_SIZE[e.sprite||e.type]||ENEMY_SIZE.shade;
  const mat=e.type==='shade'?this.dark:e.type==='warden'?this.wood:this.rubble;
  this.cube(holder,mat,0,h*U*.41,0,w*U*.60,h*U*.65,w*U*.40);this.ball(holder,this.pale,0,h*U*.81,0,w*U*.25,h*U*.17,w*U*.25);
  if(e.visual)holder.scale.setScalar(e.visual.scale);
  const visual={holder,rig:null};this.enemies.set(e,visual);
  this.useAsset(holder,'monsters',e.model||IDS[e.type]||IDS.shade,w*U,h*U,w*U*.72,true,root=>{visual.rig=monsterRig(root)});
 }
 buildHeld(game){
  // Physical torch or arcane orb in camera space; the original class-specific
  // weapon/dice overlays remain on the HUD in this engine pass.
  const g=this.held;g.position.set(-.39,-.31,-.85);
  if(game.light===lightProfiles.orb){this.ball(g,this.orb,0,.14,0,.105,.105,.105)}
  else {this.rod(g,this.wood,0,-.04,0,.038,.49);this.rod(g,this.iron,0,.19,0,.064,.12);this.flame=this.ball(g,this.fire,0,.33,0,.063,.14,.06)}
 }
 update(game){
  if(this.disposed)return false;if(game.map!==this.floorMap)this.loadFloor(game);
  const p=game.p,t=game.t,dt=clamp(t-(this.lastTime??t),0,.1);this.lastTime=t;this.studioExtras?.update(t,game.map.studioLightStates,game.map.studioConsumed);
  this.camera.position.set(p.x*U,((p.eyeHeight??.5)+(p.elevation??groundHeight(game.map,p.x,p.y)))*U,p.y*U);this.camera.rotation.set(0,-p.angle-Math.PI/2,0);
  const profile=game.light,flicker=lightFlicker(t,profile),radius=profile.radius*U;
  this.scene.fog.near=radius*.52;this.scene.fog.far=radius;this.light.distance=radius;this.light.color.set(profile.color);this.light.intensity=(profile===lightProfiles.orb?37:32)*flicker;
  this.light.position.copy(this.camera.position);this.light.position.y-=.08;this.held.rotation.z=.05*Math.sin(t*3);if(this.flame)this.flame.scale.y=.14*(.88+.12*Math.sin(t*16));
  for(const {model,segments} of this.doors)for(const [index,s] of doorVisual(model).entries()){const m=segments[index];m.position.set(s.x,s.y,s.z);m.rotation.y=s.yaw}
  for(const [obj,entry] of this.objects){if(entry.item){entry.holder.visible=game.items.includes(obj)&&!obj.taken;entry.holder.rotation.y=t*.75+(obj.style?0:obj.visual?.yaw||0)*Math.PI/180}else if(!entry.customChest){entry.body.visible=!obj.opened;entry.opened.visible=!!obj.opened}}
  if(this.styledExit)updateStyledExit(this.styledExit,game.unlocked(),dt);else{this.exitGate.visible=!game.unlocked();this.exitGlow.visible=game.unlocked()}
  for(const e of game.enemies)if(!this.enemies.has(e))this.makeEnemy(e);
  for(const [e,v] of this.enemies){const d=Math.hypot(e.x-p.x,e.y-p.y),visible=e.hp>0&&lightStrength(d,profile)>.015;v.holder.visible=visible;if(!visible)continue;
   let y=groundHeight(game.map,e.x,e.y)*U;v.holder.position.set(e.x*U,y+(e.visual?.lift||0)*U,e.y*U);v.holder.rotation.y=Math.PI/2-e.angle+(e.visual?.yaw||0)*Math.PI/180;
   if(v.rig){const attack=e.windup>0||e.lunge>0,state=attack?'ATTACK':e.moving?(e.awake?'CHASE':'PATROL'):e.suspicion>.4?'SEARCH':'IDLE';const bob=poseMonster(v.rig,studioPose({time:t,distance:e.walkPhase||0,moving:e.moving,state,look:0},e.visual),dt);v.holder.position.y+=bob*.35}
   else if(e.moving)v.holder.position.y+=Math.abs(Math.sin((e.walkPhase||0)*7))*.035;
  }
  return true;
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;this.epoch++;this.studioExtras?.dispose();this.models.dispose();this.surfaceLibrary?.dispose();for(const m of this.materials)m.dispose();for(const g of this.geometries)g.dispose();for(const t of this.textures)t.dispose();this.scene.clear();this.objects.clear();this.enemies.clear();
 }
}
// Own the WebGL canvas and its lifetime. The 640×384 HUD stays on its original
// canvas, and the world is drawn into the top 640×300 viewport only.
export class DungeonRenderer{
 constructor(T,host,game){
  this.host=host;this.world=null;this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  try{
   this.world=new DungeonWorld(T,game);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.3;
   this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.domElement.id='depthsScene';this.renderer.domElement.dataset.engine='webgl';this.renderer.domElement.setAttribute('aria-hidden','true');this.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();this.failed=true});
   host.classList.add('depthsWebGL');host.prepend(this.renderer.domElement);
  }catch(e){this.world?.dispose();this.renderer.dispose();this.renderer.domElement.remove();host.classList.remove('depthsWebGL');throw e}
 }
 render(game){
  if(this.failed||this.disposed)return false;const r=this.host.getBoundingClientRect(),w=Math.max(1,Math.floor(Math.min(r.width,r.height*5/3))),h=Math.max(1,Math.round(w*3/5));
  const quality=game.quality||'medium',dpr=Math.min(globalThis.devicePixelRatio||1,quality==='high'?2:quality==='low'?1:1.35,(quality==='high'?1600:quality==='low'?800:1100)/w);
  const key=w+','+h+','+dpr+','+quality;
  if(key!==this.size){this.size=key;this.renderer.setPixelRatio(dpr);this.renderer.setSize(w,h,false);this.renderer.shadowMap.enabled=quality==='high';this.world.light.castShadow=quality==='high'}
  this.world.update(game);
  this.renderer.setScissorTest(false);this.renderer.setViewport(0,0,w,h);this.renderer.clear();
  const viewHeight=Math.round(h*VIEW_H/HUD_H);this.renderer.setViewport(0,h-viewHeight,w,viewHeight);this.renderer.setScissor(0,h-viewHeight,w,viewHeight);this.renderer.setScissorTest(true);this.renderer.render(this.world.scene,this.world.camera);this.renderer.setScissorTest(false);return true;
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.world?.dispose();this.renderer.dispose();this.renderer.domElement.remove();this.host.classList.remove('depthsWebGL')}
}
