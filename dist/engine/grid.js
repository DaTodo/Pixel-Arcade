// Shared grid physics and navigation. Gameplay modules supply their geometry
// policies (terrain, doors, fixtures); the solver itself is game-independent.
import {studioBlocked,studioRouteBlocked,studioPathBlocked} from '../studio-runtime.js';
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const signedAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const angleTo=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
export const walkableTile=tile=>[0,5,6,7,8,9].includes(tile);
export const tileHeight=tile=>tile===5?.14:tile===6?.28:tile===7?.42:0;
export const groundHeight=(map,x,y)=>tileHeight(map[Math.floor(y)]?.[Math.floor(x)]);
export const stepAllowed=(map,x,y,nx,ny)=>Math.abs(groundHeight(map,x,y)-groundHeight(map,nx,ny))<=.145;
export const gridCell=(map,x,y)=>map[Math.floor(y)]?.[Math.floor(x)];
export const openTile=(map,x,y)=>walkableTile(gridCell(map,x,y));
export const copyGrid=map=>map.map(row=>row.slice());
export const cellKey=(x,y)=>Math.floor(x)+','+Math.floor(y);
export function circleOnGrid(map,x,y,r,open=openTile){
 return [[-r,-r],[-r,r],[r,-r],[r,r]].every(([a,b])=>open(map,x+a,y+b))&&!studioBlocked(map,x,y,r);
}
// The same axis-separated collision solver serves player and enemy bodies.
export function moveAxes(body,dx,dy,canMove){
 if(canMove(body.x+dx,body.y,body.x,body.y))body.x+=dx;
 if(canMove(body.x,body.y+dy,body.x,body.y))body.y+=dy;
 return body;
}
export function localDisplacement(angle,forward,strafe,travel){
 const n=Math.hypot(forward,strafe)||1,c=Math.cos(angle),s=Math.sin(angle);
 return {dx:(c*forward-s*strafe)*travel/n,dy:(s*forward+c*strafe)*travel/n};
}
// Shared breadth-first search, returning the entire path (excluding start).
// Endpoint/step rules preserve existing dungeon and school behavior.
export function gridPath(map,from,to,{open=openTile,step=()=>true,validateEndpoints=false}={}){
 const sx=Math.floor(from.x),sy=Math.floor(from.y),tx=Math.floor(to.x),ty=Math.floor(to.y);
 if(validateEndpoints&&(!open(map,sx,sy)||!open(map,tx,ty)||studioRouteBlocked(map,tx,ty)))return [];
 if(sx===tx&&sy===ty)return [];
 const key=(x,y)=>x+','+y,start=key(sx,sy),queue=[[sx,sy]],prev=new Map([[start,null]]);
 for(let i=0;i<queue.length;i++){
  const [x,y]=queue[i],k=key(x,y);
  if(x===tx&&y===ty){const path=[];let at=k;while(prev.get(at)!==null){const [u,v]=at.split(',').map(Number);path.push({x:u+.5,y:v+.5});at=prev.get(at)}return path.reverse()}
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const nx=x+dx,ny=y+dy,nk=key(nx,ny);
   if(prev.has(nk)||!open(map,nx,ny)||studioRouteBlocked(map,nx,ny)||!step(map,x,y,nx,ny)||studioPathBlocked(map,{x:x+.5,y:y+.5},{x:nx+.5,y:ny+.5}))continue;
   prev.set(nk,k);queue.push([nx,ny]);
  }
 }
 return [];
}
export function segmentDistance(x,y,{a,b}){
 const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
 return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
}
export function hingedLeaf(door,progress,direction,halfWidth){
 const xAxis=door.axis==='x',tx=xAxis?0:1,ty=xAxis?1:0,nx=ty,ny=tx;
 const hinge={x:door.x-tx*halfWidth,y:door.y-ty*halfWidth},a=progress*Math.PI/2;
 return [hinge,{x:hinge.x+2*halfWidth*(tx*Math.cos(a)+nx*direction*Math.sin(a)),y:hinge.y+2*halfWidth*(ty*Math.cos(a)+ny*direction*Math.sin(a))}];
}
export const approach=(value,target,amount)=>target>value?Math.min(target,value+amount):Math.max(target,value-amount);
