// Common Three.js infrastructure for every 3D game. Theme modules select
// geometry, lighting, camera parameters and HUD layout; they do not own GPU plumbing.
import {ModelLibrary} from '../assets/3d/model-library.js';
import {buildStudioExtras} from '../studio-extras.js';
import {objectVisualSpec,buildObjectVisual,exitLabel} from '../studio-object-visual.js';
export const THREE_URL='https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
export async function loadThree(){return import(THREE_URL)}
export class Scene3D{
 constructor(T,{background,fog,camera,library=null}){
  this.T=T;this.scene=new T.Scene();this.scene.background=new T.Color(background);this.scene.fog=new T.Fog(...fog);
  this.camera=new T.PerspectiveCamera(...camera);
  this.models=library||new ModelLibrary(T);this.disposed=false;this.epoch=0;
  this.materials=[];this.geometries=[];this.textures=[];this.batches=new Map();
  this.box=new T.BoxGeometry(1,1,1);this.geometries.push(this.box);
 }
 material(color,options={}){const m=new this.T.MeshStandardMaterial({color,roughness:.83,...options});this.materials.push(m);return m}
 batchBox(mat,x,y,z,w,h,d,yaw=0,cast=true){
  const key=mat.uuid+':'+cast;if(!this.batches.has(key))this.batches.set(key,{mat,cast,items:[]});
  this.batches.get(key).items.push([x,y,z,w,h,d,yaw]);
 }
 flushBoxes(parent=this.scene){
  const T=this.T,o=new T.Object3D();
  for(const {mat,cast,items} of this.batches.values()){
   const mesh=new T.InstancedMesh(this.box,mat,items.length);
   items.forEach(([x,y,z,w,h,d,yaw],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,yaw,0);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});
   mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh);
  }
  this.batches.clear();
 }
 // The same coordinate convention is used by player movement, all cameras and models.
 cameraPose(player,unit,height,pitch=0,order='XYZ'){
  this.camera.position.set(player.x*unit,height,player.y*unit);
  this.camera.rotation.set(pitch,-player.angle-Math.PI/2,0,order);
 }
 attachExtras(game,parent,unit,ground){
  this.studioExtras?.dispose();this.studioExtras=null;
  if(game.floor?.decorations?.length||game.floor?.lights?.length)this.studioExtras=buildStudioExtras(this.T,parent,game.floor,this.models,unit,ground);
 }
 updateExtras(game,time){this.studioExtras?.update(time,game.map.studioLightStates,game.map.studioConsumed)}
 styledObject({game,parent,style,kind,type,anchor,material,unit,materialFor,assets,exact=false}){
  const epoch=this.epoch,spec=objectVisualSpec(game,kind,type);
  return buildObjectVisual(this.T,parent,{style,...spec,anchor,baseOffset:spec.offset,baseLift:spec.lift,unit,geometry:this.box,material,models:this.models,assets,materialFor,alive:()=>!this.disposed&&this.epoch===epoch,exact,addLabel:(...args)=>exitLabel(this.T,...args,this)});
 }
 disposeScene(){
  if(this.disposed)return false;this.disposed=true;this.epoch++;this.studioExtras?.dispose();this.models.dispose();
  this.surfaceLibrary?.dispose();this.assets?.dispose();
  for(const group of [this.materials,this.geometries,this.textures])for(const resource of group)resource.dispose();
  this.scene.clear();this.batches.clear();return true;
 }
}
// Shared WebGL canvas setup and resolution calculation. Quality caps remain
// configurable because the horror game uses different shadow/viewport settings.
export function createViewport(T,host,{id,exposure,shadows=false,dataset={},onLost}={}){
 const r=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 try{
  r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=exposure;
  r.shadowMap.enabled=shadows;r.shadowMap.type=T.PCFSoftShadowMap;
  r.domElement.id=id;Object.assign(r.domElement.dataset,dataset);r.domElement.setAttribute('aria-hidden','true');
  if(onLost)r.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost()});
  host.prepend(r.domElement);return r;
 }catch(error){disposeViewport(r);throw error}
}
export function viewportSize(host,quality,caps){
 const r=host.getBoundingClientRect(),w=Math.max(1,Math.floor(Math.min(r.width,r.height*5/3))),h=Math.max(1,Math.round(w*3/5));
 const [ratio,maxWidth]=caps[quality]||caps.medium;
 const dpr=Math.min(globalThis.devicePixelRatio||1,ratio,maxWidth/w);
 return {w,h,dpr,key:[w,h,dpr,quality].join(','),visible:r.width>0&&r.height>0};
}
export function resizeViewport(renderer,{w,h,dpr}){renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)}
export function disposeViewport(renderer){renderer?.dispose();renderer?.domElement.remove()}
