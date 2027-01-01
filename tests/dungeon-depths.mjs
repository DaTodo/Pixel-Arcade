import assert from 'node:assert/strict';
import {chapters} from '../dist/dungeon-chapters.js';
import {castRay,canOccupy,moveBody,lineOfSight,nextStep,cameraPoint} from '../dist/raycast.js';
import {DungeonDepths,attackRoll} from '../dist/dungeon-depths.js';
import {games} from '../dist/games.js';
assert.equal(games.find(g=>g.id==='depths').ranked,false);
for(const f of chapters[0].floors){
 const map=f.map;assert(map[0].every(x=>x===1));assert(map.at(-1).every(x=>x===1));assert(map.every(r=>r[0]===1&&r.at(-1)===1));
 for(const target of [...f.enemies,...f.items,f.exit]){assert(canOccupy(map,target.x,target.y));assert(nextStep(map,f.spawn,target),'unreachable '+f.name)}
}
const map=[[1,1,1,1],[1,0,0,1],[1,0,0,1],[1,1,1,1]];
assert.equal(castRay(map,1.5,1.5,1,0).distance,1.5);
assert.equal(castRay(map,1.5,1.5,-1,0).distance,.5);
assert(lineOfSight(map,{x:1.5,y:1.5},{x:2.5,y:2.5}));
const p={x:1.5,y:1.5};moveBody(map,p,-1,0);assert.equal(p.x,1.5);moveBody(map,p,.2,0);assert.equal(p.x,1.7);
assert.equal(cameraPoint({x:1,y:1,angle:0},2,1,640,310).x,320);
assert(!attackRoll(()=>0,99,1,8).hit);assert(attackRoll(()=>.999,0,99,8).critical);
assert.equal(attackRoll(()=>.999,0,99,8,2).damage,18);
let finished=null,story=0,hud=0;
const keys=new Set(), api={keys,fx(){},hud(){hud++},finish(score,result){finished={score,result}},chapter(){story++}};
const d=new DungeonDepths(api,()=>.75);
d.update(0);assert(hud>0);
const start={...d.p};keys.add('ArrowUp');d.update(.05);keys.clear();assert(d.p.x>start.x);
d.look(.25);assert(d.p.angle>.2);
d.enemies=[];Object.assign(d.p,d.exit);d.update(0);assert.equal(d.floorIndex,0,'Locked exit must not advance');
Object.assign(d.p,d.items.find(i=>i.type==='sigil'));d.update(0);assert(d.sigil);
Object.assign(d.p,d.exit);d.update(0);assert.equal(d.floorIndex,1);assert.equal(story,1);
let boss=d.enemies.find(e=>e.type==='warden');Object.assign(d.p,{x:boss.x-1,y:boss.y,angle:0});
const initial=boss.hp;d.strike();assert(boss.hp<initial);
while(boss.hp>0)d.strike();
assert(d.wardenDefeated);assert(d.xp>0);
d.enemies=[];Object.assign(d.p,d.exit);d.update(0);assert(!finished,'Relic needed for victory');
Object.assign(d.p,d.items.find(i=>i.type==='relic'));d.update(0);assert(d.relic);
Object.assign(d.p,d.exit);d.update(0);assert(finished.result.won);assert(d.score>1000);
const healer=new DungeonDepths(api,()=>.75);healer.enemies=[];healer.hp=9;Object.assign(healer.p,healer.items.find(i=>i.type==='potion'));healer.update(0);assert.equal(healer.hp,29);assert(!healer.items.some(i=>i.taken));
healer.finish(false);assert(!finished.result.won);
console.log('Dungeon Depths: ray intersections, solid walls, reachable original maps, d20 rules, player movement, sigil, chapter transition, boss combat, healing and victory/death verified.');

// Follow the map using normal movement, strike and pickup rules from spawn
// all the way to the final exit under reproducible rolls.
const controls=new Set();let victory=null;
const run=new DungeonDepths({keys:controls,fx(){},hud(){},finish(score,result){victory=result},chapter(){}},()=>.66);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(let i=0;i<24000&&!victory;i++){
 const near=run.enemies.filter(e=>lineOfSight(run.map,run.p,e)&&gap(e,run.p)<1.56).sort((a,b)=>gap(a,run.p)-gap(b,run.p))[0];
 const potion=run.hp<run.maxHp-18&&run.items.find(o=>o.type==='potion');
 const target=near||potion||(run.floorIndex===0&&!run.sigil?run.items.find(o=>o.type==='sigil'):run.floorIndex===1&&!run.relic?run.items.find(o=>o.type==='relic'):run.floorIndex===1&&!run.wardenDefeated?run.enemies.find(o=>o.type==='warden'):run.exit);
 assert(target);const step=near||lineOfSight(run.map,run.p,target)?target:nextStep(run.floor.map,run.p,target);assert(step);
 run.p.angle=Math.atan2(step.y-run.p.y,step.x-run.p.x);controls.clear();if(run.interactionTarget())run.interact();
 if(!near||gap(near,run.p)>1.32)controls.add('ArrowUp');controls.add('Space');run.update(1/30);
}
assert(victory?.won,'Normal movement and combat must be able to complete Chapter I');
console.log('Full campaign simulation completed through the final boss and exit.');

