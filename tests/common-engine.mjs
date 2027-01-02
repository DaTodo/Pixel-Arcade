import assert from 'node:assert/strict';
import {Engine3D} from '../dist/engine/session.js';
import {EngineWorld,EntityStore} from '../dist/engine/world.js';
import {EngineCatalog,start3DGame} from '../dist/engine/game-loader.js';
import {arcade3D} from '../dist/engine/arcade-games.js';
import {Scene3D,createViewport,viewportSize,resizeViewport,disposeViewport} from '../dist/engine/scene.js';
import {gridPath,localDisplacement,hingedLeaf} from '../dist/engine/grid.js';
import {DungeonDepths} from '../dist/dungeon-depths.js';
import {AfterBell,route,doorLeaf} from '../dist/after-bell.js';
import {DungeonWorld,DungeonRenderer} from '../dist/dungeon-renderer.js';
import {BellRenderer} from '../dist/after-bell-renderer.js';
import {nextStep,doorSegments} from '../dist/raycast.js';
const api={keys:new Set(),fx(){},hud(){},finish(){}};
const d=new DungeonDepths(api,()=>.5),b=new AfterBell(api,()=>.5);
for(const game of [d,b]){
 assert(game instanceof Engine3D);assert(game.world instanceof EngineWorld);
 assert.equal(game.update,Engine3D.prototype.update);
 assert.equal(game.unlocked,Engine3D.prototype.unlocked);
 assert.equal(game.mount,Engine3D.prototype.mount);
 assert.equal(game.updateStudio,Engine3D.prototype.updateStudio);
 const snapshot=JSON.stringify(game.floor);
 const player=[...game.entities.query('transform','collider','health')].find(e=>e.role==='player');
 assert.equal(player.record,game.p);assert.equal(player.components.health.current,game.hp);
 assert.equal([...game.entities.query('ai')].length,game.enemies.length);
 assert.equal(game.entities.get('door'),game.doors);
 assert.equal([...game.entities.query('transform')].find(e=>e.role==='player').id,player.id);
 game.entities.attach(game.p,'test',{result:42});assert.equal([...game.entities.query('test')][0].components.test.result,42);
 game.entities.detach(game.p,'test');assert.equal([...game.entities.query('test')].length,0);
 // Shared frame clamp, one clock, over-state guard; game rules still run as before.
 const order=[];game.addSystem('testBefore',{phase:'before',update:(run,dt)=>{assert.equal(run,game);assert.equal(dt,.05);order.push('before')}});game.addSystem('testAfter',{update:()=>order.push('after')});
 game.stepFrame=dt=>{assert.equal(dt,.05);order.push('rules')};game.update(1);assert.deepEqual(order,['before','rules','after']);assert.equal(game.elapsed,.05);assert.equal(game.t,.05);
 game.removeSystem('testBefore');game.removeSystem('testAfter');
 game.over=true;game.update(1);assert.equal(game.elapsed,.05);
 assert.equal(JSON.stringify(game.floor),snapshot);
}
assert([...d.entities.query('inventory')].some(e=>e.role==='player'));
const oldWorld=d.world,oldPlayer=d.p;d.enterFloor(1);assert.notEqual(d.world,oldWorld);assert.notEqual(d.p,oldPlayer);
assert(d.entities.get('player')[0]===d.p);
// Both legacy navigation entry points delegate to the same BFS on a flat grid.
const map=[[1,1,1,1,1],[1,0,0,0,1],[1,1,1,0,1],[1,0,0,0,1],[1,1,1,1,1]],from={x:1.5,y:1.5},to={x:1.5,y:3.5};
const path=gridPath(map,from,to);assert.deepEqual(route(map,from,to),path);assert.deepEqual(nextStep(map,from,to),path[0]);assert.equal(path.length,6);
assert(Math.abs(Math.hypot(...Object.values(localDisplacement(.7,1,1,2)))-2)<1e-10);
for(const axis of ['x','y'])for(const dir of [-1,1])for(const open of [0,.4,1]){
 const door={x:2.5,y:3.5,axis,dir,open,progress:open,swing:dir};
 const [a,v]=hingedLeaf(door,open,dir,.32),segment=doorSegments(door).at(-1);
 assert.deepEqual([segment.a,segment.b],[a,v]);assert.deepEqual(doorLeaf(door),hingedLeaf(door,open,dir,.34));
}
// Registry creates and mounts either original game using the exact same startup function.
const events=[];
class MockRenderer{constructor(T,host,game){assert(game instanceof Engine3D);events.push('mounted')}dispose(){events.push('disposed')}}
for(const id of ['depths','bell']){
 const builtin=arcade3D.get(id),profile={...builtin,Renderer:MockRenderer};
 const data={chapters:id==='depths'?[d.chapter]:[b.chapter],enemyStats:id==='depths'?d.enemyStats:{[b.enemy.type]:b.enemy.stats}};
 const result=await start3DGame(profile,{api,host:{},loadData:()=>data,loadGraphics:()=>({}),quality:'high'});
 assert.equal(result.model.quality,'high');assert(result.model.renderer instanceof MockRenderer);result.model.dispose();
 const stale=await start3DGame(profile,{api,loadData:()=>data,loadGraphics:()=>({}),isCurrent:()=>false});assert.equal(stale,null);
 const args={api,loadData:()=>data,loadGraphics:()=>{throw Error('offline')}};
 if(id==='depths'){const fallback=await start3DGame(profile,args);assert.equal(fallback.model.renderer,null)}
 else await assert.rejects(start3DGame(profile,args),/offline/);
}
assert.deepEqual(events,['mounted','disposed','mounted','disposed']);
assert.throws(()=>new EngineCatalog().register('bad',{Game:class{},Renderer:MockRenderer,loadData(){}}),/Invalid/);
// Test the shared render plumbing without requiring a real GPU or CDN.
const disposed=[],instances=[];
class V{set(...a){this.values=a}}
class Object3D{constructor(){this.position=new V();this.scale=new V();this.rotation=new V()}updateMatrix(){this.matrix=[this.position.values,this.scale.values,this.rotation.values]}}
class Scene{constructor(){this.children=[]}add(...a){this.children.push(...a)}clear(){this.children=[]}}
class Resource{dispose(){disposed.push(this)}}
class MeshStandardMaterial extends Resource{constructor(p){super();this.uuid='material';this.options=p}}
class InstancedMesh{constructor(geo,mat,n){this.matrices=[];instances.push(this)}setMatrixAt(i,m){this.matrices[i]=m}}
class Camera extends Object3D{}
class Renderer{constructor(){this.shadowMap={};this.domElement={dataset:{},setAttribute(){},addEventListener(){},remove(){events.push('removed')}}}setPixelRatio(v){this.dpr=v}setSize(w,h){this.size=[w,h]}dispose(){disposed.push(this)}}
const T={Scene,Color:class{},Fog:class{},PerspectiveCamera:Camera,BoxGeometry:Resource,MeshStandardMaterial,InstancedMesh,Object3D,WebGLRenderer:Renderer};
const library={dispose(){events.push('library disposed')}},scene=new Scene3D(T,{background:0,fog:[0,1,2],camera:[50,1,.1,10],library});
assert(DungeonWorld.prototype instanceof Scene3D);assert(BellRenderer.prototype instanceof Scene3D);
const mat=scene.material(0);scene.batchBox(mat,1,2,3,4,5,6,.4);scene.batchBox(mat,2,3,4,5,6,7,0);scene.flushBoxes();
assert.equal(instances.length,1);assert.deepEqual(instances[0].matrices[0],[[1,2,3],[4,5,6],[0,.4,0]]);
scene.cameraPose({x:2,y:3,angle:0},2,1.5,.2,'YXZ');assert.deepEqual(scene.camera.position.values,[4,1.5,6]);
const host={prepend(){},getBoundingClientRect(){return {width:640,height:384}}},renderer=createViewport(T,host,{id:'test',exposure:1});
const size=viewportSize(host,'medium',{medium:[1.5,1400]});resizeViewport(renderer,size);assert.deepEqual(renderer.size,[640,384]);disposeViewport(renderer);
assert(scene.disposeScene());assert(!scene.disposeScene());assert.equal(scene.scene.children.length,0);
console.log('Common 3D engine: shared simulation and entity components, camera/geometry, physics/navigation, registry, stale run guards, WebGL cleanup and fallback verified.');
