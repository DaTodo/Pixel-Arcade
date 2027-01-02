import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileProject,previewProject} from '../dist/level-editor/editor-core.js';
import {surfaceId,eventSetting,validateAssetLibrary} from '../dist/level-assets.js';
import {AfterBell} from '../dist/after-bell.js';
import {DungeonDepths} from '../dist/dungeon-depths.js';
import {LevelSound} from '../dist/level-sound.js';
const read=path=>JSON.parse(fs.readFileSync(new URL('../dist/'+path,import.meta.url)));
const sound={asset:'custom-test',volume:.55,pitch:1.2};
const library={'custom-test':{kind:'sound',name:'Test',data:'data:audio/wav;base64,AAAA'},'custom-stone':{kind:'material',name:'Stone',color:'data:image/png;base64,AAAA'}};
for(const [game,folder,Ctor] of [['depths','dungeon-data',DungeonDepths],['bell','after-bell-data',AfterBell]]){
 const p={game,campaign:read(folder+'/campaign.json'),enemies:read(folder+'/enemies.json')};
 p.campaign.assetLibrary=library;const f=p.campaign.chapters[0].floors[0];
 f.appearance={floor:'custom-stone',wall:'dungeon-cut-stone'};f.surfaces={'1,1':{materials:{floor:'school-terrazzo'},audio:{door:{asset:'mute',volume:1,pitch:1}}}};f.audio={door:sound};f.enemies[0].model='custom-character';
 assert.throws(()=>compileProject(p),/invalid character/);p.campaign.assetLibrary['custom-character']={kind:'character',name:'Test character',data:'data:model/gltf-binary;base64,AAAA'};
 if(game==='bell')f.enemies[0].audio={enemyStep:sound};
 const data=compileProject(previewProject(p,0,0)),floor=data.chapters[0].floors[0];
 assert.equal(surfaceId(floor,'floor',1.5,1.5),'school-terrazzo');assert.equal(surfaceId(floor,'floor',2.5,1.5),'custom-stone');assert.equal(eventSetting(floor,'door',{x:1.5,y:1.5}).asset,'mute');assert.deepEqual(eventSetting(floor,'door',{x:2.5,y:1.5}),sound);
 const sim=new Ctor({keys:new Set(),fx(){},stance(){},hud(){},finish(){}},()=>.5,{data});
 assert.equal(game==='bell'?sim.enemy.stats.model:sim.enemies[0].model,'custom-character');if(game==='bell')assert.equal(eventSetting(floor,'enemyStep',sim.enemy).asset,'custom-test');
 f.audio.door.pitch=3;assert.throws(()=>compileProject(p),/volume\/pitch/);
 delete p.campaign.assetLibrary['custom-character'];delete f.enemies[0].model;f.audio.door.pitch=1.2;
 f.surfaces['100,100']={materials:{floor:'custom-stone'}};assert.throws(()=>compileProject(p),/outside map/);
}
assert.throws(()=>validateAssetLibrary({'custom-bad':{kind:'sound',name:'Bad',data:'https://example.com/evil.mp3'}}),/unsupported file/);
const engine=new LevelSound();assert.equal(engine.play(null,{}),false);assert.equal(engine.play({asset:'mute'},{}),true);
console.log('Asset overrides, editor export/playtest, per-enemy model/sound, and validation passed');
