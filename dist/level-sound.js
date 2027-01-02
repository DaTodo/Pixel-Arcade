import {eventSetting} from './level-assets.js';
// Short, one-shot imported effects. All instances are stopped on mute/exit.
export class LevelSound {
 constructor(){this.playing=new Set()}
 stop(){for(const clip of this.playing){clip.pause();clip.src=''}this.playing.clear()}
 play(setting,assets){
  if(!setting||setting.asset==='default')return false;
  if(setting.asset==='mute')return true;
  const asset=assets?.[setting.asset];if(asset?.kind!=='sound')return false;
  try{
   if(this.playing.size>=12){const old=this.playing.values().next().value;old.pause();old.src='';this.playing.delete(old)}
   const a=new Audio(asset.data);a.volume=setting.volume;a.playbackRate=setting.pitch;a.preservesPitch=false;this.playing.add(a);
   const done=()=>this.playing.delete(a);a.addEventListener('ended',done,{once:true});a.addEventListener('error',done,{once:true});a.play().catch(done);return true;
  }catch{return false}
 }
 event(f,event,pos){return this.play(eventSetting(f,event,pos),f?.assetLibrary)}
}
