import {hasSceneSight} from './engine/perception.js';
import {studioPathBlocked} from './studio-runtime.js';
import {clamp,walkableTile,tileHeight,groundHeight,stepAllowed,circleOnGrid,moveAxes,gridPath,segmentDistance,hingedLeaf} from './engine/grid.js';
export {clamp,walkableTile,tileHeight,groundHeight,stepAllowed} from './engine/grid.js';
// Small reusable grid raycaster: perpendicular distance, collision and projection.
export const FOV_PLANE=.70;
// 0 flat floor, 1 stone wall, 2 door, 3 pillar, 4 stacked crates,
 // 5/6/7 walkable stone steps and landings.
// Tile 8 rubble, 9 shallow water, 10 waist-high barricade.
export const terrainCost=(map,x,y)=>{const tile=map[Math.floor(y)]?.[Math.floor(x)];return tile===8?2:tile===9?1.5:1};
export const surfaceHeight=(map,x,y)=>map[Math.floor(y)]?.[Math.floor(x)]===10?.42:groundHeight(map,x,y);
// Calculate terrain-adjusted movement distance for RPG turns.
export function movementCost(map,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);if(!length)return 0;
 const cuts=[0,1];for(const [start,delta] of [[a.x,dx],[a.y,dy]]){if(!delta)continue;for(let k=Math.floor(Math.min(start,start+delta))+1;k<Math.max(start,start+delta);k++){const t=(k-start)/delta;if(t>0&&t<1)cuts.push(t)}}
 cuts.sort((a,b)=>a-b);let cost=0;for(let i=1;i<cuts.length;i++){const t=(cuts[i]+cuts[i-1])/2;cost+=(cuts[i]-cuts[i-1])*length*terrainCost(map,a.x+dx*t,a.y+dy*t)}return cost;
}
export function pathBlockedByCover(map,a,b){if(studioPathBlocked(map,a,b))return true;const d=Math.hypot(b.x-a.x,b.y-a.y);for(let t=.05;t<d;t+=.05){const f=t/d;if(map[Math.floor(a.y+(b.y-a.y)*f)]?.[Math.floor(a.x+(b.x-a.x)*f)]===10)return true}return false}
export function coverBonus(map,a,b){
 const d=Math.hypot(b.x-a.x,b.y-a.y);for(let t=.05;t<d;t+=.05){if(d-t>1.3)continue;const f=t/d;if(map[Math.floor(a.y+(b.y-a.y)*f)]?.[Math.floor(a.x+(b.x-a.x)*f)]===10)return 2;}return 0;
}
export const wallAt=(map,x,y)=>!walkableTile(map[Math.floor(y)]?.[Math.floor(x)]);
// A doorway is an independent piece of geometry. The two stone jambs and
// lintel never move; the wooden slab rotates around its hinge.
export function doorSegments(door){
 const axis=door.axis||'x',nx=axis==='x'?1:0,ny=axis==='y'?1:0,tx=ny,ty=nx;
 const point=u=>({x:door.x+tx*u,y:door.y+ty*u});
 const [hinge,tip]=hingedLeaf({...door,axis},door.progress||0,door.swing||1,.32),end=point(.32);
 return [
  {a:point(-.5),b:hinge,kind:'jamb',door},
  {a:end,b:point(.5),kind:'jamb',door},
  {a:hinge,b:end,kind:'lintel',door},
  {a:hinge,b:tip,kind:'panel',door}
 ];
}
const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
export function doorHits(doors,x,y,rx,ry){
 const hits=[];
 for(const door of doors)for(const seg of doorSegments(door)){
  const sx=seg.b.x-seg.a.x,sy=seg.b.y-seg.a.y,den=cross(rx,ry,sx,sy);
  if(Math.abs(den)<1e-9)continue;
  const dx=seg.a.x-x,dy=seg.a.y-y,t=cross(dx,dy,sx,sy)/den,u=cross(dx,dy,rx,ry)/den;
  if(t>.015&&u>=-1e-8&&u<=1+1e-8)hits.push({...seg,distance:Math.max(.035,t),u:clamp(u,0,1),side:Math.abs(sx)>Math.abs(sy)?1:0,x:Math.floor(door.x),y:Math.floor(door.y)});
 }
 return hits.sort((a,b)=>a.distance-b.distance);
}
// Check body radius against walls, uneven terrain and door geometry.
export function canOccupy(map,x,y,r=.19,doors=[]){
 if(!circleOnGrid(map,x,y,r))return false;
 for(const d of doors)for(const seg of doorSegments(d))if(seg.kind!=='lintel'&&segmentDistance(x,y,seg)<r+.017)return false;
 return true;
}
// Move along each axis independently; prevents clipping when moving diagonally.
export function moveBody(map,p,dx,dy,r=.19,doors=[]){
 moveAxes(p,dx,dy,(x,y,px,py)=>stepAllowed(map,px,py,x,y)&&canOccupy(map,x,y,r,doors));
}
// With a door list, grid tile 2 is metadata rather than a wall. Rays hit
// the actual rotated slab/jambs, so visibility follows the swinging door.
// ===== RAYCAST =====
// Step through grid boundaries to find the first hit; optional doors participate in ray tests.
export function castRay(map,x,y,rx,ry,visit=null,doors=null,backgroundOnly=false){
 let ix=Math.floor(x),iy=Math.floor(y);
 const solid=doors===null?null:backgroundOnly?null:doorHits(doors,x,y,rx,ry).find(h=>h.kind!=='lintel');
 const dx=Math.abs(rx)<1e-10?1e30:Math.abs(1/rx),dy=Math.abs(ry)<1e-10?1e30:Math.abs(1/ry);
 const sx=rx<0?-1:1,sy=ry<0?-1:1;
 let tx=(rx<0?x-ix:ix+1-x)*dx,ty=(ry<0?y-iy:iy+1-y)*dy,side=0,t=0;
 for(let i=0;i<128;i++){
  if(tx<ty){t=tx;tx+=dx;ix+=sx;side=0}else{t=ty;ty+=dy;iy+=sy;side=1}
  if(solid&&solid.distance<t)return solid;
  if(visit)visit(ix,iy,t);
  if(wallAt(map,ix,iy)&&map[iy]?.[ix]!==10&&!(doors!==null&&map[iy]?.[ix]===2)){let u=side===0?y+t*ry:x+t*rx;u-=Math.floor(u);return {distance:Math.max(.035,t),side,u,x:ix,y:iy}}
 }
 return {distance:64,side:0,u:0,x:ix,y:iy};
}
// Check whether a target can be seen without intervening walls or closed door geometry.
export function lineOfSight(map,a,b,doors=null,ignoreIndex=-1){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
 if(d<.01)return true;
 if(!hasSceneSight(map,a,b,{ignoreIndex,geometryClear:()=>castRay(map,a.x,a.y,dx/d,dy/d,null,doors).distance>d-.03}))return false;
 // Raised ground can screen a low, crouching target behind a riser.
 const az=groundHeight(map,a.x,a.y)+(a.crouched?.34:.5),bz=groundHeight(map,b.x,b.y)+(b.crouched?.34:.5);
 for(let t=.10;t<d-.05;t+=.10){const f=t/d;if(surfaceHeight(map,a.x+dx*f,a.y+dy*f)>az+(bz-az)*f-.015)return false}
 return true;
}
// Find a path through the tile grid to an enemy target.
export function nextStep(map,start,target){
 const sx=Math.floor(start.x),sy=Math.floor(start.y),tx=Math.floor(target.x),ty=Math.floor(target.y);
 if(sx===tx&&sy===ty)return target;
 return gridPath(map,start,target,{step:stepAllowed})[0]||null;
}
// Project a world point onto the screen using current camera direction and field of view.
export function cameraPoint(player,x,y,width,height){
 const dx=x-player.x,dy=y-player.y,cos=Math.cos(player.angle),sin=Math.sin(player.angle);
 const depth=dx*cos+dy*sin,lateral=-dx*sin+dy*cos;
 if(depth<=.045)return null;
 return {depth,x:width/2+lateral/depth*width/(2*FOV_PLANE),scale:height/depth};
}

