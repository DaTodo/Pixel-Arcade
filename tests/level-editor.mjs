import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dungeonMode as mode} from '../dist/editor/dungeon-mode.js';
import {bellMode} from '../dist/editor/bell-mode.js';
import {compileBellData} from '../dist/after-bell-schema.js';
import {AfterBell} from '../dist/after-bell.js';
import {History,boxCells,lineCells,normalize} from '../dist/editor/format.js';
import {playtestDraft,savePlaytest} from '../dist/playtest.js';
import {compileDungeonData} from '../dist/dungeon-schema.js';
import {DungeonDepths,miniMapWindow,MINIMAP_COLS,MINIMAP_ROWS} from '../dist/dungeon-depths.js';
const read=p=>normalize(readFileSync(new URL('../dist/'+p,import.meta.url),'utf8'));
for(const m of [mode,bellMode])m.useCatalog(JSON.parse(read('assets/3d/models/catalog.json')));
const fresh=(mode_=mode)=>Object.fromEntries(mode_.files.map(f=>[f.key,JSON.parse(read(f.path))]));
const errors=d=>mode.check(d).filter(i=>i.severity==='error').map(i=>i.message),warnings=d=>mode.check(d).filter(i=>i.severity==='warning').map(i=>i.message);

// Opening and saving without edits changes nothing, including the generated backup.
{const d=fresh();for(const f of mode.files)assert.equal(mode.text(d,f.key),read(f.path));assert.equal(mode.generated(d)[0].text,read('dungeon-chapters.js'));assert.deepEqual(mode.check(d),[])}
// Painting, doors and the solid border.
{const d=fresh(),f=mode.level(d,0);mode.paint(f,boxCells([0,0],[2,1]),'.');assert.equal(f.map[0],'#'.repeat(15));assert.equal(f.map[1][0],'#');
 mode.paint(f,[[6,2]],'#');assert(!f.doors.some(c=>c[0]===6&&c[1]===2),'A wall replaces a door');
 const ref=mode.add(f,'door',[6,2]);assert.equal(f.map[2][6],'.');mode.move(f,ref,[6,3]);assert(f.doors.some(c=>c[1]===3&&c[0]===6));
 f.map[2]=f.map[2].slice(0,6)+'D'+f.map[2].slice(7);assert(mode.objects(d,f).some(o=>o.ref==='tile/6/2'));mode.remove(f,'tile/6/2');assert.equal(f.map[2][6],'.')}
// A designer's whole flow reaches the game.
{const d=fresh(),i=mode.newLevel(d),f=mode.level(d,i);assert.deepEqual(errors(d),[]);assert.deepEqual(warnings(d),[]);
 const type=mode.addEnemyType(d,'sentinel');Object.assign(d.enemies[type],{name:'Rift golem',model:'rift-golem',hp:44});
 const e=mode.add(f,'enemy:'+type,[6,6]);mode.addPoint(f,e,[9,6]);mode.add(f,'item:sigil',[4,4]);mode.add(f,'chest',[5,8]);mode.levelFields(d,f).find(x=>x.label.includes('sigil')).set(true);
 assert.deepEqual(mode.check(d),[]);
 const draft=JSON.parse(JSON.stringify(mode.playtest(d,i))),game=new DungeonDepths({keys:new Set(),fx(){},hud(){},finish(){}},()=>.5,{classId:'warrior',data:{...compileDungeonData(draft.campaign,draft.enemies),startFloor:draft.floor}});
 assert.equal(game.floorIndex,2);assert.equal(game.enemies[0].hp,44);assert.equal(game.enemies[0].patrol.length,2);assert(!game.unlocked());
 assert(mode.removeEnemyType(d,type).startsWith('Still used'));mode.remove(f,e);assert.equal(mode.removeEnemyType(d,type),'')}
