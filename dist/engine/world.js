// Runtime entities share live component records rather than copying transforms.
// The existing level JSON remains immutable; every run/floor owns its state.
import {StudioRuntime} from '../studio-runtime.js';
import {healthComponent} from './combat.js';
import {copyGrid} from './grid.js';
export class EntityStore{
 constructor(){this.groups=new Map();this.ids=new WeakMap();this.attached=new WeakMap();this.next=0}
 set(role,records){this.groups.set(role,records);return records}
 get(role){return this.groups.get(role)||[]}
 id(record){if(!this.ids.has(record))this.ids.set(record,++this.next);return this.ids.get(record)}
 attach(record,name,component){if(!this.attached.has(record))this.attached.set(record,new Map());this.attached.get(record).set(name,component);return component}
 detach(record,name){return this.attached.get(record)?.delete(name)||false}
 // Return live records plus common components for systems and debugging.
 *query(...required){
  for(const [role,records] of this.groups)for(const record of records){
   const components={transform:record};
   if(record.model||record.visual||record.style||record.sprite)components.mesh=record;
   if(record.solid||record.collision||role==='player'||role==='enemy'||role==='door')components.collider=record;
   if(role==='enemy')components.ai=record;
   if(role==='light')components.light=record;
   if(record.hp!==undefined)components.health=healthComponent(record);
   if(record.components?.interaction)components.interaction=record.components.interaction;
   if(record.components?.animation)components.animation=record.components.animation;
   for(const [name,component] of this.attached.get(record)||[])components[name]=component;
   if(required.every(k=>Object.hasOwn(components,k)))yield {id:this.id(record),role,record,components};
  }
 }
}
export class EngineWorld{
 constructor(floor,{makeDoors,player={},markDoorTiles=false}={}){
  this.floor=floor;this.map=copyGrid(floor.map);this.player={...floor.spawn,...player};
  this.doors=makeDoors(floor);
  if(markDoorTiles)for(const d of this.doors)this.map[Math.floor(d.y)][Math.floor(d.x)]=2;
  this.studio=new StudioRuntime(floor,this.map,this.doors);
  this.entities=new EntityStore();
  this.entities.set('player',[this.player]);this.entities.set('door',this.doors);
  this.entities.set('decoration',floor.decorations||[]);this.entities.set('light',floor.lights||[]);
  this.entities.set('exit',[{...floor.exit}]);
 }
}
