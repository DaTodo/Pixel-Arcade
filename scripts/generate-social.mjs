// Optional local art build: needs @napi-rs/canvas installed locally.
// Uses the original in-game artwork, never external assets. Images are committed.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {drawArt} from '../dist/games.js';
import {gamePages} from '../dist/game-pages.js';
const require=createRequire(import.meta.url);
const {createCanvas}=require('@napi-rs/canvas');
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'dist/social');fs.mkdirSync(out,{recursive:true});
const art=id=>{const c=createCanvas(320,180);drawArt(c.getContext('2d'),id,320,180);return c;};
function wrap(ctx,text,x,y,max,line){
 let lineText='';
 for(const word of text.split(' ')){
  const n=lineText?lineText+' '+word:word;
  if(lineText&&ctx.measureText(n).width>max){ctx.fillText(lineText,x,y);y+=line;lineText=word}else lineText=n;
 }
 if(lineText)ctx.fillText(lineText,x,y);
 return y+line;
}
const wanted=process.argv.slice(2);
for(const game of [null,...gamePages]){
 if(wanted.length&&!wanted.includes(game?.slug||'arcade'))continue;
 const c=createCanvas(1200,630),g=c.getContext('2d');
 const bg=g.createLinearGradient(0,0,1200,630);bg.addColorStop(0,'#11131f');bg.addColorStop(1,'#28223d');g.fillStyle=bg;g.fillRect(0,0,1200,630);
 g.fillStyle='#d2ff55';g.fillRect(0,0,1200,8);g.fillRect(54,53,42,42);
 g.fillStyle='#10131b';g.font='bold 29px sans-serif';g.fillText('R',64,84);
 g.fillStyle='#f5f5fa';g.font='bold 27px sans-serif';g.fillText('RETROPLAY',112,83);g.fillStyle='#d2ff55';g.fillText('FORGE',112+g.measureText('RETROPLAY').width,83);
 g.fillStyle='#d2ff55';g.font='bold 24px monospace';g.fillText(game?game.genre.toUpperCase():'INDEPENDENT BROWSER ARCADE',54,151);
 g.fillStyle='#f5f5fa';g.font='bold 64px sans-serif';
 let y=wrap(g,game?game.name:'Free retro arcade games',54,230,485,72);
 g.font='28px sans-serif';g.fillStyle='#bfc4d8';wrap(g,game?'Play free in your browser.':'Six original games. No downloads, no installs.',54,y+18,450,37);
 g.fillStyle='#d2ff55';g.fillRect(54,520,285,58);g.fillStyle='#151820';g.font='bold 23px sans-serif';g.fillText('PLAY NOW',89,557);
 g.fillStyle='#d6d8e8';g.font='20px monospace';g.fillText('retroplayforge.com',54,608);
 const x=552,top=118,w=600,h=338;
 g.fillStyle='#10121b';g.fillRect(x-10,top-10,w+20,h+20);g.strokeStyle='#56506a';g.lineWidth=2;g.strokeRect(x-10,top-10,w+20,h+20);
 g.imageSmoothingEnabled=false;g.drawImage(art(game?game.id:'star'),x,top,w,h);
 if(!game){const ids=['survive','dungeon','sky','coop'];for(let i=0;i<ids.length;i++){g.drawImage(art(ids[i]),x+i*152,top+h+18,144,81)}}
 else{g.fillStyle='#9ca3b8';g.font='bold 22px monospace';g.fillText('ORIGINAL RETRO GAME',x,top+h+51);g.fillStyle='#d2ff55';g.font='bold 25px monospace';g.fillText('NO DOWNLOAD REQUIRED',x,top+h+95)}
 fs.writeFileSync(path.join(out,(game?game.slug:'arcade')+'.png'),c.toBuffer('image/png'));
}
