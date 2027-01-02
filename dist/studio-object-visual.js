// Shared rendering of Studio-configured gameplay objects. All dimensions
// below are map-cell units. The replacement never changes the gameplay role.
import {fitDecoration} from './studio-extras.js';
export function objectVisualSpec(game,kind,type){
 if(kind==='exit')return game==='bell'?{size:[.68,.95,.07],offset:[0,-.21]}:{size:[.88,.96,.10],offset:[0,0]};
 if(kind==='door')return game==='bell'?{size:[.68,2.45/2.65,.10/2.65]}:{size:[.64,.78,.045]};
 if(kind==='terrain')return {size:({3:[1,1,1],4:[1,1,1],8:[.78,.16,.76],9:[.98,.03,.98],10:[.98,.42,.98]})[type]||[1,1,1]};
 if(kind==='chest')return {size:[.65,.41,.40]};
 if(kind==='item')return {size:[.18,.30,.18]};
 if(kind==='prop')return {size:({locker:[.49/2.65,.84,.68/2.65],desk:[.68/2.65,.30,1.12/2.65],light:[.49,.06,.14],sign:[.62,.16,.03],breaker:[.20,.29,.11]})[type]||[.4,.4,.4],lift:({light:1.12,sign:.74,breaker:.29})[type]||0};
 return {size:[.5,.5,.5]};
}
// Fit a moving door leaf exactly to existing hinge geometry; unlike scenery,
// its collision dimensions cannot safely be set independently of the leaf.
function exactFit(T,model,size){
 const b=new T.Box3().setFromObject(model),d=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
 if([d.x,d.y,d.z].some(n=>!Number.isFinite(n)||n<=0))throw Error('Empty door model');
 const k=new T.Vector3(size[0]/d.x,size[1]/d.y,size[2]/d.z),g=new T.Group();
 model.scale.multiply(k);model.position.multiply(k);model.position.sub(new T.Vector3(c.x*k.x,b.min.y*k.y,c.z*k.z));g.add(model);return g;
}
export function buildObjectVisual(T,parent,{style={},size,unit,geometry,material,models,assets,materialFor,alive=()=>true,exact=false,baseOffset=[0,0],baseLift=0,addLabel,anchor=[0,0,0]}){
 const root=new T.Group(),panel=new T.Group(),content=new T.Group();parent.add(root);root.add(panel);panel.add(content);
 const dim=size.map(n=>n*unit),scale=style.scale??1,offset=style.offset||[0,0];
 root.position.set(anchor[0]+(baseOffset[0]+offset[0])*unit,anchor[1]+(baseLift+(style.lift||0))*unit,anchor[2]+(baseOffset[1]+offset[1])*unit);
 root.rotation.y=(style.yaw||0)*Math.PI/180;root.scale.setScalar(scale);
 const mat=style.material?materialFor(style.material):material;
 const placeholder=new T.Mesh(geometry,mat);placeholder.position.y=dim[1]/2;placeholder.scale.set(...dim);placeholder.castShadow=true;placeholder.receiveShadow=true;content.add(placeholder);
 let ready=Promise.resolve(false);
 if(style.model)ready=models.create(style.pack,style.model,assets).then(model=>{
  if(!alive())return false;
  const fit=exact?exactFit(T,model,dim):fitDecoration(T,model,Math.max(...dim));
  if(style.material)model.traverse(o=>{if(o.isMesh)o.material=mat});
  content.remove(placeholder);content.add(fit);return true;
 }).catch(()=>false);
 if(style.label&&addLabel)addLabel(root,style.label,Math.max(dim[0],.35*unit),dim[1]+.08*unit,dim[2]/2+.012);
 return {root,panel,content,ready,width:dim[0],height:dim[1],style,progress:0};
}
// A visual exit opens smoothly once the objective is satisfied. The game
// still decides whether passing/interacting completes the level.
export function exitPose(animation,p,width,height){
 const angle=p*Math.PI/2;
 if(animation==='swing')return {x:-width/2+width/2*Math.cos(angle),y:0,z:-width/2*Math.sin(angle),yaw:angle};
 if(animation==='slide')return {x:width*p,y:0,z:0,yaw:0};
 if(animation==='lift')return {x:0,y:height*p,z:0,yaw:0};
 return {x:0,y:0,z:0,yaw:0};
}
export function updateStyledExit(entry,unlocked,dt){
 if(!entry)return;entry.progress=Math.max(0,Math.min(1,entry.progress+(unlocked?1:-1)*Math.max(0,dt)*1.6));
 const p=exitPose(entry.style.animation,entry.progress,entry.width,entry.height);entry.panel.position.set(p.x,p.y,p.z);entry.panel.rotation.y=p.yaw;
}
export function exitLabel(T,parent,text,width,height,z,resources){
 if(typeof document==='undefined')return;
 const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');if(!ctx)return;
 ctx.fillStyle='#152325';ctx.fillRect(0,0,512,128);ctx.fillStyle='#baffc5';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 56px sans-serif';ctx.fillText(text,256,64,480);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const mat=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),geo=new T.PlaneGeometry(width,width*.25),m=new T.Mesh(geo,mat);m.position.set(0,height,z);parent.add(m);resources.materials.push(mat);resources.geometries.push(geo);resources.textures.push(tex);
}
