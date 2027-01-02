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
const angles=g.ducks.map(d=>Math.atan2(d.vx,-d.vy));assert(new Set(angles).size===MARSH.flockSize);assert(angles[0]<angles[1]&&angles[1]<angles[2]&&angles[2]<angles[3]&&angles[3]<angles[4]);assert(g.ducks.every(d=>d.vy<0));
const d=g.ducks[2];hit(g,d);assert.equal(g.hits,1);assert.equal(g.score,1);assert(!g.requestFire(),'cooldown');
g.setJoystick(.7,-.5,true);const x=g.p.x,y=g.p.y;tick(g,1);assert(g.p.x>x&&g.p.y<y);
g.setJoystick(0,0,false);tick(g,5);assert.equal(g.p.rise,0);
resolve(g);assert.equal(g.hits,1);assert.equal(g.escaped,4);assert(g.ducks.filter(d=>d.type==='escaped').every(d=>{const p=duckPose(d,g.elapsed),m=MARSH.escapeMargin*p.scale;return p.x>MARSH.width+m-3||p.x< -m+3||p.y< -m+3}));next(g);assert.equal(g.round,2);assert.equal(g.phase,'waiting');assert.equal(g.ammo,MARSH.magazine);
assert(g.ducks.every(d=>d.type==='swim'));
rise(g);resolve(g);next(g);assert(g.over);assert.equal(results[0].won,false);
assert.equal(g.totalHits,1);
const {game:all}=build();
// Perfect waves, with actual hit tests, past the old five-round cap.
for(let i=1;i<=12;i++){
 assert.equal(all.round,i);rise(all);
 for(const d of all.ducks)hit(all,d);
 assert.equal(all.phase,'result');assert.equal(all.hits,MARSH.flockSize);
 assert.equal(all.score,i*MARSH.flockSize);next(all);assert(!all.over);
}
assert.equal(all.round,13);assert(roundSpeed(13)>roundSpeed(2));assert(roundSpeed(10000)<=MARSH.maxSpeedMultiplier);
const {game:held}=build();rise(held);hit(held,held.ducks[2]);resolve(held);tick(held,60);assert.equal(held.round,2);assert.equal(held.phase,'waiting');assert(held.needsRelease);tick(held,100);assert.equal(held.phase,'waiting');held.setJoystick(0,0,false);tick(held,1);rise(held);
const {game:mouse}=build();const mp=duckPose(mouse.ducks[2],mouse.elapsed);mouse.aimAt(mp.x,mp.y);mouse.raiseMouse();assert(mouse.requestFire());tick(mouse,7);assert.equal(mouse.shots,1);assert.equal(mouse.phase,'flight');
// A missed bird must leave, become untargetable, and then reappear as
// the original object. Its first exit is not an escape or a wave finish.
const {game:circle}=build();rise(circle);
const tracked=circle.ducks[0],initialVy=tracked.vy;
tick(circle,12);assert.notEqual(tracked.vy,initialVy,'banking changes the flight vector');
let frames=0;
while(tracked.type!=='circling'&&frames++<400)circle.update(.05);
assert.equal(tracked.type,'circling');assert.equal(circle.escaped,0);
assert.equal(circle.phase,'flight');assert.equal(circle.ducks.length,MARSH.flockSize);
while(tracked.pass!==2&&frames++<600)circle.update(.05);
assert.equal(tracked.pass,2);assert.equal(tracked.type,'flight');
assert(circle.ducks.includes(tracked),'no duplicate flock spawn');
while(!tracked.entered&&frames++<800)circle.update(.05);
assert(tracked.entered);tick(circle,12);
assert(tracked.x>MARSH.aimMargin&&tracked.x<MARSH.width-MARSH.aimMargin);
hit(circle,tracked);assert.equal(circle.score,1,'return pass scores exactly one');
resolve(circle);assert.equal(circle.escaped,MARSH.flockSize-1);next(circle);assert.equal(circle.round,2);
// Every unhit duck gets exactly two passes, including at maximum difficulty.
for(const round of [1,10,40]){
 const {game:miss}=build();miss.round=round;miss.beginRound();rise(miss);
 const seen=new Set();let count=0;
 while(miss.phase==='flight'&&count++<1000){
  for(const d of miss.ducks)if(d.type==='circling')seen.add(d);
  miss.update(.05);
 }
 assert.equal(seen.size,MARSH.flockSize);
 assert.equal(miss.phase,'result');assert.equal(miss.escaped,MARSH.flockSize);
 assert(miss.ducks.every(d=>d.pass===2&&d.type==='escaped'));
 assert.equal(miss.score,0);next(miss);assert(miss.over);
 console.log('Round '+round+' all-miss flock flight duration: '+(count*.05).toFixed(1)+' seconds');
}
const {game:reload}=build();rise(reload);reload.ammo=1;reload.aimAt(20,20);reload.requestFire();assert(reload.reload>0);tick(reload,35);assert.equal(reload.ammo,MARSH.magazine);
const grad={addColorStop(){}};const ctx=new Proxy({createLinearGradient(){return grad},createRadialGradient(){return grad}},{get(t,p){return t[p]??(()=>{})}});all.draw(ctx);
console.log('Marsh Hunter: resting flock, five zigzag flight paths, one return pass, off-screen exits, exact duck-count score, perfect/missed rounds, 12+ rounds, release gate, reload, mouse and renderer verified.');
