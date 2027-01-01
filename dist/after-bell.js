// Original single-player school escape. Simulation has no browser dependency.
// ===== WORLD SCALE =====
// Map coordinates are in cells (x east, y south); UNIT converts one cell to 3D meters.
export const BELL_W=17,BELL_H=15,UNIT=2.65;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// ===== LEVEL LAYOUT =====
// 1 = solid wall; 0 = walkable floor. Carve the hallways and rooms into a solid grid.
export function schoolMap(){
 const map=Array.from({length:BELL_H},()=>Array(BELL_W).fill(1));
 const room=(x,y,w,h)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)map[j][i]=0};
 room(7,1,3,13);room(1,7,15,2);
 for(const [x,y] of [[1,1],[11,1],[1,10],[11,10]])room(x,y,5,y===1?5:4);
 for(const [x,y] of [[6,3],[10,3],[6,12],[10,12],[3,6],[13,6],[3,9],[13,9]])room(x,y,1,1);
 return map;
}
// ===== FURNITURE AND INTERACTABLES =====
// These positions are shared by collision, interaction, and the 3D renderer. Edit together with the map.
export const BELL_LOCKERS=[{x:7.14,y:10.5},{x:9.86,y:5.5},{x:1.14,y:7.5},{x:15.86,y:8.5}];
export const BELL_DESKS=[[1.16,2],[1.16,4.4],[5.84,1.6],[11.16,2],[15.84,4.4],[1.16,11],[5.84,12.4],[15.84,11],[11.16,13]];
// A one-cell doorway has solid jambs and a hinged leaf; both actors use the same geometry.
export const BELL_DOOR_CELLS=[[6,3,'x'],[10,3,'x'],[6,12,'x'],[10,12,'x'],[3,6,'y'],[13,6,'y'],[3,9,'y'],[13,9,'y']];
export function makeDoors(){return BELL_DOOR_CELLS.map(([x,y,axis],i)=>({id:'door',index:i,x:x+.5,y:y+.5,axis,open:0,target:0,hold:0,dir:1}))}
// Compute the hinge and moving leaf tip in 2D. open is 0 (shut) to 1 (90 degrees open).
export function doorLeaf(d,open=d.open){
 const h=d.axis==='x'?{x:d.x,y:d.y-.34}:{x:d.x-.34,y:d.y};
 const a=d.axis==='x'?Math.PI/2-d.dir*open*Math.PI/2:d.dir*open*Math.PI/2;
 return [h,{x:h.x+.68*Math.cos(a),y:h.y+.68*Math.sin(a)}];
}
const segDist=(x,y,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a.x-t*dx,y-a.y-t*dy)};
// Test a circular body against the swinging leaf and stationary frame. The radius is in map cells.
export function doorBlocked(d,x,y,r=0,open=d.open){
 const [a,b]=doorLeaf(d,open);if(segDist(x,y,a,b)<r+.023)return true;
 return d.axis==='x'?Math.abs(x-d.x)<r+.055&&Math.abs(y-d.y)>.34-r&&Math.abs(y-d.y)<.60+r:Math.abs(y-d.y)<r+.055&&Math.abs(x-d.x)>.34-r&&Math.abs(x-d.x)<.60+r;
}
function rectHit(x,y,r,cx,cy,hx,hy){return Math.hypot(Math.max(0,Math.abs(x-cx)-hx),Math.max(0,Math.abs(y-cy)-hy))<r}
// Lockers are tall obstacles; desks can obstruct movement and a crouching character’s sight.
export function fixtureBlocked(x,y,r=.20,low=true){
 if(BELL_LOCKERS.some(l=>rectHit(x,y,r,l.x,l.y,.49/(2*UNIT),.68/(2*UNIT))))return true;
 return low&&BELL_DESKS.some(([cx,cy])=>rectHit(x,y,r,cx,cy,.68/(2*UNIT),1.12/(2*UNIT)));
}

