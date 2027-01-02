import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileProject,previewProject} from '../dist/level-editor/editor-core.js';
import {spatialMix,chooseEffect,LevelSound} from '../dist/level-sound.js';
import {compileVisual} from '../dist/level-assets.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../dist/'+p,import.meta.url)));
const mix=spatialMix({x:0,y:2},{x:0,y:0,angle:0},4);
assert.deepEqual(mix,{gain:.25,pan:1});
assert.equal(spatialMix({x:0,y:5},{x:0,y:0},4).gain,0);
assert.deepEqual(spatialMix({x:0,y:5},{x:0,y:0},0),{gain:1,pan:0});
assert.deepEqual(chooseEffect({asset:'a',alternate:'b',pitch:1,variation:.1},()=>.25),{asset:'b',pitch:.95});
assert.throws(()=>compileVisual({scale:9}),/out of range/);
class AudioMock{
 constructor(data){this.src=data;this.paused=false;this.calls=0}
 play(){this.calls++;return Promise.resolve()} pause(){this.paused=true} addEventListener(){}
}
globalThis.Audio=AudioMock;
for(const [game,folder] of [['depths','dungeon-data'],['bell','after-bell-data']]){
 const p={game,campaign:read(folder+'/campaign.json'),enemies:read(folder+'/enemies.json')},f=p.campaign.chapters[0].floors[0];
 p.campaign.assetLibrary={'custom-test':{kind:'sound',name:'Test',data:'data:audio/wav;base64,AAAA'}};
 f.soundZones=[{cell:[1,1],asset:'custom-test',range:5,volume:.5,pitch:1}];f.enemies[0].visual={scale:1.4,yaw:90,lift:.1};
 f.audio={door:{asset:'custom-test',volume:.8,pitch:1,range:5,variation:.15,alternate:'custom-test'}};
 const floor=compileProject(previewProject(p,0,0)).chapters[0].floors[0];
 assert.deepEqual(floor.enemies[0].visual,f.enemies[0].visual);
 assert.equal(floor.soundZones[0].x,1.5);
 const sound=new LevelSound();sound.sync(floor,{x:1.5,y:1.5,angle:0});assert.equal(sound.zones.size,1);const clip=sound.zones.get(0).clip;assert.equal(clip.loop,true);assert.equal(clip.volume,.5);
 sound.sync(floor,{x:3.5,y:1.5,angle:0});assert.equal(sound.zones.get(0).clip,clip);assert.equal(clip.calls,1);assert.ok(Math.abs(clip.volume-.18)<1e-8);
 sound.sync(floor,{x:20,y:20,angle:0});assert.equal(sound.zones.size,0);assert.equal(clip.paused,true);
 sound.sync(floor,{x:1.5,y:1.5});sound.stop();assert.equal(sound.zones.size,0);
 f.soundZones[0].range=0;assert.throws(()=>compileProject(p),/zone radius/);f.soundZones[0].range=5;
 f.audio.door.variation=.5;assert.throws(()=>compileProject(p),/pitch variation/);
}
console.log('Spatial effects, alternate/pitch variation, visual transforms, zone playback/cleanup, and validation passed.');
