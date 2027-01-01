import {chapters} from './dungeon-chapters.js';
import {FOV_PLANE,clamp,castRay,moveBody,lineOfSight,nextStep,cameraPoint,visibleCells,inSight,cellKey} from './raycast.js';
import {lightProfiles,lightStrength,lightColor,lightFlicker,VOID} from './dungeon-lighting.js';
const W=640,H=384,VH=300,STEP=4;
const enemyStats={
 shade:{name:'Hollow shade',hp:11,ac:10,attack:1,damage:4,speed:1.02,xp:20,score:120,sprite:'shade'},
 sentinel:{name:'Stone sentinel',hp:16,ac:12,attack:2,damage:5,speed:.83,xp:30,score:200,sprite:'sentinel'},
 warden:{name:'Hollow Warden',hp:35,ac:13,attack:3,damage:7,speed:.76,xp:70,score:900,sprite:'warden'}
};
const palettes={
 slate:{wall:[94,101,113],ceiling:[26,32,42],floor:[48,49,55],light:'#efb86a'},
 ember:{wall:[117,78,72],ceiling:[36,25,39],floor:[55,38,44],light:'#ffac68'}
};
const sprites={
 shade:{w:.68,h:.84,pattern:['....aaaa....','...aAAAaa...','..aAwwAwa...','..aAAAAAa...','...aAAAA....','..bbggbb....','.bbggggbb...','bbggggggbb..','b.ggGGgg.b..','..gggggg....','...g..g.....','..gg..gg....'],colors:{a:'#26333d',A:'#8598a3',w:'#f9db92',b:'#415761',g:'#426b6c',G:'#6cad9e'}},
 sentinel:{w:.77,h:.93,pattern:['....ssss....','...sSSSSs...','..sSowwSs...','..sSSSSSs...','...sSSSs....','..bBBbBBb...','.bBBBBBBBb..','b.bBTTBb.bs.','b.bBTTBb.bs.','..bBBBBb.ss.','...b..b..ss.','..bb..bb.s..'],colors:{s:'#46505b',S:'#a2b1be',w:'#ffc566',o:'#29303b',b:'#45435b',B:'#776b94',T:'#ddb16b'}},
 warden:{w:1.03,h:1.06,pattern:['..s......s..','..ss....ss..','...sSSSSs...','..sSwwwwSs..','..sSSSSSSs..','...sSooSs...','.bbBBBBBBbb.','bbBBTTTTBBbs','b.BBTTTTBBss','..BBBBBBBBss','...bb..bb.ss','..bbb..bbb.s'],colors:{s:'#6f4336',S:'#b77950',w:'#fff2b3',o:'#24222d',b:'#352c4b',B:'#78609a',T:'#d7a65d'}},
 potion:{w:.35,h:.38,pattern:['.....ss.....','.....ss.....','....swws....','...swwwws...','...srrrws...','...srrrws...','...srrrrs...','....ssss....'],colors:{s:'#563d5a',w:'#ffbcc5',r:'#df567d'}},
 coins:{w:.32,h:.22,pattern:['............','....yyyy....','...yYYYYy...','...yYYYYy...','..yyyyyyyy..','..yYYYYYYy..','...yyyyyy...'],colors:{y:'#986836',Y:'#ffd77a'}},
 sigil:{w:.42,h:.48,pattern:['.....YY.....','...YYYYYY...','..YYbYYbYY..','..YYbYYbYY..','...YYYYYY...','.....YY.....','.....YYY....','.....YY.....','............'],colors:{Y:'#fec46a',b:'#673f33'}},
 relic:{w:.48,h:.58,pattern:['.....ww.....','....wYYw....','...wYYYYw...','..wYYrrYYw..','...wYYYYw...','....wYYw....','.....ww.....','....bbbb....','...bbbbbb...'],colors:{w:'#fff2b2',Y:'#ffb55d',r:'#e65548',b:'#9c5b3b'}},
 gate:{w:.85,h:1,pattern:['....ssss....','..ssSSSSss..','.sSSooooSSs.','sSSooooooooSs','sSooowwoooSs','sSooowwoooSs','sSooooooooSs','sSooooooooSs','sSooooooooSs','sSooooooooSs','sSooooooooSs','ssssssssssss'],colors:{s:'#3a373f',S:'#887b78',o:'#141823',w:'#e3b15f'}},
 openGate:{w:.85,h:1,pattern:['....ssss....','..ssSSSSss..','.sSSooooSSs.','sSSooooooooSs','sSooowwoooSs','sSooowwoooSs','sSooowwoooSs','sSooowwoooSs','sSooowwoooSs','sSooooooooSs','sSooooooooSs','ssssssssssss'],colors:{s:'#36434a',S:'#829596',o:'#295d5c',w:'#a2f9c7'}},
 torch:{w:.23,h:.68,pattern:['.....w......','....wyw.....','...wyyyw....','...yyrwy....','....rry.....','.....r......','.....b......','.....b......','.....b......','.....b......'],colors:{w:'#fff7b4',y:'#ffbf63',r:'#b86540',b:'#66584a'}}
};
const rect=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))};
const label=(g,s,x,y,color='#e9e5db',size=14)=>{g.fillStyle=color;g.font='bold '+size+'px monospace';g.fillText(s,x,y)};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const signedAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
function drawSprite(g,s,player,depth,w,h,profile,flicker){
 const spec=sprites[s.sprite];if(!spec)return;
 const p=cameraPoint(player,s.x,s.y,w,h),strength=lightStrength(distance(s,player),profile);if(!p||strength<=.015)return;
 const rows=spec.pattern.length,cols=Math.max(...spec.pattern.map(r=>r.length));
 const sh=Math.min(h*3,p.scale*spec.h),sw=Math.min(w*3,p.scale*spec.w);
 const bottom=h*.5+p.scale*.5,top=bottom-sh,left=p.x-sw*.5;
 const shade=clamp(strength*flicker,0,1);
 for(let x=Math.max(0,Math.floor(left/STEP)*STEP);x<Math.min(w,left+sw);x+=STEP){
  if(p.depth>depth[Math.floor(x/STEP)]+.03)continue;
  const cx=clamp(Math.floor((x+STEP/2-left)/sw*cols),0,cols-1);
  for(let y=0;y<rows;y++){
   const col=spec.colors[spec.pattern[y][cx]];if(!col)continue;
   const sy=top+y*sh/rows,ey=top+(y+1)*sh/rows;
   if(ey<0||sy>=h)continue;
   const start=Math.max(0,sy),end=Math.min(h,ey);
   rect(g,x,start,STEP,end-start+.4,col);
   if(shade<.99)rect(g,x,start,STEP,end-start+.4,'rgba('+VOID.join(',')+','+(1-shade)+')');
  }
 }
 if(s.hp!=null&&shade>.26&&p.depth<3.4&&p.x>=0&&p.x<w&&depth[Math.floor(p.x/STEP)]>p.depth-.03&&top>9){
  const bar=Math.min(sw*.72,90);rect(g,p.x-bar*.5,top-9,bar,5,'#17141e');rect(g,p.x-bar*.5,top-9,bar*s.hp/s.maxHp,5,s.type==='warden'?'#ffb563':'#ed7e84');
 }
}
export function renderWorld(g,map,player,entities,theme='slate',w=W,h=VH,profile=lightProfiles.torch,t=0){
 const pal=palettes[theme]||palettes.slate,mid=h/2,flicker=lightFlicker(t,profile);
 const cos=Math.cos(player.angle),sin=Math.sin(player.angle),depth=[];
 rect(g,0,0,w,h,'rgb('+VOID.join(',')+')');
 // A perspective floor and ceiling illuminated by the player's light, not
 // by the screen's distance from the center. Beyond the radius is darkness.
 const bases=[pal.floor.map(v=>v*1.02),pal.floor.map(v=>v*1.35),pal.floor.map(v=>v*.56),pal.ceiling.map(v=>v*1.24),pal.ceiling.map(v=>v*.92)];
  // Quantized shade palettes reduce string creation on low-end devices.
  const shades=bases.map(base=>Array.from({length:21},(_,i)=>lightColor(base,i/20,profile,flicker)));
 for(let y=Math.ceil(mid)+5;y<h;y+=5){
  const rowDistance=h*.5/(y-mid);if(rowDistance>=profile.radius)continue;
  for(let x=0;x<w;x+=8){
   const cx=2*(x+4)/w-1,range=rowDistance*Math.hypot(1,cx*FOV_PLANE),light=lightStrength(range,profile);
   if(light<=0)continue;
   const fx=player.x+rowDistance*(cos-sin*FOV_PLANE*cx),fy=player.y+rowDistance*(sin+cos*FOV_PLANE*cx);
   const u=fx-Math.floor(fx),v=fy-Math.floor(fy),odd=(Math.floor(fx)+Math.floor(fy))%2!==0,q=Math.round(light*20);
   rect(g,x,y,8,5,shades[(u<.035||v<.035)?2:odd?1:0][q]);
   rect(g,x,h-y-5,8,5,shades[odd?3:4][q]);
  }
 }
 for(let x=0;x<w;x+=STEP){
  const cx=2*(x+STEP/2)/w-1,rx=cos-sin*FOV_PLANE*cx,ry=sin+cos*FOV_PLANE*cx;
  const hit=castRay(map,player.x,player.y,rx,ry),d=hit.distance,range=d*Math.hypot(rx,ry);
  depth.push(d);
  const strength=lightStrength(range,profile);
  if(strength<=0)continue;
  const height=h/d,top=mid-height/2,low=Math.max(0,top),high=Math.min(h,top+height);
  const variation=.9+((hit.x*17+hit.y*37+1000)%5)*.035;
  const light=(hit.side?.76:1)*variation;
  for(let j=0;j<6;j++){
   const a=top+height*j/6,b=top+height*(j+1)/6;if(b<0||a>=h)continue;
   const seam=((hit.u+(j%2)*.5)*2)%1,brick=seam<.075;
   const tone=brick?.58:((Math.floor((hit.u+(j%2)*.5)*2)+j)%3===0?1.12:.99);
   const y=Math.max(low,a),end=Math.min(high,b);
   rect(g,x,y,STEP,end-y+.6,lightColor(pal.wall.map(v=>v*light*tone),strength,profile,flicker));
   const mortar=Math.max(1,Math.min(4,height*.012));
   if(a>=0&&a<h)rect(g,x,a,STEP,mortar,lightColor(pal.wall.map(v=>v*light*.43),strength,profile,flicker));
   if(a+mortar<h&&a>=0)rect(g,x,a+mortar,STEP,1,lightColor(pal.wall.map(v=>v*light*1.28),strength,profile,flicker));
  }
 }
 for(const entity of entities.slice().sort((a,b)=>distance(b,player)-distance(a,player)))drawSprite(g,entity,player,depth,w,h,profile,flicker);
}
function miniMap(g,game){
 const tile=7,map=game.map,x=W-map[0].length*tile-12,y=24;
 rect(g,x-6,y-18,map[0].length*tile+12,map.length*tile+24,'#10121bea');
 label(g,'MAP',x,y-5,'#c3bec0',11);
 for(let yy=0;yy<map.length;yy++)for(let xx=0;xx<map[yy].length;xx++){
  const k=cellKey(xx,yy);if(!game.explored.has(k))continue;
  const live=game.visible.has(k);
  rect(g,x+xx*tile,y+yy*tile,tile-1,tile-1,map[yy][xx]?(live?'#8c7862':'#51493f'):(live?'#514439':'#302e32'));
 }
 for(const i of game.items)if((i.type==='sigil'||i.type==='relic')&&game.seenMarkers.has(i.type))rect(g,x+i.x*tile-2,y+i.y*tile-2,4,4,'#fbc368');
 if(game.seenMarkers.has('exit'))rect(g,x+game.exit.x*tile-2,y+game.exit.y*tile-2,4,4,game.unlocked()?'#9cffa8':'#b87f5a');
 rect(g,x+game.p.x*tile-2,y+game.p.y*tile-2,4,4,'#fcf4ce');
 rect(g,x+game.p.x*tile+Math.cos(game.p.angle)*4-1,y+game.p.y*tile+Math.sin(game.p.angle)*4-1,3,3,'#d2ff55');
}
function carriedLight(g,profile,t,viewH=VH){
 const x=93+Math.sin(t*2.3)*2,y=viewH-36+Math.sin(t*3.1)*2;
 if(profile===lightProfiles.orb){
  g.save();const glow=g.createRadialGradient(x,y-33,2,x,y-33,47);glow.addColorStop(0,'#a9d8ff99');glow.addColorStop(1,'#76abff00');
  g.fillStyle=glow;g.fillRect(x-48,y-81,96,96);
  rect(g,x-11,y-44,22,22,'#79a6cc');rect(g,x-7,y-48,14,30,'#9ed3f4');rect(g,x-4,y-41,8,10,'#f5ffff');g.restore();return;
 }
 const flameY=y-45,glow=g.createRadialGradient(x,flameY,1,x,flameY,55);
 glow.addColorStop(0,'#ffc76674');glow.addColorStop(.35,'#ff98432c');glow.addColorStop(1,'#ff721800');
 g.fillStyle=glow;g.fillRect(x-56,flameY-56,112,112);
 // Pixel-art torch handle, hand, wrappings, and animated layered flame.
 rect(g,x-9,y-18,18,72,'#3d2827');rect(g,x-5,y-20,11,69,'#77503b');
 for(let i=0;i<3;i++)rect(g,x-10,y-16+i*6,20,4,'#aa7851');
 rect(g,x-15,y+15,30,19,'#98684e');rect(g,x-11,y+12,22,9,'#c4986d');
 const sway=Math.round(Math.sin(t*13)*3);
 rect(g,x-12,y-35,25,17,'#ad4928');rect(g,x-9+sway,y-52,20,26,'#ec7b2e');
 rect(g,x-6+sway,y-61-Math.round(Math.sin(t*17)*3),12,31,'#ffbe50');
 rect(g,x-4,y-43,9,21,'#fff1a8');rect(g,x-2,y-34,5,13,'#fff8dd');
}
function sword(g,swing,t,viewH=VH){
 g.save();g.translate(474+(swing>0?Math.sin(swing*9)*-68:Math.sin(t*2)*3),viewH+25);
 g.rotate(swing>0?-.38-Math.sin(swing*9)*.7:-.32);
 rect(g,-11,-94,22,94,'#5b5865');rect(g,-7,-108,14,102,'#a9c0c6');rect(g,-4,-119,5,114,'#edf4e6');
 rect(g,-24,-20,48,10,'#a8763f');rect(g,-19,-23,38,5,'#e3bb79');rect(g,-8,-10,16,26,'#48333f');rect(g,-14,12,28,23,'#9e7459');
 g.restore();
}
const die=(sides,rng)=>1+Math.floor(rng()*sides);
export function attackRoll(rng,bonus,armor,sides,damageBonus=0){
 const roll=die(20,rng),hit=roll===20||(roll!==1&&roll+bonus>=armor);
 const damageDice=hit?[die(sides,rng),...(roll===20?[die(sides,rng)]:[])]:[];
 return {roll,hit,critical:roll===20,damage:hit?damageDice.reduce((a,b)=>a+b,0)+damageBonus:0,bonus,armor,sides,damageDice,damageBonus};
}
// The die faces and damage lines report the actual combat RNG results.
// Player and foe rolls have separate slots so a counterattack cannot erase yours.
function diceFace(g,x,y,n,color,age){
 const r=19,bump=age<.28?Math.sin(age/.28*Math.PI)*2:0,cy=y-bump;
 const vertices=[[0,-r],[r*.87,-r*.5],[r*.87,r*.5],[0,r],[-r*.87,r*.5],[-r*.87,-r*.5]];
 g.beginPath();vertices.forEach(([dx,dy],i)=>i===0?g.moveTo(x+dx,cy+dy):g.lineTo(x+dx,cy+dy));g.closePath();g.fillStyle='#252331';g.fill();g.strokeStyle=color;g.lineWidth=1.5;g.stroke();
 g.beginPath();g.moveTo(x,cy-r);g.lineTo(x+r*.62,cy+r*.34);g.lineTo(x-r*.62,cy+r*.34);g.closePath();g.strokeStyle=color+'77';g.lineWidth=1;g.stroke();
 label(g,String(n??'–'),x-(n>=10?10:5),cy+6,color,18);
}
function rollPanel(g,entry,y,t,side){
 const x=404,roll=entry?.roll,color=side==='YOU'?'#f3d095':'#e8a2aa';
 rect(g,x,y,230,40,'#1c202d');diceFace(g,x+23,y+20,roll?.roll,color,entry?t-entry.at:1);
 if(!roll){label(g,side+' · D20',x+47,y+15,color,12);label(g,'No attack rolled',x+47,y+30,'#7d8494',11);return}
 const sign=n=>n>=0?'+'+n:String(n);
 const result=roll.critical?'CRIT':roll.hit?'HIT':'MISS';
 label(g,side+' '+roll.roll+sign(roll.bonus)+' vs '+roll.armor+'  '+result,x+47,y+15,roll.hit?(roll.critical?'#ffe7a8':color):'#afb3c2',12);
 const damage=roll.damageDice.length?roll.damageDice.join('+')+sign(roll.damageBonus)+' = '+roll.damage:'No damage';
 label(g,roll.hit?'d'+roll.sides+': '+damage:damage,x+47,y+30,'#c2c6d2',11);
}
function hudLine(s,max){return s.length>max?s.slice(0,max-1)+'…':s}

