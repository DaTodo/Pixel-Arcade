// ===== MARSH HUNTER SETTINGS =====
// Logical coordinates never change with display resolution. Tune these arcade
// values here (not in the input or rendering code).
export const MARSH = Object.freeze({
    width:640,height:384,horizon:150,
    flyingDucks:5,swimmingDucks:4,
    flightSpeed:[42,79],swimSpeed:[8,16],
    flightHeight:[40,126],swimHeight:[190,276],
    riseRate:5.8,aimSpeed:220,aimMargin:18,
    windSpeed:1.4,waterSpeed:.8,maxRenderWidth:1600,
    roundSeconds:45,roundTargets:[5,7,9,11,13],
    magazine:5,reloadSeconds:1.65,shotCooldown:.30,
    flightPoints:150,swimPoints:100
});
// The duck's exact display position and hit area are shared by renderer and
// game logic: a bobbing duck is hit where it appears, not at its old position.
export function duckPose(d,t){
    const flying=d.type==='flight'||d.type==='takeoff'||d.type==='landing';
    const scale=flying?.63+(d.y-40)*.004:.64+(d.y-190)*.008;
    return {x:d.x,y:d.y+Math.sin(t*(flying?2.1:1.5)+d.phase)*(flying?2.4:1),
        scale:Math.max(.48,Math.min(1.4,scale)),flying};
}
