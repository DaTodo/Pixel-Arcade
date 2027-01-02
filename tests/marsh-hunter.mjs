import assert from 'node:assert/strict';
import {MarshHunter,roundSpeed} from '../dist/marsh-hunter.js';
import {MARSH,duckPose} from '../dist/marsh-settings.js';
let seed=42;
const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const build=()=>{const keys=new Set(),results=[],events=[];return {game:new MarshHunter({keys,hud(){},finish:(score,result)=>results.push({score,...result}),marshEvent:k=>events.push(k)},random),keys,results,events}};
const tick=(game,n)=>{for(let i=0;i<n&&!game.over;i++)game.update(.05)};
const rise=game=>{game.setJoystick(0,0,true);tick(game,5);assert.equal(game.phase,'flight');assert.equal(game.p.rise,1)};
const hit=(game,d)=>{const p=duckPose(d,game.elapsed);game.aimAt(p.x,p.y);game.cooldown=0;assert(game.requestFire());assert.equal(d.type,'hit')};
const resolve=game=>{let i=0;while(game.phase==='flight'&&i++<600)game.update(.05);assert.equal(game.phase,'result');assert.equal(game.hits+game.escaped,MARSH.flockSize)};
const next=game=>{game.setJoystick(0,0,false);tick(game,Math.ceil(MARSH.roundPause/.05)+2)};
const {game:g,results,events}=build();
assert.equal(g.ducks.length,MARSH.flockSize);
assert(g.ducks.every(d=>d.type==='swim'));
tick(g,2000);assert.equal(g.phase,'waiting');assert(g.ducks.every(d=>d.type==='swim'&&d.x>=60&&d.x<=580));
assert(!g.requestFire(),'hidden firing rejected');
g.aimAt(300,200);tick(g,20);assert.equal(g.phase,'waiting','mouse aim does not flush');
rise(g);assert(g.ducks.every(d=>d.type==='takeoff'||d.type==='flight'));assert(events.includes('flush'));
const d=g.ducks[2];hit(g,d);assert.equal(g.hits,1);assert.equal(g.score,150);assert(!g.requestFire(),'cooldown');
g.setJoystick(.7,-.5,true);const x=g.p.x,y=g.p.y;tick(g,1);assert(g.p.x>x&&g.p.y<y);
g.setJoystick(0,0,false);tick(g,5);assert.equal(g.p.rise,0);
resolve(g);assert.equal(g.hits,1);assert.equal(g.escaped,4);next(g);assert.equal(g.round,2);assert.equal(g.phase,'waiting');assert.equal(g.ammo,MARSH.magazine);
assert(g.ducks.every(d=>d.type==='swim'));
rise(g);resolve(g);next(g);assert(g.over);assert.equal(results[0].won,false);
assert.equal(g.totalHits,1);
const {game:all}=build();
// Perfect waves, with actual hit tests, past the old five-round cap.
for(let i=1;i<=12;i++){
 assert.equal(all.round,i);rise(all);
 for(const d of all.ducks)hit(all,d);
 assert.equal(all.phase,'result');assert.equal(all.hits,MARSH.flockSize);
 assert(all.score>=i*1000);next(all);assert(!all.over);
}
assert.equal(all.round,13);assert(roundSpeed(13)>roundSpeed(2));assert(roundSpeed(10000)<=MARSH.maxSpeedMultiplier);
const {game:held}=build();rise(held);hit(held,held.ducks[2]);resolve(held);tick(held,60);assert.equal(held.round,2);assert.equal(held.phase,'waiting');assert(held.needsRelease);tick(held,100);assert.equal(held.phase,'waiting');held.setJoystick(0,0,false);tick(held,1);rise(held);
const {game:mouse}=build();const mp=duckPose(mouse.ducks[2],mouse.elapsed);mouse.aimAt(mp.x,mp.y);mouse.raiseMouse();assert(mouse.requestFire());tick(mouse,7);assert.equal(mouse.shots,1);assert.equal(mouse.phase,'flight');
const {game:reload}=build();rise(reload);reload.ammo=1;reload.aimAt(20,20);reload.requestFire();assert(reload.reload>0);tick(reload,35);assert.equal(reload.ammo,MARSH.magazine);
const grad={addColorStop(){}};const ctx=new Proxy({createLinearGradient(){return grad},createRadialGradient(){return grad}},{get(t,p){return t[p]??(()=>{})}});all.draw(ctx);
console.log('Marsh Hunter: indefinite pond wait, flush, finite flock, misses, perfect rounds, 12+ rounds, speed progression, release gate, reload, mouse and renderer verified.');
