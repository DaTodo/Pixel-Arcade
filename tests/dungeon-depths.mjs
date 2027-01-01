import assert from 'node:assert/strict';
import {chapters} from '../dist/dungeon-chapters.js';
import {castRay,canOccupy,moveBody,lineOfSight,nextStep,cameraPoint,doorSegments,doorHits} from '../dist/raycast.js';
import {DungeonDepths,attackRoll,combatTiming,enemyCanSee,stealthRules} from '../dist/dungeon-depths.js';
import {games} from '../dist/games.js';
import {visionSample,soundDistance,updateAwareness} from '../dist/dungeon-stealth.js';
assert.equal(games.find(g=>g.id==='depths').ranked,false);
for(const f of chapters[0].floors){
 const map=f.map;assert(map[0].every(x=>x===1));assert(map.at(-1).every(x=>x===1));assert(map.every(r=>r[0]===1&&r.at(-1)===1));
 for(const target of [...f.enemies,...f.enemies.flatMap(e=>e.patrol),...f.items,f.exit]){assert(canOccupy(map,target.x,target.y));assert(nextStep(map,f.spawn,target),'unreachable '+f.name)}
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
const healer=new DungeonDepths(api,()=>.75);healer.enemies=[];healer.hp=9;Object.assign(healer.p,healer.items.find(i=>i.type==='potion'));healer.update(0);assert.equal(healer.hp,9);assert.equal(healer.inventory.count("potion"),2);assert(healer.usePotion());assert.equal(healer.hp,29);assert(!healer.items.some(i=>i.taken));
healer.finish(false);assert(!finished.result.won);
console.log('Dungeon Depths: ray intersections, solid walls, reachable original maps, d20 rules, player movement, sigil, chapter transition, boss combat, healing and victory/death verified.');

// Follow the map using normal movement, strike and pickup rules from spawn
// all the way to the final exit under reproducible rolls.
const controls=new Set();let victory=null;
const run=new DungeonDepths({keys:controls,fx(){},hud(){},finish(score,result){victory=result},chapter(){}},()=>.66);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(let i=0;i<24000&&!victory;i++){
 controls.clear();if(run.hp<run.maxHp-17&&run.inventory.count('potion'))run.usePotion();if(run.encounter){if(run.encounter.phase==='player'){if(!run.canAct())run.endPlayerTurn();else if(!run.canStrike(run.encounter.target))controls.add('KeyQ');else if(!run.actionHeld.strike)controls.add('Space')}run.update(1/30);continue}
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
const advance=(g,phase,max=400)=>{for(let i=0;i<max&&(g.encounter?.phase!==phase||(phase==='player'&&!g.canAct()));i++){if(g.encounter?.phase==='player'&&!g.canAct())g.endPlayerTurn();g.update(.05)}assert.equal(g.encounter?.phase,phase)};
const duel=(rng=()=>.65)=>{const game=new DungeonDepths(api,rng),e=game.enemies[0];Object.assign(e,{x:game.p.x+.9,y:game.p.y,awake:true,cool:0,hp:100,maxHp:100});game.enemies=[e];keys.clear();game.update(.05);assert.equal(game.encounter.phase,'initiative');return {game,e}};
const {game:turn,e:enemy}=duel(()=>.75);
const startPos={...turn.p};
keys.add('ArrowUp');turn.update(.05);keys.clear();assert.deepEqual(turn.p,startPos,'Movement frozen during initiative');
assert.equal(turn.playerRoll,null);advance(turn,'initiativeResult');assert.deepEqual(turn.encounter.initiative,{you:16,foe:16,youMod:1,foeMod:1,youTotal:17,foeTotal:17});advance(turn,'player');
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
const {game:guard,e:foe}=duel();advance(guard,'player');keys.add('KeyQ');guard.update(.05);keys.clear();assert(guard.guard);assert.equal(guard.encounter.phase,'guardResult');advance(guard,'enemyResult');assert.equal(guard.enemyRoll.roll.armor,17);assert(!guard.enemyRoll.roll.hit);advance(guard,'player');keys.add('Space');guard.update(.05);keys.clear();advance(guard,'playerResult');assert.equal(guard.playerRoll.roll.bonus,guard.derived.attack+2);
const {game:retreat,e:attacker}=duel();advance(retreat,'player');keys.add('ArrowDown');for(let i=0;i<12;i++)retreat.update(.05);keys.clear();assert(retreat.disengage());assert.equal(retreat.encounter.phase,'retreatResult');for(let i=0;i<24;i++)retreat.update(.05);assert.equal(retreat.encounter,null);assert(retreat.hp<retreat.maxHp);assert(retreat.enemyRoll?.roll.hit);assert.equal(attacker.reactionReady,false);
const {game:blocked,e:obstacle}=duel();advance(blocked,'player');Object.assign(blocked.p,{x:1.25,y:2.5,angle:0});Object.assign(obstacle,{x:2.15,y:2.5});keys.add('ArrowDown');blocked.update(.05);keys.clear();assert(!blocked.disengage());assert.equal(blocked.encounter.phase,'player');assert.equal(blocked.p.x,1.25);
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
Object.assign(sentry,{x:sneak.p.x+1.3,y:sneak.p.y,angle:0,hp:100,maxHp:100});sneak.enemies=[sentry];assert(!sneak.sneakTarget(),'Standing cannot sneak');assert(sneak.toggleCrouch());sneak.update(.05);assert(!sentry.awake);assert.equal(sneak.sneakTarget(),sentry);assert(!sneak.encounter);
keys.add('Space');sneak.update(.05);keys.clear();assert.equal(sneak.encounter.phase,'sneakRoll');assert.equal(sneak.playerRoll,null);
advance(sneak,'sneakResult');assert.deepEqual(sneak.playerRoll.roll.attackDice,[3,17]);assert.equal(sneak.playerRoll.roll.roll,17);assert.deepEqual(sneak.playerRoll.roll.extraDice,[4]);assert(sentry.awake);assert(!sneak.enemyRoll);advance(sneak,'initiativeResult');assert(sneak.encounter.initiative);
const face=new DungeonDepths(api,()=>.65),facing=face.enemies[0];Object.assign(facing,{x:face.p.x+1.3,y:face.p.y,angle:Math.PI});face.enemies=[facing];keys.add('Space');face.update(.05);keys.clear();assert.equal(face.encounter.phase,'initiative');assert(!face.playerRoll);
const aware=new DungeonDepths(api,()=>.65),alert=aware.enemies[0];Object.assign(alert,{x:aware.p.x+1.3,y:aware.p.y,angle:0,awake:true});aware.enemies=[alert];aware.toggleCrouch();assert(!aware.sneakTarget());
const critSneak=attackRoll(()=>.999,3,99,8,3,true);assert.deepEqual(critSneak.attackDice,[20,20]);assert.deepEqual(critSneak.extraDice,[6,6]);assert.equal(critSneak.damage,31);
console.log('Swing geometry, retained door and lintel, both approach directions, physical collision, vision cone, close awareness, surprise advantage, extra d6 and normal initiative verified.');

// Patrols, stance, actual motion noise, proximity, sound propagation and suspicion.
const empty=Array.from({length:9},(_,y)=>Array.from({length:9},(_,x)=>x===0||y===0||x===8||y===8?1:0));
const perceiver={x:4.5,y:4.5,angle:0,suspicion:0,awake:false,alertTime:0};
assert(visionSample(empty,perceiver,{x:3.5,y:4.5},[]).close,'Standing behind within 1.08 is detected');
assert(!visionSample(empty,perceiver,{x:3.5,y:4.5,crouched:true},[]).close,'Crouch has a narrower proximity threshold');
assert(visionSample(empty,perceiver,{x:3.8,y:4.5,crouched:true},[]).close);
const plain={x:6.5,y:4.5,crouched:true};assert(visionSample(empty,perceiver,plain,[],torch,[{x:6.6,y:4.5}]).signal>visionSample(empty,perceiver,plain,[],torch,[]).signal,'Light exposure increases visual suspicion');
const front={x:6.1,y:4.5,crouched:false};
updateAwareness(empty,perceiver,front,[],torch,[],[],.05);assert(perceiver.suspicion>0&&perceiver.suspicion<1&&!perceiver.awake,'Awareness builds gradually');
for(let i=0;i<40&&!perceiver.awake;i++)updateAwareness(empty,perceiver,front,[],torch,[],[],.05);
assert(perceiver.awake);const last={...perceiver.lastSeen};empty[4][5]=1;
for(let i=0;i<4;i++)updateAwareness(empty,perceiver,{x:6.5,y:4.5},[],torch,[],[],.05);
assert.deepEqual(perceiver.lastSeen,last,'A wall prevents omniscient tracking');
for(let i=0;i<100;i++)updateAwareness(empty,perceiver,{x:6.5,y:4.5},[],torch,[],[],.05);
assert(!perceiver.awake,'Alert eventually fades when sight is lost');
const listener={x:4.5,y:4.5,angle:0,suspicion:0,awake:false,alertTime:0};
const behind={x:2.8,y:4.5};
updateAwareness(empty,listener,behind,[],torch,[],[{...behind,radius:stealthRules.walkNoise}],.05);
assert(listener.suspicion>stealthRules.suspicious&&!listener.awake);assert.deepEqual(listener.investigate,behind);
const initialSuspicion=listener.suspicion;
updateAwareness(empty,listener,behind,[],torch,[],[{...behind,radius:stealthRules.crouchNoise}],.05);
assert(listener.suspicion<initialSuspicion,'Crouched footsteps at same distance are inaudible');
const doorMap=[[1,1,1,1,1,1,1],[1,0,0,2,0,0,1],[1,1,1,1,1,1,1]];
const ds={x:3.5,y:1.5,axis:'x',swing:1,progress:0};const src={x:2.5,y:1.5},dst={x:4.5,y:1.5};
assert(soundDistance(doorMap,src,dst,[ds],6)>distanceForTest(src,dst));
assert.equal(soundDistance(doorMap,src,dst,[ds],2.85),Infinity);
ds.progress=1;doorMap[1][3]=0;assert.equal(soundDistance(doorMap,src,dst,[ds],6),2);
function distanceForTest(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
const steps=new DungeonDepths(api);steps.enemies=[];const walkStart={...steps.p};
keys.add('ArrowUp');for(let i=0;i<8;i++)steps.update(.05);keys.clear();const walking=distanceForTest(steps.p,walkStart);assert(steps.noiseLevel>.3);
steps.toggleCrouch();const crouchStart={...steps.p};steps.noiseLevel=0;
keys.add('ArrowUp');for(let i=0;i<8;i++)steps.update(.05);keys.clear();assert(distanceForTest(steps.p,crouchStart)<walking*.6);assert(steps.noiseLevel<.3);assert(steps.p.eyeHeight<.4);
const patrolGame=new DungeonDepths(api);const patrol=patrolGame.enemies[0];patrolGame.enemies=[patrol];Object.assign(patrolGame.p,{x:12.5,y:10.5});const patrolStart={...patrol};for(let i=0;i<100;i++)patrolGame.update(.05);assert(distanceForTest(patrol,patrolStart)>.2&&!patrol.awake,'Unaware guards patrol');
const closeGame=new DungeonDepths(api),rear=closeGame.enemies[0];Object.assign(rear,{x:closeGame.p.x+.95,y:closeGame.p.y,angle:0});closeGame.enemies=[rear];closeGame.update(.05);assert.equal(closeGame.encounter.phase,'initiative','Standing too close from behind starts combat');
const quietGame=new DungeonDepths(api),quietFoe=quietGame.enemies[0];Object.assign(quietFoe,{x:quietGame.p.x+.95,y:quietGame.p.y,angle:0});quietGame.enemies=[quietFoe];quietGame.toggleCrouch();quietGame.update(.05);assert.equal(quietGame.sneakTarget(),quietFoe);assert(!quietGame.encounter);
quietFoe.suspicion=.55;assert(!quietGame.sneakTarget(),'Suspicious foe denies surprise attack');
console.log('Patrols, standing/crouched proximity, noise attenuation, light exposure, gradual suspicion, search memory, quiet movement and sneak eligibility verified.');

// A player starting at the actual entrance can sneak up to the first
// moving patrol without teleporting, using only crouched movement and strike.
const naturalKeys=new Set(),natural=new DungeonDepths({keys:naturalKeys,fx(){},hud(){},finish(){}},()=>.65);
natural.toggleCrouch();const first=natural.enemies[0];for(let i=0;i<500&&!natural.encounter;i++){
 naturalKeys.clear();natural.p.angle=Math.atan2(first.y-natural.p.y,first.x-natural.p.x);
 if(natural.sneakTarget()===first)naturalKeys.add('Space');else naturalKeys.add('ArrowUp');
 natural.update(.05);
}
assert.equal(natural.encounter?.phase,'sneakRoll','Quiet approach from true entrance remains practical');
const corner=[[1,1,1,1,1],[1,0,1,0,1],[1,0,0,0,1],[1,1,1,1,1]];
assert.equal(soundDistance(corner,{x:1.5,y:1.5},{x:3.5,y:1.5},[],5),4);
assert.equal(soundDistance(corner,{x:1.5,y:1.5},{x:3.5,y:1.5},[],3),Infinity);
console.log('A real crouched approach from spawn and sound around corners verified.');

// Class stat formulas and all six class abilities.
import {characterClasses,deriveCharacter,mod,getClass} from '../dist/dungeon-characters.js';
assert.equal(mod(9),-1);assert.equal(mod(16),3);assert.equal(characterClasses.length,6);
assert(deriveCharacter(getClass('rogue')).noise<deriveCharacter(getClass('warrior')).noise);
assert(deriveCharacter(getClass('warrior')).startingHP>deriveCharacter(getClass('mage')).startingHP);
assert(deriveCharacter(getClass('cleric')).healingBonus>deriveCharacter(getClass('warrior')).healingBonus);
for(const template of characterClasses){
 const g=new DungeonDepths(api,()=>.65,{classId:template.id}),e=g.enemies[0];
 Object.assign(e,{x:g.p.x+1.0,y:g.p.y,awake:true,cool:0,hp:100,maxHp:100});g.enemies=[e];keys.clear();g.update(.05);advance(g,'player');
 assert.equal(g.template.id,template.id);assert.equal(g.maxHp,g.derived.startingHP);assert.equal(g.light,lightProfiles[template.light]);
 g.hp-=14;const before=g.hp;assert(g.startSkill());assert.equal(g.skillUses,1);assert(!g.startSkill(),'Skill cannot queue during rolling');advance(g,'playerResult');
 if(template.skill.heal){assert(g.hp>before);assert.equal(g.playerRoll.kind,'heal');assert.equal(g.playerRoll.roll.sides,template.skill.heal);if(template.skill.rally){assert(g.guard);assert(g.encounter.focus)}}
 else{assert(g.playerRoll.roll.hit);assert.equal(g.playerRoll.roll.sides,template.skill.sides);assert.equal(g.playerRoll.roll.bonus,g.derived.attack+(template.skill.attack||0));assert(e.hp<100)}
 const old=g.stats[template.primary],oldMax=g.maxHp;g.awardXP(55);assert.equal(g.level,2);assert.equal(g.stats[template.primary],old+1);assert(g.maxHp>oldMax);assert.equal(g.stats.CON,template.stats.CON+1);assert.equal(g.skillUses,1);g.enterFloor(1);assert.equal(g.skillUses,template.skill.uses);assert.equal(g.stats[template.primary],old+1);
}
const ranged=new DungeonDepths(api,()=>.65,{classId:'mage'}),remote=ranged.enemies[0];Object.assign(remote,{x:ranged.p.x+2.5,y:ranged.p.y,angle:0,hp:100,maxHp:100,cool:0,patrolWait:10});ranged.enemies=[remote];keys.add('Space');ranged.update(.05);keys.clear();assert.equal(ranged.encounter?.phase,'initiative');assert(gap(ranged.p,remote)>2);advance(ranged,'player');keys.add('Space');ranged.update(.05);keys.clear();advance(ranged,'playerResult');assert.equal(ranged.playerRoll.roll.sides,8);advance(ranged,'enemyApproach');assert(!ranged.enemyRoll);advance(ranged,'enemyRoll');assert(gap(ranged.p,remote)<=1.4);
const initiativeRogue=new DungeonDepths(api,(()=>{const values=[.45,.5];return ()=>values.shift()??.65})(),{classId:'rogue'}),guardR=initiativeRogue.enemies[0];Object.assign(guardR,{x:initiativeRogue.p.x+1,y:initiativeRogue.p.y,awake:true,cool:0});initiativeRogue.enemies=[guardR];initiativeRogue.update(.05);advance(initiativeRogue,'initiativeResult');assert(initiativeRogue.encounter.initiative.you<initiativeRogue.encounter.initiative.foe);assert.equal(initiativeRogue.encounter.first,'player','DEX initiative modifier can beat a higher raw die');
console.log('All six class stats, skill effects, finite charges, growth, ranged closing, and DEX initiative verified.');

// Complete the original chapter with each class through ordinary controls.
for(const template of characterClasses){
 const input=new Set();let result=null;
 const hero=new DungeonDepths({keys:input,fx(){},hud(){},finish(score,r){result=r},chapter(){}},()=>.66,{classId:template.id});
 for(let i=0;i<24000&&!result;i++){
  input.clear();
  if(hero.hp<=hero.maxHp-18&&hero.inventory.count('potion'))hero.usePotion();
  if(!hero.encounter){for(const [id] of hero.inventory.items)if(id==='tempered-weapon'||id==='field-armor'||id==='iron-armor'||id==='swift-charm')hero.equipItem(id)}
  if(hero.encounter){
   if(hero.encounter.phase==='player'&&!hero.canAct())hero.endPlayerTurn();
   else if(hero.encounter.phase==='player'){
    const wantSkill=hero.skillUses>0&&(!template.skill.heal||hero.hp<=hero.maxHp-10);
    if(!hero.canStrike(hero.encounter.target)&&!template.skill.heal)input.add('KeyQ');else if(wantSkill&&!hero.actionHeld.skill)input.add('KeyF');else if(!hero.actionHeld.strike)input.add('Space');
   }
   hero.update(1/30);continue;
  }
  const near=hero.enemies.filter(e=>e.cool<=0&&lineOfSight(hero.map,hero.p,e,hero.doors)&&gap(e,hero.p)<template.reach+.01).sort((a,b)=>gap(a,hero.p)-gap(b,hero.p))[0];
  const potion=hero.hp<hero.maxHp-18&&hero.items.find(o=>o.type==='potion');
  const target=near||potion||(hero.floorIndex===0&&!hero.sigil?hero.items.find(o=>o.type==='sigil'):hero.floorIndex===1&&!hero.relic?hero.items.find(o=>o.type==='relic'):hero.floorIndex===1&&!hero.wardenDefeated?hero.enemies.find(o=>o.type==='warden'):hero.exit);
  assert(target);const step=near||lineOfSight(hero.map,hero.p,target,hero.doors)?target:nextStep(hero.floor.map,hero.p,target);assert(step);
  hero.p.angle=Math.atan2(step.y-hero.p.y,step.x-hero.p.x);if(hero.interactionTarget())hero.interact();
  if((hero.sneakTarget()||hero.attackTarget())&&!hero.actionHeld.strike)input.add('Space');else if(!near||gap(near,hero.p)>1.32)input.add('ArrowUp');hero.update(1/30);
 }
 if(!result?.won)console.log(template.name,'stopped',hero.floorIndex,hero.hp,hero.p,hero.encounter?.phase,hero.message);
 assert(result?.won,template.name+' must be able to finish Chapter I');
 console.log(template.name+' campaign complete.');
}


// Inventory: item ownership, real stat modifiers, replacement rather than
// stacking armor, one-time loot, and turn-costed potions.
const equipped=new DungeonDepths(api,()=>.65,{classId:'rogue'});
const original={...equipped.derived};
assert.equal(equipped.inventory.count('potion'),1);
assert(!equipped.equipItem('iron-armor'),'Cannot equip gear not owned');
for(const id of ['field-armor','iron-armor','tempered-weapon','swift-charm','ember-charm'])assert(equipped.inventory.add(id));
assert(!equipped.inventory.add('field-armor'),'Unique gear does not duplicate');
assert(equipped.equipItem('field-armor'));assert.equal(equipped.derived.defense,original.defense+1);
assert(equipped.equipItem('iron-armor'));assert.equal(equipped.derived.defense,original.defense+2);assert(equipped.derived.noise>original.noise);
assert(equipped.equipItem('tempered-weapon'));assert.equal(equipped.derived.attack,original.attack+1);assert.equal(equipped.derived.damage,original.damage+1);
assert(equipped.equipItem('swift-charm'));assert.equal(equipped.derived.initiative,original.initiative+2);
assert(equipped.equipItem('ember-charm'));assert.equal(equipped.derived.healingBonus,original.healingBonus+4);assert.equal(equipped.derived.initiative,original.initiative);
assert(equipped.unequipItem('trinket'));assert.equal(equipped.derived.healingBonus,original.healingBonus);
equipped.enterFloor(1);assert.equal(equipped.characterSheet().inventory.equipped.armor,'iron-armor');assert.equal(equipped.derived.attack,original.attack+1);
const {game:drink,e:drinkFoe}=duel();advance(drink,'player');assert(!drink.usePotion(),'Never waste potion at full health');drink.hp-=25;assert(drink.usePotion());assert.equal(drink.hp,drink.maxHp-5);assert.equal(drink.inventory.count('potion'),0);assert.equal(drink.encounter.phase,'playerResult');assert(!drink.usePotion());assert(!drink.equipItem('starter-weapon'),'No equipment swapping during combat');advance(drink,'enemyResult');assert(drink.enemyRoll);
assert(room.inventory.count(chest.loot)===1&&room.inventory.count('potion')===2,'Opening chest deposits gear and draught');

// Multi-enemy encounter: the order has one entry per living participant.
const multiKeys=new Set();const initDice=[.5,.9,.25,.99];const multi=new DungeonDepths({keys:multiKeys,fx(){},hud(){},finish(){}},()=>initDice.shift()??.65);
const [a,b,far]=multi.enemies;Object.assign(a,{x:multi.p.x+1,y:multi.p.y,awake:true,hp:100,maxHp:100,cool:0});Object.assign(b,{x:multi.p.x,y:multi.p.y+1,awake:true,hp:100,maxHp:100,cool:0});Object.assign(far,{x:12.5,y:10.5,awake:true,cool:0});multi.enemies=[a,b,far];
multi.beginEncounter(a);assert.equal(multi.livingFoes().length,2);advance(multi,'initiativeResult');
assert.equal(multi.encounter.order.length,3);assert.equal(multi.encounter.order[0].enemy,a);assert(multi.encounter.order[1].player);assert.equal(multi.encounter.order[2].enemy,b);
advance(multi,'enemyResult');assert.equal(multi.encounter.enemy,a);advance(multi,'player');assert.equal(multi.encounter.round,1);
assert(multi.cycleTarget());assert.equal(multi.encounter.target,b);assert(multi.startStrike());advance(multi,'playerResult');assert(b.hp<100);assert.equal(a.hp,100);
advance(multi,'enemyResult');assert.equal(multi.encounter.enemy,b);advance(multi,'enemyRoll');assert.equal(multi.encounter.enemy,a);assert.equal(multi.encounter.round,2);advance(multi,'player');
b.hp=1;assert(multi.selectTarget(b));assert(multi.startStrike());advance(multi,'playerResult');assert(b.hp<=0);assert.equal(multi.livingFoes().length,1);advance(multi,'enemyRoll');assert.equal(multi.encounter.enemy,a,'Dead enemy skipped');advance(multi,'player');assert.equal(multi.encounter.target,a);
a.hp=1;assert(multi.startStrike());advance(multi,'playerResult');for(let i=0;i<25;i++)multi.update(.05);assert(!multi.encounter);assert.deepEqual(multi.enemies,[far]);
const guards=new DungeonDepths(api,()=>.65);const [g1,g2]=guards.enemies;Object.assign(g1,{x:guards.p.x+1,y:guards.p.y,awake:true,cool:0,hp:100,maxHp:100});Object.assign(g2,{x:guards.p.x,y:guards.p.y+1,awake:true,cool:0,hp:100,maxHp:100});guards.enemies=[g1,g2];guards.beginEncounter(g1);advance(guards,'player');keys.add('KeyQ');guards.update(.05);keys.clear();advance(guards,'enemyResult');assert.equal(guards.enemyRoll.roll.armor,guards.derived.defense+4);const firstActor=guards.encounter.enemy;advance(guards,'enemyRoll');assert.notEqual(guards.encounter.enemy,firstActor);advance(guards,'enemyResult');assert.equal(guards.enemyRoll.roll.armor,guards.derived.defense+4);advance(guards,'player');assert(!guards.guard);
console.log('Inventory ownership, loot, equipment modifiers, potion turn cost, multi-enemy initiative, targeting, round wrap, dead participant skipping, group guard and encounter termination verified.');
// Surprise kill must still roll initiative against the surviving group.
const ambush=new DungeonDepths(api,()=>.999);const [s1,s2]=ambush.enemies;Object.assign(s1,{x:ambush.p.x+1,y:ambush.p.y,awake:false,cool:0,hp:1,maxHp:1});Object.assign(s2,{x:ambush.p.x,y:ambush.p.y+1,awake:true,cool:0,hp:100,maxHp:100});ambush.enemies=[s1,s2];ambush.beginEncounter(s1,true);advance(ambush,'initiativeResult');assert(s1.hp<=0);assert.equal(ambush.encounter.order.length,2);assert(ambush.encounter.order.some(entry=>entry.enemy===s2));
const canvasGradient={addColorStop(){}};const canvasStub=new Proxy({createLinearGradient(){return canvasGradient},createRadialGradient(){return canvasGradient}},{get(t,p){return t[p]??(()=>{})}});
ambush.draw(canvasStub);advance(ambush,'player');ambush.hp-=10;assert(ambush.usePotion());ambush.draw(canvasStub);guards.draw(canvasStub);
console.log('Surprise kill with surviving foes and multi-enemy/potion HUD render paths verified.');


// Solid cover must affect the same raycasts, collision, enemy vision, sound,
// and fog-of-war used by the gameplay, rather than just decorating the view.
import {groundHeight,walkableTile,stepAllowed} from '../dist/raycast.js';
const coverMap=Array.from({length:7},(_,y)=>Array.from({length:9},(_,x)=>!x||!y||x===8||y===6?1:0));
coverMap[3][4]=4;coverMap[2][6]=3;
const behindCover={x:5.5,y:3.5,angle:Math.PI,crouched:true},inFront={x:2.5,y:3.5,angle:0};
assert(!lineOfSight(coverMap,inFront,behindCover,[]));assert(!enemyCanSee(coverMap,inFront,behindCover,[]));assert(!canOccupy(coverMap,4.5,3.5));assert(!canOccupy(coverMap,6.5,2.5));
assert.equal(castRay(coverMap,inFront.x,inFront.y,1,0).x,4);
assert(!visibleCells(coverMap,inFront,3.8,161,[]).has(cellKey(5,3)));
assert.equal(soundDistance(coverMap,inFront,behindCover,[],6),5,'Sound must take the detour around cover');
assert(nextStep(coverMap,inFront,behindCover),'Cover leaves a path around it');
const stairs=[[1,1,1,1,1,1,1],[1,0,5,6,5,0,1],[1,1,1,1,1,1,1]];
assert(walkableTile(6));assert.equal(groundHeight(stairs,3.5,1.5),.28);assert(!stepAllowed(stairs,1.5,1.5,3.5,1.5));
const climber={x:1.5,y:1.5};for(let i=0;i<40;i++)moveBody(stairs,climber,.05,0);assert(gap(climber,{x:3.5,y:1.5})<.01);assert.equal(groundHeight(stairs,climber.x,climber.y),.28);
for(let i=0;i<40;i++)moveBody(stairs,climber,.05,0);assert.equal(groundHeight(stairs,climber.x,climber.y),0);assert(nextStep(stairs,{x:1.5,y:1.5},{x:5.5,y:1.5}));
const cliff=[[1,1,1,1],[1,0,6,1],[1,1,1,1]];const blockedClimb={x:1.5,y:1.5};for(let i=0;i<20;i++)moveBody(cliff,blockedClimb,.05,0);assert(blockedClimb.x<2);assert.equal(nextStep(cliff,{x:1.5,y:1.5},{x:2.5,y:1.5}),null);
const stairsGame=new DungeonDepths(api,()=>.65);
Object.assign(stairsGame.p,{x:12.5,y:2.5,angle:0,elevation:0});stairsGame.enemies=[];for(let i=0;i<30;i++)stairsGame.update(.05);assert(stairsGame.p.elevation>.27&&stairsGame.p.elevation<=.28);stairsGame.draw(canvasStub);
Object.assign(stairsGame.p,{x:11.5,y:2.5,angle:0});stairsGame.draw(canvasStub);console.log('Terrain collision, cover occlusion, fog, sound detour, stair climbing, pathfinding and elevated render verified.');

// A guard initially too far away continues patrol during an encounter and
// rolls initiative only when it investigates and enters the group.
const lateDice=[.55,.30,.95];const late=new DungeonDepths(api,()=>lateDice.shift()??.65);
late.map=Array.from({length:7},(_,y)=>Array.from({length:11},(_,x)=>!x||!y||x===10||y===6?1:0));late.doors=[];late.torches=[];late.items=[];
Object.assign(late.p,{x:2.5,y:3.5,angle:0});const [primary,patroller]=late.enemies;
Object.assign(primary,{x:3.5,y:3.5,awake:true,cool:0,hp:100,maxHp:100});
Object.assign(patroller,{x:8.5,y:3.5,angle:Math.PI,awake:false,cool:0,patrol:[{x:8.5,y:3.5},{x:3.5,y:3.5}],patrolIndex:1,patrolWait:0,hp:100,maxHp:100});late.enemies=[primary,patroller];
late.beginEncounter(primary);assert.equal(late.encounter.foes.length,1);advance(late,'player');assert.equal(late.encounter.foes.length,1);assert(patroller.x<8.5,'Outside patrol must move even during initiative');
const playerEntry=late.encounter.order[late.encounter.turnIndex];const originalRoll=playerEntry.roll;
for(let i=0;i<200&&!late.encounter.foes.includes(patroller);i++)late.update(.05);
assert(late.encounter.foes.includes(patroller),'Approaching guard must join without player movement');assert.equal(late.encounter.order[late.encounter.turnIndex],playerEntry,'Joining does not interrupt player turn');assert.equal(playerEntry.roll,originalRoll);
assert.equal(late.encounter.order[0].enemy,patroller);assert.equal(late.encounter.reinforcement.round,2);
assert(!late.joinEncounter(patroller),'Reinforcement rolls only once');keys.add('KeyQ');late.update(.05);keys.clear();advance(late,'enemyResult');assert.equal(late.encounter.enemy,primary);for(let i=0;i<200&&late.encounter.enemy!==patroller;i++)late.update(.05);assert.equal(late.encounter.enemy,patroller);advance(late,'enemyResult');assert(late.encounter.moveLeft>=0);assert.equal(late.encounter.round,2);late.draw(canvasStub);

// A lower initiative arrival may act later in the current round; no retroactive turn.
const joinLow=new DungeonDepths(api,()=>.5);const [j1,j2]=joinLow.enemies;Object.assign(j1,{x:joinLow.p.x+1,y:joinLow.p.y,awake:true,cool:0,hp:100,maxHp:100});Object.assign(j2,{x:12.5,y:10.5,cool:0,hp:100,maxHp:100});joinLow.enemies=[j1,j2];joinLow.beginEncounter(j1);advance(joinLow,'player');Object.assign(j2,{x:joinLow.p.x,y:joinLow.p.y+1});joinLow.rng=()=>.05;assert(joinLow.joinEncounter(j2));assert.equal(joinLow.encounter.reinforcement.round,1);assert.equal(joinLow.encounter.order.at(-1).enemy,j2);
console.log('Live patrols, late reinforcement initiative, current actor preservation, same/next-round placement and no duplicate turns verified.');

// Hearing a fight behind solid cover is not telepathic aggro: the guard must
// hear it along a corridor, investigate, and acquire a clear line of sight.
const heardFight=new DungeonDepths(api,()=>.65);heardFight.map=coverMap.map(row=>row.slice());heardFight.doors=[];heardFight.torches=[];
Object.assign(heardFight.p,{x:2.5,y:3.5,angle:0});const [duelist,soundGuard]=heardFight.enemies;
Object.assign(duelist,{x:3.5,y:3.5,awake:true,cool:0,hp:100,maxHp:100});
Object.assign(soundGuard,{x:5.5,y:3.5,angle:0,awake:false,cool:0,patrol:[],patrolWait:0,hp:100,maxHp:100});heardFight.enemies=[duelist,soundGuard];
heardFight.beginEncounter(duelist);advance(heardFight,'player');assert(!heardFight.encounter.foes.includes(soundGuard));assert.equal(soundGuard.suspicion,0);
assert(heardFight.startStrike());heardFight.update(.05);assert(soundGuard.suspicion>0&&soundGuard.investigate);assert(!heardFight.encounter.foes.includes(soundGuard),'Hear without seeing does not immediately join');
for(let i=0;i<700&&!heardFight.encounter.foes.includes(soundGuard);i++){keys.clear();if(heardFight.encounter.phase==='player'&&!heardFight.canAct())heardFight.endPlayerTurn();else if(heardFight.encounter.phase==='player'&&!heardFight.actionHeld.guard)keys.add('KeyQ');heardFight.update(.05)}
keys.clear();assert(heardFight.encounter.foes.includes(soundGuard),'Guard follows noise around cover and joins when clear');assert(lineOfSight(coverMap,heardFight.p,soundGuard,[]));console.log('Combat noise brings an investigating guard around cover into the encounter.');


{
// Each turn grants independent movement and a single action, and movement
// can be split on either side of an attack without spilling into other turns.
const tactical=new DungeonDepths(api,()=>.65,{classId:'warrior'});tactical.map=Array.from({length:9},(_,y)=>Array.from({length:12},(_,x)=>!x||!y||x===11||y===8?1:0));tactical.doors=[];tactical.torches=[];
Object.assign(tactical.p,{x:4.5,y:4.5,angle:0});const opponent=tactical.enemies[0];Object.assign(opponent,{x:5.5,y:4.5,awake:true,cool:0,hp:100,maxHp:100});tactical.enemies=[opponent];tactical.beginEncounter(opponent);advance(tactical,'player');
const allowance=tactical.derived.movement;assert.equal(allowance,3);assert.equal(tactical.encounter.moveLeft,allowance);assert(tactical.canAct());
const initial={...tactical.p};keys.add('KeyD');for(let i=0;i<4;i++)tactical.update(.05);keys.clear();const beforeStrike=gap(initial,tactical.p);
assert(beforeStrike>.45&&beforeStrike<.50);assert(Math.abs(tactical.encounter.moveLeft-(allowance-beforeStrike))<1e-7);
const priorBudget=tactical.encounter.moveLeft;tactical.look(.2);assert.equal(tactical.encounter.moveLeft,priorBudget);
assert(tactical.startStrike());const targetHP=opponent.hp;const frozen={...tactical.p};keys.add('ArrowUp');tactical.update(.05);keys.clear();assert.deepEqual(tactical.p,frozen,'No movement during dice animation');
advance(tactical,'playerResult');assert(opponent.hp<targetHP);
for(let i=0;i<30&&tactical.encounter.phase!=='player';i++)tactical.update(.05);
assert.equal(tactical.encounter.phase,'player');assert(!tactical.canAct());assert.equal(tactical.encounter.moveLeft,priorBudget);
assert(!tactical.startStrike());assert(!tactical.startSkill());assert(!tactical.usePotion());assert(!tactical.disengage());
const afterStrike={...tactical.p};keys.add('ArrowDown');for(let i=0;i<100;i++)tactical.update(.05);keys.clear();
assert(tactical.encounter.moveLeft<1e-6);assert(Math.abs(gap(afterStrike,tactical.p)-priorBudget)<1e-6);
const spent={...tactical.p};keys.add('ArrowUp');tactical.update(.05);keys.clear();assert.deepEqual(tactical.p,spent);
keys.add('KeyR');tactical.update(.05);keys.clear();assert(tactical.encounter.phase.startsWith('enemy'));assert.equal(tactical.encounter.moveLeft,opponent.movement);advance(tactical,'player');assert(tactical.canAct());assert.equal(tactical.encounter.moveLeft,allowance);

// Turning or walking into terrain/body collision never consumes the budget.
const wallMove=new DungeonDepths(api,()=>.65);const obstacleFoe=wallMove.enemies[0];Object.assign(wallMove.p,{x:1.20,y:2.5,angle:Math.PI});Object.assign(obstacleFoe,{x:2.2,y:2.5,awake:true,cool:0,hp:100,maxHp:100});wallMove.enemies=[obstacleFoe];wallMove.beginEncounter(obstacleFoe);advance(wallMove,'player');wallMove.p.angle=Math.PI;
const blockedBudget=wallMove.encounter.moveLeft;keys.add('ArrowUp');wallMove.update(.05);keys.clear();assert.equal(wallMove.encounter.moveLeft,blockedBudget);
wallMove.p.angle=0;keys.add('ArrowUp');for(let i=0;i<15;i++)wallMove.update(.05);keys.clear();assert(gap(wallMove.p,obstacleFoe)>=.38-1e-8);assert(wallMove.p.x<obstacleFoe.x);

// An enemy cannot close a long distance in one turn or attack out of range.
const distant=new DungeonDepths(api,()=>.65);distant.map=Array.from({length:7},(_,y)=>Array.from({length:12},(_,x)=>!x||!y||x===11||y===6?1:0));distant.doors=[];distant.torches=[];
Object.assign(distant.p,{x:2.5,y:3.5,angle:0});const seeker=distant.enemies[0];Object.assign(seeker,{x:9.5,y:3.5,angle:Math.PI,awake:true,cool:0,hp:100,maxHp:100});distant.enemies=[seeker];distant.beginEncounter(seeker);advance(distant,'player');assert(distant.endPlayerTurn());
const enemyStart={...seeker};assert.equal(distant.encounter.moveMax,seeker.movement);advance(distant,'enemyResult');assert(gap(seeker,enemyStart)<=seeker.movement+1e-7);assert(gap(seeker,enemyStart)>3);assert(gap(seeker,distant.p)>1.4);assert.equal(distant.enemyRoll,null);assert(distant.encounter.moveLeft<1e-6);advance(distant,'player');
const agile=new DungeonDepths(api,()=>.65,{classId:'rogue'});assert(agile.derived.movement>tactical.derived.movement);agile.inventory.add('iron-armor');assert(agile.equipItem('iron-armor'));assert.equal(agile.derived.movement,3.5);
tactical.draw(canvasStub);distant.draw(canvasStub);
console.log('Split movement, one-action limit, explicit end turn, blocked movement, body collision, enemy distance caps, reset per turn and armor speed penalty verified.');
}


import {movementCost,terrainCost,coverBonus,pathBlockedByCover} from '../dist/raycast.js';
{
 const map=Array.from({length:6},(_,y)=>Array.from({length:8},(_,x)=>!x||!y||x===7||y===5?1:0));
 map[2][3]=8;map[2][4]=9;map[3][3]=10;
 assert.equal(terrainCost(map,3.5,2.5),2);assert.equal(movementCost(map,{x:2.5,y:2.5},{x:4.5,y:2.5}),3.25);
 const left={x:2.8,y:3.5},right={x:4.2,y:3.5};assert(lineOfSight(map,left,right));assert(!lineOfSight(map,{...left,crouched:true},{...right,crouched:true}));assert(!canOccupy(map,3.5,3.5));assert(pathBlockedByCover(map,left,right));assert.equal(coverBonus(map,left,right),2);
 const {game:dash}=duel();advance(dash,'player');const before=dash.encounter.moveLeft;assert(dash.startDash());assert.equal(dash.encounter.moveLeft,before*2);assert(!dash.startDash());assert(dash.startBonus());assert(dash.encounter.braced);assert(!dash.startBonus());
 const {game:safe,e:foe}=duel();advance(safe,'player');assert(safe.startWithdraw());const hp=safe.hp;keys.add('ArrowDown');for(let i=0;i<12;i++)safe.update(.05);keys.clear();assert.equal(safe.hp,hp);assert(foe.reactionReady);assert(!safe.canAct());
 const {game:target,e:pick}=duel();advance(target,'player');assert(target.selectAt(320,130));assert.equal(target.encounter.target,pick);
}
console.log('Dash, class bonus, safe withdrawal, reactions, mouse target selection, rubble/water costs and partial cover verified.');