// ===== ESCAPE OBJECTIVES AND PATROL ROUTE =====
export const BELL_EXIT={x:8.5,y:1.35},BELL_BREAKER={x:15.15,y:2.5};
export const BELL_PATROL=[{x:8.5,y:2.5},{x:13.5,y:3.5},{x:13.5,y:7.5},{x:8.5,y:8.5},{x:3.5,y:11.5},{x:3.5,y:7.5},{x:8.5,y:4.5}];
const choose=(rng,arr)=>({...arr[Math.min(arr.length-1,Math.floor(rng()*arr.length))]});
export function openCell(map,x,y){return map[Math.floor(y)]?.[Math.floor(x)]===0}
// Grid-only visibility test; the instance sight() method also considers doors and furniture.
export function clearLine(map,a,b){
 const d=dist(a,b),n=Math.max(1,Math.ceil(d/.09));
 for(let i=0;i<=n;i++){const f=i/n;if(!openCell(map,a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f))return false}return true;
}
// Breadth-first search over walkable cells. Returns waypoints at cell centers, excluding the start.
export function route(map,from,to){
 const sx=Math.floor(from.x),sy=Math.floor(from.y),tx=Math.floor(to.x),ty=Math.floor(to.y);
 if(!openCell(map,sx,sy)||!openCell(map,tx,ty))return [];
 const queue=[[sx,sy]],seen=new Map([[sy*BELL_W+sx,null]]);
 for(let i=0;i<queue.length;i++){const [x,y]=queue[i];if(x===tx&&y===ty){const p=[];let k=y*BELL_W+x;while(seen.get(k)!==null){p.push({x:k%BELL_W+.5,y:Math.floor(k/BELL_W)+.5});k=seen.get(k)}return p.reverse()}
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=ny*BELL_W+nx;if(openCell(map,nx,ny)&&!seen.has(k)){seen.set(k,y*BELL_W+x);queue.push([nx,ny])}}}
 return [];
}
// Collision uses axis-separated movement so a character can slide along walls.
export function move(map,p,dx,dy,r=.20,doors=[]){
 const free=(x,y)=>[[-r,-r],[-r,r],[r,-r],[r,r]].every(([a,b])=>openCell(map,x+a,y+b))&&!fixtureBlocked(x,y,r)&&!doors.some(d=>doorBlocked(d,x,y,r));
 if(free(p.x+dx,p.y))p.x+=dx;if(free(p.x,p.y+dy))p.y+=dy;
}
// ===== GAME SIMULATION =====
// This class is UI-independent: main.js supplies input, sound events, HUD and finish callbacks via api.
export class AfterBell{
 // Create a fresh run; p is player, enemy is the hall monitor, rng is injectable for repeatable tests.
 constructor(api,rng=Math.random){
  this.api=api;this.keys=api.keys;this.rng=rng;this.map=schoolMap();this.p={x:8.5,y:12.5,angle:-Math.PI/2,pitch:0};
  this.doors=makeDoors();this.doorNoise=null;this.exertion=0;this.tension=0;this.running=false;this.caught=0;this.enemy={x:8.5,y:2.5,angle:Math.PI/2,state:'PATROL',patrol:0,goal:null,path:[],repath:0,memory:0,walk:0,step:0,look:0,scan:0,pause:0,previousState:'PATROL'};
  // Choose one spawn point for each collectible on every restart.
  this.items=[{id:'key',...choose(rng,[{x:2.5,y:2.5},{x:3.5,y:11.5},{x:4.5,y:4.5}])},{id:'fuse',...choose(rng,[{x:13.5,y:11.5},{x:12.5,y:2.5},{x:14.5,y:12.5}])},{id:'battery',...choose(rng,[{x:2.5,y:11.5},{x:14.5,y:4.5},{x:2.5,y:4.5}])}].map(i=>({...i,taken:false}));
  // Initial stamina, battery and quest state; score is local, not ranked.
  this.flashlight=true;this.battery=100;this.stamina=100;this.crouched=false;this.hidden=false;this.power=false;this.key=false;this.fuse=false;
  this.score=0;this.hp=1;this.elapsed=0;this.over=false;this.message='Find a key and fuse. Restore power. Escape.';this.notice=4;this.lastLight=false;this.step=0;this.alert=0;this.renderer=null;this.quality='medium';
 }
 // Camera orientation uses radians. Limit vertical look to avoid turning upside down.
 look(yaw,pitch=0){if(this.over||this.caught||this.hidden)return;this.p.angle=wrap(this.p.angle+yaw);this.p.pitch=clamp(this.p.pitch-pitch,-1.1,1.1)}
 // Switch movement/visibility stance; the renderer changes eye height.
 toggleCrouch(){if(this.over||this.caught||this.hidden)return;this.crouched=!this.crouched;this.api.stance?.(this.crouched)}
 say(msg){this.message=msg;this.notice=2.7}
 // ===== STEALTH AND LINE OF SIGHT =====
 // Sample along a ray; walls, door leaves and furniture can hide a player.
 sight(a,b,crouched=false,ignore=null){
  if(!clearLine(this.map,a,b))return false;
  const n=Math.max(1,Math.ceil(dist(a,b)/.025));
  for(let i=1;i<n;i++){const f=i/n,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
   if(this.doors.some(d=>d!==ignore&&doorBlocked(d,x,y,.005)))return false;
   if(fixtureBlocked(x,y,.015,crouched)&&!(ignore?.id==='hide'&&Math.hypot(x-ignore.x,y-ignore.y)<.23))return false;
  }return true;
 }
 // ===== DOOR INTERACTION =====
 // Select a direction that swings away from the opening actor, then set an animation target.
 swing(d,target,actor='player'){
  if(d.target===target)return;
  if(target&&d.open<.01){const who=actor==='enemy'?this.enemy:this.p;d.dir=(d.axis==='x'?who.x<d.x:who.y<d.y)?1:-1}
  d.target=target;d.hold=actor==='enemy'?2.8:0;
  this.api.bellEvent?.('door',{x:d.x,y:d.y,opening:!!target});
  if(actor==='player'&&!this.crouched)this.doorNoise={x:d.x,y:d.y,life:1.3};
 }
 // Advance doors by dt seconds; stop a closing/opening leaf before hitting either actor.
 updateDoors(dt){
  for(const d of this.doors){
   if(Math.abs(d.open-d.target)<.001){if(d.hold>0)d.hold=Math.max(0,d.hold-dt);continue}
   const next=clamp(d.open+Math.sign(d.target-d.open)*dt*1.35,0,1);
   // Do not sweep a door through either character; closing waits for clearance.
   if(doorBlocked(d,this.p.x,this.p.y,.20,next)||doorBlocked(d,this.enemy.x,this.enemy.y,.18,next))continue;
   d.open=next;
  }
  if(this.doorNoise){this.doorNoise.life-=dt;if(this.doorNoise.life<=0)this.doorNoise=null}
 }
 // ===== INTERACTION AND QUEST PROGRESSION =====
 // Find an object within reach; players cannot use objects through walls or closed doors.
 nearest(){if(this.hidden)return {id:'unhide',...this.p};const targets=[...this.doors,...this.items.filter(i=>!i.taken),...BELL_LOCKERS.map(l=>({id:'hide',...l})),{id:'breaker',...BELL_BREAKER},{id:'exit',...BELL_EXIT}];return targets.filter(t=>dist(this.p,t)<.93&&this.sight(this.p,t,false,t.id==='door'||t.id==='hide'?t:null)).sort((a,b)=>dist(this.p,a)-dist(this.p,b))[0]}
 prompt(){const t=this.nearest();return t?(t.id==='door'?(t.target?'Close classroom door':'Open classroom door'):({key:'Pick up office key',fuse:'Pick up fuse',battery:'Pick up battery',hide:'Hide in locker',unhide:'Leave locker',breaker:'Restore power',exit:'Open exit'}[t.id])):''}
 // Handle E / USE: collect items, hide, move a door, restore power or exit.
 interact(){
  if(this.over||this.caught)return false;const t=this.nearest();if(!t){this.say('Move closer to an object.');return false}
  if(t.id==='door'){this.swing(t,1-t.target);this.say(t.target?'Door opening':'Door closing');return true}
  if(t.id==='unhide'){this.hidden=false;this.say('Stay quiet.');return true}
  if(t.id==='hide'){if(this.enemy.state==='CHASE'&&dist(this.p,this.enemy)<2.5&&this.sight(this.enemy,this.p,this.crouched)){this.say('It can see you. Break line of sight first.');return false}this.hidden=true;this.say('Hidden — listen for footsteps.');this.api.fx?.('pop');return true}
  if(t.id==='breaker'){if(this.power){this.say('Power is already restored.');return false}if(!this.fuse){this.say('The breaker needs a fuse.');return false}this.power=true;this.score+=250;this.say('Power restored. Find the exit.');this.api.fx?.('pop');return true}
  if(t.id==='exit'){if(!this.key||!this.power){this.say(!this.key?'The exit needs the office key.':'Restore power to unlock the exit.');return false}this.score+=1000+Math.max(0,Math.floor(600-this.elapsed*2));this.over=true;this.api.finish(this.score,{won:true,title:'You escaped!',description:'Time: '+Math.floor(this.elapsed/60)+':'+String(Math.floor(this.elapsed%60)).padStart(2,'0')});return true}
  t.taken=true;if(t.id==='key'){this.key=true;this.score+=100;this.say('Office key found.')}else if(t.id==='fuse'){this.fuse=true;this.score+=100;this.say('Fuse found. Find the breaker in the east classroom.')}else{this.battery=Math.min(100,this.battery+55);this.say('Flashlight recharged.')}this.api.fx?.('pop');return true;
 }
 // ===== HALL MONITOR AI =====
 // Each update evaluates vision, sound, state transitions, pathfinding and actual movement.
 enemyStep(dt,moving,running){
  const e=this.enemy,p=this.p,d=dist(e,p),visible=!this.hidden&&this.sight(e,p,this.crouched),facing=Math.abs(wrap(angle(e,p)-e.angle-e.look))<1.0;
  // Tune detection distance here: flashlight, crouch and field of view affect visibility.
  const spotted=visible&&(d<.85||(facing&&d<(this.flashlight?6.2:this.crouched?2.1:3.5)));
  // Running makes more noise; this is independent of looking directly at the player.
  const heard=!this.hidden&&moving&&(running?d<4.5:!this.crouched&&d<1.6)&&(visible||route(this.map,e,p).length<5);
  const noise=this.doorNoise&&dist(e,this.doorNoise)<4.4;
  // State transitions: a visible player triggers CHASE; noise alone triggers INVESTIGATE.
  if(spotted){e.state='CHASE';e.goal={x:p.x,y:p.y};e.memory=4;e.repath=Math.min(e.repath,.12)}
  else if((heard||noise)&&e.state!=='CHASE'){e.state='INVESTIGATE';e.goal=heard?{x:p.x,y:p.y}:{x:this.doorNoise.x,y:this.doorNoise.y};e.memory=4;e.repath=0}
  else if(e.state==='CHASE'){e.memory-=dt;if(e.memory<=0){e.state='SEARCH';e.memory=6;e.scan=0;e.repath=0}}
  else if(e.state==='INVESTIGATE'||e.state==='SEARCH'){e.memory-=dt;if(e.memory<=0){e.state='PATROL';e.goal=null;e.repath=0}}
  if(e.state!==e.previousState){if(e.state==='CHASE')this.api.bellEvent?.('spotted',{x:e.x,y:e.y});e.previousState=e.state}
  // Progress through the patrol waypoints, occasionally pausing at each one.
  if(e.state==='PATROL'){e.goal=BELL_PATROL[e.patrol];if(dist(e,e.goal)<.35){e.patrol=(e.patrol+1)%BELL_PATROL.length;e.pause=.7+this.rng()*1.2;e.goal=BELL_PATROL[e.patrol];e.repath=0}}
  // Replan periodically instead of running a grid search every frame.
  e.repath-=dt;if(e.repath<=0&&e.goal){e.path=route(this.map,e,e.goal);e.repath=.35}
  let moved=0;
  if(e.state!=='PATROL')e.pause=0;else e.pause=Math.max(0,e.pause-dt);
  if(e.goal&&e.pause<=0){
   while(e.path.length&&dist(e,e.path[0])<.14)e.path.shift();
   const target=this.sight(e,e.goal)&&!this.doors.some(k=>k.open<.96&&segDist(k.x,k.y,e,e.goal)<.5)?e.goal:e.path[0];
   if(target&&dist(e,target)>.08){
    const a=angle(e,target);e.angle=a;
    // Pause at a nearby shut door and request that it open before moving through.
    const door=this.doors.find(k=>dist(e,k)<.95&&Math.abs(wrap(angle(e,k)-a))<1.1&&k.open<.95);
    if(door){if(!door.target)this.swing(door,1,'enemy')}
    // Enemy movement speeds in cells per second. Increase CHASE speed for difficulty.
    else {const speed=e.state==='CHASE'?1.68:e.state==='SEARCH'||e.state==='INVESTIGATE'?.95:.68,step=Math.min(speed*dt,dist(e,target)),before={x:e.x,y:e.y};
     move(this.map,e,Math.cos(a)*step,Math.sin(a)*step,.18,this.doors);moved=dist(before,e);e.walk+=moved;e.step+=moved;
     if(e.step>(e.state==='CHASE'?.42:.55)){e.step=0;this.api.bellEvent?.('enemyStep',{x:e.x,y:e.y,running:e.state==='CHASE'});}
    }
   }else if(e.state==='INVESTIGATE'){e.state='SEARCH';e.memory=5;e.scan=0}
  }
  e.moving=moved>0;e.scan+=dt;e.look=e.state==='SEARCH'?Math.sin(e.scan*2)*.9:e.state==='PATROL'?(e.pause>0?.8:.13)*Math.sin(this.elapsed*2):0;
  this.alert=e.state==='CHASE'?1:Math.max(0,this.alert-dt*.6);
  // ===== ADAPTIVE MUSIC =====
  // Tension is smoothed into the range 0–1; audio.js maps it to music tempo and volume.
  const proximity=clamp(1-d/8,0,1);const threat=e.state==='CHASE'?Math.max(.67,proximity):Math.max(proximity*.78,e.state==='SEARCH'?.35:0);
  this.tension+=(threat-this.tension)*Math.min(1,dt*(threat>this.tension?3:0.75));
  // A close visible player triggers the brief capture animation, then game over.
  if(!this.hidden&&dist(e,p)<.47&&this.sight(e,p,this.crouched)){this.hp=0;this.caught=.01;this.api.bellEvent?.('caught',{x:e.x,y:e.y})}
 }
 // ===== PER-FRAME PLAYER UPDATE =====
 // dt is elapsed seconds, capped at 0.05 so lag does not cause large physics jumps.
 update(dt){
  if(this.over)return;dt=clamp(dt,0,.05);this.elapsed+=dt;
  // Capture cinematic: lock controls, turn towards the monitor, and finish after a short delay.
  if(this.caught){this.caught+=dt;this.running=false;this.tension=1;this.alert=1;this.p.angle=wrap(this.p.angle+wrap(angle(this.p,this.enemy)-this.p.angle)*Math.min(1,dt*12));this.p.pitch+=(.2-this.p.pitch)*Math.min(1,dt*6);
   if(this.caught>=.65){this.over=true;this.api.finish(this.score,{title:'The hall monitor found you',description:'Hide, crouch, turn off your flashlight, and listen for footsteps.'})}return;}
this.notice=Math.max(0,this.notice-dt);this.updateDoors(dt);
  // Flashlight is toggled on the rising edge of the key, not once per held frame.
  const pressed=this.keys.has('Space')||this.keys.has('KeyF');if(pressed&&!this.lastLight&&!this.hidden){if(this.battery>0){this.flashlight=!this.flashlight;this.say(this.flashlight?'Flashlight on':'Flashlight off')}else this.say('Battery empty. Find a spare.')}this.lastLight=pressed;
  // Battery drain per second. A spare battery can recharge it.
  if(this.flashlight&&!this.hidden){this.battery=Math.max(0,this.battery-dt*.40);if(!this.battery){this.flashlight=false;this.say('Flashlight battery depleted.')}}
  // Read forward/back and strafe actions from the shared keyboard/joystick input set.
  const f=Number(this.keys.has('KeyW')||this.keys.has('ArrowUp'))-Number(this.keys.has('KeyS')||this.keys.has('ArrowDown')),s=Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA'));
  if(!this.hidden)this.look((Number(this.keys.has('ArrowRight'))-Number(this.keys.has('ArrowLeft')))*dt*2);
  // Sprinting requires movement, enough stamina and standing stance.
  const moving=!!(f||s)&&!this.hidden,running=moving&&!this.crouched&&this.stamina>3&&(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||this.keys.has('KeyQ'));
  let actualMove=0;this.running=false;
  // Player movement speed (run / crouch / walk) in cells per second. Normalize diagonals.
  if(moving){const v=running?2.20:this.crouched?.70:1.28,n=Math.hypot(f,s),a=this.p.angle;const dx=(Math.cos(a)*f-Math.sin(a)*s)/n*v*dt,dy=(Math.sin(a)*f+Math.cos(a)*s)/n*v*dt;const old={...this.p};move(this.map,this.p,dx,dy,.20,this.doors);actualMove=dist(old,this.p);this.running=running&&actualMove>0;if(actualMove>0){this.step+=actualMove;if(this.step>(running?.72:1.0)){this.step=0;if(!this.crouched)this.api.footstep?.(running)}}}
  // Sprint drains stamina and builds exertion, which controls the heavy breathing effect.
  this.stamina=clamp(this.stamina+(this.running?-20:12)*dt,0,100);this.exertion=clamp(this.exertion+(this.running?.75:-.20)*dt,0,1);this.enemyStep(dt,actualMove>0,this.running);
  this.api.hud?.('KEY '+(this.key?'✓':'—')+' · FUSE '+(this.fuse?'✓':'—'),'POWER '+(this.power?'ON':'OFF')+' · '+Math.floor(this.elapsed)+'s','BAT '+Math.ceil(this.battery)+'%');
 }
 mount(renderer){this.renderer=renderer}
 // ===== HUD AND RENDER BRIDGE =====
 // Draw the WebGL scene first and a transparent 2D HUD/crosshair over it.
 draw(ctx){if(this.renderer)this.renderer.render(this);const w=ctx.canvas?.width||640,h=ctx.canvas?.height||384;ctx.save();ctx.setTransform(w/640,0,0,h/384,0,0);ctx.clearRect(0,0,640,384);
  if(!this.renderer)drawBellArt(ctx,640,384);
  if(this.hidden){ctx.fillStyle='#050608e8';ctx.fillRect(0,0,640,384);ctx.fillStyle='#333b45';for(let x=250;x<395;x+=26)ctx.fillRect(x,65,12,250)}
  if(this.caught){ctx.fillStyle='rgba(46,4,8,'+Math.min(.7,this.caught*.7)+')';ctx.fillRect(0,0,640,384)}
  if(this.alert){ctx.strokeStyle='rgba(199,41,43,'+(.28+.18*Math.sin(this.elapsed*7))+')';ctx.lineWidth=14;ctx.strokeRect(0,0,640,384)}
  ctx.strokeStyle='#ffffffaa';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(316,192);ctx.lineTo(324,192);ctx.moveTo(320,188);ctx.lineTo(320,196);ctx.stroke();
  ctx.fillStyle='#0b0f14c9';ctx.fillRect(90,350,460,30);ctx.fillStyle='#a8c3b8';ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.fillText(this.prompt()?'E / USE · '+this.prompt():this.notice>0?this.message:this.enemy.state==='CHASE'?'RUN — IT SEES YOU':this.enemy.state==='INVESTIGATE'?'IT HEARD SOMETHING — STAY QUIET':this.enemy.state==='SEARCH'?'IT IS SEARCHING — STAY HIDDEN':'Find the key, fuse and breaker',320,369);
  ctx.textAlign='left';ctx.fillStyle='#0a0e14c9';ctx.fillRect(8,8,123,42);ctx.font='bold 11px monospace';ctx.fillStyle='#e7e7de';ctx.fillText('FLASH '+Math.ceil(this.battery)+'%',15,22);ctx.fillText('STAMINA '+Math.ceil(this.stamina)+'%',15,36);ctx.fillStyle='#78b995';ctx.fillRect(15,40,106*this.stamina/100,3);ctx.restore();
 }
 // Release the renderer when leaving or restarting the game.
 dispose(){this.renderer?.dispose();this.renderer=null}
}
// ===== GAME CARD / FALLBACK ART =====
// Procedural Canvas illustration used before WebGL initializes.
export function drawBellArt(g,w,h){
 g.save();g.scale(w/640,h/384);const grad=g.createLinearGradient(0,0,0,384);grad.addColorStop(0,'#11191e');grad.addColorStop(.53,'#34444a');grad.addColorStop(1,'#070b0f');g.fillStyle=grad;g.fillRect(0,0,640,384);
 const poly=(color,pts)=>{g.fillStyle=color;g.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=pts[i];i?g.lineTo(x,y):g.moveTo(x,y)}g.closePath();g.fill()};
 poly('#25353a',[[0,0],[276,151],[276,222],[0,384]]);poly('#1c282f',[[640,0],[364,151],[364,222],[640,384]]);
 for(const [x,x2] of [[0,110],[110,198],[198,250]]){const u=276+(x-276)*.11,v=276+(x2-276)*.11;poly('#34464d',[[x,43],[x2,78],[x2,304],[x,363]]);g.strokeStyle='#18252b';g.strokeRect(x+7,100,Math.max(1,x2-x-15),165);g.fillStyle='#72827b';g.fillRect(x2-22,171,7,6)}
 for(let i=0;i<5;i++){let y=214+i*i*7;g.strokeStyle='#17252b';g.beginPath();g.moveTo(0,y);g.lineTo(640,y);g.stroke()}
 g.fillStyle='#b1c9bd';g.fillRect(272,48,96,7);g.fillStyle='#d5cdb4';g.fillRect(298,137,44,13);g.fillStyle='#111719';g.font='bold 10px monospace';g.fillText('EXIT',308,147);g.fillStyle='#12181c';g.fillRect(301,165,34,64);
 g.fillStyle='#7f8b89';g.beginPath();g.arc(318,168,9,0,Math.PI*2);g.fill();g.fillStyle='#15191d';g.fillRect(306,178,24,39);g.fillRect(307,216,8,20);g.fillRect(321,216,8,20);
 const v=g.createRadialGradient(320,187,43,320,187,350);v.addColorStop(0,'#0000');v.addColorStop(1,'#020409ef');g.fillStyle=v;g.fillRect(0,0,640,384);g.restore();
}
