// Shared 3D decorations and lights used by Studio and the two game renderers.
// Collision and AI remain in each game's simulation.
export function lightStrengthAt(light,t,index=0){
 return light.intensity*(1-light.flicker*(.25+.25*Math.sin(t*13.1+index*2.4)+.17*Math.sin(t*23.7+index)));
}
export function modelBounds(T,root){
 const size=new T.Box3().setFromObject(root).getSize(new T.Vector3()),longest=Math.max(size.x,size.y,size.z);
 if(!Number.isFinite(longest)||longest<=0)throw Error('Empty decoration mesh');
 return [size.x,size.y,size.z].map(n=>Math.max(.001,n/longest));
}
export function fitDecoration(T,root,extent){
 const box=new T.Box3().setFromObject(root),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
 const longest=Math.max(size.x,size.y,size.z);if(!Number.isFinite(longest)||longest<=0)throw Error('Empty decoration mesh');
 const k=extent/longest,holder=new T.Group();root.scale.multiplyScalar(k);root.position.multiplyScalar(k);root.position.sub(new T.Vector3(center.x*k,box.min.y*k,center.z*k));holder.add(root);return holder;
}
export function buildStudioExtras(T,parent,f,models,unit,ground=()=>0,{onFallback,onReady}={}){
 const group=new T.Group();parent.add(group);let disposed=false;
 const lights=(f?.lights||[]).map((l,i)=>{const light=new T.PointLight(l.color,l.intensity*unit*unit/6,l.range*unit,2);light.position.set(l.x*unit,(ground(l.x,l.y)+l.height)*unit,l.y*unit);group.add(light);return {light,settings:l,index:i}});
 const entities=[];
 for(const [index,d] of (f?.decorations||[]).entries()){
  const node=new T.Group();node.position.set(d.x*unit,(ground(d.x,d.y)+d.lift)*unit,d.y*unit);node.rotation.y=d.rotation*Math.PI/180;node.userData.cell=d.cell;node.userData.placement={group:"decorations",index};group.add(node);entities.push({node,d,index});
  const fallback=onFallback?.(node,d);
  models.create(d.pack,d.model,f.assetLibrary).then(root=>{if(disposed)return;const fit=fitDecoration(T,root,d.scale*unit);if(fallback)node.remove(fallback);node.add(fit);onReady?.(node,d)}).catch(()=>{});
 }
 return {group,update(t,states,consumed){for(const {node,d,index} of entities){node.visible=!consumed?.has(index);/* animate visual only, not physics */if(d.components?.animation==='spin')node.rotation.y=d.rotation*Math.PI/180+t;else if(d.components?.animation==='bob')node.position.y=(ground(d.x,d.y)+d.lift+Math.sin(t*3)*.06)*unit}for(const {light,settings,index} of lights)light.intensity=states?.get(settings.cell.join(','))===false?0:lightStrengthAt(settings,t,index)*unit*unit/6},dispose(){disposed=true;group.removeFromParent();group.clear()}};
}
