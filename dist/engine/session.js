// Common simulation lifecycle. Subclasses are game rules, not separate engines.
import {EngineWorld} from './world.js';
import {healthComponent} from './combat.js';
import {clamp,localDisplacement} from './grid.js';
export class Engine3D{
 constructor(api,rng=Math.random){
  this.api=api;this.keys=api.keys;this.rng=rng;this.score=0;this.over=false;
  this.elapsed=0;this.renderer=null;this.quality='medium';this.systems=new Map();
 }
 // Legacy RPG UI uses t; horror uses elapsed. Both refer to one clock.
 get t(){return this.elapsed}
 set t(value){this.elapsed=value}
 loadWorld(floor,options){this.world=new EngineWorld(floor,options);this.attachPlayerComponents();return this.world}
 attachPlayerComponents(){
  // Health and inventory are owned by the rule module, but systems query
  // the same live state regardless of the current game or player transform.
  const run=this;
  this.entities.attach(this.p,'health',healthComponent(run));
  this.studio.inventory=this.inventory;
  if(this.inventory)this.entities.attach(this.p,'inventory',this.inventory);
 }
 get floor(){return this.world.floor}
 get map(){return this.world.map}
 get p(){return this.world.player}
 set p(record){this.world.player=record;this.entities.set("player",[record]);this.attachPlayerComponents()}
 get doors(){return this.world.doors}
 get studio(){return this.world.studio}
 get entities(){return this.world.entities}
 get exit(){return this.entities.get('exit')[0]}
 set exit(record){this.entities.set('exit',[record])}
 get items(){return this.entities.get('item')}
 set items(records){this.entities.set('item',records)}
 get enemies(){return this.entities.get('enemy')}
 set enemies(records){this.entities.set('enemy',records)}
 get enemy(){return this.enemies[0]}
 set enemy(record){this.enemies=[record]}
 get chests(){return this.entities.get('chest')}
 set chests(records){this.entities.set('chest',records)}
 down(...codes){return codes.some(c=>this.keys.has(c))}
 movementInput(){return {forward:+this.down('KeyW','ArrowUp')-+this.down('KeyS','ArrowDown'),strafe:+this.down('KeyD')-+this.down('KeyA'),turn:+this.down('ArrowRight')-+this.down('ArrowLeft')}}
 displacement(forward,strafe,travel){return localDisplacement(this.p.angle,forward,strafe,travel)}
 studioTarget(canReach){return this.studio.target(this.p,canReach,this.floor.playerSettings?.interactionRange??3)}
 unlocked(){return (!this.floor.requireStudioGoal||this.studio.goal)&&this.studio.objectiveReady()&&(this.floor.required||[]).every(flag=>this[flag]===true)}
 updateStudio(dt=0){if(!this.over)this.studio.update(this.p,this,this.studioCallbacks(),dt)}
 // Trusted game code can register reusable systems around the rule tick.
 // Studio JSON is still restricted to validated declarative actions.
 addSystem(name,system){if(this.systems.has(name)||!system||typeof system.update!=='function'||!['before','after'].includes(system.phase??'after'))throw Error('Invalid or duplicate system: '+name);this.systems.set(name,system);return system}
 removeSystem(name){return this.systems.delete(name)}
 update(dt){
  if(this.over)return;dt=Number.isFinite(dt)?clamp(dt,0,.05):0;this.elapsed+=dt;
  for(const system of this.systems.values())if(system.phase==='before')system.update(this,dt);
  if(!this.over)this.stepFrame(dt);
  for(const system of this.systems.values())if((system.phase??'after')==='after')system.update(this,dt);
 }
 mount(renderer){if(this.renderer&&this.renderer!==renderer)this.renderer.dispose();this.renderer=renderer}
 dispose(){this.renderer?.dispose();this.renderer=null}
}
