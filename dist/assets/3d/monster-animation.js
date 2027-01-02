// Preview and future full-3D dungeon animation adapter.
import {monitorRig,poseMonitor} from './monitor-animation.js';
export function monsterRig(root){
 if(root.name==='mirefang-crawler'){
  const legs=[],knees=[];
  for(const side of ['left','right'])for(let i=0;i<3;i++){legs.push(root.getObjectByName(side+'CrawlerLeg'+i));knees.push(root.getObjectByName(side+'CrawlerKnee'+i))}
  if(legs.some(x=>!x)||knees.some(x=>!x))return null;
  return {crawler:true,root,head:root.getObjectByName('head'),legs,knees};
 }
 return monitorRig(root);
}
export function poseMonster(rig,pose,dt){
 if(!rig)return 0;
 if(!rig.crawler)return poseMonitor(rig,{...pose,caught:pose.state==='ATTACK'},dt);
 const m=pose.moving?(pose.motionScale??1):0,amp=pose.state==='CHASE'?.42:.23,phase=pose.distance*9,mix=1-Math.exp(-12*dt);
 rig.legs.forEach((leg,i)=>{const s=Math.sin(phase+(i%3)*Math.PI+(i>=3?Math.PI:0));leg.rotation.y+=(s*amp*m-leg.rotation.y)*mix;rig.knees[i].rotation.z+=(Math.max(0,s)*amp*m*(i<3?-1:1)-rig.knees[i].rotation.z)*mix});
 if(rig.head){rig.head.rotation.y+=((pose.state==='SEARCH'?pose.look*.5:0)-rig.head.rotation.y)*mix;rig.head.rotation.x+=((pose.state==='ATTACK'?.24:0)-rig.head.rotation.x)*mix}
 return Math.abs(Math.sin(phase))*.035*m;
}