import {visibleCells,inSight,cellKey} from '../dist/raycast.js';
import {lightProfiles,lightStrength,lightColor} from '../dist/dungeon-lighting.js';
const torch=lightProfiles.torch,orb=lightProfiles.orb;
assert.equal(lightStrength(torch.radius,torch),0);
assert.equal(lightStrength(torch.radius+1,torch),0);
assert.equal(lightStrength(0,torch),1);
assert(lightStrength(2,torch)>lightStrength(3.5,torch));
assert(lightStrength(torch.radius,orb)>0,'Orb uses a separate light radius');
assert.equal(lightColor([99,88,77],0,torch),'rgb(5,5,8)');
const corridor=Array.from({length:7},(_,y)=>Array.from({length:12},(_,x)=>(y===0||y===6||x===0||x===11||x===6)?1:0));
const eye={x:3.5,y:3.5,angle:0},vis=visibleCells(corridor,eye,5.5);
assert(vis.has(cellKey(6,3)),'Visible wall revealed');
assert(!vis.has(cellKey(7,3)),'No cells behind wall');
assert(!vis.has(cellKey(2,3)),'No cells behind player');
assert(!inSight(corridor,eye,{x:7.5,y:3.5},9));
assert(!inSight(corridor,eye,{x:4.5,y:3.5},.5));
const fog=new DungeonDepths(api,()=>.75);
assert(fog.explored.size<fog.map.length*fog.map[0].length/2);
assert(!fog.seenMarkers.has('exit'));
const before=new Set(fog.explored);fog.look(-.6);fog.look(-.6);fog.look(-.6);fog.update(0);
assert([...before].every(k=>fog.explored.has(k)),'Previously revealed map persists after turning');
const quest=fog.items.find(i=>i.type==='sigil');Object.assign(fog.p,{x:quest.x+1,y:quest.y,angle:Math.PI});fog.enemies=[];fog.update(0);
assert(fog.seenMarkers.has('sigil'),'Visible quest marker discovered');
fog.enterFloor(1);assert(!fog.seenMarkers.has('sigil'));assert(!fog.seenMarkers.has('exit'));
const actual=attackRoll(()=>.999,3,12,8,3);assert.equal(actual.roll,20);assert.deepEqual(actual.damageDice,[8,8]);assert.equal(actual.damage,19);assert.equal(actual.bonus,3);assert.equal(actual.armor,12);
const miss=attackRoll(()=>0,3,12,8,3);assert.deepEqual(miss.damageDice,[]);assert.equal(miss.damage,0);
const rolls=new DungeonDepths(api,()=>.75);
const enemy=rolls.enemies[0];Object.assign(enemy,{x:rolls.p.x+.9,y:rolls.p.y,awake:true,cool:0});rolls.enemies=[enemy];rolls.strike();
assert.equal(rolls.playerRoll.roll.roll,16);const saved=rolls.playerRoll;enemy.hp=100;rolls.update(0);assert(!rolls.enemyRoll);for(let i=0;i<12;i++)rolls.update(.05);assert(rolls.enemyRoll);assert.equal(rolls.playerRoll,saved,'Enemy roll must not overwrite player roll');
rolls.enterFloor(1);assert.equal(rolls.playerRoll,null);assert.equal(rolls.enemyRoll,null);
console.log('Torch falloff, fog-of-war occlusion and memory, marker discovery, actual d20/damage dice and independent roll slots verified.');

const room=new DungeonDepths(api,()=>.65);room.enemies=[];
const door=room.doors[0];assert.equal(room.map[Math.floor(door.y)][Math.floor(door.x)],2);assert(!canOccupy(room.map,door.x,door.y));
Object.assign(room.p,{x:door.x-1,y:door.y,angle:0});assert(room.interact());room.update(.05);assert(!door.open);
for(let i=0;i<12;i++)room.update(.05);assert(door.open);assert(canOccupy(room.map,door.x,door.y));
const chest=room.chests[0];Object.assign(room.p,{x:chest.x-1,y:chest.y,angle:0});room.hp=20;const gold=room.gold;assert(room.interact());assert(chest.opened);assert(room.gold>gold);assert(room.hp>20);assert(!room.interact());
const guard=new DungeonDepths(api,()=>.65);const foe=guard.enemies[0];Object.assign(foe,{x:guard.p.x+.9,y:guard.p.y,awake:true,cool:0});guard.enemies=[foe];keys.add('KeyQ');guard.update(.05);assert(foe.windup>0);for(let i=0;i<12;i++)guard.update(.05);assert.equal(guard.enemyRoll.roll.armor,17);assert(!guard.enemyRoll.roll.hit);assert(guard.stamina<100);const stamina=guard.stamina;keys.clear();guard.update(.05);assert(guard.stamina>stamina);
const swing=new DungeonDepths(api,()=>.65);const victim=swing.enemies[0];Object.assign(victim,{x:swing.p.x+.9,y:swing.p.y,awake:true,cool:10});swing.enemies=[victim];swing.cool=0;keys.add('Space');swing.update(.05);keys.clear();assert.equal(swing.playerRoll,null);assert(swing.attackDelay>0);for(let i=0;i<6;i++)swing.update(.05);assert(swing.playerRoll);assert(victim.hp<victim.maxHp);
const evade=new DungeonDepths(api,()=>.65);const attacker=evade.enemies[0];Object.assign(attacker,{x:evade.p.x+.9,y:evade.p.y,awake:true,cool:0});evade.enemies=[attacker];evade.update(.05);assert(attacker.windup>0);Object.assign(evade.p,{x:attacker.x+3,y:attacker.y});for(let i=0;i<12;i++)evade.update(.05);assert.equal(evade.enemyRoll,null);assert.equal(evade.hp,evade.maxHp);
console.log('Physical doors, one-time chests, delayed attack rolls, guard stamina, and enemy windup evasion verified.');