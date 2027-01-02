import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileProject,previewProject,place,remove,placements} from '../dist/level-editor/editor-core.js';
import {compileStudio,MAX_LIGHTS} from '../dist/studio-data.js';
import {lightStrengthAt} from '../dist/studio-extras.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../dist/'+p,import.meta.url)));
for(const [game,folder] of [['depths','dungeon-data'],['bell','after-bell-data']]){
 const project={game,campaign:read(folder+'/campaign.json'),enemies:read(folder+'/enemies.json')},floor=project.campaign.chapters[0].floors[0],cell=floor.spawn.cell;
 const model=place(floor,game,'decorations',cell,'outdoor:boulder');
 const lamp=place(floor,game,'lights',cell,'');
 floor.decorations[0].rotation=90;floor.lights[0].flicker=.6;floor.lights[0].color='#55aaee';
 const out=compileProject(previewProject(project,0,0)).chapters[0].floors[0];
 assert.equal(out.decorations[0].model,'boulder');assert.equal(out.decorations[0].x,cell[0]+.5);assert.equal(out.decorations[0].rotation,90);assert.equal(out.lights[0].color,'#55aaee');assert.notEqual(lightStrengthAt(out.lights[0],0),lightStrengthAt(out.lights[0],.5));
 assert.equal(placements(floor).filter(o=>['decorations','lights'].includes(o.group)).length,2);
 floor.decorations[0].scale=8;assert.throws(()=>compileProject(project),/decoration transform/);floor.decorations[0].scale=1;
 floor.lights[0].cell=[0,0];assert.throws(()=>compileProject(project),/walkable/);floor.lights[0].cell=cell;
 floor.lights[0].color='invalid';assert.throws(()=>compileProject(project),/light color/);floor.lights[0].color='#ffffff';
 assert.ok(remove(floor,model));assert.ok(remove(floor,lamp));assert.deepEqual(compileProject(project).chapters[0].floors[0].decorations,[]);
}
assert.throws(()=>compileStudio({lights:Array(MAX_LIGHTS+1).fill({})},[[0]],{}),/maximum/);
assert.equal(lightStrengthAt({intensity:20,flicker:0},.7),20);
console.log('Studio decoration placement, lights, transformations, validation, playtest and deletion passed.');
