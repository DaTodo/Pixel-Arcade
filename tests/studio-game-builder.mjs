import assert from 'node:assert/strict';
import fs from 'node:fs';
import {blankFloor,compileProject,previewProject,moveDoor,remove} from '../dist/level-editor/editor-core.js';
import {newTemplate} from '../dist/studio-projects.js';
import {DungeonDepths} from '../dist/dungeon-depths.js';
import {AfterBell} from '../dist/after-bell.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../dist/'+p,import.meta.url)));
const api={keys:new Set(),fx(){},hud(){},finish(){}};
for(const [game,folder,Model] of [['depths','dungeon-data',DungeonDepths],['bell','after-bell-data',AfterBell]]){
 const source={game,campaign:read(folder+'/campaign.json'),enemies:read(folder+'/enemies.json')};
 const project=newTemplate(source,'New game',game==='bell'?'horror':'blank'),f=project.campaign.chapters[0].floors[0];
 f.spawn.cell=[2,2];f.doors=[[5,4]];
 f.playerSettings={walkSpeed:1,crouchSpeed:.5,interactionRange:2};
 f.decorations=[
  {cell:[3,2],pack:'outdoor',model:'boulder',components:{animation:'bob',interaction:{prompt:'Collect gem',once:true,consume:true,actions:[{action:'add-counter',key:'gems',amount:1},{action:'set-flag',key:'gem',value:true}]}}},
  {cell:[4,2],pack:'outdoor',model:'boulder',solid:true,components:{interaction:{prompt:'Unlock door',conditions:[{type:'counter',key:'gems',value:1},{type:'flag',key:'ready',value:true}],actions:[{action:'open-door',target:[5,4],lockOnStart:true},{action:'complete-objective'}]}}}
 ];
 f.triggers=[{cell:[2,3],on:'timer',delay:.1,actions:[{action:'set-flag',key:'ready',value:true}]}];
 f.objectiveConditions=[{type:'counter',key:'gems',value:1},{type:'elapsed',value:.1}];f.requireStudioGoal=true;
 moveDoor(f,0,[5,5]);assert.deepEqual(f.decorations[1].components.interaction.actions[0].target,[5,5]);
 assert.throws(()=>remove(f,{group:'doors',index:0}),/trigger/);
 const data=compileProject(project),g=new Model(api,()=>0,{data});
 if(game==='bell')g.enemyStep=()=>{};
 assert(g.doors[0].studioLocked);assert(!g.studio.objectiveReady());
 assert(g.interact());assert.equal(g.studio.counters.get('gems'),1);assert(g.map.studioConsumed.has(0));
 g.p.x=3.5;g.p.y=2.5;g.p.angle=0;assert(g.interact());assert(g.doors[0].studioLocked);
 for(let i=0;i<4;i++)g.update(.05);
 assert(g.studio.flags.get('ready'));assert(g.studio.objectiveReady());
 assert(g.interact());assert(!g.doors[0].studioLocked);assert(g.studio.goal);
 const fresh=new Model(api,()=>0,{data});assert.equal(fresh.studio.counters.size,0);assert.equal(fresh.map.studioConsumed.size,0);assert(fresh.doors[0].studioLocked);
 // Custom speed is actually applied to both gameplay controllers.
 if(game==='bell')fresh.enemyStep=()=>{};fresh.p.angle=Math.PI/2;api.keys.add('KeyW');fresh.update(.05);api.keys.clear();assert(Math.abs(fresh.p.y-2.55)<.0001);
 f.decorations[0].solid=true;assert.throws(()=>compileProject(project),/non-solid/);f.decorations[0].solid=false;
 f.playerSettings.walkSpeed=99;assert.throws(()=>compileProject(project),/player setting/);f.playerSettings.walkSpeed=1;
 f.decorations[1].components.interaction.conditions[0].key='BAD NAME';assert.throws(()=>compileProject(project),/counter name/);f.decorations[1].components.interaction.conditions[0].key='gems';
 if(game==='depths'){
  const c=project.campaign.chapters[0];c.floors.push(blankFloor(game),blankFloor(game));f.exitTarget=2;
  const d=compileProject(project),run=new Model(api,()=>0,{data:d});run.studio.goal=true;run.studio.counters.set('gems',1);run.studio.elapsed=1;Object.assign(run.p,run.exit);run.update(.01);assert.equal(run.floorIndex,2);
  assert.equal(previewProject(project,0,0).campaign.chapters[0].floors[0].exitTarget,undefined);
  f.exitTarget=0;assert.throws(()=>compileProject(project),/later floor/);
  assert(newTemplate(source,'Adventure','adventure').campaign.chapters[0].floors[0].environment==='outdoor');
  assert(newTemplate(source,'RPG','dungeon').campaign.chapters[0].floors[0].required.includes('sigil'));
 }
}
console.log('Game builder: four templates, reusable object triggers, counters, flags, timers, exit gates, collectible state, movement, transition and validation passed.');
