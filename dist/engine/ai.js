// Reusable AI policies: the same authored behavior and modifiers work for
// both game modes. Perception inputs and combat consequences are adapters.
import {distance,angleTo,signedAngle,clamp} from './grid.js';
export const BEHAVIOR_MODES=Object.freeze(['default','sentry','passive','alert']);
const defaults=Object.freeze({mode:'default',speedScale:1,visionScale:1,hearingScale:1});
export function behaviorOf(actor){return actor.behavior?{...defaults,...actor.behavior}:defaults}
export const hostile=actor=>behaviorOf(actor).mode!=='passive';
export const sentry=actor=>behaviorOf(actor).mode==='sentry';
export const alertVision=actor=>behaviorOf(actor).mode==='alert';
export const movementSpeed=(actor,speed)=>speed*behaviorOf(actor).speedScale;
export function rememberTarget(actor,target){return {x:target.x,y:target.y}}
export function turnToward(actor,target,maxTurn=Infinity){
 const delta=signedAngle(angleTo(actor,target)-actor.angle);
 actor.angle=signedAngle(actor.angle+clamp(delta,-maxTurn,maxTurn));return delta;
}
export function advancePatrol(actor,waypoints,index,arrival){
 if(!waypoints?.length||sentry(actor))return {index,goal:null,arrived:false};
 let goal=waypoints[index%waypoints.length],arrived=distance(actor,goal)<arrival;
 if(arrived){index=(index+1)%waypoints.length;goal=waypoints[index]}
 return {index,goal,arrived};
}
export function toward(actor,target,travel){
 const d=distance(actor,target);if(d<1e-9)return {dx:0,dy:0};
 const step=Math.min(d,Math.max(0,travel));return {dx:(target.x-actor.x)/d*step,dy:(target.y-actor.y)/d*step};
}
// Immediate perception state machine (e.g. horror guards). A separate
// suspicion accumulator below supports slower RPG awareness.
export function updateAlertState(actor,dt,{spotted,heard,noise,player,noisePosition,stats}){
 if(!hostile(actor)){actor.state='PATROL';actor.goal=null;return}
 if(spotted){actor.state='CHASE';actor.goal=rememberTarget(actor,player);actor.memory=stats.memory;actor.repath=Math.min(actor.repath,.12)}
 else if((heard||noise)&&actor.state!=='CHASE'){actor.state='INVESTIGATE';actor.goal=rememberTarget(actor,heard?player:noisePosition);actor.memory=stats.memory;actor.repath=0}
 else if(actor.state==='CHASE'){actor.memory-=dt;if(actor.memory<=0){actor.state='SEARCH';actor.memory=stats.searchMemory;actor.scan=0;actor.repath=0}}
 else if(actor.state==='INVESTIGATE'||actor.state==='SEARCH'){actor.memory-=dt;if(actor.memory<=0){actor.state='PATROL';actor.goal=null;actor.repath=0}}
}
export function noticeTarget(actor,target,searchTime){
 actor.awake=true;actor.suspicion=1;actor.lastSeen=rememberTarget(actor,target);actor.alertTime=searchTime;actor.investigate=null;actor.searchSweep=0;
}
export function updateSuspicion(actor,player,vision,noises,dt,{searchTime,range,soundDistance}){
 if(!hostile(actor)){actor.awake=false;actor.suspicion=0;actor.investigate=null;actor.lastSeen=null;return}
 const d=distance(actor,player);
 actor.suspicion=actor.awake?1:clamp(actor.suspicion||0,0,1);
 const alert=()=>noticeTarget(actor,player,searchTime);
 if(vision.close){alert();return}
 if(actor.awake){
  if(vision.visible&&d<=range){alert();return}
  actor.alertTime-=dt;
  if(actor.alertTime<=0){actor.awake=false;actor.suspicion=.62;actor.investigate=actor.lastSeen;actor.lastSeen=null;actor.searchSweep=1.8;actor.target=null}
  return;
 }
 let heard=false;
 for(const n of noises){const radius=n.radius*behaviorOf(actor).hearingScale;if(radius<=0)continue;const heardDist=soundDistance(n,actor,radius);if(heardDist>=radius)continue;
  const strength=1-heardDist/radius;
  actor.suspicion=Math.max(actor.suspicion,Math.min(.83,actor.suspicion+(n.kind==='combat'?.32:.16)+strength*.43));heard=true;actor.investigate=rememberTarget(actor,n);actor.searchSweep=1.8;actor.target=null;actor.pathTime=0;
 }
 if(vision.signal>0){
  actor.suspicion=clamp(actor.suspicion+vision.signal*dt,0,1);
  if(vision.direct){actor.investigate=rememberTarget(actor,player);actor.searchSweep=1.8}
 }else if(!heard)actor.suspicion=Math.max(0,actor.suspicion-dt*(actor.investigate?.10:.24));
 if(actor.suspicion>=1&&vision.direct){alert();return}
 if(actor.suspicion<.14){actor.investigate=null;actor.searchSweep=0}
}
