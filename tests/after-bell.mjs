import assert from 'node:assert/strict';
import {AfterBell,route,clearLine,openCell,doorBlocked,doorLeaf,fixtureBlocked,move,BELL_LOCKERS,BELL_BREAKER,BELL_EXIT} from '../dist/after-bell.js';
const create=(rng=()=>0)=>{const keys=new Set(),results=[];return {game:new AfterBell({keys,finish:(score,result)=>results.push({score,...result})},rng),keys,results}};
for(const val of [0,.4,.99]){
 const {game:g,results,keys}=create(()=>val);
 for(const p of [...g.items,...BELL_LOCKERS,BELL_BREAKER,BELL_EXIT]){assert(openCell(g.map,p.x,p.y));assert(route(g.map,g.p,p).length>0)}
 g.enemyStep=()=>{};
 const go=p=>{
  const way=route(g.map,g.p,p);way.push(p);keys.add('KeyW');
  for(const target of way){let steps=0;while(Math.hypot(target.x-g.p.x,target.y-g.p.y)>.065&&steps++<500){g.p.angle=Math.atan2(target.y-g.p.y,target.x-g.p.x);const door=g.doors.find(d=>Math.hypot(d.x-g.p.x,d.y-g.p.y)<.85&&!d.target);if(door)g.swing(door,1);g.update(.025)}assert(steps<500,'Path blocked '+JSON.stringify({target,p:g.p}))}
  keys.clear();
 };
 go(BELL_EXIT);assert(!g.interact(),'Exit requires objectives');
 go(g.items[0]);assert(g.interact());assert(g.key);
 go(g.items[1]);assert(g.interact());assert(g.fuse);
 go(BELL_BREAKER);assert(g.interact());assert(g.power);
 go(BELL_EXIT);assert(g.interact());assert.equal(results[0].won,true);assert(results[0].score>=1450);
}
{
 const {game:g,keys}=create();g.enemyStep=()=>{};g.p.x=7.3;g.p.y=13.5;g.p.angle=Math.PI;keys.add('KeyW');for(let i=0;i<50;i++)g.update(.025);assert(g.p.x>=7.19,'Wall collision');
 keys.clear();keys.add('Space');g.update(.02);assert(!g.flashlight);g.update(.02);assert(!g.flashlight);keys.clear();g.update(.02);keys.add('Space');g.update(.02);assert(g.flashlight);
 keys.clear();g.p={x:8.5,y:12.5,angle:-Math.PI/2,pitch:0};keys.add('KeyW');keys.add('KeyQ');g.update(.05);assert(g.stamina<100);keys.clear();for(let i=0;i<100;i++)g.update(.05);assert.equal(g.stamina,100);
}
{
 const {game:g,results}=create();
 assert(!clearLine(g.map,{x:2.5,y:2.5},{x:8.5,y:2.5}));
 g.p={x:8.5,y:4.5,angle:0,pitch:0};g.enemyStep(.05,false,false);assert.equal(g.enemy.state,'CHASE');
 g.enemy.x=8.5;g.enemy.y=4.7;g.enemyStep(.01,false,false);assert(g.caught);for(let i=0;i<15;i++)g.update(.05);assert.equal(results.length,1);assert(!results[0].won);
}
{
 const {game:g,results}=create();g.p={...BELL_LOCKERS[0],angle:0,pitch:0};assert(g.interact());assert(g.hidden);
 g.enemy.x=g.p.x;g.enemy.y=g.p.y;g.enemyStep(.02,false,false);assert.equal(results.length,0);assert(g.interact());assert(!g.hidden);
}
{
 const {game:g}=create(),d=g.doors[0];g.enemyStep=()=>{};g.p={x:d.x+.7,y:d.y,angle:Math.PI};assert(g.prompt().includes('door'));assert(g.interact());assert(d.target===1);for(let i=0;i<25;i++)g.update(.05);assert.equal(d.open,1);
 assert(!doorBlocked(d,d.x,d.y,.20));assert(g.sight({x:d.x-.6,y:d.y},{x:d.x+.6,y:d.y},false));
 g.p.x=d.x+.7;g.interact();for(let i=0;i<25;i++)g.update(.05);assert.equal(d.open,0);assert(!g.sight({x:d.x-.6,y:d.y},{x:d.x+.6,y:d.y}));assert(doorBlocked(d,d.x,d.y,.2));
 const p={x:2,y:2};for(let i=0;i<40;i++)move(g.map,p,-.025,0,.20,g.doors);assert(p.x>1.46);assert(fixtureBlocked(1.16,2,.2));
}
{
 const {game:g}=create();g.hidden=true;const visited=new Set();
 for(let i=0;i<2400;i++){g.update(.05);visited.add(g.enemy.patrol)}
 assert(visited.size>=6,'Enemy must navigate swinging doors and patrol across the school');
 assert(g.doors.filter(d=>d.open>.9).length>=3);
}
{
 const {game:g}=create();g.enemyStep=()=>{};g.p={x:8.5,y:12.5,angle:-Math.PI/2,pitch:0};g.keys.add('KeyW');g.keys.add('KeyQ');for(let i=0;i<20;i++)g.update(.05);assert(g.exertion>.5&&g.running);g.keys.clear();for(let i=0;i<100;i++)g.update(.05);assert(g.exertion<.01);
}
console.log('After the Bell: 3 objective placements, escape, walls, flashlight, stamina, detection, hiding and loss verified.');
