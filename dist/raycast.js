import {studioSightBlocked} from './studio-collision.js';
import {studioBlocked,studioRouteBlocked,studioPathBlocked} from './studio-runtime.js';
// Small reusable grid raycaster: perpendicular distance, collision and projection.
export const FOV_PLANE=.70;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// 0 flat floor, 1 stone wall, 2 door, 3 pillar, 4 stacked crates,
 // 5/6/7 walkable stone steps and landings.
export const walkableTile=tile=>[0,5,6,7,8,9].includes(tile);
export const tileHeight=tile=>tile===5?.14:tile===6?.28:tile===7?.42:0;
export const groundHeight=(map,x,y)=>tileHeight(map[Math.floor(y)]?.[Math.floor(x)]);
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
export const stepAllowed=(map,x,y,nx,ny)=>Math.abs(groundHeight(map,x,y)-groundHeight(map,nx,ny))<=.145;
// A doorway is an independent piece of geometry. The two stone jambs and
// lintel never move; the wooden slab rotates around its hinge.
export function doorSegments(door){
 const axis=door.axis||'x',nx=axis==='x'?1:0,ny=axis==='y'?1:0,tx=ny,ty=nx;
 const point=u=>({x:door.x+tx*u,y:door.y+ty*u});
 const hinge=point(-.32),end=point(.32),angle=(door.progress||0)*Math.PI/2,sign=door.swing||1;
 const tip={x:hinge.x+.64*(tx*Math.cos(angle)+nx*sign*Math.sin(angle)),y:hinge.y+.64*(ty*Math.cos(angle)+ny*sign*Math.sin(angle))};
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
function segmentDistance(x,y,{a,b}){
 const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy,t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(len||1),0,1);
 return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
}
// Check body radius against walls, uneven terrain and door geometry.
export function canOccupy(map,x,y,r=.19,doors=[]){
 if(studioBlocked(map,x,y,r))return false;
 if(wallAt(map,x-r,y-r)||wallAt(map,x-r,y+r)||wallAt(map,x+r,y-r)||wallAt(map,x+r,y+r))return false;
 for(const d of doors)for(const seg of doorSegments(d))if(seg.kind!=='lintel'&&segmentDistance(x,y,seg)<r+.017)return false;
 return true;
}
// Move along each axis independently; prevents clipping when moving diagonally.
export function moveBody(map,p,dx,dy,r=.19,doors=[]){
 if(stepAllowed(map,p.x,p.y,p.x+dx,p.y)&&canOccupy(map,p.x+dx,p.y,r,doors))p.x+=dx;
 if(stepAllowed(map,p.x,p.y,p.x,p.y+dy)&&canOccupy(map,p.x,p.y+dy,r,doors))p.y+=dy;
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
 if(studioSightBlocked(map,a,b,false,ignoreIndex))return false;
 if(castRay(map,a.x,a.y,dx/d,dy/d,null,doors).distance<=d-.03)return false;
 // Raised ground can screen a low, crouching target behind a riser.
 const az=groundHeight(map,a.x,a.y)+(a.crouched?.34:.5),bz=groundHeight(map,b.x,b.y)+(b.crouched?.34:.5);
 for(let t=.10;t<d-.05;t+=.10){const f=t/d;if(surfaceHeight(map,a.x+dx*f,a.y+dy*f)>az+(bz-az)*f-.015)return false}
 return true;
}
// Find a path through the tile grid to an enemy target.
export function nextStep(map,start,target){
 const sx=Math.floor(start.x),sy=Math.floor(start.y),tx=Math.floor(target.x),ty=Math.floor(target.y);
 if(sx===tx&&sy===ty)return target;
 const queue=[[sx,sy,null]],seen=new Set([sx+','+sy]);
 for(let i=0;i<queue.length;i++){
  const [x,y,first]=queue[i];
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const nx=x+dx,ny=y+dy,k=nx+','+ny;
   if(seen.has(k)||wallAt(map,nx,ny)||studioRouteBlocked(map,nx,ny)||!stepAllowed(map,x,y,nx,ny)||studioPathBlocked(map,{x:x+.5,y:y+.5},{x:nx+.5,y:ny+.5}))continue;
   const initial=first||{x:nx+.5,y:ny+.5};
   if(nx===tx&&ny===ty)return initial;
   seen.add(k);queue.push([nx,ny,initial]);
  }
 }
 return null;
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


