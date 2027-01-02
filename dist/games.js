import {MarshHunter} from './marsh-hunter.js';
import {drawMarshArt} from './marsh-renderer.js';
import {AfterBell,drawBellArt} from './after-bell.js';
import {DungeonDepths,drawDepthsArt} from './dungeon-depths.js';
// ===== SHARED CANVAS DIMENSIONS =====
// Coordinates are in 640x384 logical pixels, independent of the physical display size.
export const W=640,H=384;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rand=(a,b)=>a+Math.random()*(b-a), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rect=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)};
const text=(g,s,x,y,c='#fff',size=12)=>{g.fillStyle=c;g.font='bold '+size+'px monospace';g.fillText(s,x,y)};
const pixel=(g,pattern,palette,x,y,scale=2)=>{pattern.forEach((row,j)=>[...row].forEach((ch,i)=>{if(palette[ch])rect(g,x+i*scale,y+j*scale,scale,scale,palette[ch])}))}
// ===== PIXEL ART =====
// Each string is a row of pixels, mapped by the palette to colors.
const ship=['...w...','...w...','..www..','..bwb..','.bbbbb.','wbbbbbW','wwbwbww','..r.r..','..y.y..'];
const alien=['..rrrr..','.rddddr.','rdrddrdr','rrrrrrrr','..r..r..','.r....r.'];
const person=['..hhh..','..hsh..','..sss..','.ccccc.','scctccs','..ccc..','..b.b..','.bb.bb.'];
const zombie=['..ggg..','..gog..','..ggg..','g.rgr.g','.rrrrr.','..r.r..','.pp.pp.'];
const skull=['.wwww.','wwwwww','wkwkww','wwwwww','.wkwk.'];
const palette={w:'#edf4ff',W:'#edf4ff',b:'#6ba5ff',r:'#ff547b',y:'#fdda75',d:'#83274e'};
export function bezShip(g,x,y,s=3){pixel(g,ship,palette,x-3*s,y-4*s,s)}
function enemy(g,x,y,s=3,type=0){pixel(g,alien,{r:type?'#f8c968':'#ff618a',d:type?'#91532b':'#783055'},x-4*s,y-3*s,s)}
function knight(g,x,y,s=2){pixel(g,person,{h:'#a7c0d8',s:'#ffc194',c:'#5e82ed',t:'#ebd061',b:'#323e6e'},x-3*s,y-4*s,s)}
function ghoul(g,x,y,s=2){pixel(g,zombie,{g:'#80c875',o:'#152a23',r:'#547755',p:'#29413e'},x-3*s,y-4*s,s)}
function skelly(g,x,y,s=2){pixel(g,skull,{w:'#d3cee9',k:'#382a52'},x-3*s,y-3*s,s)}
function stars(g,w,h,n=100,offset=0){for(let i=0;i<n;i++){let x=(i*137.31)%w,y=(i*71.17+offset*(1+i%3))%h;rect(g,x,y,i%11===0?2:1,i%11===0?2:1,['#354f88','#6978a1','#dae0fa'][i%3])}}
function ring(g,x,y,r,c){g.strokeStyle=c;g.lineWidth=2;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke()}
// Draw a cover preview for a selected game; the game-specific draw() methods draw active play.
export function drawArt(g,id,w,h,hero=false){if(id==='depths'){drawDepthsArt(g,w,h);return}if(id==='bell'){drawBellArt(g,w,h);return}if(id==='marsh'){drawMarshArt(g,w,h);return}g.imageSmoothingEnabled=false;g.save();g.scale(w/320,h/180);if(id==='coop'){g.scale(0.5,180/384);drawPen(g,penLayout(1),[{x:290,y:112},{x:385,y:275},{x:530,y:190},{x:179,y:280}], [{x:365,y:95,dx:1,dy:0},{x:270,y:260,dx:-1,dy:0}],{x:222,y:174,dx:1,dy:0},2,1)}else if(id==='sky'){flightBackdrop(g,320,180,42);crystalGate(g,202,88,80,34,180);crystalGate(g,302,64,75,34,180);for(let j=0;j<4;j++)rect(g,80+j*8,94+j%2*3,5,2,'#ffc46c');drone(g,123,93,3);rect(g,164,85,4,4,'#ffe68c');text(g,'DISTANCE  016',12,15,'#fff4df',8)}else if(id==='star'){let sky=g.createLinearGradient(0,0,0,180);sky.addColorStop(0,'#12132c');sky.addColorStop(.65,'#27234d');sky.addColorStop(1,'#54306c');g.fillStyle=sky;g.fillRect(0,0,320,180);stars(g,320,180,180);let px=hero?248:246,py=hero?58:51;for(let r=49;r>0;r-=3){let q=g.createRadialGradient(px-12,py-15,1,px,py,r);q.addColorStop(0,'#d6a4f6');q.addColorStop(.55,'#8d59ba');q.addColorStop(1,'#412d77');g.fillStyle=q;g.beginPath();g.arc(px,py,r,0,Math.PI*2);g.fill();break}g.save();g.beginPath();g.arc(px,py,49,0,Math.PI*2);g.clip();for(let i=0;i<30;i++)rect(g,px-50,py-48+i*4,100,2,['#8f62af66','#d5a4da44','#49377766'][i%3]);g.restore();g.strokeStyle='#d5a4f4';g.lineWidth=2;g.beginPath();g.ellipse(px,py,76,14,-.35,0,Math.PI);g.stroke();for(let i=0;i<6;i++)enemy(g,115+i*30,38+(i%2)*17,2,i%2);for(let i=0;i<6;i++)rect(g,135+i*29,80+(i%3)*12,2,13,'#ff557e');let x=hero?218:160,y=hero?130:140;for(let i=0;i<11;i++)rect(g,x-15+(i*11)%30,y+8+i*2,2,4,i%2?'#75f9ed':'#f7a15b');bezShip(g,x,y,6);rect(g,x-13,y-50,2,20,'#9ffbf7');rect(g,x+13,y-65,2,20,'#9ffbf7');if(!hero){text(g,'SCORE  02400',12,16,'#e4f2ff',8);text(g,'WAVE 03',245,16,'#e4f2ff',8)}}else if(id==='survive'){rect(g,0,0,320,180,'#172825');for(let y=0;y<180;y+=12)for(let x=0;x<320;x+=12){rect(g,x,y,11,11,(x+y)%5===0?'#284039':'#1d302b');rect(g,x+(y%5),y+5,2,2,'#3e5140')}for(let i=0;i<32;i++){let x=(i*83)%320,y=(i*47)%180;if(Math.hypot(x-160,y-90)>43){rect(g,x-6,y-4,13,8,'#10201d');ghoul(g,x,y,2)}}for(let i=0;i<15;i++){let a=i*1.7,r=28+(i*17)%40;let x=160+Math.cos(a)*r,y=90+Math.sin(a)*r;rect(g,x,y,3,3,i%2?'#ffc863':'#8dfbb0')}ring(g,160,90,24,'#72dfb599');knight(g,160,90,3);rect(g,146,77,28,3,'#12221d');rect(g,146,77,24,3,'#82ed8a');text(g,'SURVIVED  01:42',10,15,'#a9f3bd',8)}else{rect(g,0,0,320,180,'#191a2f');for(let y=0;y<180;y+=16)for(let x=0;x<320;x+=16){rect(g,x,y,15,15,(x/16+y/16)%2?'#292b44':'#24263d');rect(g,x+3,y+4,9,1,'#363953')}for(let x=0;x<320;x+=16){rect(g,x,0,15,20,'#4e4b6c');rect(g,x,4,15,3,'#747194');rect(g,x,160,15,20,'#4a4365')}for(let y=16;y<160;y+=16){rect(g,0,y,16,15,'#4e4b6c');rect(g,304,y,16,15,'#4e4b6c')}for(let x of [80,224])for(let y of [48,112]){rect(g,x-8,y-8,16,16,'#414464');rect(g,x-6,y-10,12,2,'#6c6a8b');rect(g,x-3,y-4,6,8,'#f3a950');rect(g,x-1,y-7,2,6,'#fff3aa')}for(let j=0;j<6;j++)skelly(g,45+j*43,45+(j%2)*85,2);for(let i=0;i<5;i++){rect(g,123+i*17,100+(i%2)*12,4,4,'#eacb5d')}knight(g,160,88,3);rect(g,177,80,3,20,'#bce4fb');rect(g,174,96,9,2,'#eacb5d');rect(g,148,24,24,18,'#14162b');rect(g,151,26,18,2,'#b0a4ff');text(g,'FLOOR  04',22,15,'#f1d892',8)}g.restore()}
// ===== BASE GAME CLASS =====
// Shared input, movement, particles, damage and end-of-run handling.
class Base{
 constructor(api){this.api=api;this.score=0;this.hp=100;this.t=0;this.over=false;this.fx=[];this.keys=api.keys}
 down(...codes){return codes.some(c=>this.keys.has(c))}
 move(p,dt,speed){let x=+this.down('ArrowRight','KeyD')-+this.down('ArrowLeft','KeyA'),y=+this.down('ArrowDown','KeyS')-+this.down('ArrowUp','KeyW');let l=Math.hypot(x,y)||1;p.x=clamp(p.x+x/l*speed*dt,13,W-13);p.y=clamp(p.y+y/l*speed*dt,13,H-13);if(x||y){p.dx=x/l;p.dy=y/l}}
 burst(x,y,c,num=9){for(let i=0;i<num;i++)this.fx.push({x,y,vx:rand(-75,75),vy:rand(-75,75),life:rand(.15,.45),c})}
 effects(g,dt=0){for(let p of this.fx){rect(g,p.x,p.y,3,3,p.c);p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}if(dt)this.fx=this.fx.filter(p=>p.life>0)}
 die(){if(this.over)return;this.over=true;this.api.finish(this.score)}
 hit(n){if(this.inv>0)return;this.hp-=n;this.inv=.65;this.api.fx('hit');this.burst(this.p.x,this.p.y,'#ff637e');if(this.hp<=0)this.die()}
}
// ===== GAME: STAR ASSAULT =====
// Top-down shooter. update handles enemy waves, bullets, collision and score; draw paints the frame.
export class Star extends Base{
 constructor(api){super(api);this.p={x:W/2,y:H-45};this.shots=[];this.bad=[];this.enemies=[];this.power=1;this.wave=1;this.cool=0;this.spawn=0;this.spawned=0;this.inv=0;this.drops=[]}
 update(dt){this.t+=dt;this.inv-=dt;this.move(this.p,dt,265);this.p.y=clamp(this.p.y,30,H-18);this.cool-=dt;if(this.down('Space','KeyZ')&&this.cool<=0){this.cool=.18;for(let i=0;i<this.power;i++)this.shots.push({x:this.p.x+(i-(this.power-1)/2)*12,y:this.p.y-13});this.api.fx('shoot')}this.spawn-=dt;if(this.spawn<=0&&this.spawned<6+this.wave*2){this.spawn=.6;this.spawned++;let boss=this.wave%4===0&&this.spawned===6+this.wave*2;this.enemies.push({x:rand(40,W-40),base:0,y:-28,hp:boss?20:1+Math.floor(this.wave/3),boss,t:rand(0,6),fire:rand(.6,2.5),v:boss?18:rand(35,65)+this.wave*3})}for(let e of this.enemies){e.t+=dt;e.y+=e.v*dt;e.x=clamp(e.x+Math.sin(e.t*2)*42*dt,22,W-22);if(e.boss)e.y=Math.min(e.y,82);e.fire-=dt;if(e.fire<0&&e.y>0){e.fire=rand(1,3);this.bad.push({x:e.x,y:e.y,vx:clamp((this.p.x-e.x)*.55,-130,130),vy:120+this.wave*5})}if(dist(e,this.p)<(e.boss?31:21)){this.hit(25);if(!e.boss)e.hp=0}if(e.y>H+30){e.hp=0;this.hit(10)}}for(let b of this.shots){b.y-=390*dt;for(let e of this.enemies){if(e.hp>0&&dist(b,e)<(e.boss?28:16)){b.y=-99;e.hp--;this.burst(e.x,e.y,'#a9feec',3);if(e.hp===0){this.score+=e.boss?500:100;this.burst(e.x,e.y,'#ffaf69');this.api.fx('pop');if(Math.random()<.19||e.boss)this.drops.push({x:e.x,y:e.y})}break}}}for(let b of this.bad){b.x+=b.vx*dt;b.y+=b.vy*dt;if(dist(b,this.p)<13){this.hit(20);b.y=H+50}}for(let d of this.drops){d.y+=55*dt;if(dist(d,this.p)<25){d.y=H+40;this.power=Math.min(3,this.power+1);this.hp=Math.min(100,this.hp+10);this.score+=25;this.api.fx('pop')}}this.shots=this.shots.filter(b=>b.y>0);this.bad=this.bad.filter(b=>b.y<H+20);this.drops=this.drops.filter(d=>d.y<H+20);this.enemies=this.enemies.filter(e=>e.hp>0);if(this.spawned>=6+this.wave*2&&!this.enemies.length){this.wave++;this.spawned=0;this.spawn=1;this.score+=150}this.api.hud('SCORE '+this.score,'WAVE '+this.wave,'HULL '+Math.max(0,this.hp)+'%')}
 draw(g,dt){rect(g,0,0,W,H,'#10142d');stars(g,W,H,150,this.t*20);for(let i=0;i<5;i++)rect(g,0,H-9+i*2,W,1,'#242646');for(let e of this.enemies)enemy(g,e.x,e.y,e.boss?7:3,e.boss?1:0);for(let b of this.shots){rect(g,b.x-1,b.y,3,12,'#a8fff2');rect(g,b.x-1,b.y+6,3,6,'#46a8e6')}for(let b of this.bad)rect(g,b.x-2,b.y,4,9,'#ff6585');for(let d of this.drops){ring(g,d.x,d.y,8,'#e3ff55');rect(g,d.x-2,d.y-2,4,4,'#e3ff55')}if(this.inv<=0||Math.floor(this.inv*15)%2===0)bezShip(g,this.p.x,this.p.y,3);this.effects(g,dt)}
}
// ===== GAME: LAST SURVIVOR =====
// Auto-attacking arena survival. Enemies, XP orbs and upgrades drive progression.
export class Survival extends Base{
 constructor(api){super(api);this.p={x:W/2,y:H/2};this.enemies=[];this.orbs=[];this.bullets=[];this.spawn=0;this.cool=0;this.inv=0;this.level=1;this.xp=0;this.need=4;this.speed=135;this.rate=.65;this.damage=1;this.upgrading=false;this.kills=0}
 update(dt){this.t+=dt;this.inv-=dt;this.move(this.p,dt,this.speed);this.spawn-=dt;if(this.spawn<=0){this.spawn=Math.max(.15,.8-this.t*.006);let side=Math.floor(rand(0,4)),e={x:side===0?-12:side===1?W+12:rand(0,W),y:side===2?-12:side===3?H+12:rand(0,H),hp:Math.random()<.17+this.t*.001?2:1,speed:rand(35,62)+this.t*.3};this.enemies.push(e)}this.cool-=dt;if(this.cool<=0&&this.enemies.length){let e=this.enemies.reduce((a,b)=>dist(a,this.p)<dist(b,this.p)?a:b);let d=dist(e,this.p)||1;this.bullets.push({x:this.p.x,y:this.p.y,vx:(e.x-this.p.x)/d*260,vy:(e.y-this.p.y)/d*260,life:1.4});this.cool=this.rate;this.api.fx('shoot')}for(let e of this.enemies){let d=dist(e,this.p)||1;e.x+=(this.p.x-e.x)/d*e.speed*dt;e.y+=(this.p.y-e.y)/d*e.speed*dt;if(d<17)this.hit(15)}for(let b of this.bullets){b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;for(let e of this.enemies){if(e.hp>0&&dist(b,e)<12){b.life=0;e.hp-=this.damage;if(e.hp<=0){this.kills++;this.score+=50;this.orbs.push({x:e.x,y:e.y});this.burst(e.x,e.y,'#7cca84');this.api.fx('pop')}break}}}this.enemies=this.enemies.filter(e=>e.hp>0);this.bullets=this.bullets.filter(b=>b.life>0);for(let o of this.orbs){let d=dist(o,this.p);if(d<48&&d>8){o.x+=(this.p.x-o.x)/d*180*dt;o.y+=(this.p.y-o.y)/d*180*dt}if(d<10){o.done=true;this.xp++;this.score+=10}}this.orbs=this.orbs.filter(o=>!o.done);this.api.hud('SCORE '+this.score,'LV '+this.level+' · '+this.xp+'/'+this.need+' XP','HP '+Math.max(0,this.hp)+' · '+Math.floor(this.t)+'s');if(this.xp>=this.need&&!this.over){this.xp-=this.need;this.need+=3;this.level++;this.api.upgrade([{name:'Rapid fire — 20% faster',apply:()=>this.rate=Math.max(.13,this.rate*.8)},{name:'Power shot — +1 damage',apply:()=>this.damage++},{name:'Field medic — heal 35 HP',apply:()=>{this.hp=Math.min(100,this.hp+35);this.speed+=8}}])}}
 draw(g,dt){rect(g,0,0,W,H,'#1a2b26');for(let y=0;y<H;y+=24)for(let x=0;x<W;x+=24){rect(g,x,y,23,23,(x+y)%7===0?'#273d32':'#20342d');rect(g,x+(y%13),y+6,2,2,'#3c5142')}for(let o of this.orbs){rect(g,o.x-2,o.y-2,5,5,'#9df5a4');rect(g,o.x,o.y,2,2,'#edfff0')}for(let b of this.bullets)rect(g,b.x-2,b.y-2,5,5,'#ffd780');for(let e of this.enemies){ghoul(g,e.x,e.y,e.hp>1?3:2);if(e.hp>1)rect(g,e.x-9,e.y-14,18,2,'#f3c167')}ring(g,this.p.x,this.p.y,21,'#70dca466');if(this.inv<=0||Math.floor(this.inv*15)%2===0)knight(g,this.p.x,this.p.y,2);rect(g,this.p.x-13,this.p.y-15,26,3,'#161c20');rect(g,this.p.x-13,this.p.y-15,26*Math.max(0,this.hp)/100,3,'#9ef18b');this.effects(g,dt)}
}
// ===== GAME: DUNGEON LEGENDS =====
// Top-down dungeon rooms, sword combat, treasure, and exit progression.
export class Dungeon extends Base{
 constructor(api){super(api);this.p={x:64,y:H/2,dx:1,dy:0};this.floor=0;this.gold=0;this.inv=0;this.cool=0;this.slash=0;this.next()}
 next(){this.floor++;this.p.x=60;this.p.y=H/2;this.enemies=[];this.treasures=[];this.walls=[];this.exit={x:W-37,y:H/2};for(let i=0;i<6;i++){let x=rand(145,W-120),y=rand(40,H-75);if(Math.abs(y-H/2)>32)this.walls.push({x:Math.round(x/16)*16,y:Math.round(y/16)*16,w:32,h:32})}const spot=()=>{for(let k=0;k<100;k++){const p={x:rand(130,W-70),y:rand(42,H-42)};if(!this.blocked(p))return p}return{x:130,y:H/2}};for(let i=0;i<Math.min(12,3+this.floor);i++)this.enemies.push({...spot(),hp:1+Math.floor(this.floor/3),speed:rand(28,55)+this.floor*3});for(let i=0;i<4;i++)this.treasures.push({...spot(),type:i===0?'heal':'gold'})}
 blocked(p){return p.x<20||p.y<20||p.x>W-20||p.y>H-20||this.walls.some(w=>p.x+9>w.x&&p.x-9<w.x+w.w&&p.y+9>w.y&&p.y-9<w.y+w.h)}
 update(dt){this.t+=dt;this.inv-=dt;this.cool-=dt;this.slash-=dt;let x=this.p.x,y=this.p.y;this.move(this.p,dt,155);let nx=this.p.x,ny=this.p.y;this.p.y=y;if(this.blocked(this.p))this.p.x=x;this.p.y=ny;if(this.blocked(this.p))this.p.y=y;if(this.down('Space','KeyZ')&&this.cool<=0){this.cool=.4;this.slash=.2;this.api.fx('shoot');for(let e of this.enemies){let dx=e.x-this.p.x,dy=e.y-this.p.y,d=Math.hypot(dx,dy);if(d<49&&(d<22||dx*this.p.dx+dy*this.p.dy>0)){e.hp--;this.burst(e.x,e.y,'#e5d9ff');if(e.hp<=0){this.score+=100;this.gold+=5;this.api.fx('pop')}}}}for(let e of this.enemies){if(e.hp<=0)continue;let d=dist(e,this.p)||1;if(d>15){let ex=e.x,ey=e.y;e.x+=(this.p.x-e.x)/d*e.speed*dt;if(this.blocked(e))e.x=ex;e.y+=(this.p.y-e.y)/d*e.speed*dt;if(this.blocked(e))e.y=ey}if(d<18)this.hit(15)}this.enemies=this.enemies.filter(e=>e.hp>0);for(let t of this.treasures){if(dist(t,this.p)<18){t.done=true;if(t.type==='heal')this.hp=Math.min(100,this.hp+30);else{this.score+=50;this.gold+=10}this.api.fx('pop')}}this.treasures=this.treasures.filter(t=>!t.done);if(!this.over&&!this.enemies.length&&dist(this.p,this.exit)<23){this.score+=250;this.next()}this.api.hud('SCORE '+this.score,'FLOOR '+this.floor+' · GOLD '+this.gold,'HP '+Math.max(0,this.hp)+' · FOES '+this.enemies.length)}
 draw(g,dt){rect(g,0,0,W,H,'#202238');for(let y=0;y<H;y+=16)for(let x=0;x<W;x+=16){rect(g,x,y,15,15,(x+y)%3===0?'#2a2d47':'#252840');rect(g,x+2,y+4,8,1,'#303451')}for(let x=0;x<W;x+=16){rect(g,x,0,15,16,'#555675');rect(g,x,H-16,15,16,'#555675');rect(g,x,2,15,3,'#73769a')}for(let y=16;y<H-16;y+=16){rect(g,0,y,16,15,'#555675');rect(g,W-16,y,16,15,'#555675')}for(let w of this.walls){rect(g,w.x,w.y,w.w,w.h,'#4c4f70');rect(g,w.x,w.y,w.w,4,'#74799b');rect(g,w.x,w.y+16,w.w,2,'#33364d')}rect(g,this.exit.x-12,this.exit.y-18,24,36,this.enemies.length?'#4a3e55':'#8c77ff');rect(g,this.exit.x-9,this.exit.y-15,18,30,'#16172c');if(!this.enemies.length)ring(g,this.exit.x,this.exit.y,17,'#b7aaff');else text(g,'LOCKED',this.exit.x-20,this.exit.y+28,'#a29ab5',8);for(let t of this.treasures){if(t.type==='heal'){rect(g,t.x-5,t.y-5,10,10,'#395e55');rect(g,t.x-2,t.y-4,4,8,'#78ffaf');rect(g,t.x-4,t.y-2,8,4,'#78ffaf')}else{rect(g,t.x-5,t.y-4,10,8,'#d99f43');rect(g,t.x-4,t.y-3,8,2,'#ffed8b')}}for(let e of this.enemies)skelly(g,e.x,e.y,2);if(this.inv<=0||Math.floor(this.inv*15)%2===0)knight(g,this.p.x,this.p.y,2);if(this.slash>0){let a=Math.atan2(this.p.dy,this.p.dx);g.strokeStyle='#f4d99a';g.lineWidth=7;g.beginPath();g.arc(this.p.x,this.p.y,34,a-1.15,a+1.15);g.stroke()}this.effects(g,dt)}
}
// Sky Courier: a one-button glider through a floating crystal canyon.
// ===== GAME: SKY COURIER ART =====
// Scrolling scenery, drone and crystal gates.
function flightBackdrop(g,w,h,offset){
 let bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#241e4d');bg.addColorStop(.55,'#684b84');bg.addColorStop(1,'#f4a481');g.fillStyle=bg;g.fillRect(0,0,w,h);
 rect(g,w*.73,h*.17,34,34,'#ffd392');rect(g,w*.73-4,h*.17+7,42,20,'#ffd392');
 for(let i=0;i<12;i++){let x=((i*83-offset*.12)%(w+90)+w+90)%(w+90)-45,y=25+(i*41)%(h*.7);rect(g,x,y,40,3,'#c5b0ce55');rect(g,x+9,y-4,25,4,'#c5b0ce55')}
 for(let layer=0;layer<2;layer++){let size=layer?64:84;for(let j=-1;j<Math.ceil(w/size)+2;j++){let x=j*size-(offset*(layer?.5:.22))%size,peak=(Math.sin(j*2.3+layer)*.5+.5)*h*.27+h*.1;g.fillStyle=layer?'#4f3968':'#88618b';g.beginPath();g.moveTo(x,h);g.lineTo(x+size*.47,h-peak);g.lineTo(x+size,h);g.closePath();g.fill()}}
 rect(g,0,h-6,w,6,'#332c4d');rect(g,0,h-6,w,2,'#bd7594');
}
function drone(g,x,y,s=2){pixel(g,['...ww.....','..wbbw....','.wbbbbw...','wwbbbbwww.','yobbKbwccw','.ybbbbwww.','..wwww....','...o.o....'],{w:'#f0eef6',b:'#59b6bc',K:'#222943',c:'#987bde',o:'#f1a85a',y:'#ffec9a'},x-5*s,y-4*s,s)}
function crystalGate(g,x,cy,gap,w,h){
 let top=cy-gap/2,bottom=cy+gap/2;
 for(let [y,end,flip] of [[0,top,1],[bottom,h,-1]]){let depth=end-y;if(depth<=0)continue;rect(g,x,y,w,depth,'#4d2a6b');rect(g,x+4,y,w-8,depth,'#76509c');rect(g,x+6,y,4,depth,'#ce8bdf');rect(g,x+w-8,y,5,depth,'#392450');
 const cap=flip===1?end-11:y;rect(g,x-3,cap,w+6,11,'#a169bf');rect(g,x-3,cap,w+6,3,'#ecaff2');rect(g,x+4,cap+5,w-8,2,'#643b8c');
 for(let k=y+12;k<end-10;k+=19)rect(g,x+13,k,w-22,4,'#a671c1')
 }
}
// ===== GAME: SKY COURIER =====
// Gravity, boost velocity, scrolling gaps, gem pickups and collision.
export class SkyCourier extends Base {
 constructor(api){super(api);this.p={x:130,y:H*.46};this.vy=-110;this.gates=[];this.spawn=.9;this.speed=158;this.scroll=0;this.passed=0;this.gems=0;this.lastGap=H/2;this.wasDown=false}
 pulse(){if(this.over)return;this.vy=-236;this.api.fx('shoot');for(let i=0;i<4;i++)this.burst(this.p.x-10,this.p.y,'#ffc775',1)}
 update(dt){this.t+=dt;let down=this.down('Space','ArrowUp','KeyW','KeyZ');if(down&&!this.wasDown)this.pulse();this.wasDown=down;
 this.speed=158+Math.min(95,this.passed*4);this.scroll+=this.speed*dt;this.vy+=585*dt;this.p.y+=this.vy*dt;this.spawn-=dt;
 if(this.spawn<=0){let gap=Math.max(118,168-this.passed*2);let cy=clamp(this.lastGap+rand(-75,75),gap/2+27,H-gap/2-27);this.lastGap=cy;this.gates.push({x:W+20,cy,gap,w:58,passed:false,gem:true});this.spawn=1.63}
 const r=10;for(let gate of this.gates){gate.x-=this.speed*dt;if(this.p.x+r>gate.x-3&&this.p.x-r<gate.x+gate.w+3&&(this.p.y-r<gate.cy-gate.gap/2||this.p.y+r>gate.cy+gate.gap/2)){this.die();return}
 if(gate.gem&&Math.hypot(this.p.x-(gate.x+gate.w/2),this.p.y-gate.cy)<17){gate.gem=false;this.gems++;this.score+=2;this.api.fx('pop')}
 if(!gate.passed&&gate.x+gate.w+3<this.p.x-r){gate.passed=true;this.passed++;this.score+=1;this.api.fx('pop')}}
 this.gates=this.gates.filter(g=>g.x+g.w>-20);if(this.p.y-r<0||this.p.y+r>H-6){this.die();return}this.api.hud('SCORE '+this.score,'GATES '+this.passed,'GEMS '+this.gems)}
 draw(g,dt){flightBackdrop(g,W,H,this.scroll);for(let gate of this.gates){crystalGate(g,gate.x,gate.cy,gate.gap,gate.w,H);if(gate.gem){rect(g,gate.x+gate.w/2-3,gate.cy-6,6,12,'#ffe68b');rect(g,gate.x+gate.w/2-6,gate.cy-3,12,6,'#ffe68b');rect(g,gate.x+gate.w/2-2,gate.cy-2,4,4,'#fff9df')}}for(let i=0;i<4;i++){let y=this.p.y+Math.sin(this.t*14+i)*4;rect(g,this.p.x-14-i*6,y,5,2,'#ffbc65')}drone(g,this.p.x,this.p.y,3);this.effects(g,dt)}
}
// Fox in the Chicken Pen: rescue the eggs and get safely home.
const isInside=(p,c,pad=0)=>p.x>=c.x-pad&&p.x<=c.x+c.w+pad&&p.y>=c.y-pad&&p.y<=c.y+c.h+pad;
const center=c=>({x:c.x+c.w/2,y:c.y+c.h/2});
// ===== GAME: FOX IN THE CHICKEN PEN ART AND MAP =====
// Coop placement, eggs, sprites and shelter boundaries.
function penLayout(level){
 const j=(i)=>level===1?0:Math.round(Math.sin(level*2.25+i*1.7)*13);
 return [{x:36,y:152,w:104,h:83,home:true},{x:220+j(1),y:36+j(2),w:91,h:72},{x:438+j(3),y:269+j(4),w:102,h:73},{x:438+j(5),y:42+j(6),w:94,h:74},{x:217+j(7),y:273+j(8),w:92,h:70}];
}
function chickenSprite(g,p,s=3){
 g.save();g.translate(Math.round(p.x),Math.round(p.y));if(p.dx<0)g.scale(-1,1);
 pixel(g,['.......r..','......rrr.','.....wwww.','w...wwwkyo','wwwwwwwwy.','wwwwccww..','.wwwccw...','..wwww....','...y.y....','..yy.yy...'],{r:'#f36045',w:'#fff1cf',k:'#2d2726',y:'#fbb83d',o:'#ed842b',c:'#e4c9a7'},-5*s,-5*s,s);g.restore();
}
function foxSprite(g,p,s=3){
 g.save();g.translate(Math.round(p.x),Math.round(p.y));if(p.dx<0)g.scale(-1,1);
 pixel(g,['........o.o...','........ooo...','w.......oooo..','wo.....oooko..','woooooooocccw.','.oooooooooccc.','..oobbbooo....','...bb.bb......','...bb.bb......'],{w:'#fff1d3',o:'#e5823f',c:'#ffcb91',b:'#703d39',k:'#292023'},-7*s,-4*s,s);g.restore();
}
function eggSprite(g,p,s=2){
 pixel(g,['..ww..','.wwww.','.wwcw.','wwccww','wwcwww','.wwww.','..dd..'],{w:'#fff3c2',c:'#e9c47a',d:'#9f8354'},p.x-3*s,p.y-3*s,s);
}
function drawCoop(g,c){
 rect(g,c.x-4,c.y+5,c.w+8,c.h+6,'#193d3766');
 rect(g,c.x,c.y,c.w,c.h,'#dfb66d');
 rect(g,c.x+4,c.y+4,c.w-8,c.h-8,c.home?'#f6e3ac':'#d9c89d');
 for(let x=c.x+7;x<c.x+c.w-5;x+=10){rect(g,x,c.y+37,2,c.h-43,'#a87b50')}
 rect(g,c.x-3,c.y-4,c.w+6,33,c.home?'#a73733':'#655499');
 rect(g,c.x+1,c.y-7,c.w-2,7,c.home?'#ee875b':'#bc9fd2');
 for(let y=c.y+5;y<c.y+25;y+=8)rect(g,c.x+3,y,c.w-6,2,c.home?'#d65746':'#8e79b5');
 rect(g,c.x+5,c.y+30,c.w-10,4,'#9b653f');
 rect(g,c.x+c.w/2-12,c.y+c.h-15,24,15,'#5b4233');
 rect(g,c.x+c.w/2-8,c.y+c.h-13,16,13,'#825c3f');
 rect(g,c.x+7,c.y+41,c.w-14,c.h-48,c.home?'#efcb82':'#d9b98b');
 g.strokeStyle=c.home?'#fef0a6':'#b8e6a4';g.lineWidth=2;g.strokeRect(c.x+1,c.y+1,c.w-2,c.h-2);
 text(g,c.home?'HOME':'SAFE',c.x+9,c.y+22,'#fff9e7',12);
}
function drawPen(g,coops,eggs,foxes,p,carried=0,level=1){
 rect(g,0,0,W,H,'#639957');
 for(let y=16;y<H-16;y+=24)for(let x=16;x<W-16;x+=24){rect(g,x,y,24,24,(x/24+y/24)%2?'#639957':'#609454');if((x+y)%5===0){rect(g,x+7,y+8,2,5,'#397b48');rect(g,x+10,y+10,2,4,'#397b48')}if((x*11+y)%97<15){rect(g,x+13,y+15,3,3,'#f2cb69');rect(g,x+14,y+14,1,5,'#fff0a3')}}
 rect(g,20,181,W-40,24,'#769c58');rect(g,20,193,W-40,3,'#87ac63');
 // Fence surrounds the playfield.
 for(let x=0;x<W;x+=20){rect(g,x,4,17,5,'#a47448');rect(g,x,H-9,17,5,'#9b7043');rect(g,x+3,0,5,15,'#e6b879');rect(g,x+3,H-15,5,15,'#d5a266')}
 for(let y=8;y<H-8;y+=20){rect(g,4,y,5,17,'#a47448');rect(g,W-9,y,5,17,'#9b7043');rect(g,0,y+3,15,5,'#dcb174');rect(g,W-15,y+3,15,5,'#dcb174')}
 for(let c of coops)drawCoop(g,c);
 for(let e of eggs){rect(g,e.x-7,e.y+4,14,5,'#416f40');eggSprite(g,e,2)}
 for(let f of foxes){rect(g,f.x-15,f.y+8,30,4,'#38633e');foxSprite(g,f,2)}
 if(p){rect(g,p.x-10,p.y+11,20,5,'#855f3d66');chickenSprite(g,p,3);for(let i=0;i<Math.min(carried,5);i++)eggSprite(g,{x:p.x-13+i*7,y:p.y+18},1);if(coops.some(c=>isInside(p,c)))text(g,'SAFE',p.x-17,p.y-21,'#f9ffd7',9)}
}
// Check if a fox can travel along a segment without crossing a coop.
function segmentClear(a,b,coops){
 // Swept segment vs each expanded coop keeps foxes out of shelters.
 for(let c of coops){let lo=0,hi=1;const bounds=[[a.x,b.x-a.x,c.x-13,c.x+c.w+13],[a.y,b.y-a.y,c.y-13,c.y+c.h+13]];
 for(let [v,d,min,max] of bounds){if(Math.abs(d)<1e-8){if(v<min||v>max){lo=2;break}}else{let u=(min-v)/d,w=(max-v)/d;lo=Math.max(lo,Math.min(u,w));hi=Math.min(hi,Math.max(u,w));if(lo>hi)break}}
 if(lo<=hi)return false;
 }return true;
}
// Find a route around safe shelters instead of letting a fox pass through them.
function foxRoute(a,b,coops){
 if(segmentClear(a,b,coops))return b;
 const nodes=[a,b];for(let c of coops){for(let x of [c.x-16,c.x+c.w+16])for(let y of [c.y-16,c.y+c.h+16]){let n={x,y};if(x>=17&&x<=W-17&&y>=17&&y<=H-17&&!coops.some(k=>isInside(n,k,13)))nodes.push(n)}}
 const costs=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),used=nodes.map(()=>false);costs[0]=0;
 for(let k=0;k<nodes.length;k++){let i=-1;for(let j=0;j<nodes.length;j++)if(!used[j]&&(i===-1||costs[j]<costs[i]))i=j;if(i<0||!Number.isFinite(costs[i]))break;if(i===1)break;used[i]=true;for(let j=1;j<nodes.length;j++){if(used[j]||j===i)continue;let d=costs[i]+dist(nodes[i],nodes[j]);if(d<costs[j]&&segmentClear(nodes[i],nodes[j],coops)){costs[j]=d;prev[j]=i}}}
 if(prev[1]<0)return null;let i=1;while(prev[i]>0)i=prev[i];return nodes[i];
}
// ===== GAME: FOX IN THE CHICKEN PEN =====
// Gather eggs, return them to the home coop, avoid foxes, and advance levels.
export class ChickenPen extends Base {
 constructor(api){super(api);this.level=0;this.lives=3;this.p={x:0,y:0,dx:1,dy:0};this.startLevel()}
 startLevel(){this.level++;this.coops=penLayout(this.level);this.home=this.coops[0];Object.assign(this.p,center(this.home));this.p.dx=1;this.carried=[];this.banked=0;this.target=Math.min(12,4+this.level);this.eggs=[];this.foxes=[];this.inv=1.5;this.notice=this.level===1?0:1.25;
 const open=(pad=22)=>{for(let i=0;i<200;i++){let p={x:rand(40,W-40),y:rand(40,H-40)};if(!this.coops.some(c=>isInside(p,c,pad))&&dist(p,this.p)>100&&this.eggs.every(e=>dist(e,p)>24))return p}return{x:W-46,y:H/2}};
 for(let i=0;i<this.target;i++){let p=open(13);this.eggs.push({...p,origin:{...p}})}
 const count=Math.min(7,1+this.level);for(let i=0;i<count;i++){let pos=open(17);this.foxes.push({...pos,dx:1,dy:0,speed:Math.min(133,76+this.level*8)+rand(-5,5),target:null,waypoint:null,repath:0})}
 }
 safe(p=this.p){return this.coops.some(c=>isInside(p,c))}
 patrol(f){for(let i=0;i<100;i++){let p={x:rand(30,W-30),y:rand(30,H-30)};if(!this.coops.some(c=>isInside(p,c,17))&&dist(f,p)>90&&dist(p,this.p)>55)return p}return{x:W-25,y:H/2}}
 update(dt){this.t+=dt;if(this.notice>0){this.notice=Math.max(0,this.notice-dt);this.showHud();return}this.inv=Math.max(0,this.inv-dt);this.move(this.p,dt,156);this.p.x=clamp(this.p.x,22,W-22);this.p.y=clamp(this.p.y,23,H-23);
 const shelter=this.safe();for(let f of this.foxes){let d=dist(f,this.p),chase=!shelter&&d<220;let target=chase?{x:this.p.x,y:this.p.y}:f.target;if(!chase&&(!target||dist(f,target)<12)){f.target=this.patrol(f);target=f.target;f.repath=0}
 // Constantly reroute to a player outside a coop, but wander away from a hidden player.
 f.repath-=dt;if(f.repath<=0||f.chase!==chase||!f.waypoint||dist(f,f.waypoint)<3){f.chase=chase;f.repath=.30;f.waypoint=foxRoute(f,target,this.coops)}
 if(f.waypoint){let dx=f.waypoint.x-f.x,dy=f.waypoint.y-f.y,l=Math.hypot(dx,dy);if(l>0){let step=Math.min(l,f.speed*(chase?1:.72)*dt),next={x:f.x+dx/l*step,y:f.y+dy/l*step};if(!this.coops.some(c=>isInside(next,c,13))){f.x=next.x;f.y=next.y;f.dx=dx;f.dy=dy}else{f.repath=0;f.waypoint=null}}}
 if(!shelter&&this.inv===0&&dist(f,this.p)<23){this.caught();if(this.over)return;break}}
 for(let e of this.eggs){if(dist(e,this.p)<19){e.taken=true;this.carried.push(e);this.api.fx('pop');this.burst(e.x,e.y,'#fff2b2',5)}}this.eggs=this.eggs.filter(e=>!e.taken);
 if(isInside(this.p,this.home)&&this.carried.length){let n=this.carried.length;this.banked+=n;this.carried=[];this.score+=n*100;this.api.fx('pop');this.burst(this.p.x,this.p.y,'#ecdf82',10);if(this.banked===this.target){this.score+=500;this.startLevel()}}this.showHud();
 }
 caught(){this.lives--;this.api.fx('hit');this.burst(this.p.x,this.p.y,'#ffc98e',15);if(this.lives<=0){this.die();return}for(let e of this.carried)this.eggs.push({...e.origin,origin:e.origin,taken:false});this.carried=[];Object.assign(this.p,center(this.home));this.inv=2;for(let f of this.foxes){f.target=null;f.waypoint=null;f.repath=0}}
 showHud(){this.api.hud('SCORE '+this.score,'LEVEL '+this.level+' · HOME '+this.banked+'/'+this.target,'CARRY '+this.carried.length+' · LIVES '+this.lives)}
 draw(g,dt){drawPen(g,this.coops,this.eggs,this.foxes,this.p,this.carried.length,this.level);this.effects(g,dt);if(this.notice>0){rect(g,180,157,280,70,'#283b2fea');text(g,'LEVEL '+this.level,258,183,'#fff1bd',20);text(g,'Rescue '+this.target+' eggs!',247,206,'#fff9e6',14)}else if(!this.safe()&&this.inv>0)ring(g,this.p.x,this.p.y,19,'#f7edac')}
}

