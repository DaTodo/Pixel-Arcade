// Per-instance animation controls for the built-in articulated actors.
// Navigation, AI, damage and hitboxes continue to use the simulation clock.
export function studioPose(pose,visual={}) {
 const speed=visual.animationSpeed??1,style=visual.animationStyle??'normal';
 if(style==='still')return {...pose,time:0,distance:0,state:'IDLE',moving:false,look:0,caught:false,motionScale:0};
 return {...pose,time:pose.time*speed,distance:pose.distance*speed,motionScale:style==='stiff'?.35:1,look:style==='stiff'?(pose.look||0)*.4:pose.look};
}
