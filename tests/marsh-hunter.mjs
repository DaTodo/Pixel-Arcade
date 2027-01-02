import assert from 'node:assert/strict';
import {MarshHunter,createDuck} from '../dist/marsh-hunter.js';
import {MARSH,duckPose} from '../dist/marsh-settings.js';
let seed=42;
const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const build=()=>{const keys=new Set(),results=[],events=[];return {game:new MarshHunter({keys,hud(){},finish:(score,result)=>results.push({score,...result}),marshEvent:k=>events.push(k)},random),keys,results,events}};
const {game:g,keys,results,events}=build();
assert.equal(g.ducks.length,9);assert.equal(g.p.rise,0);
g.setJoystick(0,0,true);for(let i=0;i<5;i++)g.update(.05);assert.equal(g.p.rise,1,'neutral joystick stands');
g.setJoystick(.6,-.4,true);const x=g.p.x,y=g.p.y;g.update(.05);assert(g.p.x>x&&g.p.y<y);
g.setJoystick(0,0,false);for(let i=0;i<5;i++)g.update(.05);assert.equal(g.p.rise,0);assert(!g.requestFire(),'cannot shoot while hidden');
g.aimAt(400,140);g.requestFire();for(let i=0;i<7;i++)g.update(.05);assert.equal(g.shots,1,'mouse shot queues until standing');
// An isolated visible target helps verify precise hit checks.
function target(game,kind='flight'){
 const d=createDuck(kind,random,true,game.round);d.x=320;d.y=kind==='swim'?210:90;d.speed=0;d.decision=99;game.ducks=[d];
 const p=duckPose(d,game.elapsed);game.aimAt(p.x,p.y);game.p.rise=1;game.cooldown=0;return d;
}
g.ammo=5;g.reload=0;g.shots=0;g.score=0;g.hits=0;g.totalHits=0;g.streak=0;
let duck=target(g);assert(g.requestFire());assert.equal(g.totalHits,1);assert.equal(g.score,150);assert.equal(duck.type,'hit');assert.equal(g.ammo,4);assert(!g.requestFire(),'cooldown enforced');
duck=target(g,'swim');assert(g.requestFire());assert.equal(g.score,260);assert.equal(g.streak,2);
g.cooldown=0;g.aimAt(10,18);assert(g.requestFire());assert.equal(g.streak,0);assert.equal(g.totalHits,2);
g.ammo=1;target(g);g.requestFire();assert(g.reload>0);assert(!g.requestFire());for(let i=0;i<35;i++)g.update(.05);assert.equal(g.ammo,5);assert(events.includes('reload')&&events.includes('ready'));
const {game:full,results:out}=build();
// Complete five rounds through actual hit / reload / transition methods.
for(let round=1;round<=MARSH.roundTargets.length;round++){
 assert.equal(full.round,round);
 for(let hit=0;hit<full.target;hit++){
  while(full.reload>0||full.cooldown>0)full.update(.05);
  target(full);assert(full.requestFire(),'shot round '+round+' hit '+hit);
 }
 assert(full.transition>0);for(let j=0;j<54&&!full.over;j++)full.update(.05);
}
assert(full.over&&out[0].won);assert.equal(full.totalHits,MARSH.roundTargets.reduce((a,b)=>a+b,0));assert(full.score>10000);
const {game:lose,results:failure}=build();lose.time=.04;lose.update(.05);assert(lose.over&&!failure[0].won);
const {game:ai}=build();let swimmer=ai.ducks.find(d=>d.type==='swim');swimmer.decision=99;ai.setJoystick(0,0,true);for(let i=0;i<40;i++)ai.update(.05);assert(['takeoff','flight'].includes(swimmer.type));
const grad={addColorStop(){}};const ctx=new Proxy({createLinearGradient(){return grad},createRadialGradient(){return grad}},{get(t,p){return t[p]??(()=>{})}});g.draw(ctx);
console.log('Marsh Hunter: hold/aim, hidden fire guard, hit/miss, streak, ammo, reload, AI, five-round victory and timeout verified.');