// ===== GAME REGISTRY =====
// Add a game definition here to expose it in the library; give it a unique id and model class.
export const games=[{id:'star',title:'Star Assault',genre:'SPACE SHOOTER',details:'Battle enemy formations, upgrade your fighter, and take down bosses.',keys:'<kbd>WASD</kbd> / <kbd>↑ ↓ ← →</kbd> Move &nbsp; <kbd>Space</kbd> Fire',help:'Move your fighter, hold Space to fire, collect upgrades, and survive increasingly intense enemy waves.',Game:Star},{id:'survive',title:'Last Survivor',genre:'SURVIVAL',details:'Outrun the horde, collect experience, and build your own loadout.',keys:'<kbd>WASD</kbd> / <kbd>↑ ↓ ← →</kbd> Move &nbsp; Weapons fire automatically',help:'Keep moving. Your weapon targets the nearest enemy automatically. Collect green experience gems to choose upgrades.',Game:Survival},{id:'dungeon',title:'Dungeon Legends',genre:'DUNGEON CRAWLER',details:'Explore randomized chambers, collect treasure, and descend deeper.',keys:'<kbd>WASD</kbd> / <kbd>↑ ↓ ← →</kbd> Move &nbsp; <kbd>Space</kbd> Sword',help:'Clear each chamber using your sword. Face enemies to attack, gather treasure and healing, then enter the unlocked portal.',Game:Dungeon},{id:'sky',title:'Sky Courier',genre:'ONE-BUTTON FLIGHT',details:'Pilot a glider through crystal gates, collect gems, and beat your best run.',keys:'<kbd>Space</kbd> / <kbd>↑</kbd> Boost &nbsp; Tap or click to boost',help:'Tap, click, or press Space to boost upward. Glide through crystal gates, collect optional gems for bonus points, and avoid collisions.',Game:SkyCourier},{id:'coop',title:'Fox in the Chicken Pen',genre:'CHASE & RESCUE',details:'Rescue your eggs, hide in safe coops and outwit the foxes roaming the farm.',keys:'<kbd>WASD</kbd> / <kbd>↑ ↓ ← →</kbd> Move &nbsp; Walk into eggs and coops',help:'Collect eggs by touching them. Bring them to the red HOME coop, one trip or many. Purple SAFE coops protect you from foxes. If caught, lose a life and drop carried eggs back where you found them. Bring every egg home to advance.',Game:ChickenPen},{id:'depths',title:'Dungeon Depths',genre:'FIRST-PERSON RPG',details:'Explore the lost watchtower, roll attacks, collect relics and confront the Hollow Warden.',keys:'<kbd>W/S</kbd> / <kbd>↑ ↓</kbd> Move &nbsp; <kbd>Mouse</kbd> / <kbd>← →</kbd> Look &nbsp; <kbd>A/D</kbd> Strafe &nbsp; <kbd>Space</kbd> Strike &nbsp; <kbd>Q</kbd> Guard &nbsp; <kbd>C</kbd> Crouch &nbsp; <kbd>E</kbd> Use &nbsp; <kbd>F</kbd> Class skill &nbsp; <kbd>I</kbd> Inventory &nbsp; <kbd>T</kbd> Target &nbsp; <kbd>H</kbd> Potion &nbsp; <kbd>R</kbd> End turn &nbsp; <kbd>G</kbd> Escape &nbsp; <kbd>V</kbd> Dash &nbsp; <kbd>B</kbd> Bonus &nbsp; <kbd>X</kbd> Withdraw',help:'Chapter I: The Ember Seal. Choose one of six classes with unique attributes, weapons and skills. A village needs your help. Explore by torchlight, uncover the map, find the bronze sigil and recover the lost Seal. Move and turn with the keyboard, or use the joystick to walk and strafe on touchscreens; move the mouse over the playfield to look, click an enemy to target, or lock the mouse for continuous turning; drag on touchscreens, E or USE opens hinged doors and chests. Enemies patrol, hear footsteps and doors, and investigate suspicious sounds. Toggle C or CROUCH to move quietly; approach from outside their view without raising suspicion, then press STRIKE when SNEAK ATTACK appears for a surprise strike with advantage and bonus d6. All nearby participating foes roll individual initiative and act in order. Other guards continue patrolling and can join combat. Hide behind pillars and stacked crates; walk up and down raised platforms. On your turn, move within your allowance before or after one STRIKE, SKILL, GUARD or H / Potion. T switches targets, G disengages after moving away, and R ends your turn. Dash doubles the base movement allowance, Withdraw prevents opportunity attacks, and B uses a class bonus. Rubble and water cost extra movement; low barricades grant +2 AC to nearby defenders. Equip chest loot in Inventory outside combat. Release and press again for each action. Local adventure only.',ranked:false,firstPerson:true,Game:DungeonDepths},{id:'bell',title:'After the Bell',genre:'3D HORROR',details:'Find the key and fuse, hide from the hall monitor, restore power and escape the school.',keys:'<kbd>WASD</kbd> Move &nbsp; <kbd>Mouse</kbd> Look (click to lock) &nbsp; <kbd>Shift</kbd> Sprint &nbsp; <kbd>C</kbd> Crouch &nbsp; <kbd>F</kbd> / <kbd>Space</kbd> Flashlight &nbsp; <kbd>E</kbd> Interact',help:'You are alone in a deserted school. Find the office key and a fuse, restore power at the breaker in the east classroom, and unlock the exit. The hall monitor hears running and sees flashlight beams. Crouch, switch off your light, or hide in lockers. This atmospheric escape adventure uses WebGL 3D. No ranked score in the first release.',firstPerson:true,ranked:false,Game:AfterBell},{id:'marsh',title:'Marsh Hunter',genre:'ARCADE HUNTING',details:'Flush five ducks from the pond each round, and survive increasingly fast flocks.',keys:'<kbd>Mouse</kbd> Aim / click fire &nbsp; <kbd>WASD</kbd> / joystick Aim &nbsp; <kbd>Shift</kbd> Stand &nbsp; <kbd>Space</kbd> Fire &nbsp; <kbd>R</kbd> Reload',help:'Five ducks rest on the pond. Hold the left joystick to rise and scatter them; tap FIRE while standing. On a computer, aim with the mouse and click to rise and fire, or use WASD/Shift and Space. Ducks zigzag and circle back once for a second chance. Each hit adds one duck to your score. When the flock is gone for good, advance if you hit at least one; miss all five and the hunt ends. Each flock is faster. Sign in to submit completed hunts to the community leaderboard; guest scores stay on this device.',Game:MarshHunter}];




