import assert from 'node:assert/strict';
import {chapters} from '../dist/dungeon-chapters.js';
import {castRay,canOccupy,moveBody,lineOfSight,nextStep,cameraPoint,doorSegments,doorHits} from '../dist/raycast.js';
import {DungeonDepths,attackRoll,combatTiming,enemyCanSee,stealthRules} from '../dist/dungeon-depths.js';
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
 controls.clear();if(run.encounter){if(run.encounter.phase==='player'&&!run.actionHeld.strike)controls.add('Space');run.update(1/30);continue}
 const near=run.enemies.filter(e=>lineOfSight(run.map,run.p,e,run.doors)&&gap(e,run.p)<1.56).sort((a,b)=>gap(a,run.p)-gap(b,run.p))[0];
 const potion=run.hp<run.maxHp-18&&run.items.find(o=>o.type==='potion');
 const target=near||potion||(run.floorIndex===0&&!run.sigil?run.items.find(o=>o.type==='sigil'):run.floorIndex===1&&!run.relic?run.items.find(o=>o.type==='relic'):run.floorIndex===1&&!run.wardenDefeated?run.enemies.find(o=>o.type==='warden'):run.exit);
 assert(target);const step=near||lineOfSight(run.map,run.p,target,run.doors)?target:nextStep(run.floor.map,run.p,target);assert(step);
 run.p.angle=Math.atan2(step.y-run.p.y,step.x-run.p.x);controls.clear();if(run.interactionTarget())run.interact();
 if(run.sneakTarget()&&!run.actionHeld.strike)controls.add('Space');else if(!near||gap(near,run.p)>(near.awake?1.32:.58))controls.add('ArrowUp');run.update(1/30);
}
if(!victory?.won)console.log('Bot stopped',run.floorIndex,run.p,run.message,run.hp,run.encounter?.phase,run.enemies.map(e=>[e.name,e.x,e.y,e.awake]));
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
const advance=(g,phase,max=400)=>{for(let i=0;i<max&&g.encounter?.phase!==phase;i++)g.update(.05);assert.equal(g.encounter?.phase,phase)};
const duel=(rng=()=>.65)=>{const game=new DungeonDepths(api,rng),e=game.enemies[0];Object.assign(e,{x:game.p.x+.9,y:game.p.y,awake:true,cool:0,hp:100,maxHp:100});game.enemies=[e];keys.clear();game.update(.05);assert.equal(game.encounter.phase,'initiative');return {game,e}};
const {game:turn,e:enemy}=duel(()=>.75);
const startPos={...turn.p};
keys.add('ArrowUp');turn.update(.05);keys.clear();assert.deepEqual(turn.p,startPos,'Movement frozen during initiative');
assert.equal(turn.playerRoll,null);advance(turn,'initiativeResult');assert.deepEqual(turn.encounter.initiative,{you:16,foe:16});advance(turn,'player');
keys.add('Space');turn.update(.05);assert.equal(turn.encounter.phase,'playerRoll');assert.equal(turn.playerRoll,null);
for(let i=0;i<15;i++)turn.update(.05);assert.equal(turn.playerRoll,null,'Dice animation lasts longer than .75 s');
advance(turn,'playerResult');assert.equal(turn.playerRoll.roll.roll,16);const saved=turn.playerRoll;assert(enemy.hp<100);
advance(turn,'enemyResult');assert(turn.enemyRoll);assert.equal(turn.playerRoll,saved);advance(turn,'player');
turn.update(.05);assert.equal(turn.encounter.phase,'player','Held strike must not queue another attack');keys.clear();turn.update(.05);
assert.equal(turn.encounter.round,2);
turn.enterFloor(1);assert.equal(turn.encounter,null);assert.equal(turn.playerRoll,null);assert.equal(turn.enemyRoll,null);
const seq=[.1,.9,.7,.5];const {game:foeFirst}=duel(()=>seq.shift()??.7);advance(foeFirst,'initiativeResult');assert.equal(foeFirst.encounter.first,'enemy');advance(foeFirst,'enemyResult');assert(foeFirst.enemyRoll);assert(!foeFirst.playerRoll);advance(foeFirst,'player');
console.log('Torch falloff, fog-of-war, dice rules, initiative for both sides, frozen movement, turn order, longer rolls and independent roll slots verified.');
const room=new DungeonDepths(api,()=>.65);room.enemies=[];
const door=room.doors[0];assert.equal(room.map[Math.floor(door.y)][Math.floor(door.x)],2);assert(!canOccupy(room.map,door.x,door.y));
Object.assign(room.p,{x:door.x-1,y:door.y,angle:0});assert(room.interact());room.update(.05);assert(!door.open);
for(let i=0;i<20;i++)room.update(.05);assert(door.open);assert(canOccupy(room.map,door.x,door.y,.19,room.doors));
const chest=room.chests[0];Object.assign(room.p,{x:chest.x-1,y:chest.y,angle:0});room.hp=20;const gold=room.gold;assert(room.interact());assert(chest.opened);assert(room.gold>gold);assert(room.hp>20);assert(!room.interact());
const {game:guard,e:foe}=duel();advance(guard,'player');keys.add('KeyQ');guard.update(.05);keys.clear();assert(guard.guard);assert.equal(guard.encounter.phase,'guardResult');advance(guard,'enemyResult');assert.equal(guard.enemyRoll.roll.armor,17);assert(!guard.enemyRoll.roll.hit);advance(guard,'player');keys.add('Space');guard.update(.05);keys.clear();advance(guard,'playerResult');assert.equal(guard.playerRoll.roll.bonus,5);
const {game:retreat,e:attacker}=duel();advance(retreat,'player');keys.add('ArrowDown');retreat.update(.05);keys.clear();assert.equal(retreat.encounter.phase,'retreatResult');for(let i=0;i<24;i++)retreat.update(.05);assert.equal(retreat.encounter,null);assert.equal(retreat.hp,retreat.maxHp);assert(!retreat.enemyRoll);
const {game:blocked,e:obstacle}=duel();advance(blocked,'player');Object.assign(blocked.p,{x:1.25,y:2.5,angle:0});Object.assign(obstacle,{x:2.15,y:2.5});keys.add('ArrowDown');blocked.update(.05);keys.clear();assert.equal(blocked.encounter.phase,'player');assert.equal(blocked.p.x,1.25);
const {game:death}=duel(()=>.95);advance(death,'player');death.hp=1;keys.add('Space');death.update(.05);keys.clear();advance(death,'enemyResult');for(let i=0;i<25;i++)death.update(.05);assert(death.over);
console.log('Physical one-cell doors, one-time chests, guard bonus, blocked/unblocked retreat, encounter defeat verified.');

