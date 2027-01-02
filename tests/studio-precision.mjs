import assert from 'node:assert/strict';
import fs from 'node:fs';
import {blankFloor,compileProject,place,duplicateObject,moveDecoration,validate,previewProject} from '../dist/level-editor/editor-core.js';
import {decorationBox,boxesOverlap,hitsBox,bodyBlocked,attachStudioCollision,snappedPosition,studioSightBlocked} from '../dist/studio-collision.js';
import {studioBlocked,studioPathBlocked} from '../dist/studio-runtime.js';
import {canOccupy,moveBody,nextStep} from '../dist/raycast.js';
import {AfterBell,move,route} from '../dist/after-bell.js';
import {DungeonDepths} from '../dist/dungeon-depths.js';
import {modelBounds} from '../dist/studio-extras.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../dist/'+p,import.meta.url)));
const api={keys:new Set(),fx(){},hud(){},finish(){}};
for(const [game,folder,Game] of [['depths','dungeon-data',DungeonDepths],['bell','after-bell-data',AfterBell]]){
 const project={game,campaign:read(folder+'/campaign.json'),enemies:read(folder+'/enemies.json')};
 // Original campaign compiles without any conversion.
 compileProject(project);
 const f=blankFloor(game,10,10);project.campaign.chapters=[{id:'test',title:'Test',opening:'Start',ending:'Done',floors:[f]}];
 const s=place(f,game,'decorations',[4,4],'school:school-locker'),d=f.decorations[0];
 Object.assign(d,{name:'Locker',solid:true,scale:.8,collision:{mode:'model',size:[.30,1,.25],offset:[0,0,0]}});
 moveDecoration(f,d,4.25,4.25,.25);
 const copy=duplicateObject(f,s,[4,4]);moveDecoration(f,f.decorations[copy.index],4.75,4.25,.25);
 assert.deepEqual(d.cell,f.decorations[1].cell);assert.equal(validate(project).warnings.length,0);
 let compiled=compileProject(previewProject(project,0,0)),g=new Game(api,()=>0,{data:compiled});
 assert(studioBlocked(g.map,4.25,4.25));assert(studioBlocked(g.map,4.75,4.25));
 assert(!studioBlocked(g.map,4.5,4.75,.19),'free space in shared cell');
 let p={x:3.5,y:4.75};for(let i=0;i<60;i++)game==='bell'?move(g.map,p,.025,0,.19,g.doors,g.fixtures):moveBody(g.map,p,.025,0,.19,g.doors);
 assert(p.x>4.9,'body can pass in clear portion of occupied cell');
 p={x:3.5,y:4.25};for(let i=0;i<60;i++)game==='bell'?move(g.map,p,.025,0,.19,g.doors,g.fixtures):moveBody(g.map,p,.025,0,.19,g.doors);
 assert(p.x<4,'furniture blocks body');
 assert(studioPathBlocked(g.map,{x:3.5,y:4.25},{x:5.5,y:4.25}));
 assert(!studioPathBlocked(g.map,{x:3.5,y:4.75},{x:5.5,y:4.75}));
 moveDecoration(f,f.decorations[1],4.30,4.25,0);assert.equal(validate(project).ok,true);assert.equal(validate(project).warnings.length,1);compileProject(project);
 // Custom dimensions, rotate and vertically offset; preserved in both compilers.
 d.collision={mode:'box',size:[.6,.7,.1],offset:[0,0,0]};d.rotation=90;
 const b=decorationBox(d);assert(hitsBox(b,4.25,4.5));assert(!hitsBox(b,4.5,4.25));
 f.decorations.splice(1,1);d.lift=1.1;const data=compileProject(project);g=new Game(api,()=>0,{data});assert(!studioBlocked(g.map,4.25,4.5,.19),'raised collision permits walking underneath');
 assert.equal(data.chapters[0].floors[0].decorations[0].collision.mode,'box');
 d.collision.size=[0,.7,.1];assert.throws(()=>compileProject(project),/collision size/);
 d.collision.size=[.6,.7,.1];d.lift=0;d.cell=f.spawn.cell;d.offset=[0,0];assert.throws(()=>compileProject(project),/gameplay object/);
}
const p=snappedPosition(3,4.75,.25);assert.deepEqual(p,{cell:[3,4],offset:[-.5,.25]});
assert.deepEqual(snappedPosition(3.01,4.99,1),{cell:[3,4],offset:[0,0]});
const map=Array.from({length:8},()=>Array(8).fill(0)),solid={cell:[3,3],scale:1,solid:true,collision:{mode:'box',size:[.5,.8,.5]}};
attachStudioCollision(map,[solid]);assert(bodyBlocked(map,3.5,3.5,.2));assert(studioSightBlocked(map,{x:2,y:3.5},{x:5,y:3.5}));assert(!studioSightBlocked(map,{x:2,y:3.9},{x:5,y:3.9}));
assert(!boxesOverlap(decorationBox(solid),decorationBox({...solid,offset:[.5,0]})),'touching faces allowed');
assert(nextStep(map,{x:2.5,y:3.5},{x:4.5,y:3.5}));assert(route(map,{x:2.5,y:3.5},{x:4.5,y:3.5}).length);
assert(!canOccupy(map,3.18,3.5,.19),'circle edge catches thin furniture');
const T={Box3:class{setFromObject(){return this}getSize(){return {x:1,y:2,z:.5}}},Vector3:class{}};
assert.deepEqual(modelBounds(T,{}),[.5,1,.25]);
console.log('Studio precision: both game compilers/runtimes, same-cell solids, clearance, rotated/raised boxes, visibility, overlap warnings, snap, legacy campaign and model ratios passed.');
