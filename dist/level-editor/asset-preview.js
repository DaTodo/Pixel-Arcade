import {monsterRig,poseMonster} from '../assets/3d/monster-animation.js';
import {studioPose} from '../assets/3d/studio-animation.js';
// On-demand WebGL preview. Game meshes remain owned by their own renderer.
import {ModelLibrary} from '../assets/3d/model-library.js';
import {MaterialLibrary} from '../assets/3d/material-library.js';
export class AssetPreview{
 constructor(host,status){this.host=host;this.status=status;this.epoch=0;this.angle=.6;this.drag=null;this.id=null;this.baseScale=1}
 async show({kind,id,pack,assets,visual,pose}){
  const token=++this.epoch;this.release();this.id=id;this.status.textContent='Loading preview…';
  try{
   const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');if(token!==this.epoch)return;
   const renderer=this.renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(Math.max(200,this.host.clientWidth),250);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;this.host.replaceChildren(renderer.domElement);
   const scene=this.scene=new T.Scene();scene.background=new T.Color(0x151e27);const camera=this.camera=new T.PerspectiveCamera(40,renderer.domElement.width/renderer.domElement.height,.01,100);scene.add(new T.HemisphereLight(0xc9e9ff,0x6e5141,2.1));const light=new T.DirectionalLight(0xffefd8,3);light.position.set(3,5,4);scene.add(light);
   const group=this.group=new T.Group();scene.add(group);
   let root;
   if(kind==='material'){this.materials=new MaterialLibrary(T,renderer.capabilities.getMaxAnisotropy(),assets);this.geometry=new T.SphereGeometry(.9,48,32);root=new T.Mesh(this.geometry,this.materials.material(id))}
   else {const library=this.models=new ModelLibrary(T);root=await library.create(pack,id,assets)}
   if(token!==this.epoch)return;
   const box=new T.Box3().setFromObject(root),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),max=Math.max(size.x,size.y,size.z);if(!Number.isFinite(max)||max<=0)throw Error('No visible geometry');root.position.sub(center);group.add(root);this.baseScale=1.8/max;this.setVisual(id,visual);this.rig=monsterRig(root);this.pose=pose||'IDLE';
   const canvas=renderer.domElement;canvas.style.touchAction='none';canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);this.drag=e.clientX});canvas.addEventListener('pointermove',e=>{if(this.drag!==null){this.angle+=(e.clientX-this.drag)*.012;this.drag=e.clientX}});for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>this.drag=null);
   let last=performance.now(),distance=0;const frame=()=>{if(token!==this.epoch)return;const now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now;distance+=dt*(this.pose==='CHASE'?4:1.5);if(this.rig)poseMonster(this.rig,studioPose({time:now/1000,distance,moving:['PATROL','CHASE'].includes(this.pose),state:this.pose,look:Math.sin(now/500)*.7},this.visual),dt);camera.position.set(Math.sin(this.angle)*4.4,1.5,Math.cos(this.angle)*4.4);camera.lookAt(0,0,0);renderer.render(scene,camera);this.raf=requestAnimationFrame(frame)};frame();this.status.textContent=this.rig?'Drag to rotate · choose a pose above.':'Drag to rotate · model has no supported animation rig.';
  }catch(e){if(token===this.epoch){this.release();this.status.textContent='Preview unavailable: '+e.message}}
 }
 setVisual(id,visual){if(id!==this.id||!this.group)return;this.visual=visual;this.group.scale.setScalar(this.baseScale*(visual?.scale||1));this.group.rotation.y=(visual?.yaw||0)*Math.PI/180;this.group.position.y=visual?.lift||0}
 setPose(pose){this.pose=pose}
 release(){this.rig=null;cancelAnimationFrame(this.raf);this.models?.dispose();this.materials?.dispose();this.geometry?.dispose();this.renderer?.dispose();this.renderer?.forceContextLoss();this.models=this.materials=this.geometry=this.renderer=null;this.drag=null;this.group=null;this.id=null;this.host.replaceChildren()}
 close(){this.epoch++;this.release();this.status.textContent='Select an asset to preview.'}
}
