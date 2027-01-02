import assert from 'node:assert/strict';
import fs from 'node:fs';
import {blankFloor,compileProject,place,paint,brush,applyPrefab,moveDoor,remove} from '../dist/level-editor/editor-core.js';
import {newProject,playableProject,checkProject} from '../dist/studio-projects.js';
import {StudioRuntime} from '../dist/studio-runtime.js';
import {DungeonDepths} from '../dist/dungeon-depths.js';
import {AfterBell} from '../dist/after-bell.js';
import {studioPose} from '../dist/assets/3d/studio-animation.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../dist/'+p,import.meta.url)));
const api={keys:new Set(),fx(){},hud(){},finish(){},studioSound(){}};
for(const [game,dir,Model] of [['depths','dungeon-data',DungeonDepths],['bell','after-bell-data',AfterBell]]){
 const original={game,campaign:read(dir+'/campaign.json'),enemies:read(dir+'/enemies.json')},p=newProject(original,'My private game',true);
 assert.equal(p.title,'My private game');assert.notEqual(p.campaign,original.campaign);
 const floor=p.campaign.chapters[0].floors[0];floor.requireStudioGoal=true;
 paint(floor,game,[5,4],'D');place(floor,game,'lights',[4,4]);place(floor,game,'triggers',[2,3]);
 const event=floor.triggers[0];delete event.action;delete event.message;event.actions=[
  {action:'open-door',target:[5,4],lockOnStart:true,message:'Door unlocked'},
  {action:'set-light',target:[4,4],enabled:false},
  {action:'complete-objective',message:'Objective complete'}];
 if(game==='depths'){
  floor.environment='outdoor';place(floor,game,'enemies',[7,7],Object.keys(p.enemies)[0]);floor.enemies[0].dormant=true;floor.enemies[0].visual={animationSpeed:1.7,animationStyle:'stiff'};
  event.actions.push({action:'spawn-enemy',target:[7,7]});
 }
 const prefab={group:'decorations',object:{cell:[6,4],name:'Barrel prefab',pack:'dungeon',model:'oak-barrel',scale:.8,solid:false},assets:{}};
 const placed=applyPrefab(p,floor,prefab,[8,8]);assert.equal(floor.decorations[placed.index].name,'Barrel prefab');assert.deepEqual(floor.decorations[0].cell,[8,8]);assert.deepEqual(prefab.object.cell,[6,4]);
 assert(brush(floor,game,[4,8],game==='depths'?'R':'#',1,'circle'));assert.equal(floor.map[8][3],game==='depths'?'R':'#');assert.equal(floor.map[7][3],'.');assert.equal(floor.map[0][0],'#');
 moveDoor(floor,0,[5,5]);assert.deepEqual(event.actions[0].target,[5,5]);assert.throws(()=>remove(floor,{group:'doors',index:0}),/trigger/);
 const data=compileProject(playableProject(p,0,0));const g=new Model(api,()=>0,{data});if(game==='bell')g.enemyStep=()=>{};
 const d=g.doors[0];assert(d.studioLocked);assert(!g.studio.goal);
 if(game==='depths')assert.equal(g.enemies.length,0);
 g.p.x=2.5;g.p.y=3.5;g.update(.016);assert.equal(d.studioLocked,false);assert.equal(g.map.studioLightStates.get('4,4'),false);assert(g.studio.goal);
 if(game==='depths'){assert.equal(g.enemies.length,1);assert.equal(g.enemies[0].visual.animationSpeed,1.7);assert(g.unlocked())}
 // A new playtest resets the independent runtime.
 const fresh=new Model(api,()=>0,{data});assert(!fresh.studio.goal);assert(fresh.doors[0].studioLocked);assert.equal(fresh.map.studioLightStates.size,0);
 event.actions[1].target=[99,99];assert.throws(()=>checkProject(p),/existing point light/);event.actions[1].target=[4,4];
 assert.equal(checkProject(p),p);
}
const floor={triggers:[{cell:[0,0],on:'start',once:true,actions:[{action:'message',message:'start'},{action:'play-sound',asset:'sound',volume:1}]}]},map=[[0]],r=new StudioRuntime(floor,map,[]);let msgs=0,sounds=0;r.update({x:10,y:10},{},{message:()=>msgs++,playSound:()=>sounds++});r.update({x:10,y:10},{},{message:()=>msgs++,playSound:()=>sounds++});assert.equal(msgs,1);assert.equal(sounds,1);
assert.equal(studioPose({time:2,distance:5,moving:true,state:'CHASE'},{animationSpeed:2}).distance,10);assert.equal(studioPose({time:2,distance:5,moving:true,state:'CHASE'},{animationStyle:'still'}).moving,false);
console.log('Phase 4–8: event chains, activation, private project snapshots, visual animation controls, terrain brushes, reusable prefab, and both game simulations verified.');
