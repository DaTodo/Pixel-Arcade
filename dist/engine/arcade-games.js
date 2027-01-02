// Registration adds a game to the common 3D startup path. Rules and level
// compilers are intentionally replaceable; the engine core knows neither title.
import {EngineCatalog} from './game-loader.js';
import {DungeonDepths} from '../dungeon-depths.js';
import {AfterBell} from '../after-bell.js';
import {DungeonRenderer} from '../dungeon-renderer.js';
import {BellRenderer} from '../after-bell-renderer.js';
import {loadDungeonData} from '../dungeon-data.js';
import {loadBellData} from '../after-bell-data.js';
export const arcade3D=new EngineCatalog()
 .register('depths',{Game:DungeonDepths,Renderer:DungeonRenderer,loadData:loadDungeonData,allowFallback:true,
  loadingTitle:'DUNGEON DEPTHS',loadingMessage:'Entering the dungeon…',loadingDetail:'Loading the real-time 3D environment.',
  notice:model=>model.renderer?'Local adventure · 3D':'Local adventure · compatibility mode'})
 .register('bell',{Game:AfterBell,Renderer:BellRenderer,loadData:loadBellData,allowFallback:false,
  loadingTitle:'3D HORROR',loadingMessage:'Loading school…',loadingDetail:'Initializing the 3D renderer.',
  notice:()=> 'Local adventure · no ranked score'});
