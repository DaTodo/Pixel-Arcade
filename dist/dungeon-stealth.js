// Perception and sound are independent of combat RNG. Distances are in map tiles.
import {clamp,lineOfSight,walkableTile} from './raycast.js';
import {lightProfiles,lightStrength} from './dungeon-lighting.js';
export const stealthRules=Object.freeze({
 range:3.6,halfAngle:Math.PI*50/180,peripheralAngle:Math.PI*77/180,
 close:1.08,crouchClose:.76,reach:1.6,search:4.2,
 walkSpeed:2.45,crouchSpeed:1.04,walkNoise:2.85,crouchNoise:.90,
 walkStep:.38,crouchStep:.42,doorNoise:4.2,crouchDoorNoise:2.6,
 chestNoise:2.4,crouchChestNoise:1.5,suspicious:.24,investigate:.44,sneakLimit:.24
});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const signedAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Sample visibility using facing, cover, lighting and line of sight.
export function visionSample(map,enemy,player,doors=null,profile=lightProfiles.torch,torches=[]){
 const dx=player.x-enemy.x,dy=player.y-enemy.y,d=Math.hypot(dx,dy);
 const angle=Math.abs(signedAngle(Math.atan2(dy,dx)-(enemy.angle||0)));
 const stealth=player.stealthFactor??1,close=d<=(player.crouched?Math.max(.64,stealthRules.crouchClose*clamp(stealth,.85,1.12)):stealthRules.close);
 if(d>stealthRules.range||!lineOfSight(map,enemy,player,doors))return {direct:false,close:false,signal:0,exposure:0,visible:false};
 // The flame itself is visible even in a dark room; nearby fixed torches
 // illuminate the crouching adventurer as well. No darkness is absolute cover.
 let ambient=0;
 for(const torch of torches){const td=distance(torch,player);if(td<1.65&&lineOfSight(map,torch,player,doors))ambient=Math.max(ambient,1-td/1.65)}
 const exposure=clamp(.24+.62*lightStrength(d,profile)+.48*ambient,0,1);
 const range=(player.crouched?2.65:3.35)+.25*ambient;
 const direct=d<=range&&angle<=stealthRules.halfAngle;
 const peripheral=angle<=stealthRules.peripheralAngle&&d<=2.1&&exposure>.48;
 const signal=close?4:direct?(0.60+1.55*exposure+0.65*(1-d/range))*(player.crouched?.62*stealth:1):peripheral?.40*exposure:0;
 return {direct,close,signal,exposure,visible:true};
}
// Boolean visibility used for discrete checks.
export function enemyCanSee(map,enemy,player,doors=null){
 const v=visionSample(map,enemy,player,doors);return v.close||v.direct;
}
// Approximate sound travel along corridors rather than straight through stone.
// A shut door costs extra distance; an open line of sight uses radial distance.
// Calculate sound travel through connected walkable cells rather than straight through walls.
export function soundDistance(map,source,listener,doors=null,max=6){
 const d=distance(source,listener);if(d>max)return Infinity;
 if(lineOfSight(map,source,listener,doors))return d;
 const sx=Math.floor(source.x),sy=Math.floor(source.y),tx=Math.floor(listener.x),ty=Math.floor(listener.y);
 const key=(x,y)=>x+','+y,start=key(sx,sy),best=new Map([[start,0]]),queue=[{x:sx,y:sy,cost:0}];
 while(queue.length){
  queue.sort((a,b)=>a.cost-b.cost);const a=queue.shift();
  if(a.cost>max)break;
  if(a.cost!==best.get(key(a.x,a.y)))continue;
  if(a.x===tx&&a.y===ty)return Math.max(d,a.cost);
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const x=a.x+dx,y=a.y+dy,tile=map[y]?.[x];if(!walkableTile(tile)&&tile!==2)continue;
   const cost=a.cost+1+(tile===2?2.4:0),k=key(x,y);
   if(cost<=max&&cost<(best.get(k)??Infinity)){best.set(k,cost);queue.push({x,y,cost})}
  }
 }
 return Infinity;
}
export function updateAwareness(map,e,p,doors,profile,torches,noises,dt){
 const v=visionSample(map,e,p,doors,profile,torches),d=distance(e,p);
 e.suspicion=e.awake?1:clamp(e.suspicion||0,0,1);
 const alert=()=>{e.awake=true;e.suspicion=1;e.lastSeen={x:p.x,y:p.y};e.alertTime=stealthRules.search;e.investigate=null;e.searchSweep=0};
 if(v.close){alert();return}
 if(e.awake){
  if(v.visible&&d<=stealthRules.range){alert();return}
  e.alertTime-=dt;
  if(e.alertTime<=0){e.awake=false;e.suspicion=.62;e.investigate=e.lastSeen;e.lastSeen=null;e.searchSweep=1.8;e.target=null}
  return;
 }
 let heard=false;
 for(const n of noises){
  const heardDist=soundDistance(map,n,e,doors,n.radius);if(heardDist>=n.radius)continue;
  const strength=1-heardDist/n.radius;
  e.suspicion=Math.max(e.suspicion,Math.min(.83,e.suspicion+(n.kind==="combat"?.32:.16)+strength*.43));heard=true;e.investigate={x:n.x,y:n.y};e.searchSweep=1.8;e.target=null;e.pathTime=0;
 }
 if(v.signal>0){
  e.suspicion=clamp(e.suspicion+v.signal*dt,0,1);
  if(v.direct){e.investigate={x:p.x,y:p.y};e.searchSweep=1.8}
 }else if(!heard)e.suspicion=Math.max(0,e.suspicion-dt*(e.investigate?.10:.24));
 if(e.suspicion>=1&&v.direct){alert();return}
 if(e.suspicion<.14){e.investigate=null;e.searchSweep=0}
}

