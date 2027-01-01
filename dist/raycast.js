// Small reusable grid raycaster: perpendicular distance, collision and projection.
export const FOV_PLANE=.70;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const wallAt=(map,x,y)=>!map[Math.floor(y)]||map[Math.floor(y)][Math.floor(x)]!==0;
export function canOccupy(map,x,y,r=.19){
 return !wallAt(map,x-r,y-r)&&!wallAt(map,x-r,y+r)&&!wallAt(map,x+r,y-r)&&!wallAt(map,x+r,y+r);
}
export function moveBody(map,p,dx,dy,r=.19){
 if(canOccupy(map,p.x+dx,p.y,r))p.x+=dx;
 if(canOccupy(map,p.x,p.y+dy,r))p.y+=dy;
}
export function castRay(map,x,y,rx,ry){
 let ix=Math.floor(x),iy=Math.floor(y);
 const dx=Math.abs(rx)<1e-10?1e30:Math.abs(1/rx),dy=Math.abs(ry)<1e-10?1e30:Math.abs(1/ry);
 const sx=rx<0?-1:1,sy=ry<0?-1:1;
 let tx=(rx<0?x-ix:ix+1-x)*dx,ty=(ry<0?y-iy:iy+1-y)*dy,side=0,t=0;
 for(let i=0;i<128;i++){
  if(tx<ty){t=tx;tx+=dx;ix+=sx;side=0}else{t=ty;ty+=dy;iy+=sy;side=1}
  if(wallAt(map,ix,iy)){let u=side===0?y+t*ry:x+t*rx;u-=Math.floor(u);return {distance:Math.max(.035,t),side,u,x:ix,y:iy}}
 }
 return {distance:64,side:0,u:0,x:ix,y:iy};
}
export function lineOfSight(map,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
 return d<.01||castRay(map,a.x,a.y,dx/d,dy/d).distance>d-.03;
}
export function nextStep(map,start,target){
 const sx=Math.floor(start.x),sy=Math.floor(start.y),tx=Math.floor(target.x),ty=Math.floor(target.y);
 if(sx===tx&&sy===ty)return target;
 const queue=[[sx,sy,null]],seen=new Set([sx+','+sy]);
 for(let i=0;i<queue.length;i++){
  const [x,y,first]=queue[i];
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const nx=x+dx,ny=y+dy,k=nx+','+ny;
   if(seen.has(k)||wallAt(map,nx,ny))continue;
   const initial=first||{x:nx+.5,y:ny+.5};
   if(nx===tx&&ny===ty)return initial;
   seen.add(k);queue.push([nx,ny,initial]);
  }
 }
 return null;
}
export function cameraPoint(player,x,y,width,height){
 const dx=x-player.x,dy=y-player.y,cos=Math.cos(player.angle),sin=Math.sin(player.angle);
 const depth=dx*cos+dy*sin,lateral=-dx*sin+dy*cos;
 if(depth<=.045)return null;
 return {depth,x:width/2+lateral/depth*width/(2*FOV_PLANE),scale:height/depth};
}
