import assert from 'node:assert/strict';
import fs from 'node:fs';
import {attackRoll,healthComponent,fixedAttack} from '../dist/engine/combat.js';
import {behaviorOf,advancePatrol,movementSpeed} from '../dist/engine/ai.js';
import {InventoryStore} from '../dist/engine/inventory.js';
import {DungeonDepths,attackRoll as legacyAttack} from '../dist/dungeon-depths.js';
import {AfterBell} from '../dist/after-bell.js';
import {visionSample} from '../dist/dungeon-stealth.js';
import {compileProject,blankFloor} from '../dist/level-editor/editor-core.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../dist/'+p,import.meta.url)));
const api={keys:new Set(),fx(){},hud(){},finish(){}};
assert.equal(attackRoll,legacyAttack);
assert.equal(attackRoll(()=>.999,0,30,6).damage,12);
const record={hp:5,maxHp:10},health=healthComponent(record);
assert.equal(health.heal(20),5);assert.equal(record.hp,10);assert.equal(health.damage(-1),0);
assert(fixedAttack(record,11).defeated);assert.equal(health.heal(3),0);
const bag=new InventoryStore();
assert(!bag.applyQuestActions([{action:'grant-item',key:'custom-gem',itemName:'Gem',amount:1},{action:'spend-item',key:'custom-gem',amount:2}]));
assert.equal(bag.count('custom-gem'),0);assert.equal(bag.custom.size,0);
assert(bag.grantQuestItem('custom-gem','Gem',2));assert(!bag.equip('custom-gem'));assert(!bag.grantQuestItem('custom-gem','Other',1));
assert.equal(advancePatrol({behavior:{mode:'sentry'}},[{x:2,y:4}],0,.2).goal,null);
assert.equal(movementSpeed({behavior:{speedScale:2}},3),6);
for(const [game,folder,Model] of [['depths','dungeon-data',DungeonDepths],['bell','after-bell-data',AfterBell]]){
 const project={game,campaign:read(folder+'/campaign.json'),enemies:read(folder+'/enemies.json')},f=blankFloor(game,9,9);
 project.campaign.chapters=[{id:'test',title:'Test',opening:'Test world',ending:'Done',floors:[f]}];
 f.spawn.cell=[2,2];f.exit=[6,6];f.enemies=[{cell:[5,2],type:Object.keys(project.enemies)[0],patrol:[[5,3]],angle:0,behavior:{mode:'passive',speedScale:1.5,hearingScale:0}}];
 f.decorations=[{cell:[3,2],pack:'outdoor',model:'boulder',components:{interaction:{prompt:'Collect gem',once:true,consume:true,actions:[{action:'grant-item',key:'custom-gem',itemName:'Gem',amount:2}]}}},{cell:[4,2],pack:'outdoor',model:'boulder',components:{interaction:{prompt:'Use gem',once:true,actions:[{action:'spend-item',key:'custom-gem',amount:2},{action:'complete-objective'}]}}}];
 f.objectiveConditions=[{type:'item',key:'custom-gem',value:2}];
 const data=compileProject(project),run=new Model(api,()=>0,{data}),e=run.enemies[0];
 assert.equal(behaviorOf(e).mode,'passive');assert.equal(behaviorOf(e).speedScale,1.5);
 assert.equal(behaviorOf(e).hearingScale,0);assert.equal(run.studio.inventory,run.inventory);
 assert([...run.entities.query('inventory')].some(x=>x.role==='player'));
 assert(!run.studio.objectiveReady());
 assert(run.studio.interact(run.studio.entities[1],run.studioCallbacks()));assert(!run.studio.goal);assert(!run.studio.entities[1].used);
 assert(run.studio.interact(run.studio.entities[0],run.studioCallbacks()));assert.equal(run.inventory.count('custom-gem'),2);assert(run.studio.objectiveReady());assert(run.map.studioConsumed.has(0));
 assert(run.studio.interact(run.studio.entities[1],run.studioCallbacks()));assert(run.studio.goal);assert.equal(run.inventory.count('custom-gem'),0);assert(!run.studio.objectiveReady());
 Object.assign(e,{x:run.p.x+.1,y:run.p.y});run.update(.01);
 if(game==='bell')assert(!run.caught);else {assert(!run.encounter);assert(!e.awake)}
 const fresh=new Model(api,()=>0,{data});assert.equal(fresh.inventory.count('custom-gem'),0);
 f.enemies[0].behavior.mode='wrong';assert.throws(()=>compileProject(project),/behavior mode/);f.enemies[0].behavior.mode='alert';
 f.enemies[0].behavior.speedScale=99;assert.throws(()=>compileProject(project),/speed multiplier/);f.enemies[0].behavior.speedScale=1;
 f.decorations[0].components.interaction.actions[0].key='potion';assert.throws(()=>compileProject(project),/quest item action/);f.decorations[0].components.interaction.actions[0].key='custom-gem';
 if(game==='depths'){
  const alert=new Model(api,()=>0,{data:compileProject(project)});const enemy=alert.enemies[0];enemy.x=4.5;enemy.y=2.5;enemy.angle=0;
  assert(visionSample(alert.map,enemy,alert.p,alert.doors).direct);
  alert.inventory.grantQuestItem('custom-gem','Gem',1);alert.chapter={...alert.chapter,floors:[...alert.chapter.floors,alert.floor]};alert.enterFloor(1);assert.equal(alert.inventory.count('custom-gem'),1);
 }
}
console.log('Engine gameplay: shared health, dice, behavior validation, passive enemies, alert vision, atomic inventory events, objective gates and floor persistence passed.');
