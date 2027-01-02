import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AfterBell} from '../dist/after-bell.js';
import {DungeonDepths} from '../dist/dungeon-depths.js';
import {GAME,normalizeProject,blankFloor,paint,placements,place,remove,resize,validate,previewProject,readPlaytest,playtestKey,compileProject} from '../dist/level-editor/editor-core.js';
const read=(g,n)=>JSON.parse(readFileSync(new URL('../dist/'+GAME[g].folder+'/'+n+'.json',import.meta.url)));
const load=g=>normalizeProject({game:g,campaign:read(g,'campaign'),enemies:read(g,'enemies')});
for(const game of ['depths','bell']){
 const p=load(game);assert(validate(p).ok);const f=p.campaign.chapters[0].floors[0];
 const before=compileProject(p);assert.equal(paint(f,game,[0,0],'.'),false);
 // Place a new doorway in a known open cell, then erase it without duplication.
 const original=f.map[2][2];assert(paint(f,game,[2,2],'D'));assert(f.doors.some(c=>c.join(',')==='2,2'));assert.equal(paint(f,game,[2,2],'D'),false);assert(paint(f,game,[2,2],original));
 assert.deepEqual(compileProject(p).chapters,before.chapters);
 const blank=blankFloor(game,12,10);p.campaign.chapters[0].floors[0]=blank;assert(validate(p).ok);
 const spawn=place(blank,game,'spawn',[3,3]);assert.equal(spawn.group,'spawn');
 const enemyId=Object.keys(p.enemies)[0];const e=place(blank,game,'enemies',[5,3],enemyId);blank.enemies[e.index].patrol=[[5,4],[6,4]];
 if(game==='bell'){const s=place(blank,game,'props',[4,4],'light');assert(placements(blank).some(q=>q.group==='props'&&q.index===s.index));assert(remove(blank,s));const i=place(blank,game,'items',[4,5],'key');blank.items[i.index].alternates=[[5,5]]}
 else{const s=place(blank,game,'chests',[4,4]);assert(remove(blank,s));place(blank,game,'items',[4,5],'coins')}
 resize(blank,15,12);assert.equal(blank.map[0].length,15);assert(validate(p).ok);
 assert.throws(()=>place(blank,game,'items',[0,0],GAME[game].items[0]),/walkable/);
 const test=previewProject(p,0,0);assert.equal(test.campaign.chapters[0].floors.length,1);const compiled=readPlaytest(game,{getItem:k=>{assert.equal(k,playtestKey);return JSON.stringify(test)}});assert.throws(()=>readPlaytest(game==='bell'?'depths':'bell',{getItem:()=>JSON.stringify(test)}),/No matching/);
 const api={keys:new Set(),hud(){},fx(){},finish(){}};const model=game==='bell'?new AfterBell(api,()=>0,{data:compiled}):new DungeonDepths(api,()=>0,{data:compiled});
 assert.equal(model.p.x,3.5);assert.equal(model.p.y,3.5);assert.equal(model.map[0].length,15);assert(model.enemies?.some(v=>v.x===5.5)||model.enemy?.x===5.5);
 blank.map[1]='bad';assert(!validate(p).ok);assert.throws(()=>previewProject(p,0,0));
}
console.log('Level editor core: compatible original files, paint/doors, object placement, deletion, resize, validation and live-game playtest data passed.');
