import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileProject,blankFloor,paint,place,moveDoor,remove,getPlacement,clone} from '../dist/level-editor/editor-core.js';
import {compileObjectStyle} from '../dist/level-assets.js';
import {objectVisualSpec,buildObjectVisual,exitPose,updateStyledExit} from '../dist/studio-object-visual.js';
import {AfterBell} from '../dist/after-bell.js';
import {DungeonDepths} from '../dist/dungeon-depths.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../dist/'+p,import.meta.url)));
const mat='custom-emergency-door',model='custom-door-model',assets={[mat]:{kind:'material',name:'Emergency door',color:'data:image/png;base64,AAAA'},[model]:{kind:'character',name:'Door GLB',data:'data:model/gltf-binary;base64,AAAA'}};
const style={model,pack:'outdoor',material:mat,scale:1.2,yaw:90,lift:.05,offset:[.01,-.2],animation:'swing',label:'EMERGENCY EXIT',prompt:'Escape through red door'};
const api={keys:new Set(),fx(){},hud(){},finish(){},upgrade(){}};
for(const [game,dir,Game] of [['bell','after-bell-data',AfterBell],['depths','dungeon-data',DungeonDepths]]){
 const p={game,campaign:read(dir+'/campaign.json'),enemies:read(dir+'/enemies.json')};compileProject(p);
 const f=blankFloor(game,12,12);p.campaign.chapters=[{id:'test',title:'Test',opening:'Open',ending:'Done',floors:[f]}];p.campaign.assetLibrary=clone(assets);
 f.exitStyle=clone(style);f.exitOffset=[.1,-.2];f.sceneSettings={ambientIntensity:.22,ambientColor:'#aabbcc',background:'#332211',fogColor:'#112233',...(game==='depths'?{autoTorches:false}:{})};
 paint(f,game,[5,4],'D');f.doorStyles={'5,4':{model,pack:'outdoor',material:mat}};
 const item=game==='bell'?'key':'sigil';place(f,game,'items',[4,3],item);f.items[0].style={model,pack:'outdoor',material:mat};f.required=[item];
 if(game==='bell'){f.props[0].style={model,pack:'outdoor'};place(f,game,'props',[4,5],'locker');f.props.at(-1).style={material:mat}}
 else{place(f,game,'chests',[4,5],'');f.chests[0].style={material:mat};paint(f,game,[6,5],'P');f.terrainStyles={'6,5':{model,pack:'outdoor'}}}
 const data=compileProject(p),floor=data.chapters[0].floors[0],g=new Game(api,()=>.5,{data});
 assert.equal(g.exit.style.material,mat);assert.equal(g.exit.x,f.exit[0]+.6);assert.equal(g.exit.style.animation,'swing');
 assert.equal(g.doors[0].style.model,model);assert.equal(g.items[0].style.material,mat);
 assert.equal(floor.sceneSettings.ambientIntensity,.22);
 if(game==='bell'){
  assert.equal(g.breaker.style.model,model);g.p.x=g.exit.x;g.p.y=g.exit.y;assert.equal(g.prompt(),style.prompt);assert.equal(g.interact(),false);g.key=true;assert.equal(g.interact(),true);
 }else{
  assert.equal(g.chests[0].style.material,mat);assert.equal(g.torches.length,0);assert.equal(floor.terrainStyles['6,5'].model,model);assert(!g.unlocked());g.sigil=true;assert(g.unlocked());
  paint(f,game,[6,5],'.');assert(!f.terrainStyles['6,5']);
 }
 moveDoor(f,0,[5,5]);assert(!f.doorStyles['5,4']);assert.equal(getPlacement(f,{group:'doors',index:0}).style.model,model);compileProject(p);remove(f,{group:'doors',index:0});assert(!f.doorStyles['5,5']);compileProject(p);
 f.exitStyle.material='missing-material';assert.throws(()=>compileProject(p),/unknown object material/);f.exitStyle.material=mat;
 f.exitStyle.animation='invalid';assert.throws(()=>compileProject(p),/invalid exit animation/);
}
assert.throws(()=>compileObjectStyle({model:'custom-nonexistent',pack:'outdoor'},assets),/invalid character/);
assert.equal(compileObjectStyle({scale:2,yaw:90},assets,'door').style.scale,undefined,'hinge bounds cannot drift');
assert.equal(objectVisualSpec('bell','exit').offset[1],-.21);
assert.deepEqual(exitPose('slide',1,2,3),{x:2,y:0,z:0,yaw:0});
assert.deepEqual(exitPose('lift',1,2,3),{x:0,y:3,z:0,yaw:0});
assert(Math.abs(exitPose('swing',1,2,3).x+1)<1e-8);
// Minimal Three-compatible scene graph verifies material replacement,
 // fallback box, model fit, animation, and asynchronous disposal guard.
class V{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}set(x,y,z){Object.assign(this,{x,y,z});return this}setScalar(n){return this.set(n,n,n)}multiplyScalar(n){return this.set(this.x*n,this.y*n,this.z*n)}multiply(v){return this.set(this.x*v.x,this.y*v.y,this.z*v.z)}sub(v){return this.set(this.x-v.x,this.y-v.y,this.z-v.z)}}
class Group{constructor(){this.children=[];this.position=new V;this.rotation=new V;this.scale=new V(1,1,1)}add(o){this.children.push(o)}remove(o){this.children=this.children.filter(x=>x!==o)}traverse(fn){fn(this);for(const c of this.children)c.traverse(fn)}}
class Mesh extends Group{constructor(geo,material){super();this.material=material;this.isMesh=true}}
const T={Group,Mesh,Vector3:V,Box3:class{setFromObject(){this.min=new V(0,0,0);return this}getSize(){return new V(1,2,.2)}getCenter(){return new V(.5,1,.1)}}};
const parent=new Group(),loaded=new Group();loaded.add(new Mesh({},'old'));
const opts={style:{...style},size:[.68,.95,.07],unit:2.65,geometry:{},material:'fallback',models:{create:async()=>loaded},assets,materialFor:id=>id};
const entry=buildObjectVisual(T,parent,opts);assert.equal(entry.content.children[0].material,mat);assert(await entry.ready);assert.equal(loaded.children[0].material,mat);assert.equal(entry.content.children.length,1);
updateStyledExit(entry,true,1);assert.equal(entry.progress,1);assert(Math.abs(entry.panel.rotation.y-Math.PI/2)<1e-8);
const stale=buildObjectVisual(T,parent,{...opts,alive:()=>false});assert.equal(await stale.ready,false);assert.equal(stale.content.children[0].material,mat);
const door=buildObjectVisual(T,parent,{...opts,exact:true,style:{model,pack:'outdoor'}});assert(await door.ready);
console.log('Studio object visuals: both compilers/runtimes, exit objectives and prompts, model/material fallback, hinge fit, animation, scene settings, terrain editing, reference validation and disposal guard passed.');
