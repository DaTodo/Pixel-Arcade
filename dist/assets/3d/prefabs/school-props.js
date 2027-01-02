// Reusable static 3D props assembled from box meshes.
// Each part: [material key, local x, height, local z, width, height, depth, optional yaw].
// Dimensions are in world units and preserve After the Bell's existing collision sizes.
export const SCHOOL_PROPS={
 locker:[
  ['metal',0,1.08,0,.68,2.16,.49],
  ['dark',0,1.08,.253,.64,.03,.023],
  ...Array.from({length:4},(_,j)=>['dark',0,1.78+j*.06,.254,.40,.018,.024]),
  ['dark',.24,1.12,.27,.06,.18,.05],
  ['trim',-.309,1.08,.247,.012,2.02,.012],
  ['trim',.309,1.08,.247,.012,2.02,.012],
  ['trim',0,.076,.247,.62,.016,.014]
 ],
 desk:[
  ['wood',0,.81,0,.68,.11,1.12],
  ...[-.25,.25].flatMap(x=>[-.43,.43].map(z=>['trim',x,.37,z,.065,.74,.065])),
  ['trim',0,.715,-.43,.55,.07,.045],
  ['trim',0,.32,.43,.53,.045,.045],
  ['paper',0,.88,0,.32,.025,.41,.12]
 ]
};

// Rotate every part about the prefab's origin, then queue the existing
// instanced-mesh renderer. Material keys are supplied by the scene.
export function placeSchoolProp(renderer,name,materials,x,z,yaw=0){
 if(!Object.hasOwn(SCHOOL_PROPS,name))throw new Error('Unknown school prop: '+name);
 const c=Math.cos(yaw),s=Math.sin(yaw);
 for(const [key,lx,ly,lz,sx,sy,sz,angle=0] of SCHOOL_PROPS[name]){
  if(!materials[key])throw new Error('Missing prop material: '+key);
  renderer.put(materials[key],x+c*lx+s*lz,ly,z+c*lz-s*lx,sx,sy,sz,yaw+angle);
 }
}
