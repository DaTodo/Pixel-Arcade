// Runtime for the Studio's shared, declarative level events.
// State is per floor/run; the original campaign remains immutable.
export const cellKeyAt=(x,y)=>Math.floor(x)+','+Math.floor(y);
export function studioBlocked(map,x,y){return map.studioSolids?.has(cellKeyAt(x,y))||false}
export function studioRouteBlocked(map,x,y){return studioBlocked(map,x,y)||map.studioLockedDoors?.has(cellKeyAt(x,y))||false}
export function studioPathBlocked(map,a,b,r=.2){
 if(!map.studioSolids?.size&&!map.studioLockedDoors?.size)return false;
 const dx=b.x-a.x,dy=b.y-a.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.1));
 for(let i=1;i<=n;i++){const x=a.x+dx*i/n,y=a.y+dy*i/n;if([[-r,-r],[-r,r],[r,-r],[r,r]].some(([u,v])=>studioRouteBlocked(map,x+u,y+v)))return true}
 return false;
}
export class StudioRuntime{
 constructor(floor,map,doors){
  this.map=map;this.doors=doors;
  this.events=(floor.triggers||[]).map(event=>({event,fired:false,inside:false}));
  map.studioSolids=new Set((floor.decorations||[]).filter(d=>d.solid).map(d=>d.cell.join(',')));
  map.studioLockedDoors=new Set();
  for(const {event:e} of this.events)if(e.action==='open-door'&&e.lockOnStart){
   const door=this.findDoor(e);if(door){door.studioLocked=true;map.studioLockedDoors.add(e.target.join(','))}
  }
 }
 findDoor(event){return this.doors.find(d=>cellKeyAt(d.x,d.y)===event.target?.join(','))}
 update(player,flags,{message,openDoor}){
  for(const state of this.events){
   const e=state.event,inside=cellKeyAt(player.x,player.y)===e.cell.join(',');
   if(!inside){state.inside=false;continue}
   // A conditional event can still activate if its item is collected while inside.
   if(state.inside||(state.fired&&e.once)||e.condition&&flags[e.condition]!==true)continue;
   state.inside=true;state.fired=true;
   if(e.action==='open-door'){
    const door=this.findDoor(e);
    if(door){door.studioLocked=false;this.map.studioLockedDoors.delete(e.target.join(','));openDoor(door)}
   }
   if(e.message)message(e.message);
  }
 }
}
