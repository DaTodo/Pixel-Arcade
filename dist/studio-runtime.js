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
export const floorEvents=f=>[...(f.triggers||[]),...(f.decorations||[]).filter(d=>d.components?.interaction).map(d=>({...d.components.interaction,cell:d.cell}))];

export class StudioRuntime{
 constructor(floor,map,doors){
  this.map=map;this.doors=doors;this.goal=false;this.flags=new Map();this.counters=new Map();this.elapsed=0;this.floor=floor;
  this.events=(floor.triggers||[]).map(event=>({event,fired:false,inside:false}));
  this.entities=(floor.decorations||[]).map((d,index)=>({d,index,used:false})).filter(s=>s.d.components?.interaction);
  map.studioConsumed=new Set();
  attachStudioCollision(map,floor.decorations);
  map.studioLockedDoors=new Set();map.studioLightStates=new Map();
  for(const e of floorEvents(floor))for(const a of eventActions(e))if(a.action==='open-door'&&a.lockOnStart){
   const door=this.findDoor(a);if(door){door.studioLocked=true;map.studioLockedDoors.add(a.target.join(','))}
  }
 }
 findDoor(action){return this.doors.find(d=>cellKeyAt(d.x,d.y)===action.target?.join(','))}
 // State lives in the run, never in level JSON.
 matches(rules,mode='all'){
  if(!rules?.length)return true;
  const match=c=>c.type==='flag'?(this.flags.get(c.key)??false)===c.value:c.type==='counter'?(this.counters.get(c.key)??0)>=c.value:c.type==='item'?(this.inventory?.count(c.key)??0)>=c.value:this.elapsed>=c.value;
  return mode==='any'?rules.some(match):rules.every(match);
 }
 objectiveReady(){return this.matches(this.floor.objectiveConditions,this.floor.objectiveMatch)}
 perform(e,{message,openDoor,playSound,spawnEnemy,healPlayer,damagePlayer,awardScore}){
  const actions=eventActions(e),quest=actions.filter(a=>['grant-item','spend-item'].includes(a.action));
  if(quest.length&&!this.inventory?.applyQuestActions(quest)){message?.('Inventory requirement not met.');return false}
  for(const a of actions){
   if(a.action==='open-door'){
    const door=this.findDoor(a);if(door){door.studioLocked=false;this.map.studioLockedDoors.delete(a.target.join(','));openDoor?.(door)}
   }else if(a.action==='play-sound')playSound?.(a,e);
   else if(a.action==='set-light')this.map.studioLightStates.set(a.target.join(','),a.enabled);
   else if(a.action==='spawn-enemy')spawnEnemy?.(a.target);
   else if(a.action==='complete-objective')this.goal=true;
   else if(a.action==='set-flag')this.flags.set(a.key,a.value);
   else if(a.action==='add-counter')this.counters.set(a.key,Math.max(0,Math.min(1000000,(this.counters.get(a.key)||0)+a.amount)));
   else if(a.action==='heal-player')healPlayer?.(a.amount);
   else if(a.action==='damage-player'){if(damagePlayer?.(a.amount)===false)return true}
   else if(a.action==='award-score')awardScore?.(a.amount);
   if(a.message)message?.(a.message);else if(a.action==='grant-item')message?.('Collected '+a.itemName);
  }
  return true;
 }
 target(player,canReach,range=3){
  return this.entities.filter(s=>{const e=s.d.components.interaction;return (!s.used||!e.once)&&Math.hypot(player.x-s.d.x,player.y-s.d.y)<=Math.min(e.range,range)&&canReach(s.d)}).sort((a,b)=>Math.hypot(player.x-a.d.x,player.y-a.d.y)-Math.hypot(player.x-b.d.x,player.y-b.d.y))[0];
 }
 interact(state,callbacks){
  if(!state)return false;const e=state.d.components.interaction;
  if(state.used&&e.once)return false;
  if(!this.matches(e.conditions,e.match)){callbacks.message?.('Requirements not met.');return true}
  if(!this.perform({...e,x:state.d.x,y:state.d.y,cell:state.d.cell},callbacks))return true;state.used=true;
  if(e.consume)this.map.studioConsumed.add(state.index);return true;
 }
 update(player,flags,callbacks,dt=0){
  this.elapsed+=Math.max(0,dt);
  for(const state of this.events){
   const e=state.event,inside=e.on==='start'||e.on==='timer'&&this.elapsed>=e.delay||(!['start','timer'].includes(e.on)&&cellKeyAt(player.x,player.y)===e.cell.join(','));
   if(!inside){state.inside=false;continue}
   const condition=e.condition==='studioGoal'?this.goal:flags[e.condition];
   if(state.inside||(state.fired&&e.once)||e.condition&&condition!==true||!this.matches(e.conditions,e.match))continue;
   state.inside=true;if(this.perform(e,callbacks))state.fired=true;
  }
 }
}