// Resizing keeps the layout, walls the new edge and reports what no longer fits.
{const d=fresh(),f=mode.level(d,0),before=f.map.map(r=>r);assert.equal(mode.resize(f,40,30),0);assert.deepEqual(mode.size(f),[40,30]);assert.equal(f.map[3].slice(0,15),before[3]);assert.deepEqual(errors(d),[]);assert(mode.resize(f,8,8)>0);assert(f.map.every(r=>r.length===8));assert(f.exit[0]<7&&f.exit[1]<7)}
// Problems that used to slip through.
{const bad=(change,pattern)=>{const d=fresh();change(mode.level(d,0),d);assert.match(errors(d).join('\n'),pattern)};
 bad(f=>{mode.paint(f,boxCells([2,7],[2,7]),'#');mode.paint(f,[[6,9]],'#')},/cannot be reached/);
 bad(f=>{f.chests[0].loot='tempered-wepon'},/unknown chest loot/i);bad((f,d)=>{d.enemies.shade.model='holow-shade'},/unknown model/);
 bad(f=>{f.spawn.cell=[6,2]},/inside a door/);bad(f=>mode.paint(f,[f.exit],'#'),/not on open terrain/);
 const d=fresh(),f=mode.level(d,0);mode.add(f,'door',[3,3]);f.enemies[1].cell=[...f.enemies[0].cell];assert(warnings(d).some(w=>/^Door needs/.test(w)));assert(warnings(d).some(w=>/shares a cell/.test(w)))}
// After the Bell: lossless files, props, random pickup spots, and the edited school running in the game.
{const B=bellMode,d=fresh(B),f=B.level(d,0);for(const x of B.files)assert.equal(B.text(d,x.key),read(x.path));assert.equal(B.generated(d)[0].text,read('after-bell-chapters.js'));assert.deepEqual(B.check(d),[]);
 const count=f.props.length,locker=B.add(f,'prop:locker',[1,13]);assert.equal(f.props.length,count+1);assert.deepEqual(f.props.at(-1),{type:'locker',cell:[1,13],offset:[-.36,0],rotation:Math.PI/2});
 B.objectFields(d,f,locker).find(x=>x.label.startsWith('Position')).set('south');assert.deepEqual(f.props.at(-1).offset,[0,.36]);
 const breaker=B.add(f,'prop:breaker',[14,2]);assert.equal(f.props.length,count+1);assert(!B.removable(f,breaker));assert(B.removable(f,locker));assert(!B.removable(f,'enemies/0'));assert(B.removable(f,'enemies/0/point/1'));
 const key=B.add(f,'item:key',[2,3]);B.clearPoints(f,key);B.addPoint(f,key,[4,5]);assert.equal(f.items.filter(i=>i.type==='key').length,1);
 B.resize(f,24,18);B.paint(f,boxCells([16,7],[22,8]),'.');B.move(f,'enemies/0/point/0',[20,7]);assert.deepEqual(B.check(d),[]);
 const g=new AfterBell({keys:new Set(),finish(){}},()=>.99,{data:compileBellData(d.campaign,d.enemies)});assert.equal(g.map[0].length,24);assert.equal(g.items[0].y,5.5);assert.equal(g.patrol[1].x,20.5);
 B.addPoint(f,key,[19,15]);assert(B.check(d).some(i=>i.severity==='error'&&/not on open terrain/.test(i.message)));B.paint(f,[[19,15]],'.');assert(B.check(d).some(i=>i.severity==='error'&&/key cannot be reached/i.test(i.message)),'every random spot must be reachable')}
{const B=bellMode,d=fresh(B),f=B.level(d,0);B.paint(f,[[3,6]],'#');for(const y of [1,2,3,4,5])for(const o of [-.3,.2])f.props.push({type:'desk',cell:[4,y],offset:[0,o]});
 assert(B.check(d).some(i=>/Office key is blocked by furniture/.test(i.message)),JSON.stringify(B.check(d)))}
// History, drag interpolation, playtest hand-off and minimap window.
{const h=new History('a');h.push('b');h.push('c');assert.equal(h.undo(),'b');assert.equal(h.redo(),'c');h.undo();h.push('d');assert.equal(h.redo(),null);assert.equal(h.undo(),'b');
 assert.equal(lineCells([0,0],[5,2]).length,6);
 const m=new Map(),store={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};savePlaytest('depths',{floor:1},store);assert.equal(playtestDraft('depths','',store),null);assert.equal(playtestDraft('depths','?playtest=1',store).floor,1);
 const big=Array.from({length:30},()=>Array(40).fill(0)),v=miniMapWindow(big,{x:39.5,y:.5});assert.deepEqual([v.cols,v.rows,v.x,v.y],[MINIMAP_COLS,MINIMAP_ROWS,25,0]);assert.deepEqual(miniMapWindow(big.slice(0,13).map(r=>r.slice(0,15)),{x:9,y:9}),{cols:15,rows:13,x:0,y:0})}
console.log('Level editor: lossless files, painting, doors, resize, checks, enemy types, undo, playtest hand-off and minimap window verified.');
