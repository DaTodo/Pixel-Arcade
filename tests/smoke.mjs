import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../dist/games.js',import.meta.url),'utf8');
const {games,drawArt}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const grad={addColorStop(){}};
const ctx=new Proxy({createLinearGradient(){return grad},createRadialGradient(){return grad}},{get(t,p){return t[p]??(()=>{})}});
for(const game of games){
 const keys=new Set(['Space','ArrowRight']);
 let finished=false, hudCalls=0, upgrades=0;
 const instance=new game.Game({keys,fx(){},hud(){hudCalls++},finish(){finished=true},upgrade(options){upgrades++;options[0].apply()}});
 drawArt(ctx,game.id,320,180);
 for(let i=0;i<1800&&!finished;i++){
  if(i%120===0){keys.delete('ArrowRight');keys.delete('ArrowLeft');keys.add((i/120)%2?'ArrowLeft':'ArrowRight')}
  instance.update(1/60);instance.draw(ctx,1/60);
  assert(Number.isFinite(instance.score));assert(Number.isFinite(instance.hp));assert(Number.isFinite(instance.p.x));
 }
 assert(hudCalls>0);
 console.log(game.title+': '+hudCalls+' frames, score '+instance.score+', upgrades '+upgrades+', no runtime errors');
}
const star = new games[0].Game({keys:new Set(),fx(){},hud(){},finish(){},upgrade(){}});
star.spawned=8;star.enemies=[];star.update(.1);assert.equal(star.wave,2);
const survival = new games[1].Game({keys:new Set(),fx(){},hud(){},finish(){},upgrade(choices){choices[0].apply()}});
survival.xp=survival.need;survival.update(.1);assert.equal(survival.level,2);assert(survival.rate<.65);
const dungeon = new games[2].Game({keys:new Set(),fx(){},hud(){},finish(){},upgrade(){}});
dungeon.enemies=[];dungeon.p.x=dungeon.exit.x;dungeon.p.y=dungeon.exit.y;dungeon.update(.01);assert.equal(dungeon.floor,2);
console.log('Progression checks passed');
const skyApi={keys:new Set(),fx(){},hud(){},finish(){},upgrade(){}}
const sky=new games[3].Game(skyApi);
sky.p.y=180;sky.vy=100;sky.pulse();assert(sky.vy<0,'Boost must reverse fall');
sky.gates=[{x:sky.p.x+20,cy:180,gap:168,w:58,passed:false,gem:true}];sky.spawn=99;sky.vy=0;
for(let i=0;i<40;i++){if(sky.p.y>185&&sky.vy>0)sky.pulse();sky.update(1/60)}
assert(!sky.over,'A centered gate should be navigable');assert(sky.passed===1,'Passing a gate counts once');assert(sky.score>=1,'Passing awards a score');
const crash=new games[3].Game(skyApi);crash.p.y=30;crash.gates=[{x:crash.p.x-10,cy:180,gap:150,w:58,passed:false,gem:false}];crash.update(.01);assert(crash.over,'Crystal collision ends run');
const bot=new games[3].Game(skyApi);for(let i=0;i<1800&&!bot.over;i++){let next=bot.gates.find(g=>g.x+g.w+10>=bot.p.x);let target=next?next.cy:192;if(bot.p.y>target+12&&bot.vy>0)bot.pulse();bot.update(1/60)}assert(bot.passed>=3,'Automated timing can navigate several gates');console.log('Sky Courier boost, scoring, collision and multi-gate play verified: '+bot.passed+' gates');
const coopApi={keys:new Set(),fx(){},hud(){},finish(){},upgrade(){}};
const hen=new games[4].Game(coopApi);
const home=()=>({x:hen.home.x+hen.home.w/2,y:hen.home.y+hen.home.h/2});
assert.equal(hen.level,1);assert(hen.safe());assert.equal(hen.target,5);
hen.foxes=[];let egg=hen.eggs[0];Object.assign(hen.p,egg);hen.update(.01);assert.equal(hen.carried.length,1);assert.equal(hen.banked,0);
Object.assign(hen.p,home());hen.update(.01);assert.equal(hen.banked,1);assert.equal(hen.score,100);
egg=hen.eggs[0];Object.assign(hen.p,egg);hen.update(.01);assert.equal(hen.carried.length,1);
let shelter=hen.coops[1];Object.assign(hen.p,{x:shelter.x+10,y:shelter.y+10});hen.inv=0;
hen.foxes=[{x:hen.p.x,y:hen.p.y,speed:0,repath:0,target:null}];hen.update(.01);assert.equal(hen.lives,3);assert(hen.safe());assert.equal(hen.carried.length,1);
hen.foxes=[];hen.caught();assert.equal(hen.lives,2);assert(hen.safe());assert.equal(hen.carried.length,0);assert.equal(hen.banked,1);assert.equal(hen.eggs.length,4);
while(hen.eggs.length){Object.assign(hen.p,hen.eggs[0]);hen.update(.01)}
assert.equal(hen.level,1,'Level must not complete while eggs are carried');Object.assign(hen.p,home());hen.update(.01);assert.equal(hen.level,2);assert.equal(hen.score,1000);assert.equal(hen.target,6);assert.equal(hen.foxes.length,3);
const patrol=new games[4].Game(coopApi);
for(let i=0;i<1500;i++){patrol.update(1/60);for(let f of patrol.foxes)assert(!patrol.safe(f),'Foxes cannot enter coops')}
patrol.inv=0;patrol.p.x=350;patrol.p.y=190;patrol.foxes=[{x:350,y:190,speed:0,repath:0,target:null}];patrol.update(.01);assert.equal(patrol.lives,2);assert(patrol.safe(),'Caught chicken respawns at home');
patrol.caught();patrol.caught();assert(patrol.over,'Losing three lives ends the game');
console.log('Chicken Pen: egg pickup, safe shelter, banking, level advancement, fox avoidance, and lives verified.');
