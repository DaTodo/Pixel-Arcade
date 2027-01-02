// Reusable line-of-sight and directional sensors. Game rules decide how much
// vision/hearing should raise suspicion, trigger a chase, or initiate combat.
import {studioSightBlocked} from '../studio-collision.js';
import {distance,angleTo,signedAngle} from './grid.js';
export const viewingAngle=(observer,target,lookOffset=0)=>Math.abs(signedAngle(angleTo(observer,target)-(observer.angle||0)-lookOffset));
export function clearSegment(a,b,step,blocked,{endpoints=false}={}){
 const n=Math.max(1,Math.ceil(distance(a,b)/step));
 for(let i=endpoints?0:1;i<=(endpoints?n:n-1);i++){
  const t=i/n;if(blocked(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,t))return false;
 }
 return true;
}
// All vision sensors respect Studio furniture and its individual collision
// bounds. The caller's world geometry policy handles its walls and doors.
export function hasSceneSight(map,a,b,{crouched=false,ignoreIndex=-1,geometryClear=()=>true}={}){
 return geometryClear()&&!studioSightBlocked(map,a,b,crouched,ignoreIndex);
}
