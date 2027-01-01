// Light profiles are independent of the class system. Torch is the current
// adventurer's default; orb is ready for a future mage class.
import {clamp} from './raycast.js';
// ===== LIGHT BALANCE =====
// Change radius, falloff and colors here for torch/orb visibility.
export const lightProfiles=Object.freeze({
 torch:Object.freeze({radius:3.15,inner:.65,tint:[1.16,.99,.79],color:'#ffc56f',flicker:.13}),
 orb:Object.freeze({radius:3.85,inner:.85,tint:[.83,1.03,1.24],color:'#a9d8ff',flicker:.025})
});
export const VOID=[5,5,8];
// Calculate normalized strength at world distance.
export function lightStrength(distance,profile=lightProfiles.torch){
 if(distance>=profile.radius)return 0;
 if(distance<=profile.inner)return 1;
 const t=clamp((distance-profile.inner)/(profile.radius-profile.inner),0,1);
 return 1-t*t*(3-2*t);
}
// Blend the material color with the light color and brightness.
export function lightColor(base,strength,profile=lightProfiles.torch,brightness=1){
 const amount=clamp(strength*brightness,0,1);
 return 'rgb('+base.map((v,i)=>Math.round(clamp(VOID[i]+(v*profile.tint[i]-VOID[i])*amount,0,255))).join(',')+')';
}
// Return a deterministic time-based flicker factor.
export function lightFlicker(t,profile=lightProfiles.torch){
 return 1-profile.flicker*.5+profile.flicker*.5*(Math.sin(t*13)+.4*Math.sin(t*23));
}