export class DungeonDepths {
 constructor(api,rng=Math.random,light='torch'){
  this.api=api;this.keys=api.keys;this.rng=rng;this.light=lightProfiles[light]||lightProfiles.torch;this.chapter=chapters[0];this.floorIndex=0;this.score=0;
  this.level=1;this.xp=0;this.gold=0;this.maxHp=48;this.hp=48;this.t=0;this.swing=0;this.cool=0;this.hitFlash=0;this.over=false;
  this.enterFloor(0);this.message=this.light===lightProfiles.orb?'Find the bronze sigil. Explore by orb light.':'Find the bronze sigil. Explore by torchlight.';
 }
 enterFloor(index){
  this.floorIndex=index;const f=this.chapter.floors[index];this.floor=f;this.map=f.map;this.p={...f.spawn};
  this.enemies=f.enemies.map(e=>({...e,...enemyStats[e.type],maxHp:enemyStats[e.type].hp,cool:1.3,pathTime:0,target:null,awake:false}));
  this.items=f.items.map(i=>({...i,sprite:i.type}));this.exit={...f.exit};
  this.sigil=false;this.relic=false;this.wardenDefeated=false;
  this.lastExplored=null;this.explored=new Set();this.visible=new Set();this.seenMarkers=new Set();this.playerRoll=null;this.enemyRoll=null;
  this.torches=[];for(let y=1;y<this.map.length-1;y++)for(let x=1;x<this.map[0].length-1;x++)if(!this.map[y][x]&&this.map[y-1][x]===1&&(x*7+y*11)%5===0)this.torches.push({x:x+.5,y:y+.16,sprite:'torch'});
  this.message=f.goal;this.cool=.35;this.explore();
 }
 explore(){
  // Ignore the almost-black fringe of the light. The map never reveals cells
  // behind walls, behind the camera, or outside the illuminated view.
  const p=this.p,prior=this.lastExplored;if(prior&&prior.x===p.x&&prior.y===p.y&&prior.angle===p.angle)return;
  this.lastExplored={x:p.x,y:p.y,angle:p.angle};
  const radius=this.light.inner+(this.light.radius-this.light.inner)*.82;
  this.visible=visibleCells(this.map,this.p,radius);
  for(const cell of this.visible)this.explored.add(cell);
  for(const item of this.items)if((item.type==='sigil'||item.type==='relic')&&inSight(this.map,this.p,item,radius))this.seenMarkers.add(item.type);
  if(inSight(this.map,this.p,this.exit,radius))this.seenMarkers.add('exit');
 }
 down(...codes){return codes.some(c=>this.keys.has(c))}
 look(delta){if(!this.over&&Number.isFinite(delta))this.p.angle=signedAngle(this.p.angle+clamp(delta,-.6,.6))}
 unlocked(){return this.floorIndex===0?this.sigil:this.relic&&this.wardenDefeated}
 awardXP(n){
  this.xp+=n;
  while(this.xp>=this.level*55&&this.level<6){this.level++;this.maxHp+=8;this.hp=Math.min(this.maxHp,this.hp+12);this.message+=' · Level '+this.level+'!';this.api.fx('pop')}
 }
 strike(){
  this.cool=.62;this.swing=.27;this.api.fx('shoot');
  const target=this.enemies.filter(e=>e.hp>0&&distance(e,this.p)<1.62&&Math.abs(signedAngle(Math.atan2(e.y-this.p.y,e.x-this.p.x)-this.p.angle))<.47&&lineOfSight(this.map,this.p,e)).sort((a,b)=>distance(a,this.p)-distance(b,this.p))[0];
  if(!target){this.message='Swing · No enemy in reach';return}
  const roll=attackRoll(this.rng,2+this.level,target.ac,8,2+this.level);this.playerRoll={roll,at:this.t};
  if(!roll.hit){this.message='d20 '+roll.roll+' · Missed '+target.name;return}
  target.hp-=roll.damage;this.message='d20 '+roll.roll+(roll.critical?' CRITICAL':' HIT')+' · '+roll.damage+' damage';
  if(target.hp<=0){this.score+=target.score;this.gold+=target.type==='warden'?40:8;this.message=target.name+' defeated · +'+target.xp+' XP';if(target.type==='warden')this.wardenDefeated=true;this.awardXP(target.xp);this.api.fx('pop')}
 }
 finish(won){
  if(this.over)return;this.over=true;this.hp=Math.max(0,this.hp);
  if(won){this.score+=1500;this.api.finish(this.score,{won:true,title:'Chapter I complete',description:this.chapter.ending+' Score: '+this.score+' · Level '+this.level+' · Gold '+this.gold})}
  else this.api.finish(this.score,{title:'The depths claimed you',description:'Your expedition ended in '+this.floor.name+'. Level '+this.level+' · Gold '+this.gold+' · Score '+this.score});
 }
 update(dt){
  if(this.over)return;dt=clamp(dt,0,.05);this.t+=dt;this.cool-=dt;this.swing=Math.max(0,this.swing-dt);this.hitFlash=Math.max(0,this.hitFlash-dt);
  const turn=+this.down('ArrowRight')-+this.down('ArrowLeft');this.look(turn*2.2*dt);
  const forward=+this.down('ArrowUp','KeyW')-+this.down('ArrowDown','KeyS'),strafe=+this.down('KeyD')-+this.down('KeyA'),l=Math.hypot(forward,strafe)||1;
  const cos=Math.cos(this.p.angle),sin=Math.sin(this.p.angle),speed=2.45*dt/l;
  moveBody(this.map,this.p,(cos*forward-sin*strafe)*speed,(sin*forward+cos*strafe)*speed);
  this.explore();
  if(this.down('Space','KeyZ')&&this.cool<=0)this.strike();
  this.enemies=this.enemies.filter(e=>e.hp>0);
  for(const e of this.enemies){
   const d=distance(e,this.p),visible=lineOfSight(this.map,e,this.p);
   if(d<this.light.radius&&visible)e.awake=true;if(!e.awake)continue;
   e.cool-=dt;e.pathTime-=dt;
   if(d>1.02){
    if(visible)e.target=this.p;else if(e.pathTime<=0){e.target=nextStep(this.map,e,this.p);e.pathTime=.35}
    if(e.target){const dx=e.target.x-e.x,dy=e.target.y-e.y,len=Math.hypot(dx,dy)||1;
     let vx=dx/len*e.speed*dt,vy=dy/len*e.speed*dt;
     for(const other of this.enemies)if(other!==e&&distance(other,e)<.55){vx+=(e.x-other.x)*dt;vy+=(e.y-other.y)*dt}
     moveBody(this.map,e,vx,vy,.19)
    }
   }else if(e.cool<=0&&visible){
    e.cool=e.type==='warden'?1.6:1.75;
    const roll=attackRoll(this.rng,e.attack,12+this.level,e.damage,1);this.enemyRoll={roll,at:this.t};
    if(roll.hit){this.hp-=roll.damage;this.hitFlash=.23;this.message=e.name+' hits · −'+roll.damage+' HP';this.api.fx('hit');if(this.hp<=0){this.finish(false);return}}
    else this.message=e.name+' misses (d20 '+roll.roll+')';
   }
  }
  for(const i of this.items){
   if(distance(i,this.p)>.48)continue;
   if(i.type==='potion'){if(this.hp===this.maxHp)continue;const heal=Math.min(20,this.maxHp-this.hp);this.hp+=heal;this.message='Healing draught · +'+heal+' HP'}
   if(i.type==='coins'){this.gold+=15;this.score+=50;this.message='Found 15 gold'}
   if(i.type==='sigil'){this.sigil=true;this.score+=250;this.message='Bronze sigil found · gate unlocked'}
   if(i.type==='relic'){this.relic=true;this.score+=400;this.message='Ember Seal recovered'}
   i.taken=true;this.api.fx('pop');
  }
  this.items=this.items.filter(i=>!i.taken);
  if(distance(this.exit,this.p)<.55){
   if(this.unlocked()){
    if(this.floorIndex===this.chapter.floors.length-1){this.finish(true);return}
    this.score+=450;this.hp=Math.min(this.maxHp,this.hp+8);this.enterFloor(this.floorIndex+1);
    this.api.chapter?.(this.chapter.title,this.floor.name,this.floor.story+' You recover up to 8 HP at the stairwell.');
   }else this.message=this.floorIndex===0?'The gate needs the bronze sigil.':'Escape requires the Ember Seal and the Warden defeated.';
  }
  this.api.hud('HP '+this.hp+'/'+this.maxHp,'LV '+this.level+' · GOLD '+this.gold,'SCORE '+this.score);
 }
 draw(g){
  const entities=[...this.torches,...this.items,...this.enemies,{...this.exit,sprite:this.unlocked()?'openGate':'gate'}];
  renderWorld(g,this.map,this.p,entities,this.floor.theme,W,VH,this.light,this.t);
  carriedLight(g,this.light,this.t);sword(g,this.swing,this.t);
  rect(g,W/2-8,VH/2,16,1,'#f6dfb9');rect(g,W/2,VH/2-8,1,16,'#f6dfb9');miniMap(g,this);
  rect(g,0,0,280,45,'#11131bd9');label(g,'CHAPTER I  /  '+(this.floorIndex+1)+' OF '+this.chapter.floors.length,12,17,'#e6b86e',13);label(g,this.floor.name,12,36,'#f3ebdb',16);
  rect(g,0,VH,W,H-VH,'#141722');rect(g,0,VH,W,2,'#c49b65');label(g,hudLine(this.message,44),12,VH+20,'#f7e1b6',14);
  label(g,'HP '+this.hp+'/'+this.maxHp,12,VH+43,'#b8ddb1',14);rect(g,105,VH+32,85,10,'#383b45');rect(g,105,VH+32,85*clamp(this.hp/this.maxHp,0,1),10,'#9dbd78');
  label(g,'LV '+this.level+'  XP '+this.xp+'  GOLD '+this.gold,12,VH+61,'#e7c990',13);
  const goal=this.unlocked()?(this.seenMarkers.has('exit')?'EXIT OPEN · GREEN MARKER':'EXIT OPEN · EXPLORE TO FIND IT'):this.floor.goal.toUpperCase();
  label(g,hudLine(goal,50),12,H-7,'#b5bac9',12);
  rect(g,398,VH+2,1,H-VH-2,'#54483e');rollPanel(g,this.playerRoll,VH+2,this.t,'YOU');rollPanel(g,this.enemyRoll,VH+42,this.t,'FOE');
  if(this.hitFlash>0)rect(g,0,0,W,VH,'rgba(184,37,57,'+this.hitFlash*.8+')');
 }
}
export function drawDepthsArt(g,w,h){
 const f=chapters[0].floors[1],p={x:8.5,y:8.5,angle:0};
 g.save();g.scale(w/W,h/H);
 renderWorld(g,f.map,p,[{x:10.7,y:8.5,sprite:'warden',type:'warden',hp:35,maxHp:35},{x:11.8,y:7.1,sprite:'relic'},{x:9.5,y:7.1,sprite:'torch'},{x:9.5,y:9.3,sprite:'torch'},{x:12.5,y:11.5,sprite:'gate'}],'ember',W,H,lightProfiles.torch,0);
 carriedLight(g,lightProfiles.torch,0,H);sword(g,0,0,H);rect(g,0,0,W,28,'#11131bd9');label(g,'CHAPTER I  ·  THE EMBER SEAL',12,20,'#f5d3a1',16);g.restore();
}