// Door geometry stays in the world after opening. Center rays pass through the
// open doorway, while the angled slab/jambs retain both occlusion and collision.
for(let floor=0;floor<2;floor++)for(let index=0;index<chapters[0].floors[floor].doors.length;index++)for(const direction of [-1,1]){
 const g=new DungeonDepths(api);g.enterFloor(floor);g.enemies=[];const d=g.doors[index],nx=d.axis==='x'?1:0,ny=d.axis==='y'?1:0;
 Object.assign(g.p,{x:d.x-direction*nx,y:d.y-direction*ny,angle:Math.atan2(direction*ny,direction*nx)});
 const end={x:d.x+direction*nx,y:d.y+direction*ny};assert(!lineOfSight(g.map,g.p,end,g.doors));assert(g.interact());assert.equal(d.swing,direction);
 const before=doorSegments(d).find(s=>s.kind==='panel');for(let i=0;i<8;i++)g.update(.05);const during=doorSegments(d).find(s=>s.kind==='panel');assert.notDeepEqual(during.b,before.b);assert.deepEqual(during.a,before.a);
 for(let i=0;i<15;i++)g.update(.05);assert(d.open);const after=doorSegments(d).find(s=>s.kind==='panel');assert.deepEqual(after.a,before.a);assert.notDeepEqual(after.b,before.b);
 assert(lineOfSight(g.map,g.p,end,g.doors));assert(doorHits(g.doors,g.p.x,g.p.y,direction*nx,direction*ny).some(h=>h.kind==='lintel'));
 const mid={x:(after.a.x+after.b.x)/2,y:(after.a.y+after.b.y)/2};assert(!canOccupy(g.map,mid.x,mid.y,.19,g.doors),'Open leaf is solid');
 for(let i=0;i<25;i++)moveBody(g.map,g.p,direction*nx*.08,direction*ny*.08,.19,g.doors);assert(gap(g.p,end)<.15,'Pass through either direction on every door');
}
const openMap=Array.from({length:7},(_,y)=>Array.from({length:7},(_,x)=>x===0||y===0||x===6||y===6?1:0));
const watcher={x:3.5,y:3.5,angle:0};
assert(enemyCanSee(openMap,watcher,{x:5.5,y:3.5}));assert(!enemyCanSee(openMap,watcher,{x:1.5,y:3.5}));assert(!enemyCanSee(openMap,watcher,{x:3.5,y:5.5}));assert(enemyCanSee(openMap,watcher,{x:3.1,y:3.5}));openMap[3][4]=1;assert(!enemyCanSee(openMap,watcher,{x:5.5,y:3.5}));
const sneakRng=[.1,.8,.5,.5,.7,.5];const sneak=new DungeonDepths(api,()=>sneakRng.shift()??.75),sentry=sneak.enemies[0];
Object.assign(sentry,{x:sneak.p.x+1.3,y:sneak.p.y,angle:0,hp:100,maxHp:100});sneak.enemies=[sentry];sneak.update(.05);assert(!sentry.awake);assert.equal(sneak.sneakTarget(),sentry);assert(!sneak.encounter);
keys.add('Space');sneak.update(.05);keys.clear();assert.equal(sneak.encounter.phase,'sneakRoll');assert.equal(sneak.playerRoll,null);
advance(sneak,'sneakResult');assert.deepEqual(sneak.playerRoll.roll.attackDice,[3,17]);assert.equal(sneak.playerRoll.roll.roll,17);assert.deepEqual(sneak.playerRoll.roll.extraDice,[4]);assert(sentry.awake);assert(!sneak.enemyRoll);advance(sneak,'initiativeResult');assert(sneak.encounter.initiative);
const face=new DungeonDepths(api,()=>.65),facing=face.enemies[0];Object.assign(facing,{x:face.p.x+1.3,y:face.p.y,angle:Math.PI});face.enemies=[facing];keys.add('Space');face.update(.05);keys.clear();assert.equal(face.encounter.phase,'initiative');assert(!face.playerRoll);
const aware=new DungeonDepths(api,()=>.65),alert=aware.enemies[0];Object.assign(alert,{x:aware.p.x+1.3,y:aware.p.y,angle:0,awake:true});aware.enemies=[alert];assert(!aware.sneakTarget());
const critSneak=attackRoll(()=>.999,3,99,8,3,true);assert.deepEqual(critSneak.attackDice,[20,20]);assert.deepEqual(critSneak.extraDice,[6,6]);assert.equal(critSneak.damage,31);
console.log('Swing geometry, retained door and lintel, both approach directions, physical collision, vision cone, close awareness, surprise advantage, extra d6 and normal initiative verified.');
