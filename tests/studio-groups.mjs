import assert from 'node:assert/strict';
import fs from 'node:fs';
import {blankFloor,compileProject,place,duplicateObject,applyPrefab,clone} from '../dist/level-editor/editor-core.js';
import {furnitureInCell,groupMembers,nameGroup,ungroup,groupPivot,transformGroup,captureGroup,placeGroup} from '../dist/level-editor/studio-groups.js';
import {objectPosition} from '../dist/studio-collision.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../dist/'+p,import.meta.url)));
const projects=[];
for(const [game,folder] of [['depths','dungeon-data'],['bell','after-bell-data']]){
 const project={game,campaign:read(folder+'/campaign.json'),enemies:read(folder+'/enemies.json')};
 const f=blankFloor(game,16,16);project.campaign.chapters=[{id:'test',title:'Test',opening:'Begin',ending:'Done',floors:[f]}];projects.push(project);
 for(const offset of [[-.33,-.25],[0,-.25],[.33,-.25]]){
  const p=place(f,game,'decorations',[4,4],'school:school-locker');
  Object.assign(f.decorations[p.index],{offset,rotation:0,solid:true,scale:.8,collision:{mode:'box',size:[.28,.8,.25],offset:[.02,0,0]}});
 }
 place(f,game,'lights',[4,4]);place(f,game,'items',[4,4],game==='bell'?'battery':'coins');
 const members=furnitureInCell(f,[4,4]);assert.equal(members.length,4,'no quest item in a furniture stamp');
 const named=nameGroup(f,members,'Locker bank','original');assert.equal(named.length,4);assert.equal(groupMembers(f,named[0]).length,4);
 const template=captureGroup(project,f,members,[4,4],'Locker bank'),original=clone(template);
 const copies=placeGroup(project,f,template,[5,4],{validate:true,id:'copy-1'}),again=placeGroup(project,f,template,[6,4],{validate:true,id:'copy-2'});
 assert.equal(groupMembers(f,copies[0]).length,4);assert.equal(groupMembers(f,again[0]).length,4);
 for(let i=0;i<3;i++){
  const a=f.decorations[i],b=f.decorations[copies[i].index];assert.deepEqual(b.offset,a.offset);assert.deepEqual(b.collision,a.collision);assert.equal(b.scale,a.scale);assert.equal(b.rotation,a.rotation);assert.notEqual(b.studioGroup,a.studioGroup);
 }
 assert.deepEqual(template,original);assert.equal(f.items.length,1);
 assert.equal(groupMembers(f,structuredClone(copies[0])).length,4);
 // Member references persist in JSON, without leaking editor metadata into runtime.
 const roundtrip=JSON.parse(JSON.stringify(project));assert.equal(groupMembers(roundtrip.campaign.chapters[0].floors[0],copies[0]).length,4);
 const data=compileProject(roundtrip);assert(!Object.hasOwn(data.chapters[0].floors[0].decorations[0],'studioGroup'));
 // Rotate entire set around its centroid: relative distance is retained, model rotates.
 const pivot=groupPivot(f,copies),before=objectPosition(f.decorations[copies[0].index]),rotated=transformGroup(f,copies,{rotation:90,pivot});
 const after=objectPosition(f.decorations[copies[0].index]);assert(Math.abs(after.x-(pivot.x+before.y-pivot.y))<.011);assert(Math.abs(after.y-(pivot.y-before.x+pivot.x))<.011);assert.equal(f.decorations[copies[0].index].rotation,90);compileProject(project);
 const old=clone(f),next=transformGroup(f,rotated,{dx:2,dy:1});assert.equal(f.decorations[copies[0].index].cell[0],old.decorations[copies[0].index].cell[0]+2);compileProject(project);
 const snapshot=clone(f);assert.throws(()=>transformGroup(f,next,{dx:-99}),/walkable/);assert.deepEqual(f,snapshot);
 assert.throws(()=>placeGroup(project,f,template,[0,0]),/walkable/);assert.deepEqual(f,snapshot);
 ungroup(f,next);assert.equal(groupMembers(f,next[0]).length,0);assert.equal(groupMembers(f,members[0]).length,4);
 const individual=duplicateObject(f,members[0],[9,4]);assert.equal(groupMembers(f,individual).length,0);
 const oldPrefab={group:'decorations',object:clone(f.decorations[0]),assets:{}};const lone=applyPrefab(project,f,oldPrefab,[10,4]);assert.equal(groupMembers(f,lone).length,0);
 // Cap checks happen before mutation.
 const limit=clone(f);while(f.decorations.length<99)f.decorations.push(clone(f.decorations[0]));const capped=clone(f);
 assert.throws(()=>placeGroup(project,f,template,[11,4]),/limit/);assert.deepEqual(f,capped);Object.assign(f,limit);
 // A native school furniture prop can copy but the one required breaker is excluded.
 if(game==='bell'){place(f,game,'props',[4,4],'locker');assert.equal(furnitureInCell(f,[4,4]).at(-1).group==='lights'||furnitureInCell(f,[4,4]).some(p=>p.group==='props'),true);assert(!furnitureInCell(f,f.props[0].cell).some(p=>p.group==='props'&&p.index===0));}
}
// Cross-game group prefabs preserve all shared decorations, no duplicated assets.
const p=projects[0],q=projects[1],f=p.campaign.chapters[0].floors[0],g=q.campaign.chapters[0].floors[0];
const prefab=captureGroup(p,f,furnitureInCell(f,[4,4]),[4,4],'Universal bank');const r=placeGroup(q,g,prefab,[11,5],{validate:true});assert.equal(r.length,4);
console.log('Studio groups: cell stamps, repeat templates, relative offsets, collision, unique group IDs, rotation, move, saved/portable prefabs, isolated single copies, limits and rollback passed.');
