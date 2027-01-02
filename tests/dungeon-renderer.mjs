import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {DungeonDepths} from '../dist/dungeon-depths.js';
import {DUNGEON_UNIT as U,DungeonWorld,DungeonRenderer,doorVisual,configureDungeonCamera} from '../dist/dungeon-renderer.js';
import {doorSegments,cameraPoint,groundHeight} from '../dist/raycast.js';
import {ModelLibrary} from '../dist/assets/3d/model-library.js';
import {lightProfiles} from '../dist/dungeon-lighting.js';
const game=new DungeonDepths({keys:new Set(),fx(){},hud(){},finish(){},upgrade(){}},()=>.5,{classId:'warrior'});
for(const d of game.doors)for(const progress of [0,.5,1]){
 d.progress=progress;const segments=doorSegments(d),visual=doorVisual(d);
 assert.equal(visual.length,4);
 for(let i=0;i<4;i++){const {a,b}=segments[i],v=visual[i];assert.ok(Math.abs(v.x-(a.x+b.x)*U/2)<1e-9);assert.ok(Math.abs(v.z-(a.y+b.y)*U/2)<1e-9);assert.ok(Math.abs(v.length-Math.hypot(a.x-b.x,a.y-b.y)*U)<1e-9)}
}
console.log('Dungeon door transforms reproduce the simulation hinge segments.');
// Verify the true 3D scene with the same pinned Three.js build used in Chrome.
if(process.env.THREE_MODULE){
 const T=await import(pathToFileURL(process.env.THREE_MODULE).href);
 const modelsPath=new URL('../dist/assets/3d/models/',import.meta.url),fetcher=async u=>{const b=await readFile(new URL(u.pathname.split('/').at(-1),modelsPath));return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}};
 const lib=new ModelLibrary(T,fetcher);const world=new DungeonWorld(T,game,{library:lib});
 assert.equal(world.doors.length,game.doors.length);assert.equal(world.enemies.size,game.enemies.length);assert.ok(world.level.children.some(o=>o.isInstancedMesh));
 await Promise.all(world.pending);assert.ok([...world.enemies.values()].every(v=>v.rig),'all monsters use GLB models');
 world.update(game);world.camera.updateMatrixWorld(true);
 // Align ground-point projection / height and horizontal targeting with the
 // legacy cameraPoint mapping, including standing on raised terrain.
 const p=game.p;for(const angle of [0,1.4,Math.PI]){
  p.angle=angle;world.update(game);world.camera.updateMatrixWorld(true);
  const x=p.x+Math.cos(angle)*1.6-Math.sin(angle)*.25,y=p.y+Math.sin(angle)*1.6+Math.cos(angle)*.25,cv=cameraPoint(p,x,y,640,300);
  const v=new T.Vector3(x*U,0,y*U).project(world.camera),sx=(v.x+1)*320,sy=(1-v.y)*150;
  assert.ok(Math.abs(sx-cv.x)<1e-7);assert.ok(Math.abs(sy-(150+cv.scale*(p.eyeHeight+p.elevation)))<1e-7);
 }
 game.p.eyeHeight=.34;game.p.elevation=.28;world.update(game);assert.ok(Math.abs(world.camera.position.y-.62*U)<1e-7);
 game.light=lightProfiles.orb;world.update(game);assert.equal(world.light.distance,lightProfiles.orb.radius*U);assert.equal(world.scene.fog.far,lightProfiles.orb.radius*U);
 const first=game.enemies[0],env=world.enemies.get(first);first.hp=0;world.update(game);assert.equal(env.holder.visible,false);
 const chest=game.chests[0],c=world.objects.get(chest);chest.opened=true;world.update(game);assert.equal(c.opened.visible,true);assert.equal(c.body.visible,false);
 const previous=world.level;game.enterFloor(1);world.update(game);await Promise.all(world.pending);assert.notEqual(world.level,previous);assert.ok(!world.scene.children.includes(previous));assert.equal(world.enemies.size,game.enemies.length);assert.equal(world.doors.length,game.doors.length);
 world.dispose();assert.equal(world.scene.children.length,0);assert.equal(world.update(game),false);
 console.log('Actual Three.js: dungeon map, mounted GLB monsters, camera projection, crouch/elevation, orb light, chests, enemy death, floor rebuilding and disposal passed.');
 // Rendering wrapper: mock the GPU entry point, use actual Three.js scene.
 const calls=[],canvas={dataset:{},setAttribute(){},addEventListener(){},remove(){calls.push('removed')}};
 class FakeRenderer{constructor(){this.domElement=canvas;this.shadowMap={}}setPixelRatio(){}setSize(){}setScissorTest(){}setScissor(...args){calls.push(['scissor',...args])}setViewport(...args){calls.push(['viewport',...args])}clear(){}render(scene,camera){assert.ok(scene.isScene&&camera.isPerspectiveCamera);calls.push('render')}dispose(){calls.push('disposed')}}
 const existing=globalThis.fetch;globalThis.fetch=fetcher;
 try{const host={classList:{add(){},remove(){}},getBoundingClientRect(){return {width:640,height:384}},prepend(){}};
  const r=new DungeonRenderer({...T,WebGLRenderer:FakeRenderer},host,game);game.quality='high';assert.ok(r.render(game));assert.ok(calls.some(c=>Array.isArray(c)&&c[0]==='viewport'&&c.slice(1).join(',')==='0,84,640,300'));assert.ok(calls.includes('render'));await Promise.all(r.world.pending);r.dispose();assert.ok(calls.includes('removed')&&calls.includes('disposed'));
 }finally{globalThis.fetch=existing}
}
