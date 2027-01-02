import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {renderWorld} from '../dist/dungeon-depths.js';
import {monsterFrameInfo,monsterFrame} from '../dist/assets/3d/monster-sprites.js';
const webp=await readFile(new URL('../dist/assets/3d/models/monster-sprites.webp',import.meta.url));
assert.equal(webp.toString('ascii',0,4),'RIFF');assert.equal(webp.toString('ascii',8,12),'WEBP');
for(const type of ['shade','sentinel','warden'])for(let dir=0;dir<4;dir++){
 const a=monsterFrameInfo(type,dir*Math.PI/2,false),b=monsterFrameInfo(type,dir*Math.PI/2,true);
 assert.equal(a.direction,dir);assert.equal(b.y-a.y,192);assert.ok(a.x+a.width<=768&&b.y+b.height<=1152);
}
assert.equal(monsterFrameInfo('shade',-Math.PI/2).direction,3);
assert.equal(monsterFrameInfo('torch',0),null);
assert.equal(monsterFrame('shade',0,false,1),null,'Node/unsupported environment uses pixel fallback');
const calls=[];
globalThis.Image=class{constructor(){this.complete=true;this.naturalWidth=768;this.naturalHeight=1152}};
const ctx={set globalCompositeOperation(v){calls.push(v)},clearRect(){},drawImage(){calls.push('draw')},fillRect(){calls.push('fill')}};
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
const frame=monsterFrame('warden',Math.PI,true,.35,.2);
assert.ok(frame.width===130&&frame.height===164);
assert.deepEqual(calls,['source-over','draw','source-atop','fill','fill','fill','source-over']);
// Exercise the actual raycaster's sprite branch, including occlusion by a wall.
const map=Array.from({length:7},(_,y)=>Array.from({length:7},(_,x)=>x===0||y===0||x===6||y===6?1:0));
const player={x:1.5,y:3.5,angle:0,eyeHeight:.5};
const enemy={x:3.2,y:3.5,sprite:'shade',type:'shade',angle:Math.PI,hp:11,maxHp:11};
let strips=0;const screen=new Proxy({drawImage(...args){strips++;assert.equal(args.length,9);assert.ok(args[3]>0&&args[4]>0&&args[7]>0&&args[8]>0)}},{get(t,k){return t[k]??(()=>{})}});
renderWorld(screen,map,player,[enemy]);assert.ok(strips>0,'visible monster should use model-derived strips');
strips=0;map[3][2]=1;renderWorld(screen,map,player,[enemy]);assert.equal(strips,0,'solid wall must hide monster sprite');
delete globalThis.Image;delete globalThis.document;
console.log('Monster atlas: all 24 directional/pose frames, alpha-safe shading and fallback verified');
