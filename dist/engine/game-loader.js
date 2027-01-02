// One startup lifecycle for all registered 3D games. The arcade owns menus,
// save/ranking policy and the current-run token; this loader owns graphics,
// validated level data, engine creation, and failure cleanup.
import {Engine3D} from './session.js';
import {loadThree} from './scene.js';
export class EngineCatalog{
 constructor(){this.profiles=new Map()}
 register(id,profile){
  if(this.profiles.has(id)||typeof profile.Game!=='function'||!(profile.Game.prototype instanceof Engine3D)||typeof profile.Renderer!=='function'||typeof profile.loadData!=='function')throw Error('Invalid or duplicate 3D game profile: '+id);
  this.profiles.set(id,Object.freeze({...profile}));return this
 }
 get(id){return this.profiles.get(id)}
}
export async function start3DGame(profile,{api,host,options={},quality='medium',rng=Math.random,loadData=profile.loadData,loadGraphics=loadThree,isCurrent=()=>true,onGraphicsError=()=>{}}){
 const graphics=Promise.resolve().then(loadGraphics).catch(error=>{if(!profile.allowFallback)throw error;onGraphicsError(error);return null});
 const [T,data]=await Promise.all([graphics,Promise.resolve().then(loadData)]);
 if(!isCurrent())return null;
 let model;
 try{
  model=new profile.Game(api,rng,{...options,data});model.quality=quality;
  if(T)try{model.mount(new profile.Renderer(T,host,model))}catch(error){if(!profile.allowFallback)throw error;onGraphicsError(error)}
  if(!T&&!profile.allowFallback)throw Error('WebGL unavailable');
  return {model,data};
 }catch(error){model?.dispose();throw error}
}
