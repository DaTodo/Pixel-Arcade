// ===== MARSH HUNTER SETTINGS =====
// Logical coordinates never change with display resolution. Tune these arcade
// values here (not in the input or rendering code).
export const MARSH = Object.freeze({
    width:640,height:384,horizon:150,
    flockSize:5,
    flightSpeed:[39,54],swimSpeed:[4,7],
    swimHeight:[185,212],scatterAngles:[-74,-38,0,38,74],
    flightAngleJitter:5,pondDrift:18,
    zigzagAngle:[25,38],zigzagPeriod:[2.1,3.1],
    returnDelay:[.65,1.15],returnSpeedMultiplier:1.45,returnHeight:[75,145],
    riseRate:5.8,aimSpeed:220,aimMargin:18,
    windSpeed:1.4,waterSpeed:.8,maxRenderWidth:1600,
    roundPause:1.35,escapeMargin:35,
    speedGrowth:.095,maxSpeedMultiplier:3.2,
    magazine:5,reloadSeconds:1.65,shotCooldown:.30
});
// The duck's exact display position and hit area are shared by renderer and
// game logic: a bobbing duck is hit where it appears, not at its old position.
export function duckPose(d,t){
    const flying=d.type==='flight'||d.type==='takeoff'||d.type==='landing';
    const scale=flying?.63+(d.y-40)*.004:.64+(d.y-190)*.008;
    return {x:d.x,y:d.y+Math.sin(t*(flying?2.1:1.5)+d.phase)*(flying?2.4:1),
        scale:Math.max(.48,Math.min(1.4,scale)),flying};
}