// Cast the same camera cone as the renderer, using normalized rays so the range
// is radial rather than a screen-depth limit. Remember the first visible wall.
export const cellKey=(x,y)=>Math.floor(x)+','+Math.floor(y);
// Cast visibility rays to discover cells within the carried light radius.
export function visibleCells(map,player,radius,rays=161,doors=null){
 const visible=new Set([cellKey(player.x,player.y)]);
 const cos=Math.cos(player.angle),sin=Math.sin(player.angle);
 for(let i=0;i<rays;i++){
  const cx=2*i/(rays-1)-1,rx=cos-sin*FOV_PLANE*cx,ry=sin+cos*FOV_PLANE*cx,len=Math.hypot(rx,ry);
  let screened=false;castRay(map,player.x,player.y,rx/len,ry/len,(x,y,d)=>{
   if(!screened&&d<radius&&y>=0&&y<map.length&&x>=0&&x<map[y].length)visible.add(cellKey(x,y));
   if(player.crouched&&map[y]?.[x]===10)screened=true;
  },doors);
 }
 return visible;
}
export function inSight(map,player,target,radius,doors=null){
 const dx=target.x-player.x,dy=target.y-player.y,dist=Math.hypot(dx,dy);
 if(dist>=radius)return false;
 if(dist<.05)return true;
 const cos=Math.cos(player.angle),sin=Math.sin(player.angle),depth=dx*cos+dy*sin,lateral=-dx*sin+dy*cos;
 return depth>0&&Math.abs(lateral)<=depth*FOV_PLANE&&lineOfSight(map,player,target,doors);
}


