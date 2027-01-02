import {attachStudioCollision,bodyBlocked} from './studio-collision.js';
// Runtime for the Studio's shared, declarative level events.
// State is per floor/run; the original campaign remains immutable.
export const cellKeyAt=(x,y)=>Math.floor(x)+','+Math.floor(y);
export function studioBlocked(map,x,y,r=0){return bodyBlocked(map,x,y,r)||(!map.studioBoxes&&map.studioSolids?.has(cellKeyAt(x,y)))||false}
export function studioRouteBlocked(map,x,y){return studioBlocked(map,x+.5,y+.5,.2)||map.studioLockedDoors?.has(cellKeyAt(x,y))||false}
export function studioPathBlocked(map,a,b,r=.2){
 if(!map.studioBoxes?.length&&!map.studioSolids?.size&&!map.studioLockedDoors?.size)return false;
 const dx=b.x-a.x,dy=b.y-a.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.1));
 for(let i=1;i<=n;i++){const x=a.x+dx*i/n,y=a.y+dy*i/n;if(studioBlocked(map,x,y,r)||[[-r,-r],[-r,r],[r,-r],[r,r]].some(([u,v])=>map.studioLockedDoors?.has(cellKeyAt(x+u,y+v))))return true}
 return false;
}
export const eventActions=e=>e.actions||[e];
export class StudioRuntime{
 constructor(floor,map,doors){
  this.map=map;this.doors=doors;this.goal=false;
  this.events=(floor.triggers||[]).map(event=>({event,fired:false,inside:false}));
  attachStudioCollision(map,floor.decorations);
  map.studioLockedDoors=new Set();map.studioLightStates=new Map();
  for(const {event:e} of this.events)for(const a of eventActions(e))if(a.action==='open-door'&&a.lockOnStart){
   const door=this.findDoor(a);if(door){door.studioLocked=true;map.studioLockedDoors.add(a.target.join(','))}
  }
 }
 findDoor(action){return this.doors.find(d=>cellKeyAt(d.x,d.y)===action.target?.join(','))}
 update(player,flags,{message,openDoor,playSound,spawnEnemy}){
  for(const state of this.events){
   const e=state.event,inside=e.on==='start'||cellKeyAt(player.x,player.y)===e.cell.join(',');
   if(!inside){state.inside=false;continue}
   const condition=e.condition==='studioGoal'?this.goal:flags[e.condition];
   if(state.inside||(state.fired&&e.once)||e.condition&&condition!==true)continue;
   state.inside=true;state.fired=true;
   for(const a of eventActions(e)){
    if(a.action==='open-door'){
     const door=this.findDoor(a);
     if(door){door.studioLocked=false;this.map.studioLockedDoors.delete(a.target.join(','));openDoor(door)}
    }else if(a.action==='play-sound')playSound?.(a,e);
    else if(a.action==='set-light')this.map.studioLightStates.set(a.target.join(','),a.enabled);
    else if(a.action==='spawn-enemy')spawnEnemy?.(a.target);
    else if(a.action==='complete-objective')this.goal=true;
    if(a.message)message(a.message);
   }
  }
 }
}
