import {hostile,advancePatrol,turnToward,toward,movementSpeed,noticeTarget} from './engine/ai.js';
import {die,attackRoll,damage,heal as restoreHealth} from './engine/combat.js';
export {attackRoll} from './engine/combat.js';
import {Engine3D} from './engine/session.js';
import {distance,signedAngle,approach} from './engine/grid.js';
import {monsterFrame} from './assets/3d/monster-sprites.js';
import {chapters,enemyStats} from './dungeon-chapters.js';
import {FOV_PLANE,clamp,castRay,moveBody,lineOfSight,nextStep,cameraPoint,visibleCells,inSight,cellKey,doorHits,doorSegments,groundHeight,tileHeight,walkableTile,terrainCost,movementCost,surfaceHeight,coverBonus,pathBlockedByCover} from './raycast.js';
import {lightProfiles,lightStrength,lightColor,lightFlicker,VOID} from './dungeon-lighting.js';
import {getClass,deriveCharacter,describeCharacter} from './dungeon-characters.js';
import {Inventory,itemInfo,withEquipment} from './dungeon-inventory.js';
import {stealthRules,enemyCanSee,updateAwareness} from './dungeon-stealth.js';
export {stealthRules,enemyCanSee} from './dungeon-stealth.js';
// ===== VIEWPORT AND RENDERING CONSTANTS =====
const W=640,H=384,VH=300,STEP=4;
export const combatTiming=Object.freeze({initiative:1.65,initiativeResult:1.10,attack:1.40,result:1.05,guard:.70,retreat:1.0});
const palettes={
 slate:{wall:[94,101,113],ceiling:[26,32,42],floor:[48,49,55],light:'#efb86a'},
 ember:{wall:[117,78,72],ceiling:[36,25,39],floor:[55,38,44],light:'#ffac68'}
};
const sprites={
 chest:{w:.66,h:.44,pattern:['............','..bbbbbbbb..','.bTTTTTTTTb.','bTTTTTTTTTTb','bbbbbbbbbbbb','bTTTTyyTTTTb','bTttTyyTttTb','bTTTTTTTTTTb','bbbbbbbbbbbb'],colors:{b:'#50382c',T:'#b97840',t:'#825334',y:'#f8d184'}},
 openChest:{w:.66,h:.52,pattern:['..bbbbbbbb..','.bTTTTTTTTb.','bTTTTTTTTTTb','bbbbbbbbbbbb','b..........b','b..yyyyyy..b','bTTTTTTTTTTb','bTttTyyTttTb','bbbbbbbbbbbb'],colors:{b:'#50382c',T:'#9b633a',t:'#71492e',y:'#e9c36f'}},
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
// Project a world-space entity into the first-person view and hide it behind nearer walls.
function drawSprite(g,s,player,depth,w,h,profile,flicker,t,masks=[],map){
 const spec=sprites[s.sprite];if(!spec)return;
 const p=cameraPoint(player,s.x,s.y,w,h),strength=lightStrength(distance(s,player),profile);if(!p||strength<=.015)return;
 const back=s.hp!=null&&Number.isFinite(s.angle)&&Math.cos(Math.atan2(player.y-s.y,player.x-s.x)-s.angle)<-.2;
 const rows=spec.pattern.length,cols=Math.max(...spec.pattern.map(r=>r.length));
 const pulse=s.hp!=null?(s.windup>0?1+.08*Math.sin(t*17):s.lunge>0?1+.17*s.lunge/.22:1):1;
 const sh=Math.min(h*3,p.scale*spec.h*pulse),sw=Math.min(w*3,p.scale*spec.w*pulse);
 const bob=s.hp!=null?Math.sin((s.walkPhase||0)*7)*Math.min(7,p.scale*.025)*(s.moving?1:.16):0;
 const recoil=s.hurt>0?Math.sin(s.hurt*28)*Math.min(8,p.scale*.035):0;
 const bottom=h*.5+p.scale*((player.eyeHeight??.5)-groundHeight(map,s.x,s.y))+bob,top=bottom-sh,left=p.x-sw*.5+recoil;
 const shade=clamp(strength*flicker,0,1);
 // Draw the 3D-model-derived billboard in the existing depth/mask strips.
 // This preserves walls, doors, pillars, cover, fog and target hitboxes.
 const relativeAngle=Number.isFinite(s.angle)?signedAngle(Math.atan2(player.y-s.y,player.x-s.x)-s.angle):0;
 const art=s.hp!=null?monsterFrame(s.sprite,relativeAngle,s.windup>0||s.lunge>0,shade,s.hurt):null;
 if(art&&g.drawImage){
  const artWidth=Math.min(sw,sh*art.width/art.height),artLeft=p.x-artWidth*.5+recoil;
  for(let x=Math.max(0,Math.floor(artLeft/STEP)*STEP);x<Math.min(w,artLeft+artWidth);x+=STEP){
   if(p.depth>depth[Math.floor(x/STEP)]+.03)continue;
   const startX=Math.max(x,artLeft),endX=Math.min(x+STEP,artLeft+artWidth,w);
   if(endX<=startX)continue;
   let spans=[[Math.max(0,top),Math.min(h,bottom)]].filter(([a,b])=>b>a);
   for(const m of masks[Math.floor(x/STEP)]||[])if(p.depth>m.d+.015)spans=spans.flatMap(([a,b])=>m.hi<=a||m.lo>=b?[[a,b]]:[[a,Math.min(b,m.lo)],[Math.max(a,m.hi),b]].filter(([l,r])=>r>l));
   for(const [a,b] of spans){
    const sx=(startX-artLeft)/artWidth*art.width,sy=(a-top)/sh*art.height,srcW=(endX-startX)/artWidth*art.width,srcH=(b-a)/sh*art.height;
    if(srcW>0&&srcH>0)g.drawImage(art,sx,sy,srcW,srcH,startX,a,endX-startX,b-a);
   }
  }
 }else for(let x=Math.max(0,Math.floor(left/STEP)*STEP);x<Math.min(w,left+sw);x+=STEP){
  if(p.depth>depth[Math.floor(x/STEP)]+.03)continue;
  const cx=clamp(Math.floor((x+STEP/2-left)/sw*cols),0,cols-1);
  for(let y=0;y<rows;y++){
   const pixel=spec.pattern[y][cx],col=back&&['w','o'].includes(pixel)?(spec.colors.S||spec.colors.A):spec.colors[pixel];if(!col)continue;
   const sy=top+y*sh/rows,ey=top+(y+1)*sh/rows;
   if(ey<0||sy>=h)continue;
   const start=Math.max(0,sy),end=Math.min(h,ey);
   let spans=[[start,end]];
   for(const m of masks[Math.floor(x/STEP)]||[])if(p.depth>m.d+.015){
    spans=spans.flatMap(([a,b])=>m.hi<=a||m.lo>=b?[[a,b]]:[[a,Math.min(b,m.lo)],[Math.max(a,m.hi),b]].filter(([l,r])=>r>l));
   }
   for(const [a,b] of spans){
    rect(g,x,a,STEP,b-a+.4,col);
    if(s.hurt>0)rect(g,x,a,STEP,b-a+.4,'rgba(255,227,170,'+Math.min(.62,s.hurt*2.2)+')');
    if(s.windup>0&&y<3)rect(g,x,a,STEP,b-a+.4,'rgba(255,130,64,.36)');
    if(shade<.99)rect(g,x,a,STEP,b-a+.4,'rgba('+VOID.join(',')+','+(1-shade)+')');
   }
  }
 }
 if(s.hp!=null&&shade>.26&&p.depth<3.4&&p.x>=0&&p.x<w&&depth[Math.floor(p.x/STEP)]>p.depth-.03&&top>9&&!(masks[Math.floor(p.x/STEP)]||[]).some(m=>m.d<p.depth&&top>=m.lo&&top-9<=m.hi)){
  const bar=Math.min(sw*.72,90);rect(g,p.x-bar*.5,top-9,bar,5,'#17141e');rect(g,p.x-bar*.5,top-9,bar*clamp(s.hp/s.maxHp,0,1),5,s.windup>0?'#ffd16d':s.type==='warden'?'#ffb563':'#ed7e84');
  if(s.windup>0||s.awake)label(g,'!',p.x-4,Math.max(15,top-14),'#f58a70',20);else if(s.suspicion>=stealthRules.suspicious)label(g,'?',p.x-5,Math.max(15,top-14),'#ffce75',18);
 }
}
// ===== FIRST-PERSON RAYCAST RENDERER =====
// Cast a ray for each screen strip, calculate wall/terrain heights, lighting and occlusion.
export function renderWorld(g,map,player,entities,theme='slate',w=W,h=VH,profile=lightProfiles.torch,t=0,doors=[]){
 const pal=palettes[theme]||palettes.slate,mid=h/2,flicker=lightFlicker(t,profile),eye=(player.eyeHeight??.5)+(player.elevation??groundHeight(map,player.x,player.y));
 player={...player,eyeHeight:eye};const elevations=[...new Set([0,...map.flat().map(tileHeight)])].sort((a,b)=>a-b);
 const cos=Math.cos(player.angle),sin=Math.sin(player.angle),depth=[],masks=[];
 rect(g,0,0,w,h,'rgb('+VOID.join(',')+')');
 // A perspective floor and ceiling illuminated by the player's light, not
 // by the screen's distance from the center. Beyond the radius is darkness.
 const bases=[pal.floor.map(v=>v*1.02),pal.floor.map(v=>v*1.35),pal.floor.map(v=>v*.56),pal.ceiling.map(v=>v*1.24),pal.ceiling.map(v=>v*.92),[83,68,56],[38,70,82],[95,91,86]];
  // Quantized shade palettes reduce string creation on low-end devices.
  const shades=bases.map(base=>Array.from({length:21},(_,i)=>lightColor(base,i/20,profile,flicker)));
 for(let y=0;y<h;y+=5){
  const offset=y+2.5-mid;if(Math.abs(offset)<2)continue;
  for(let x=0;x<w;x+=8){
   const cx=2*(x+4)/w-1,rx=cos-sin*FOV_PLANE*cx,ry=sin+cos*FOV_PLANE*cx;
   let best=Infinity,fx=0,fy=0,floor=true;
   for(const z of elevations){const d=h*(eye-z)/offset;if(d<=0||d>=best||d>=profile.radius)continue;const xx=player.x+d*rx,yy=player.y+d*ry;if(surfaceHeight(map,xx,yy)!==z||(!walkableTile(map[Math.floor(yy)]?.[Math.floor(xx)])&&map[Math.floor(yy)]?.[Math.floor(xx)]!==10))continue;best=d;fx=xx;fy=yy}
   if(offset<0){const d=h*(eye-1)/offset;if(d>0&&d<best){best=d;fx=player.x+d*rx;fy=player.y+d*ry;floor=false}}
   const range=best*Math.hypot(rx,ry),light=lightStrength(range,profile);if(light<=0)continue;
   const u=fx-Math.floor(fx),v=fy-Math.floor(fy),odd=(Math.floor(fx)+Math.floor(fy))%2!==0,q=Math.round(light*20);
   const tile=map[Math.floor(fy)]?.[Math.floor(fx)];const shade=shades[floor&&tile===8&&((Math.floor(u*8)+Math.floor(v*8))%3!==0)?5:floor&&tile===9?6:floor&&tile===10?7:floor?((u<.035||v<.035)?2:odd?1:0):(odd?3:4)][q];
   rect(g,x,y,8,5,shade);
  }
 }
 for(let x=0;x<w;x+=STEP){
  const cx=2*(x+STEP/2)/w-1,rx=cos-sin*FOV_PLANE*cx,ry=sin+cos*FOV_PLANE*cx;
  const risers=[];let prior=groundHeight(map,player.x,player.y);
  const hit=castRay(map,player.x,player.y,rx,ry,(x,y,t)=>{const tile=map[y]?.[x];if(tile===10){risers.push({kind:'riser',distance:Math.max(.035,t),bottom:0,top:.42});return}if(!walkableTile(tile)&&tile!==2)return;const z=tileHeight(tile);if(z!==prior){risers.push({kind:'riser',distance:Math.max(.035,t),bottom:Math.min(z,prior),top:Math.max(z,prior)});prior=z}},doors,true),d=hit.distance,range=d*Math.hypot(rx,ry);
  depth.push(d);
  const strength=lightStrength(range,profile);
  if(strength>0){
  const height=h/d,top=mid-height*(1-eye),low=Math.max(0,top),high=Math.min(h,top+height);
  const material=map[hit.y]?.[hit.x],wallBase=material===4?[116,76,43]:material===3?[123,122,127]:pal.wall;
  const variation=.9+((hit.x*17+hit.y*37+1000)%5)*.035;
  const light=(hit.side?.76:1)*variation;
  for(let j=0;j<5;j++){
   const a=top+height*j/5,b=top+height*(j+1)/5;if(b<0||a>=h)continue;
   const seam=((hit.u+(j%2)*.5)*2)%1,brick=seam<.075;
   const grain=((Math.floor(hit.u*113)*13+j*17+hit.x*11+hit.y*19)%11+11)%11;
   const chip=grain===0||((hit.x+hit.y+j)%5===0&&seam>.7&&seam<.76);
   const tone=brick?.50:chip?.76:((Math.floor((hit.u+(j%2)*.5)*2)+j)%3===0?1.13:.98)+(grain-5)*.018;
   const y=Math.max(low,a),end=Math.min(high,b);
   rect(g,x,y,STEP,end-y+.6,lightColor(wallBase.map(v=>v*light*tone),strength,profile,flicker));
   const mortar=Math.max(1,Math.min(4,height*.012));
   if(a>=0&&a<h)rect(g,x,a,STEP,mortar,lightColor(wallBase.map(v=>v*light*.43),strength,profile,flicker));
   if(a+mortar<h&&a>=0)rect(g,x,a+mortar,STEP,Math.max(1,Math.min(2,height*.009)),lightColor(wallBase.map(v=>v*light*1.28),strength,profile,flicker));
   const fleck=a+(b-a)*(.25+(grain%5)*.11);if(!brick&&grain%3===0&&fleck>=0&&fleck<h)rect(g,x,fleck,STEP,1,lightColor(wallBase.map(v=>v*light*(grain%2?.8:1.13)),strength,profile,flicker));
  }
  if(material===4){for(const f of [.12,.44,.56,.88]){const sy=top+height*f;if(sy>=0&&sy<h)rect(g,x,sy,STEP,Math.max(2,height*.025),lightColor([57,39,27],strength,profile,flicker))}if(hit.u<.09||hit.u>.91)rect(g,x,low,STEP,high-low,lightColor([65,44,29],strength,profile,flicker));}
  if(material===3){for(const f of [.10,.20,.80,.90]){const sy=top+height*f;if(sy>=0&&sy<h)rect(g,x,sy,STEP,Math.max(2,height*.025),lightColor([160,155,149],strength,profile,flicker));}}
  }
  // Paint the distant room first, then individual hinged surfaces in depth
  // order. Lintels occlude only the upper part of each ray, never the opening.
  const surfaces=[...doorHits(doors,player.x,player.y,rx,ry),...risers].filter(v=>v.distance<d).sort((a,b)=>b.distance-a.distance),column=[];
  for(const hit of surfaces){
   if(hit.kind==='riser'){const scale=h/hit.distance,lo=Math.max(0,mid+(eye-hit.top)*scale),hi=Math.min(h,mid+(eye-hit.bottom)*scale);if(hi>lo){column.push({d:hit.distance,lo,hi});const amt=lightStrength(hit.distance*Math.hypot(rx,ry),profile);rect(g,x,lo,STEP,hi-lo+.5,lightColor(pal.wall.map(v=>v*.72),amt,profile,flicker));rect(g,x,lo,STEP,Math.min(2,hi-lo),lightColor(pal.wall.map(v=>v*1.25),amt,profile,flicker));}continue;}
   const dh=h/hit.distance,top=mid-dh*(1-eye),lintel=top+dh*.22,bot=top+dh,lo=hit.kind==='panel'?lintel:top,hi=hit.kind==='lintel'?lintel:bot;
   const start=Math.max(0,lo),end=Math.min(h,hi);if(end<=start)continue;
   column.push({d:hit.distance,lo:start,hi:end});
   const amt=lightStrength(hit.distance*Math.hypot(rx,ry),profile),sideLight=hit.side?.83:1;
   if(hit.kind==='panel'){
    for(let j=0;j<12;j++){
     const a=lo+(hi-lo)*j/12,b=lo+(hi-lo)*(j+1)/12;if(b<=0||a>=h)continue;
     const grain=((Math.floor(hit.u*71)+j*3)%7)*.035,seam=(hit.u*5)%1<.07,band=j===3||j===9;
     const base=band?[82,81,77]:seam?[45,30,25]:[101+grain*75,66+grain*45,39+grain*30];
     rect(g,x,Math.max(0,a),STEP,Math.min(h,b)-Math.max(0,a)+.6,lightColor(base.map(v=>v*sideLight),amt,profile,flicker));
    }
    if(hit.u>.75&&hit.u<.85){const cy=lo+(hi-lo)*.60;if(cy>0&&cy<h)rect(g,x,cy,STEP,Math.max(2,dh*.022),lightColor([211,166,90],amt,profile,flicker))}
   }else{
    rect(g,x,start,STEP,end-start,lightColor(pal.wall.map(v=>v*sideLight*.95),amt,profile,flicker));
    for(let j=1;j<6;j++){const y=top+dh*j/6;if(y>start&&y<end)rect(g,x,y,STEP,Math.max(1,dh*.009),lightColor([40,39,38],amt,profile,flicker))}
    if(hit.kind==='lintel'&&hi>0&&hi<h)rect(g,x,hi-2,STEP,Math.min(4,dh*.025),lightColor(pal.wall.map(v=>v*1.28),amt,profile,flicker));
   }
  }
  masks.push(column);

 }
 for(const entity of entities.slice().sort((a,b)=>distance(b,player)-distance(a,player)))drawSprite(g,entity,player,depth,w,h,profile,flicker,t,masks,map);
}
// ===== EXPLORATION MAP =====
// Draw explored cells and visible objects; unexplored rooms stay hidden.
function miniMap(g,game){
 const tile=7,map=game.map,x=W-map[0].length*tile-12,y=24;
 rect(g,x-6,y-18,map[0].length*tile+12,map.length*tile+24,'#10121bea');
 label(g,'MAP',x,y-5,'#c3bec0',11);
 for(let yy=0;yy<map.length;yy++)for(let xx=0;xx<map[yy].length;xx++){
  const k=cellKey(xx,yy);if(!game.explored.has(k))continue;
  const live=game.visible.has(k);
  rect(g,x+xx*tile,y+yy*tile,tile-1,tile-1,map[yy][xx]===2?'#a97844':map[yy][xx]===3?'#777b87':map[yy][xx]===4?'#9a6a37':map[yy][xx]===8?'#826c5c':map[yy][xx]===9?'#406979':map[yy][xx]===10?'#ac9c88':tileHeight(map[yy][xx])?(live?'#b6a27b':'#6e604d'):map[yy][xx]?(live?'#8c7862':'#51493f'):(live?'#514439':'#302e32'));
 }
 for(const door of game.doors)if(game.visible.has(cellKey(door.x,door.y))){
  const seg=doorSegments(door).find(s=>s.kind==='panel');g.strokeStyle='#d9a561';g.lineWidth=1.5;g.beginPath();g.moveTo(x+seg.a.x*tile,y+seg.a.y*tile);g.lineTo(x+seg.b.x*tile,y+seg.b.y*tile);g.stroke();
 }
 for(const i of game.items)if((i.type==='sigil'||i.type==='relic')&&game.seenMarkers.has(i.type))rect(g,x+i.x*tile-2,y+i.y*tile-2,4,4,'#fbc368');
 if(game.seenMarkers.has('exit'))rect(g,x+game.exit.x*tile-2,y+game.exit.y*tile-2,4,4,game.unlocked()?'#9cffa8':'#b87f5a');
 rect(g,x+game.p.x*tile-2,y+game.p.y*tile-2,4,4,'#fcf4ce');
 rect(g,x+game.p.x*tile+Math.cos(game.p.angle)*4-1,y+game.p.y*tile+Math.sin(game.p.angle)*4-1,3,3,'#d2ff55');
}
// Draw the held torch or magic orb in the foreground.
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
function sword(g,swing,t,viewH=VH,guard=false){
 g.save();g.translate(guard?367:474+(swing>0?Math.sin(swing*9)*-85:Math.sin(t*2)*3),viewH+(guard?2:25));
 g.rotate(guard?-.95:swing>0?-.38-Math.sin(swing*9)*.85:-.32);
 rect(g,-11,-94,22,94,'#5b5865');rect(g,-7,-108,14,102,'#a9c0c6');rect(g,-4,-119,5,114,'#edf4e6');
 rect(g,-24,-20,48,10,'#a8763f');rect(g,-19,-23,38,5,'#e3bb79');rect(g,-8,-10,16,26,'#48333f');rect(g,-14,12,28,23,'#9e7459');
 g.restore();
}
// Original pixel weapons give each class a recognizable first-person silhouette.
// Render the current character class weapon and its attack animation.
function heldWeapon(g,template,swing,t,guard){
 if(template.id==='warrior'){sword(g,swing,t,VH,guard);return}
 const motion=swing>0?Math.sin(swing*9)*55:Math.sin(t*2)*2;
 g.save();g.translate(guard?373:478-motion,VH+20);g.rotate(guard?-.85:-.24-motion*.008);
 const id=template.id;
 if(id==='rogue'){
  rect(g,-6,-74,12,59,'#5c6775');rect(g,-3,-85,6,67,'#d6edf1');rect(g,-13,-19,26,7,'#bb8757');rect(g,-5,-12,10,23,'#593e39')
 }else if(id==='ranger'){
  g.strokeStyle='#80512f';g.lineWidth=10;g.beginPath();g.moveTo(-8,-127);g.quadraticCurveTo(54,-64,-8,0);g.stroke();
  g.strokeStyle='#e6d1a6';g.lineWidth=2;g.beginPath();g.moveTo(-8,-127);g.lineTo(-18,-65);g.lineTo(-8,0);g.stroke();
  rect(g,-19,-67,56,4,'#b8844c');rect(g,32,-70,10,10,'#bfc8c4');
 }else if(id==='mage'){
  rect(g,-7,-125,14,141,'#633d32');rect(g,-4,-128,5,144,'#b78a60');rect(g,-14,-133,28,8,'#d0b071');
  rect(g,-13,-157,26,28,'#80b4dd');rect(g,-8,-161,16,34,'#c5e9f8');rect(g,-3,-151,7,11,'#f3fcff')
 }else if(id==='cleric'){
  rect(g,-7,-108,14,124,'#6b5540');rect(g,-3,-104,6,113,'#bd9363');rect(g,-21,-119,42,33,'#869399');rect(g,-16,-125,32,8,'#c3c9b9');rect(g,-3,-116,6,24,'#f3dca1');rect(g,-12,-107,24,6,'#f3dca1')
 }else{
  rect(g,-5,-91,10,103,'#865f42');rect(g,-12,-104,24,16,'#7465a0');rect(g,-7,-110,14,24,'#c9ace8');rect(g,-3,-104,6,11,'#f7d6ff')
 }
 rect(g,-14,1,28,23,'#9e7459');g.restore();
}
function attackMotion(g,template,swing){
 if(swing<=.04)return;if(template.reach<=1.6){drawSlash(g,swing,false);return}
 const alpha=clamp(swing/.3,0,1),color=template.id==='mage'?'#aadaff':template.id==='bard'?'#d3b3fb':'#f3d59a';
 g.save();g.globalAlpha=alpha;g.strokeStyle=color;g.lineWidth=template.id==='ranger'?2:6;g.beginPath();g.moveTo(470,VH-64);g.lineTo(W/2,VH/2);g.stroke();rect(g,W/2-5,VH/2-5,10,10,color);g.restore();
}
// The die faces and damage lines report the actual combat RNG results.
// Player and foe rolls have separate slots so a counterattack cannot erase yours.
function diceFace(g,x,y,n,color,age,scale=1){
 const r=19*scale,bump=age<.28?Math.sin(age/.28*Math.PI)*2:0,cy=y-bump;
 const vertices=[[0,-r],[r*.87,-r*.5],[r*.87,r*.5],[0,r],[-r*.87,r*.5],[-r*.87,-r*.5]];
 g.beginPath();vertices.forEach(([dx,dy],i)=>i===0?g.moveTo(x+dx,cy+dy):g.lineTo(x+dx,cy+dy));g.closePath();g.fillStyle='#252331';g.fill();g.strokeStyle=color;g.lineWidth=1.5;g.stroke();
 g.beginPath();g.moveTo(x,cy-r);g.lineTo(x+r*.62,cy+r*.34);g.lineTo(x-r*.62,cy+r*.34);g.closePath();g.strokeStyle=color+'77';g.lineWidth=1;g.stroke();
 label(g,String(n??'–'),x-(n>=10?10:5)*scale,cy+6*scale,color,Math.round(18*scale));
}
// Draw the rolling/settled initiative, attack and damage dice.
function rollPanel(g,entry,y,t,side,rolling=false,initiative=false,remaining=0,sneak=false,healSides=0){
 const x=404,roll=entry?.roll,color=side==='YOU'?'#f3d095':'#e8a2aa';
 rect(g,x,y,230,40,rolling?'#332a2a':'#1c202d');
 if(rolling){const face=1+Math.floor(t*(remaining<.35?8:17)+(side==='FOE'?7:0))%(healSides||20);if(sneak){diceFace(g,x+13,y+20,face,color,0,.62);diceFace(g,x+35,y+20,1+Math.floor(t*(remaining<.35?6:21)+11)%20,color,0,.62)}else diceFace(g,x+23,y+20,face,color,0);label(g,healSides?'YOU · ROLLING D'+healSides:sneak?'YOU · ROLLING 2D20':side+' · ROLLING D20',x+49,y+15,color,11);label(g,initiative?'Initiative…':healSides?'Healing roll…':sneak?'Keep highest':'Attack roll…',x+49,y+30,'#b8a992',11);return}
 if(roll?.advantage){for(let i=0;i<2;i++)diceFace(g,x+13+i*22,y+20,roll.attackDice[i],roll.attackDice[i]===roll.roll?color:'#93919e',t-entry.at,.62)}else diceFace(g,x+23,y+20,roll?.roll,color,entry?t-entry.at:1);
 if(entry?.kind==='potion'){label(g,'YOU · HEALING DRAUGHT',x+49,y+15,'#a5d9ac',11);label(g,'+'+roll.healed+' HP · no dice',x+49,y+30,'#d5d0c7',11);return}
 if(entry?.kind==='heal'){label(g,'YOU · D'+roll.sides+' HEAL',x+49,y+15,'#a5d9ac',12);label(g,roll.roll+'+'+roll.bonus+' → +'+roll.healed+' HP',x+49,y+30,'#d5d0c7',11);return}
 if(initiative&&roll){label(g,side+' · INITIATIVE',x+47,y+15,color,12);label(g,'d20 '+roll.roll+(roll.bonus>=0?'+':'')+roll.bonus+' = '+(roll.roll+roll.bonus),x+47,y+30,'#d5d0c7',12);return}
 if(!roll){label(g,side+' · D20',x+47,y+15,color,12);label(g,'No attack rolled',x+47,y+30,'#7d8494',11);return}
 const sign=n=>n>=0?'+'+n:String(n);
 const result=roll.critical?'CRIT':roll.hit?'HIT':'MISS';
 label(g,roll.advantage?'ADV '+roll.attackDice.join('/')+sign(roll.bonus)+' v'+roll.armor+' '+result:side+' '+roll.roll+sign(roll.bonus)+' vs '+roll.armor+'  '+result,x+49,y+15,roll.hit?(roll.critical?'#ffe7a8':color):'#afb3c2',roll.advantage?11:12);
 const damage=roll.damageDice.length?'d'+roll.sides+' '+roll.damageDice.join('+')+(roll.extraDice?.length?' d6 '+roll.extraDice.join('+'):'')+sign(roll.damageBonus)+' = '+roll.damage:'No damage';
 label(g,damage,x+49,y+30,'#c2c6d2',roll.advantage?10:11);
}
// Display floating damage and combat feedback.
function drawCombatEffects(g,game){
 for(const f of game.combatEffects){
  const p=cameraPoint(game.p,f.x,f.y,W,VH);if(!p||!inSight(game.map,game.p,f,game.light.radius,game.doors))continue;
  const age=game.t-f.at,alpha=clamp(1-age/1.05,0,1),y=clamp(VH*.5-p.scale*.30-age*31,34,VH-28);
  g.save();g.globalAlpha=alpha;const size=f.text.startsWith('CRIT')?21:17;label(g,f.text,clamp(p.x-25,8,W-100),y,f.color,size);
  if(age<.28&&!['MISS','GUARDED','EVADED'].includes(f.text)){for(let i=0;i<7;i++){const a=i*2.4,r=age*67;rect(g,p.x+Math.cos(a)*r,y+15+Math.sin(a)*r,3,3,f.color)}}
  g.restore();
 }
}
function drawSlash(g,swing,windup){
 if(windup)return;
 const strength=clamp(swing/.22,0,1);if(strength<.12)return;
 g.save();g.globalAlpha=strength*.65;g.strokeStyle='#ffe2ac';g.lineWidth=4;g.beginPath();g.ellipse(W/2+55,VH/2+56,160,91,-.48,3.5,5.6);g.stroke();g.restore();
}

function hudLine(s,max){return s.length>max?s.slice(0,max-1)+'…':s}

// ===== RPG GAME MODEL =====
// Single source of truth for character, map, encounters, inventory and progression.
export class DungeonDepths extends Engine3D {
 // Initialize character/class and load the first floor.
 constructor(api,rng=Math.random,options={}){
  super(api,rng);this.gameProfile=options?.data?.gameSettings;this.stamina=this.gameProfile?.stamina??0;this.realtimeCooldown=0;this.chapterIndex=0;this.allChapters=options?.data?.chapters||chapters;this.template=getClass(this.gameProfile?.classId||options?.classId);this.stats={...this.template.stats};this.inventory=new Inventory(this.template);this.derived=withEquipment(deriveCharacter(this.template,this.stats,1),this.inventory);this.light=lightProfiles[typeof options==='string'?options:this.template.light]||lightProfiles.torch;this.enemyStats=options?.data?.enemyStats||enemyStats;this.chapter=this.allChapters[0];this.floorIndex=0;this.score=0;
  this.level=1;this.xp=0;this.gold=0;this.maxHp=this.gameProfile?.maxHealth??this.derived.startingHP;this.hp=this.maxHp;this.skillUses=this.template.skill.uses;this.t=0;this.swing=0;this.cool=0;this.hitFlash=0;this.over=false;this.guard=false;this.encounter=null;this.actionHeld={};this.combatEffects=[];
  if(this.gameProfile){const p=this.gameProfile,light=lightProfiles[p.light]||lightProfiles.orb;this.light={...light,radius:p.lightRadius,inner:p.light==='daylight'?p.lightRadius*.88:Math.min(light.inner,p.lightRadius*.4),...(p.light==='daylight'?{color:'#ffffff',tint:[1,1,1],flicker:0}:{})}}
  this.enterFloor(0);this.message=this.gameProfile?this.floor.goal:this.floor.goal+'. Explore by '+(this.light===lightProfiles.orb?'orb light.':'torchlight.');
 }
 // Load chapter map, enemies, lighting, doors, treasure and floor objectives from campaign data.
 enterFloor(index){
  this.floorIndex=index;const f=this.chapter.floors[index];
  this.loadWorld(f,{player:{crouched:false,eyeHeight:.5,elevation:groundHeight(f.map,f.spawn.x,f.spawn.y),stealthFactor:this.derived.noise},markDoorTiles:true,
   makeDoors:floor=>floor.doors.map(d=>{const x=Math.floor(d.x),y=Math.floor(d.y);return {...d,axis:!floor.map[y][x-1]&&!floor.map[y][x+1]?'x':'y',swing:1,progress:0,opening:false,open:false}})});
  this.skillUses=this.template.skill.uses;this.api.stance?.(false);this.noises=[];this.stepTravel=0;this.noiseLevel=0;
  this.chests=f.chests.map(o=>({...o,sprite:'chest',opened:false}));
  this.encounter=null;this.swing=0;this.guard=false;this.combatEffects=[];
  this.dormantEnemies=f.enemies.filter(e=>e.dormant);this.enemies=f.enemies.filter(e=>!e.dormant).map((e,index)=>this.createEnemy(e,index));
  this.items=f.items.map(i=>({...i,sprite:i.type}));this.exit={...f.exit};
  this.sigil=false;this.relic=false;this.wardenDefeated=false;
  this.lastExplored=null;this.explored=new Set();this.visible=new Set();this.seenMarkers=new Set();this.playerRoll=null;this.enemyRoll=null;
  this.torches=[];if(f.sceneSettings?.autoTorches!==false)for(let y=1;y<this.map.length-1;y++)for(let x=1;x<this.map[0].length-1;x++)if(walkableTile(this.map[y][x])&&this.map[y-1][x]===1&&(x*7+y*11)%5===0)this.torches.push({x:x+.5,y:y+.16,sprite:'torch'});
  this.message=f.goal;this.cool=.35;this.explore();this.notifyCharacter();
 }
 createEnemy(e,index=0){return ({...e,...this.enemyStats[e.type],model:e.model||this.enemyStats[e.type].model,suspicion:0,investigate:null,searchSweep:0,patrolIndex:e.patrol.length>1?1:0,patrolWait:.8+index*.18,maxHp:this.enemyStats[e.type].hp,cool:0,pathTime:0,target:null,lastSeen:null,alertTime:0,awake:false,windup:0,lunge:0,hurt:0,walkPhase:0,moving:false})}
 spawnStudioEnemy(cell){const i=this.dormantEnemies.findIndex(e=>Math.floor(e.x)===cell[0]&&Math.floor(e.y)===cell[1]);if(i<0)return;const e=this.dormantEnemies.splice(i,1)[0];this.enemies.push(this.createEnemy(e,this.enemies.length))}
 characterSheet(){return {...describeCharacter(this.template,this.stats,this.level),...this.derived,weapon:itemInfo(this.inventory.equipped.weapon,this.template).name,inventory:this.inventory.sheet(),level:this.level,xp:this.xp,hp:this.hp,maxHp:this.maxHp,skillUses:this.skillUses}}
 notifyCharacter(){this.api.character?.(this.characterSheet())}
 // Recompute derived attributes when stats, level or equipment change.
 recalculate(){this.derived=withEquipment(deriveCharacter(this.template,this.stats,this.level),this.inventory);this.p.stealthFactor=this.derived.noise;this.notifyCharacter()}
 equipItem(id){if(this.over||this.encounter||!this.inventory.equip(id))return false;this.recalculate();this.message="Equipped "+itemInfo(id,this.template).name;return true}
 unequipItem(slot){if(this.over||this.encounter||!this.inventory.unequip(slot))return false;this.recalculate();return true}
 // Consume healing item and apply its effect under the encounter action rules.
 usePotion(){
  if(this.over||(this.encounter&&!this.canAct())||this.hp>=this.maxHp||!this.inventory.consume("potion"))return false;
  const heal=restoreHealth(this,20+this.derived.healingBonus);this.playerRoll={kind:"potion",roll:{healed:heal},at:this.t};this.message="Healing draught · +"+heal+" HP";this.api.fx("pop");this.notifyCharacter();
  if(this.encounter){this.encounter.actionAvailable=false;this.guard=false;this.encounter.phase="playerResult";this.encounter.timer=combatTiming.result;}return true;
 }
 attackTarget(){
  return this.enemies.filter(e=>e.hp>0&&e.cool<=0&&inSight(this.map,this.p,e,Math.min((this.gameProfile?.combat==='realtime'?this.gameProfile.attackRange:this.template.reach)+.01,this.light.radius),this.doors)&&Math.abs(signedAngle(Math.atan2(e.y-this.p.y,e.x-this.p.x)-this.p.angle))<.47).sort((a,b)=>distance(a,this.p)-distance(b,this.p))[0]||null;
 }
 // Update visible cells and remembered map from the current light radius.
 explore(){
  // Ignore the almost-black fringe of the light. The map never reveals cells
  // behind walls, behind the camera, or outside the illuminated view.
  const p=this.p,prior=this.lastExplored;if(prior&&prior.x===p.x&&prior.y===p.y&&prior.angle===p.angle)return;
  this.lastExplored={x:p.x,y:p.y,angle:p.angle};
  const radius=this.light.inner+(this.light.radius-this.light.inner)*.82;
  this.visible=visibleCells(this.map,this.p,radius,161,this.doors);
  for(const cell of this.visible)this.explored.add(cell);
  for(const item of this.items)if((item.type==='sigil'||item.type==='relic')&&inSight(this.map,this.p,item,radius,this.doors))this.seenMarkers.add(item.type);
  if(inSight(this.map,this.p,this.exit,radius,this.doors))this.seenMarkers.add('exit');
 }
 // Select nearby doors/chests/objects subject to reach and line of sight.
 // Resolve door/chest/object interaction and campaign goals.
 interactionTarget(){
  const face=o=>Math.abs(signedAngle(Math.atan2(o.y-this.p.y,o.x-this.p.x)-this.p.angle))<.88;
  const door=this.doors.filter(o=>!o.open&&!o.opening&&distance(o,this.p)<(this.floor.playerSettings?.interactionRange??1.8)&&face(o)).find(o=>{
   const dx=o.x-this.p.x,dy=o.y-this.p.y,l=Math.hypot(dx,dy)||1;
   const h=castRay(this.map,this.p.x,this.p.y,dx/l,dy/l,null,this.doors);return h.door===o;
  });
  const chest=this.chests.filter(o=>!o.opened&&distance(o,this.p)<(this.floor.playerSettings?.interactionRange??1.5)&&face(o)&&lineOfSight(this.map,this.p,o,this.doors)).sort((a,b)=>distance(a,this.p)-distance(b,this.p))[0];
  const entity=this.studioTarget(d=>face(d)&&lineOfSight(this.map,this.p,d,this.doors,this.floor.decorations.indexOf(d)));
  if(entity&&(!door||distance(entity.d,this.p)<distance(door,this.p))&&(!chest||distance(entity.d,this.p)<distance(chest,this.p)))return {kind:'studio',object:entity};
  if(door&&chest)return distance(door,this.p)<distance(chest,this.p)?{kind:'door',object:door}:{kind:'chest',object:chest};
  return door?{kind:'door',object:door}:chest?{kind:'chest',object:chest}:null;
 }
 interact(){
  if(this.over||this.encounter)return false;
  const target=this.interactionTarget();if(!target){this.message='No object in reach';return false}
  if(target.kind==='studio')return this.studio.interact(target.object,this.studioCallbacks());
  const o=target.object;
  if(target.kind==='door'){if(o.studioLocked){this.message='Locked · find the trigger';return false}o.swing=(o.axis==='x'?this.p.x<o.x:this.p.y<o.y)?1:-1;o.opening=true;this.message='The iron-bound door swings open';this.emitNoise(o,this.p.crouched?stealthRules.crouchDoorNoise:stealthRules.doorNoise);if(!this.api.levelFx?.('door',o))this.api.fx('pop');return true}
  this.emitNoise(o,this.p.crouched?stealthRules.crouchChestNoise:stealthRules.chestNoise);o.opened=true;o.sprite='openChest';this.gold+=o.gold;this.score+=o.gold*3;
  const heal=restoreHealth(this,o.heal+this.derived.healingBonus);
  this.inventory.add('potion');const loot=o.loot&&this.inventory.add(o.loot)?itemInfo(o.loot,this.template).name:null;this.message='Chest · '+(loot||'Healing draught')+' · +'+o.gold+' gold'+(heal?' · +'+heal+' HP':'');this.notifyCharacter();this.api.fx('pop');this.addEffect(o,'+'+o.gold+' GOLD','#f3c776');return true;
 }
 // Record a noise event so enemies can investigate it.
 emitNoise(at,radius){
  radius*=this.derived.noise;this.noises.push({x:at.x,y:at.y,radius});this.noiseLevel=Math.max(this.noiseLevel,clamp(radius/stealthRules.doorNoise,0,1));
 }
 // Toggle stealth stance and eye height.
 toggleCrouch(){
  if(this.over||this.encounter)return false;
  this.p.crouched=!this.p.crouched;this.stepTravel=0;this.api.stance?.(this.p.crouched);
  this.message=this.p.crouched?'Crouched · Move quietly':'Standing · Normal movement';return true;
 }
 // Make patrol and investigation navigation reuse the same physical collision
 // as the player. Turn before walking, pause at route points, and search locally.
 // Resolve terrain first, then prevent moving through a living combatant.
 // Axis fallback permits wall/body sliding; moving away from an overlap is legal.
 // Movement obeys terrain cost, collision and the turn movement budget.
 combatMove(body,dx,dy,blockers,budget=Infinity){
  const old={x:body.x,y:body.y};
  const legal=p=>blockers.every(e=>distance(p,e)>=.38||distance(p,e)>distance(old,e)+1e-8);
  for(const [x,y] of [[dx,dy],[dx,0],[0,dy]]){
   const candidate={...old};moveBody(this.map,candidate,x,y,.19,this.doors);
   if(movementCost(this.map,old,candidate)>budget){let lo=0,hi=1;for(let i=0;i<30;i++){const f=(lo+hi)/2;if(movementCost(this.map,old,{x:old.x+(candidate.x-old.x)*f,y:old.y+(candidate.y-old.y)*f})<=budget)lo=f;else hi=f}candidate.x=old.x+(candidate.x-old.x)*lo;candidate.y=old.y+(candidate.y-old.y)*lo;}
   if(distance(candidate,old)>1e-8&&legal(candidate)){Object.assign(body,candidate);return distance(body,old)}
  }
  return 0;
 }
 // Navigate an enemy toward a goal, optionally limited by a turn budget.
 moveEnemy(e,goal,dt,speed,budget=Infinity){
  if(!goal)return;
  const direct=lineOfSight(this.map,e,goal,this.doors)&&!pathBlockedByCover(this.map,e,goal);
  if(direct)e.target=goal;else if(e.pathTime<=0||!e.target){e.target=nextStep(this.map,e,goal);e.pathTime=.28}
  if(!e.target)return;
  const dx=e.target.x-e.x,dy=e.target.y-e.y,len=Math.hypot(dx,dy);if(len<.09)return;
  const delta=turnToward(e,e.target,2.9*dt);
  if(Math.abs(delta)>.65)return;
  speed=movementSpeed(e,speed)/terrainCost(this.map,e.x,e.y);const step=toward(e,e.target,speed*dt);let vx=step.dx,vy=step.dy;
  for(const other of this.enemies)if(other!==e&&other.hp>0&&distance(other,e)<.45){vx+=(e.x-other.x)*dt*.5;vy+=(e.y-other.y)*dt*.5}
  const oldX=e.x,oldY=e.y;
  if(Number.isFinite(budget)){if(budget<=1e-8)return 0;const scale=Math.min(1,budget/(Math.hypot(vx,vy)||1));const blockers=[this.p,...this.enemies.filter(o=>o!==e&&o.hp>0)],mx=vx*scale,my=vy*scale,n=Math.hypot(mx,my);if(n<=1e-8)return 0;const ux=mx/n,uy=my/n;
   const ally=blockers.find(o=>o!==this.p&&((o.x-e.x)*ux+(o.y-e.y)*uy)>0&&distance(o,e)<.78&&Math.abs((o.x-e.x)*uy-(o.y-e.y)*ux)<.44);
   let moved=0;
   if(ally){
    // Prefer a consistent tangent around a body directly in front, rather
    // than oscillating against its collision radius.
    const ax=ally.x-e.x,ay=ally.y-e.y,al=Math.hypot(ax,ay)||1;
    for(const sign of [e.detourSign||1,-(e.detourSign||1)]){moved=this.combatMove(e,-ay/al*n*sign,ax/al*n*sign,blockers,budget);if(moved){e.detourSign=sign;break}}
   }
   if(!moved&&!this.combatMove(e,mx,my,blockers,budget)){
    for(const sign of [1,-1]){const angle=sign*Math.PI/3,cos=Math.cos(angle),sin=Math.sin(angle);if(this.combatMove(e,mx*cos-my*sin,mx*sin+my*cos,blockers,budget))break}
   }}
  else moveBody(this.map,e,vx,vy,.19,this.doors);
  const moved=Math.hypot(e.x-oldX,e.y-oldY);e.moving=moved>.001;e.walkPhase+=moved*3;return moved;
 }
 // ===== STEALTH AND ENEMY AI =====
 // Enemies patrol, investigate or pursue based on suspicion, noise and vision.
 updateEnemyMovement(e,dt){
  if(e.cool>0)return;
  if(e.awake&&e.lastSeen){if(distance(e,e.lastSeen)>.28)this.moveEnemy(e,e.lastSeen,dt,e.speed*1.35);else e.angle=signedAngle(e.angle+2.1*dt);return}
  if(e.investigate&&e.suspicion>=stealthRules.suspicious){
   if(distance(e,e.investigate)>.28){
    // A mildly suspicious guard first faces the sound, then approaches once
    // suspicion has built. Searching enemies don't magically track the player.
    const a=Math.atan2(e.investigate.y-e.y,e.investigate.x-e.x);
    if(e.suspicion<stealthRules.investigate){e.angle=signedAngle(e.angle+clamp(signedAngle(a-e.angle),-3.8*dt,3.8*dt));return}
    this.moveEnemy(e,e.investigate,dt,e.speed*.88);
   }else{
    e.searchSweep-=dt;e.angle=signedAngle(e.angle+1.8*dt);
    if(e.searchSweep<=0){e.investigate=null;e.target=null;e.suspicion=Math.min(.23,e.suspicion);e.patrolWait=.45}
   }
   return;
  }
  e.patrolWait=Math.max(0,e.patrolWait-dt);
  if(e.patrolWait>0)return;
  const patrol=advancePatrol(e,e.patrol,e.patrolIndex,.16);if(!patrol.goal)return;
  if(patrol.arrived){e.patrolIndex=patrol.index;e.patrolWait=.8;e.target=null;e.pathTime=0;return}
  this.moveEnemy(e,patrol.goal,dt,e.speed*.60);
 }
 addEffect(target,text,color){this.combatEffects.push({x:target.x,y:target.y,text,color,at:this.t});if(this.combatEffects.length>12)this.combatEffects.shift()}
 // Unengaged foes continue patrol and awareness; each reinforcement rolls once.
 // Each participant takes one action per round, and dead entries are skipped.
 // Identify an eligible unaware target for a surprise attack.
 sneakTarget(){
  if(!this.p.crouched)return null;
  return this.enemies.filter(e=>e.hp>0&&!e.awake&&e.suspicion<stealthRules.sneakLimit&&e.cool<=0&&distance(e,this.p)<=stealthRules.reach&&!enemyCanSee(this.map,e,this.p,this.doors)&&inSight(this.map,this.p,e,stealthRules.reach+.01,this.doors)&&Math.abs(signedAngle(Math.atan2(e.y-this.p.y,e.x-this.p.x)-this.p.angle))<.47).sort((a,b)=>distance(a,this.p)-distance(b,this.p))[0]||null;
 }
 livingFoes(c=this.encounter){return c?c.foes.filter(e=>e.hp>0):[]}
 canStrike(e){return !!e&&e.hp>0&&distance(e,this.p)<=Math.min(this.template.reach+.01,this.light.radius)&&lineOfSight(this.map,this.p,e,this.doors)}
 faceEnemy(e){if(!e)return;this.p.angle=Math.atan2(e.y-this.p.y,e.x-this.p.x);this.lastExplored=null;this.explore()}
 selectTarget(e){const c=this.encounter;if(!c||c.phase!=='player'||!this.livingFoes(c).includes(e))return false;c.target=e;c.enemy=e;this.faceEnemy(e);this.message=e.name+' · '+(this.canStrike(e)?'In reach':'Out of reach · Guard or heal');return true}
 cycleTarget(){const c=this.encounter;if(!c||c.phase!=='player')return false;const foes=this.livingFoes(c);return this.selectTarget(foes[(foes.indexOf(c.target)+1)%foes.length])}
 alertEnemy(e){noticeTarget(e,this.p,stealthRules.search);e.angle=Math.atan2(this.p.y-e.y,this.p.x-e.x)}
 // ===== INITIATIVE AND TURN-BASED COMBAT =====
 // Create the encounter and roll initiative; surprise uses the same encounter system.
 beginEncounter(enemy,surprise=false){
  this.p.crouched=false;this.api.stance?.(false);this.stepTravel=0;this.noises=[];this.faceEnemy(enemy);
  const foes=[enemy,...this.enemies.filter(e=>e!==enemy&&hostile(e)&&e.hp>0&&e.cool<=0&&distance(e,this.p)<=3.2&&lineOfSight(this.map,e,this.p,this.doors)&&(e.awake||distance(e,enemy)<=1.8))];
  foes.forEach(e=>e.reactionReady=true);foes.slice(1).forEach(e=>this.alertEnemy(e));if(!surprise)this.alertEnemy(enemy);
  this.encounter={enemy,target:enemy,foes,order:[],turnIndex:0,phase:surprise?'sneakRoll':'initiative',timer:surprise?combatTiming.attack:combatTiming.initiative,round:1,first:null,initiative:null,focus:false,noiseTimer:0,reinforcement:null,moveLeft:0,moveMax:0,actionAvailable:false};
  this.guard=false;this.playerRoll=null;this.enemyRoll=null;this.message=surprise?'Sneak attack · Advantage + d6':foes.length+' foe'+(foes.length===1?'':'s')+' · Roll initiative';this.api.fx(surprise?'shoot':'pop');
 }
 // Add newly alerted enemies to an existing fight without resetting initiative.
 joinEncounter(enemy){
  const c=this.encounter;if(!c||c.foes.includes(enemy)||enemy.hp<=0||c.phase==='retreatResult')return false;
  c.foes.push(enemy);enemy.reactionReady=true;this.alertEnemy(enemy);
  if(c.order.length){
   const active=c.order[c.turnIndex],roll=die(20,this.rng),bonus=enemy.initiative||0;
   const entry={enemy,roll,bonus,total:roll+bonus,index:c.foes.length};
   c.order.push(entry);c.order.sort((a,b)=>b.total-a.total||a.index-b.index);
   // No actor has the turn until the initial results finish revealing.
   if(c.phase==='initiativeResult'){c.turnIndex=0;c.first=c.order[0].player?'player':'enemy'}
   else c.turnIndex=c.order.indexOf(active);
   c.reinforcement={name:enemy.name,total:entry.total,round:c.round+(c.order.indexOf(entry)<c.turnIndex?1:0),until:this.t+4};
  }else c.reinforcement={name:enemy.name,total:null,round:c.round,until:this.t+4};
  this.api.fx('pop');return true;
 }
 // Keep foes outside the encounter active, allowing them to join when alerted.
 updateOutsideCombatants(dt){
  const c=this.encounter;if(!c)return;
  c.noiseTimer-=dt;
  // A sneak attack remains quiet until it resolves. Combat sounds travel
  // through the same corridor/door/cover model as footsteps.
  if(!['sneakRoll','player','initiative','initiativeResult','retreatResult'].includes(c.phase)&&c.noiseTimer<=0){
   this.noises.push({x:this.p.x,y:this.p.y,radius:5.2,kind:"combat"});c.noiseTimer=1.35;
  }
  for(const e of this.enemies){
   if(e.hp<=0||c.foes.includes(e))continue;
   e.cool-=dt;e.pathTime-=dt;if(e.cool>0)continue;
   updateAwareness(this.map,e,this.p,this.doors,this.light,this.torches,this.noises,dt);
   this.updateEnemyMovement(e,dt);
   if(hostile(e)&&distance(e,this.p)<=3.15&&lineOfSight(this.map,e,this.p,this.doors)&&(e.awake||e.suspicion>=stealthRules.investigate))this.joinEncounter(e);
  }
  this.noises=[];
 }
 endEncounter(){this.encounter=null;this.guard=false;this.enemies=this.enemies.filter(e=>e.hp>0);this.message+=' · Explore'}
 // Reset action, bonus action, reaction and movement allowances for the turn.
 beginPlayerTurn(){const c=this.encounter;if(!c)return;this.guard=false;c.phase='player';c.timer=0;c.moveMax=this.derived.movement;c.moveLeft=c.moveMax;c.actionAvailable=true;c.bonusAvailable=true;c.withdrawn=false;c.braced=false;c.playerReactionReady=true;const foes=this.livingFoes(c);const reachable=foes.filter(e=>this.canStrike(e));const target=reachable.includes(c.target)?c.target:reachable[0]||foes[0];c.target=target;c.enemy=target;this.faceEnemy(target);this.message='Your turn · Move and choose an action'}
 canAct(){return !this.over&&this.encounter?.phase==='player'&&this.encounter.actionAvailable}
 endPlayerTurn(){if(this.over||this.encounter?.phase!=='player')return false;this.encounter.actionAvailable=false;this.encounter.moveLeft=0;this.advanceTurn();return true}
 // Report a completed adventure to the arcade shell.
 finishPlayerAction(){
  const c=this.encounter;if(!c)return;
  if(!this.livingFoes(c).length){this.endEncounter();return}
  c.phase='player';c.timer=0;c.actionAvailable=false;
  if(c.target.hp<=0){c.target=this.livingFoes(c).find(e=>this.canStrike(e))||this.livingFoes(c)[0];c.enemy=c.target;this.faceEnemy(c.target);}
  this.message='Action spent · Move or end turn (R)';
 }
 // Read movement input during player turn and decrement the distance budget.
 playerCombatMove(dt){
  const c=this.encounter;if(!c||c.phase!=='player')return;
  this.look((+this.down('ArrowRight')-+this.down('ArrowLeft'))*2.2*dt);
  const {forward,strafe}=this.movementInput();
  if((!forward&&!strafe)||c.moveLeft<=1e-7)return;
  const {dx,dy}=this.displacement(forward,strafe,Math.min(c.moveLeft,(this.floor.playerSettings?.walkSpeed??stealthRules.walkSpeed)*dt));
  const old={...this.p};const moved=this.combatMove(this.p,dx,dy,this.enemies.filter(e=>e.hp>0),c.moveLeft);
  c.moveLeft=Math.max(0,c.moveLeft-movementCost(this.map,old,this.p));if(moved<=1e-8)return;
  this.opportunityAgainstPlayer(old);if(this.over)return;this.stepTravel+=moved;if(this.stepTravel>=stealthRules.walkStep){this.stepTravel-=stealthRules.walkStep;this.emitNoise(this.p,stealthRules.walkNoise);this.api.levelFx?.('footstep',this.p)}
  this.explore();for(const e of this.livingFoes(c))if(lineOfSight(this.map,e,this.p,this.doors))e.lastSeen={x:this.p.x,y:this.p.y};
 }
 get bonusName(){return {warrior:'Brace',rogue:'Slip away',mage:'Channel',ranger:'Quickstep',cleric:'Minor mend',bard:'Inspire'}[this.template.id]||'Focus'}
 // Dash trades the main action for additional movement.
 startDash(){if(!this.canAct())return false;const c=this.encounter;c.actionAvailable=false;c.moveMax+=this.derived.movement;c.moveLeft+=this.derived.movement;this.message='Dash · Additional movement';return true}
 // Withdraw prevents opportunity attacks for this turn.
 startWithdraw(){if(!this.canAct())return false;this.encounter.actionAvailable=false;this.encounter.withdrawn=true;this.message='Withdraw · Safe movement this turn';return true}
 // Apply the class-specific bonus action under the once-per-turn allowance.
 startBonus(){const c=this.encounter;if(this.over||c?.phase!=='player'||!c.bonusAvailable)return false;
  const id=this.template.id;if(id==='cleric'&&this.hp>=this.maxHp){this.message='Already at full health';return false}c.bonusAvailable=false;
  if(id==='warrior'){c.braced=true;this.message='Brace · +2 AC until next turn'}
  else if(id==='rogue'||id==='ranger'){c.withdrawn=true;c.moveLeft+=1;c.moveMax+=1;this.message=this.bonusName+' · +1 movement, safe retreat'}
  else if(id==='cleric'){const healed=restoreHealth(this,4);this.message='Minor mend · +'+healed+' HP'}
  else{c.focus=true;this.message=this.bonusName+' · Next attack +2'}this.api.fx('pop');return true;
 }
 startGuard(){if(!this.canAct())return false;const c=this.encounter;c.actionAvailable=false;this.guard=true;c.focus=true;c.phase='guardResult';c.timer=combatTiming.guard;this.message='Guard · +4 defense, next strike +2';return true}
 requestStrike(){if(this.gameProfile?.combat==='none')return false;if(this.gameProfile?.combat==='realtime')return this.realtimeStrike();if(this.encounter)return this.startStrike();const sneak=this.sneakTarget();if(sneak){this.beginEncounter(sneak,true);return true}const target=this.attackTarget();if(target){this.beginEncounter(target);return true}return false}
 selectAt(x,y){const c=this.encounter;if(!c||c.phase!=='player')return false;const eye=(this.p.eyeHeight??.5)+(this.p.elevation??0);const hits=this.livingFoes(c).filter(e=>inSight(this.map,this.p,e,this.light.radius,this.doors)).map(e=>({e,p:cameraPoint(this.p,e.x,e.y,W,VH)})).filter(({e,p})=>{if(!p)return false;const s=sprites[e.sprite],bottom=VH/2+(eye-groundHeight(this.map,e.x,e.y))*p.scale;return Math.abs(x-p.x)<=s.w*p.scale/2&&y>=bottom-s.h*p.scale&&y<=bottom}).sort((a,b)=>a.p.depth-b.p.depth);return hits.length?this.selectTarget(hits[0].e):false}
 opportunityAgainstPlayer(old){const c=this.encounter;if(c.withdrawn)return;
  for(const e of this.livingFoes(c)){if(!e.reactionReady||distance(e,old)>1.4||distance(e,this.p)<=1.4||!lineOfSight(this.map,e,old,this.doors))continue;e.reactionReady=false;
   const roll=attackRoll(this.rng,e.attack,this.derived.defense+(this.guard?4:0)+(c.braced?2:0)+coverBonus(this.map,e,old),e.damage,1);this.enemyRoll={roll,at:this.t,enemy:e.name};
   this.message=e.name+' reaction · '+(roll.hit?'−'+roll.damage+' HP':'Miss');this.addEffect(e,'REACTION','#f3b66e');if(roll.hit){damage(this,roll.damage);this.hitFlash=.32;this.api.fx('hit');if(this.hp<=0){this.finish(false);return}}else this.api.fx('pop');
  }
 }
 opportunityAgainstEnemy(e,old){const c=this.encounter;if(!c.playerReactionReady||this.template.reach>1.6||distance(this.p,old)>1.6||distance(this.p,e)<=1.6||!lineOfSight(this.map,this.p,old,this.doors))return;c.playerReactionReady=false;this.strike(e);this.message='Your reaction · '+this.message}
 disengage(){
  const c=this.encounter;if(!this.canAct())return false;
  if(!this.livingFoes(c).every(e=>distance(this.p,e)>1.9)){this.message='Move beyond 1.9 tiles from every foe first';return false}
  c.actionAvailable=false;c.moveLeft=0;for(const foe of this.livingFoes(c)){foe.cool=2.8;foe.awake=true;foe.lastSeen={x:this.p.x,y:this.p.y};foe.alertTime=stealthRules.search}
  this.guard=false;c.phase='retreatResult';c.timer=combatTiming.retreat;this.message='You disengage from the group';return true;
 }
 // Prepare a normal strike and begin its timed roll.
 startStrike(){
  const c=this.encounter;if(!this.canAct())return false;
  if(!this.canStrike(c.target)){this.message='Target out of reach · T to switch or Q to guard';return false}c.enemy=c.target;this.faceEnemy(c.target);c.actionAvailable=false;
  c.phase='playerRoll';c.timer=combatTiming.attack;this.guard=false;this.message='Your attack · Rolling d20';this.api.fx('shoot');return true;
 }
 // Prepare the class special ability with its own effect and uses.
 startSkill(){
  const c=this.encounter;if(!this.canAct())return false;
  if(this.skillUses<=0){this.message='No ability uses left on this floor';return false}
  const skill=this.template.skill;if(!skill.heal&&!this.canStrike(c.target)){this.message='Target out of reach';return false}c.enemy=c.target;if(skill.heal&&this.hp===this.maxHp&&!skill.rally){this.message='Already at full health';return false}
  this.skillUses--;if(!skill.heal)this.faceEnemy(c.target);c.actionAvailable=false;this.guard=false;c.phase='skillRoll';c.timer=combatTiming.attack;this.message=skill.name+' · Rolling '+(skill.heal?'healing':'attack');this.notifyCharacter();this.api.fx('shoot');return true;
 }
 // Resolve the skill after its animation/roll timer.
 resolveSkill(){
  const c=this.encounter,skill=this.template.skill;
  if(skill.heal){
   const face=die(skill.heal,this.rng),bonus=this.derived.skillHealing,healed=restoreHealth(this,face+bonus);
   this.playerRoll={kind:'heal',roll:{roll:face,sides:skill.heal,bonus,healed},at:this.t};this.message=skill.name+' · +'+healed+' HP';
   if(skill.rally){this.guard=true;c.focus=true;this.message+=' · Guard + focus'}
   this.api.fx('pop');return;
  }
  this.strike(c.enemy,(c.focus?2:0)+(skill.attack||0),!!skill.advantage,skill);c.focus=false;
 }
 look(delta){if(!this.over&&(!this.encounter||this.encounter.phase==="player")&&Number.isFinite(delta))this.p.angle=signedAngle(this.p.angle+clamp(delta,-.6,.6))}
 // Initialize enemy turn movement and action.
 startEnemyTurn(){
  const c=this.encounter;c.moveMax=c.enemy.movement;c.moveLeft=c.moveMax;c.actionAvailable=true;c.enemy.pathTime=0;c.enemy.reactionReady=true;this.faceEnemy(c.enemy);if(distance(c.enemy,this.p)>1.4||!lineOfSight(this.map,c.enemy,this.p,this.doors)){c.phase='enemyApproach';c.timer=6;c.enemy.windup=0;this.message=c.enemy.name+' closes the distance';return}this.startEnemyRoll();
 }
 startEnemyRoll(){const c=this.encounter;c.actionAvailable=false;c.phase='enemyRoll';c.timer=combatTiming.attack;c.enemy.windup=1;this.message=c.enemy.name+' · Rolling d20'}
 startTurn(){const c=this.encounter;if(!c)return;if(!this.livingFoes(c).length){this.endEncounter();return}
  const entry=c.order[c.turnIndex];if(entry.player)this.beginPlayerTurn();else{c.enemy=entry.enemy;this.startEnemyTurn()}
 }
 // Advance initiative order, skipping defeated enemies.
 advanceTurn(){
  const c=this.encounter;if(!this.livingFoes(c).length){this.endEncounter();return}
  do{c.turnIndex++;if(c.turnIndex>=c.order.length){c.turnIndex=0;c.round++}}while(!c.order[c.turnIndex].player&&c.order[c.turnIndex].enemy.hp<=0);
  this.startTurn();
 }
 // ===== COMBAT STATE MACHINE =====
 // Handle initiative, movement, dice timing, actions, results and transitions by phase.
 updateEncounter(dt,pressed){
  const c=this.encounter,e=c.enemy;
  if(c.phase==='player'){
   if(pressed.end){this.endPlayerTurn();return}
   if(pressed.target)this.cycleTarget();
   else if(pressed.potion)this.usePotion();
   else if(pressed.strike)this.startStrike();
   else if(pressed.skill)this.startSkill();
   else if(pressed.guard)this.startGuard();
   else if(pressed.dash)this.startDash();else if(pressed.bonus)this.startBonus();else if(pressed.withdraw)this.startWithdraw();
   else if(pressed.retreat)this.disengage();
   if(c.phase==='player')this.playerCombatMove(dt);
   return;
  }
  if(c.phase==='enemyApproach'){
   c.timer-=dt;e.pathTime-=dt;
   if(lineOfSight(this.map,e,this.p,this.doors))e.lastSeen={x:this.p.x,y:this.p.y};
   const old={...e};const goal=e.lastSeen||this.p;this.moveEnemy(e,goal,dt,2.5,c.moveLeft);
   c.moveLeft=Math.max(0,c.moveLeft-movementCost(this.map,old,e));this.opportunityAgainstEnemy(e,old);if(e.hp<=0){this.advanceTurn();return}this.faceEnemy(e);
   if(distance(e,this.p)<=1.4&&lineOfSight(this.map,e,this.p,this.doors)){this.startEnemyRoll();return}
   if(c.moveLeft<=1e-7||c.timer<=0||distance(e,goal)<.10){c.actionAvailable=false;c.phase='enemyResult';c.timer=combatTiming.result;this.message='Foe cannot reach you this turn'}
   return;
  }
  c.timer-=dt;if(c.timer>1e-8)return;
  switch(c.phase){
   case 'sneakRoll':
    this.strike(e,0,true);e.awake=true;e.suspicion=1;e.lastSeen={x:this.p.x,y:this.p.y};e.alertTime=stealthRules.search;e.angle=Math.atan2(this.p.y-e.y,this.p.x-e.x);c.phase='sneakResult';c.timer=combatTiming.result;break;
   case 'sneakResult':
    if(!this.livingFoes(c).length){this.endEncounter()}
    else{c.phase='initiative';c.timer=combatTiming.initiative;this.message='Surprise ends · Roll initiative'}
    break;
   case 'initiative':{
    const you=die(20,this.rng),youMod=this.derived.initiative,youTotal=you+youMod;
    const foes=this.livingFoes(c);const ranks=foes.map((enemy,index)=>{const roll=die(20,this.rng),bonus=enemy.initiative||0;return {enemy,roll,bonus,total:roll+bonus,index:index+1}});
    const firstFoe=ranks[0];c.initiative={you,foe:firstFoe.roll,youMod,foeMod:firstFoe.bonus,youTotal,foeTotal:firstFoe.total};
    c.order=[{player:true,roll:you,bonus:youMod,total:youTotal,index:0},...ranks].sort((a,b)=>b.total-a.total||a.index-b.index);
    c.first=c.order[0].player?'player':'enemy';c.turnIndex=0;c.phase='initiativeResult';c.timer=combatTiming.initiativeResult;this.message=c.first==='player'?'You win initiative':c.order[0].enemy.name+' wins initiative';break;
   }
   case 'initiativeResult':this.startTurn();break;
   case 'playerRoll':
    this.strike(e,c.focus?2:0);c.focus=false;c.phase='playerResult';c.timer=combatTiming.result;break;
   case 'skillRoll':
    this.resolveSkill();c.phase='playerResult';c.timer=combatTiming.result;break;
   case 'playerResult':
    this.finishPlayerAction();break;
   case 'guardResult':this.finishPlayerAction();break;
   case 'enemyRoll':{
    e.windup=0;e.lunge=.3;
    const roll=attackRoll(this.rng,e.attack,this.derived.defense+(this.guard?4:0)+(c.braced?2:0)+coverBonus(this.map,e,this.p),e.damage,1);this.enemyRoll={roll,at:this.t,enemy:e.name};
    if(roll.hit){damage(this,roll.damage);this.hitFlash=.32;this.message=e.name+' hits · −'+roll.damage+' HP';this.api.fx('hit')}
    else{this.message=this.guard?'Guard deflects the attack':'Enemy misses · d20 '+roll.roll;this.addEffect(e,this.guard?'GUARDED':'MISS','#b4d4c7');this.api.fx('pop')}
    c.phase='enemyResult';c.timer=combatTiming.result;break;
   }
   case 'enemyResult':
    if(this.hp<=0){this.finish(false);return}this.advanceTurn();break;
   case 'retreatResult':this.encounter=null;this.guard=false;break;
  }
 }
 // Award experience and calculate level progression.
 awardXP(n){
  if(this.gameProfile&&!this.gameProfile.hud.progression)return;
  this.xp+=n;
  while(this.xp>=this.level*55&&this.level<6){this.level++;this.stats[this.template.primary]=Math.min(20,this.stats[this.template.primary]+1);if(this.level%2===0)this.stats.CON=Math.min(20,this.stats.CON+1);this.recalculate();this.maxHp+=this.derived.hpGrowth;restoreHealth(this,this.derived.hpGrowth+4);this.notifyCharacter();this.message+=' · Level '+this.level+'!';this.api.fx('pop')}
 }
 // Apply attack roll outcome and damage to the selected enemy.
 strike(target=null,bonus=0,advantage=false,skill=null){
  this.swing=.30;
  target=target||this.attackTarget();
  if(!target||target.hp<=0){this.message='Swing · No enemy in reach';return}
  const roll=attackRoll(this.rng,this.derived.attack+bonus,target.ac+coverBonus(this.map,this.p,target),skill?.sides||this.template.sides,this.derived.damage+(skill?.damage||0),advantage);this.playerRoll={roll,at:this.t};
  if(!roll.hit){this.message=(skill?skill.name+' missed · d20 ':advantage?'Sneak missed · d20 ':'d20 ')+roll.roll+(advantage||skill?'':' · Missed '+target.name);this.addEffect(target,'MISS','#bac1d2');return}
  damage(target,roll.damage);target.hurt=.24;if(target.windup>0)target.windup=Math.min(.8,target.windup+.12);this.addEffect(target,(roll.critical?'CRIT ':'−')+roll.damage,roll.critical?'#ffda80':'#f4a69a');this.api.fx('hit');this.message=(skill?skill.name+' · d20 ':advantage?'Sneak · d20 ':'d20 ')+roll.roll+(roll.critical?' CRITICAL':' HIT')+' · '+roll.damage+' damage';
  if(target.hp<=0){this.recordDefeat(target);this.score+=target.score;this.gold+=target.type==='warden'?40:8;this.message=target.name+' defeated · +'+target.xp+' XP';if(target.type==='warden'){this.wardenDefeated=true;this.inventory.add('ember-charm');}this.awardXP(target.xp);this.api.fx('pop')}
 }
 recordDefeat(target){if(target.defeatRecorded)return;target.defeatRecorded=true;this.studio.counters.set('defeated-enemies',(this.studio.counters.get('defeated-enemies')||0)+1)}
 realtimeStrike(){
  if(this.over||this.realtimeCooldown>0)return false;const target=this.attackTarget();this.realtimeCooldown=this.gameProfile.attackInterval;this.swing=.3;
  if(!target){this.message='Nothing in reach';return false}
  const hit=damage(target,this.gameProfile.attackDamage);target.hurt=.24;this.addEffect(target,'−'+hit,'#ffcb85');this.api.fx('hit');this.message=target.name+' · '+hit+' damage';
  if(target.hp<=0){this.recordDefeat(target);this.score+=target.score;this.awardXP(target.xp);if(target.type==='warden')this.wardenDefeated=true;this.message=target.name+' defeated'}
  return true
 }
 realtimeEnemies(dt){
  const p=this.gameProfile;if(p.enemyAttack==='off')return;
  for(const e of this.enemies){e.contactCooldown=Math.max(0,(e.contactCooldown||0)-dt);
   if(!hostile(e)||e.hp<=0||!e.awake||e.contactCooldown>0||distance(e,this.p)>1.12||!lineOfSight(this.map,e,this.p,this.doors))continue;
   e.contactCooldown=p.enemyInterval;e.lunge=.25;this.hitFlash=.32;const n=damage(this,p.enemyAttack==='capture'?this.hp:e.damage);this.message=e.name+' · −'+n+' HP';this.api.fx('hit');
   if(this.hp<=0){this.finish(false);return}
  }
 }
 finish(won){
  if(this.over)return;
  if(this.gameProfile&&won&&this.chapterIndex+1<this.allChapters.length){this.chapter=this.allChapters[++this.chapterIndex];restoreHealth(this,this.gameProfile.transitionHeal);this.enterFloor(0);this.api.chapter?.(this.chapter.title,this.floor.name,this.chapter.opening);return}
  if(this.gameProfile){this.over=true;this.api.finish(this.score,{won,title:won?'Game complete':'Game over',description:won?this.chapter.ending:'Your adventure ended in '+this.floor.name});return}this.over=true;this.hp=Math.max(0,this.hp);
  if(won){this.score+=1500;this.api.finish(this.score,{won:true,title:'Chapter I complete',description:this.template.name+' · '+this.chapter.ending+' Score: '+this.score+' · Level '+this.level+' · Gold '+this.gold})}
  else this.api.finish(this.score,{title:'The depths claimed you',description:this.template.name+' · Your expedition ended in '+this.floor.name+'. Level '+this.level+' · Gold '+this.gold+' · Score '+this.score});
 }
 // Studio events activate on entry (and may require an objective item).
 studioCallbacks(){return {message:text=>{this.message=text},openDoor:d=>{if(!d.open&&!d.opening){d.swing=1;d.opening=true;this.api.levelFx?.('door',d)}},playSound:(a,e)=>this.api.studioSound?.(a,e),spawnEnemy:cell=>this.spawnStudioEnemy(cell),healPlayer:amount=>{restoreHealth(this,amount);this.notifyCharacter()},awardScore:amount=>{this.score+=amount},damagePlayer:amount=>{damage(this,amount);this.notifyCharacter();if(this.hp<=0){this.finish(false);return false}return true}}}
 // ===== GAMEPLAY TICK =====
 // Update timing, input, stealth, interactions, exploration or combat as appropriate.
 stepFrame(dt){
  this.realtimeCooldown=Math.max(0,this.realtimeCooldown-dt);this.cool-=dt;this.noiseLevel=Math.max(0,this.noiseLevel-dt*1.35);this.p.eyeHeight+=( (this.p.crouched?.34:.5)-this.p.eyeHeight )*Math.min(1,dt*10);this.p.elevation+=(groundHeight(this.map,this.p.x,this.p.y)-this.p.elevation)*Math.min(1,dt*10);this.swing=Math.max(0,this.swing-dt);this.hitFlash=Math.max(0,this.hitFlash-dt);
  this.combatEffects=this.combatEffects.filter(e=>this.t-e.at<1.05);
  for(const door of this.doors)if(door.opening){door.progress=approach(door.progress,1,dt*1.35);this.lastExplored=null;if(door.progress>=1){door.opening=false;door.open=true;this.map[Math.floor(door.y)][Math.floor(door.x)]=0;this.lastExplored=null}}
  const held={strike:this.down('Space','KeyZ'),guard:this.down('KeyQ'),skill:this.down('KeyF'),target:this.down('KeyT'),potion:this.down('KeyH'),retreat:this.down('KeyG'),end:this.down('KeyR'),dash:this.down('KeyV'),bonus:this.down('KeyB'),withdraw:this.down('KeyX')};
  const pressed=Object.fromEntries(Object.keys(held).map(k=>[k,held[k]&&!this.actionHeld[k]]));this.actionHeld=held;
  for(const e of this.enemies){e.hurt=Math.max(0,e.hurt-dt);e.lunge=Math.max(0,e.lunge-dt);e.moving=false}
  if(this.encounter){
   this.updateOutsideCombatants(dt);this.updateEncounter(dt,pressed);this.updateStudio(dt);this.api.hud('HP '+Math.max(0,this.hp)+'/'+this.maxHp,'LV '+this.level+' · GOLD '+this.gold,'SCORE '+this.score);return;
  }
  if(pressed.potion)this.usePotion();
  const {turn,forward,strafe}=this.movementInput();this.look(turn*2.2*dt);
  const gp=this.gameProfile,sprinting=!!gp&&!this.p.crouched&&gp.stamina>0&&this.stamina>0&&!!(forward||strafe)&&this.down('ShiftLeft','ShiftRight');
  if(gp)this.stamina=clamp(this.stamina+(sprinting?-25:15)*dt,0,gp.stamina);
  const speed=(sprinting?gp.sprintSpeed:this.p.crouched?(this.floor.playerSettings?.crouchSpeed??gp?.crouchSpeed??this.derived.crouchSpeed):(this.floor.playerSettings?.walkSpeed??gp?.walkSpeed??stealthRules.walkSpeed))*dt/terrainCost(this.map,this.p.x,this.p.y),old={x:this.p.x,y:this.p.y};
  const {dx,dy}=this.displacement(forward,strafe,speed);moveBody(this.map,this.p,dx,dy,.19,this.doors);
  const moved=distance(old,this.p);this.stepTravel+=moved;
  const stepSize=this.p.crouched?stealthRules.crouchStep:stealthRules.walkStep;
  if(this.stepTravel>=stepSize){this.stepTravel-=stepSize;this.emitNoise(this.p,this.p.crouched?stealthRules.crouchNoise:stealthRules.walkNoise);this.api.levelFx?.('footstep',this.p)}
  this.explore();this.enemies=this.enemies.filter(e=>e.hp>0);
  // Evaluate noise and vision before resolving any player attack.
  for(const e of this.enemies){
   e.cool-=dt;e.pathTime-=dt;if(e.cool>0)continue;
   updateAwareness(this.map,e,this.p,this.doors,this.light,this.torches,this.noises,dt);
  }
  this.noises=[];
  const threat=this.enemies.filter(e=>hostile(e)&&e.awake&&e.cool<=0&&distance(e,this.p)<=1.4&&lineOfSight(this.map,e,this.p,this.doors)).sort((a,b)=>distance(a,this.p)-distance(b,this.p))[0];
  if(threat&&(!gp||gp.combat==='turns')){this.beginEncounter(threat);return}
  if(gp&&gp.combat!=='turns'){if(pressed.strike&&gp.combat==='realtime')this.realtimeStrike();this.realtimeEnemies(dt);if(this.over)return}
  else if(pressed.strike){
   const sneak=this.sneakTarget();if(sneak){this.beginEncounter(sneak,true);return}
   const target=this.attackTarget();
   if(target){this.beginEncounter(target);return}
  }
  for(const e of this.enemies)this.updateEnemyMovement(e,dt);
  for(const i of this.items){
   if(distance(i,this.p)>.48)continue;
   if(i.type==='potion'){this.inventory.add('potion');this.message='Healing draught added · H to drink';this.notifyCharacter()}
   if(i.type==='coins'){this.gold+=15;this.score+=50;this.message='Found 15 gold'}
   if(i.type==='sigil'){this.sigil=true;this.score+=250;this.message='Bronze sigil found · gate unlocked'}
   if(i.type==='relic'){this.relic=true;this.score+=400;this.message='Ember Seal recovered'}
   i.taken=true;this.api.fx('pop');
  }
  this.items=this.items.filter(i=>!i.taken);this.updateStudio(dt);if(this.over)return;
  if(distance(this.exit,this.p)<.55){
   if(this.unlocked()){
    const next=this.floor.exitTarget??this.floorIndex+1;if(next==='finish'||next>=this.chapter.floors.length){this.finish(true);return}
    this.score+=450;restoreHealth(this,gp?.transitionHeal??8);this.enterFloor(next);
    this.api.chapter?.(this.chapter.title,this.floor.name,this.floor.story+(gp?'':' You recover up to 8 HP at the stairwell.'));
   }else this.message=this.floor.lockedMessage;
  }
  this.api.hud('HP '+this.hp+'/'+this.maxHp,'LV '+this.level+' · GOLD '+this.gold,'SCORE '+this.score);
 }
 // Attach an optional renderer; all gameplay remains available without WebGL.
 // Draw enemy HP/suspicion markers above the actual 3D model, preserving the
 // original projection and visibility rules used by targeting.
 drawEnemyMarkers(g){
  for(const e of this.enemies){
   if(e.hp<=0||lightStrength(distance(e,this.p),this.light)<.26||!inSight(this.map,this.p,e,this.light.radius,this.doors))continue;
   const p=cameraPoint(this.p,e.x,e.y,W,VH),spec=sprites[e.sprite];if(!p||!spec||p.x<0||p.x>W||p.depth>=3.4)continue;
   const bottom=VH/2+p.scale*((this.p.eyeHeight??.5)+(this.p.elevation??0)-groundHeight(this.map,e.x,e.y)),top=bottom-spec.h*p.scale;
   const y=Math.max(44,top-9),bar=Math.min(spec.w*p.scale*.72,90);
   rect(g,p.x-bar*.5,y,bar,5,'#17141e');rect(g,p.x-bar*.5,y,bar*clamp(e.hp/e.maxHp,0,1),5,e.windup>0?'#ffd16d':e.type==='warden'?'#ffb563':'#ed7e84');
   if(e.windup>0||e.awake)label(g,'!',p.x-4,y-4,'#f58a70',15);else if(e.suspicion>=stealthRules.suspicious)label(g,'?',p.x-5,y-4,'#ffce75',15);
  }
 }
 // ===== GAMEPLAY DRAW =====
 // Compose world view, lighting, carried weapon, minimap and combat HUD.
 draw(g){
  const entities=[...this.torches,...this.items,...this.chests,...this.enemies.filter(e=>e.hp>0),{...this.exit,sprite:this.unlocked()?'openGate':'gate'}];
  let rendered=false;
  if(this.renderer){try{rendered=this.renderer.render(this)}catch(error){console.warn('Dungeon Depths: 3D renderer failed; using raycaster',error)}if(!rendered)this.dispose()}
  if(rendered){g.clearRect(0,0,W,H);this.drawEnemyMarkers(g)}
  else{renderWorld(g,this.map,this.p,entities,this.floor.theme,W,VH,this.light,this.t,this.doors);carriedLight(g,this.light,this.t)}
  drawCombatEffects(g,this);
  if(this.gameProfile&&this.gameProfile.combat!=='turns'){
   const p=this.gameProfile;if(p.combat==='realtime'){heldWeapon(g,this.template,this.swing,this.t,this.guard);attackMotion(g,this.template,this.swing)}
   rect(g,W/2-6,VH/2,12,1,'#e7ede4');rect(g,W/2,VH/2-6,1,12,'#e7ede4');if(p.hud.map)miniMap(g,this);
   const target=this.interactionTarget();if(target){rect(g,150,VH-35,340,24,'#11131bdc');label(g,target.kind==='studio'?'E / USE · '+target.object.d.components.interaction.prompt:target.kind==='door'?'E / USE · OPEN DOOR':'E / USE · OPEN CHEST',160,VH-18,'#e7ede4',13)}
   rect(g,0,VH,W,H-VH,'#141722');label(g,hudLine(this.message,70),12,VH+20,'#f7e1b6',14);label(g,hudLine(this.floor.goal,70),12,VH+41,'#bcc8d0',12);if(this.hitFlash>0)rect(g,0,0,W,VH,'rgba(184,37,57,'+this.hitFlash*.8+')');return
  }
  heldWeapon(g,this.template,this.swing,this.t,this.guard);attackMotion(g,this.template,this.swing);
  const attackable=this.encounter?this.canStrike(this.encounter.target):!!this.attackTarget();
  const sneak=!this.encounter&&this.sneakTarget();
  const cross=sneak?'#addcb0':attackable?'#ffcf82':'#f6dfb9';rect(g,W/2-8,VH/2,16,1,cross);rect(g,W/2,VH/2-8,1,16,cross);if(!this.gameProfile||this.gameProfile.hud.map)miniMap(g,this);
  const c=this.encounter;
  if(c){
   const phase=c.phase,initiative=phase==='initiative'||phase==='initiativeResult';
   const title=phase.startsWith('sneak')?'SNEAK ATTACK':initiative?'INITIATIVE':phase==='skillRoll'?this.template.skill.name.toUpperCase():phase==='player'?'YOUR TURN':phase.startsWith('enemy')?'ENEMY TURN':phase==='retreatResult'?'DISENGAGING':'YOUR TURN';
   const subtitle=phase==='player'?(c.actionAvailable?'MOVE · SPACE STRIKE · F SKILL · Q GUARD · R END':'ACTION USED · MOVE OR R END TURN'):initiative?(c.initiative?'Initiative totals shown above · '+(c.first==='player'?'YOU FIRST':'FOE FIRST'):'Rolling to determine who acts first…'):phase==='sneakRoll'?'Rolling two d20 · keep highest · bonus d6':phase==='skillRoll'?this.template.skill.description:phase.endsWith('Roll')?'Rolling d20…':this.message;
   rect(g,104,VH-62,432,52,'#17151fee');rect(g,104,VH-62,432,2,phase.startsWith('enemy')?'#d78778':'#d5ae69');
   label(g,title+'  ·  ROUND '+c.round,118,VH-43,'#f3d095',15);if(c.initiative)label(g,this.livingFoes(c).length+' FOES',447,VH-43,'#c1b3a2',11);label(g,hudLine(subtitle,60),118,VH-23,'#e2dccb',11);
   const max=phase==='initiative'?combatTiming.initiative:phase.endsWith('Roll')?combatTiming.attack:0;
   if(max){rect(g,118,VH-16,404,2,'#443d38');rect(g,118,VH-16,404*clamp(1-c.timer/max,0,1),2,'#edc37c')}
  }else{
   if(sneak){rect(g,142,VH-36,356,24,'#19352aef');label(g,'SPACE / STRIKE · SNEAK ATTACK',158,VH-19,'#b7e5a8',13)}
   const target=this.interactionTarget();if(!sneak&&target){rect(g,184,VH-36,272,24,'#131723e8');label(g,target.kind==='studio'?'E / USE · '+target.object.d.components.interaction.prompt:target.kind==='door'?'E / USE · OPEN DOOR':'E / USE · OPEN CHEST',194,VH-19,'#ffdb91',13)}
  }
  rect(g,0,0,280,45,'#11131bd9');label(g,c?'ENCOUNTER  ·  ROUND '+c.round:(this.gameProfile?.playerName||this.template.name).toUpperCase()+' · CHAPTER '+(this.gameProfile?this.chapterIndex+1:'I')+' / '+(this.floorIndex+1),12,17,'#e6b86e',13);label(g,c?c.enemy.name+' #'+(c.foes.indexOf(c.enemy)+1)+' · HP '+Math.max(0,c.enemy.hp)+'/'+c.enemy.maxHp:this.floor.name,12,36,'#f3ebdb',c?13:16);
  if(c){const rows=c.order.length?c.order:[{player:true},...c.foes.map(enemy=>({enemy}))];rect(g,0,46,280,22+rows.length*16,'#11131be8');label(g,'INITIATIVE ORDER',12,61,'#e6b86e',11);rows.forEach((entry,i)=>{const active=c.order.length&&i===c.turnIndex,dead=entry.enemy&&entry.enemy.hp<=0;const name=entry.player?'YOU':entry.enemy.name+' #'+(c.foes.indexOf(entry.enemy)+1);label(g,(active?'▶ ':'  ')+hudLine(name,23),12,78+i*16,dead?'#777986':active?'#f8d38a':'#e3dfd5',11);label(g,dead?'OUT':entry.total==null?'…':entry.roll+'+'+entry.bonus+'='+entry.total,205,78+i*16,dead?'#777986':'#d5c0a0',10)})}
  if(c?.initiative&&c.moveMax>0&&c.phase!=='initiativeResult'){
   const isPlayer=c.order[c.turnIndex]?.player;
   rect(g,284,96,170,43,'#11131be8');label(g,(isPlayer?'YOU':'FOE')+' MOVE '+c.moveLeft.toFixed(2)+' / '+c.moveMax.toFixed(2),292,109,'#f0d4a2',11);
   rect(g,292,114,153,5,'#424450');rect(g,292,114,153*clamp(c.moveLeft/c.moveMax,0,1),5,'#9cdbaf');
   label(g,(c.actionAvailable?'ACT ✓':'ACT —')+(isPlayer?(c.bonusAvailable?' · BONUS ✓':' · BONUS —'):''),292,133,c.actionAvailable?'#b9e6b4':'#a6a5a8',10)
  }
  if(c?.reinforcement&&this.t<c.reinforcement.until){const r=c.reinforcement;rect(g,292,48,218,31,'#39291ddd');label(g,'REINFORCEMENT',301,60,'#f4bb70',11);label(g,hudLine(r.name+(r.total==null?' joins':' · INIT '+r.total+' R'+r.round),33),301,73,'#e5ddd0',10)}
  rect(g,0,VH,W,H-VH,'#141722');rect(g,0,VH,W,2,'#c49b65');label(g,hudLine(this.message,44),12,VH+20,'#f7e1b6',14);
  if(!this.gameProfile||this.gameProfile.hud.health){label(g,'HP '+Math.max(0,this.hp)+'/'+this.maxHp,12,VH+43,'#b8ddb1',14);rect(g,105,VH+32,85,10,'#383b45');rect(g,105,VH+32,85*clamp(this.hp/this.maxHp,0,1),10,'#9dbd78')}
  if(!this.gameProfile||this.gameProfile.hud.progression)label(g,'LV '+this.level+' GOLD '+this.gold+' H:'+this.inventory.count('potion'),12,VH+61,'#e7c990',13);
  if(c){label(g,this.guard?'GUARD ACTIVE':c.focus?'FOCUSED +2':'AC '+this.derived.defense+' · ATK +'+this.derived.attack,211,VH+43,this.guard?'#d2ffb3':'#c1b2a0',11);label(g,'F SKILL '+this.skillUses+' · H POTION '+this.inventory.count('potion'),211,VH+61,'#ceb4ef',10);}
  else{
   const visible=this.enemies.filter(e=>inSight(this.map,this.p,e,this.light.radius,this.doors)&&lightStrength(distance(e,this.p),this.light)>.08);
   const danger=visible.reduce((max,e)=>Math.max(max,e.awake?1:e.suspicion||0),0);
   const color=danger>=1?'#f18c7d':danger>=stealthRules.suspicious?'#f3cd81':'#a9d7a2';
   label(g,(this.p.crouched?'CROUCHED':'WALKING')+(groundHeight(this.map,this.p.x,this.p.y)>0?' · STEPS':' · C'),211,VH+35,this.p.crouched?'#a9d7a2':'#b5bac9',11);
   label(g,'NOISE',211,VH+47,'#a3acbd',10);rect(g,251,VH+40,137,7,'#343744');rect(g,251,VH+40,137*this.noiseLevel,7,'#e3ba78');
   label(g,danger>=1?'DETECTED':danger>=stealthRules.investigate?'INVESTIGATING':danger>=stealthRules.suspicious?'SUSPICIOUS':visible.length?'UNAWARE':'NO FOE IN VIEW',211,VH+62,color,10);
   rect(g,304,VH+55,84,7,'#343744');rect(g,304,VH+55,84*danger,7,color);
  }
  const goal=this.unlocked()?(this.seenMarkers.has('exit')?'EXIT OPEN · GREEN MARKER':'EXIT OPEN · EXPLORE TO FIND IT'):this.floor.goal.toUpperCase();
  label(g,hudLine(goal,50),12,H-7,'#b5bac9',12);
  rect(g,398,VH+2,1,H-VH-2,'#54483e');const initiative=c?.phase==='initiative'||c?.phase==='initiativeResult';
  const initEntry=(n,bonus)=>n==null?null:{roll:{roll:n,bonus},at:this.t};
  rollPanel(g,initiative?initEntry(c.initiative?.you,c.initiative?.youMod):this.playerRoll,VH+2,this.t,'YOU',c?.phase==='initiative'||c?.phase==='playerRoll'||c?.phase==='sneakRoll'||c?.phase==='skillRoll',initiative,c?.timer,c?.phase==='sneakRoll'||(c?.phase==='skillRoll'&&!!this.template.skill.advantage),c?.phase==='skillRoll'?this.template.skill.heal:0);
  rollPanel(g,initiative?initEntry(c.initiative?.foe,c.initiative?.foeMod):this.enemyRoll,VH+42,this.t,'FOE',c?.phase==='initiative'||c?.phase==='enemyRoll',initiative,c?.timer);
  if(this.hitFlash>0)rect(g,0,0,W,VH,'rgba(184,37,57,'+this.hitFlash*.8+')');
 }
}
export function drawDepthsArt(g,w,h){
 const f=chapters[0].floors[1],p={x:8.5,y:8.5,angle:0};
 g.save();g.scale(w/W,h/H);
 renderWorld(g,f.map,p,[{x:10.0,y:8.5,sprite:'warden',type:'warden',hp:35,maxHp:35},{x:11.8,y:7.1,sprite:'relic'},{x:9.5,y:7.1,sprite:'torch'},{x:9.5,y:9.3,sprite:'torch'},{x:12.5,y:11.5,sprite:'gate'}],'ember',W,H,lightProfiles.torch,0);
 carriedLight(g,lightProfiles.torch,0,H);sword(g,0,0,H);rect(g,0,0,W,28,'#11131bd9');label(g,'CHAPTER I  ·  THE EMBER SEAL',12,20,'#f5d3a1',16);g.restore();
}




