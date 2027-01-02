import {eventSetting} from './level-assets.js';
// Spatial audio uses map cells; radius 0 preserves the previous non-spatial behavior.
export function spatialMix(source,listener,range){
 if(!range||!source||!listener)return {gain:1,pan:0};
 const dx=source.x-listener.x,dy=source.y-listener.y,d=Math.hypot(dx,dy);
 return {gain:Math.max(0,1-d/range)**2,pan:d?Math.sin(Math.atan2(dy,dx)-(listener.angle||0)):0};
}
export function chooseEffect(setting,rng=Math.random){
 const asset=setting.alternate&&rng()<.5?setting.alternate:setting.asset;
 const pitch=Math.max(.5,Math.min(2,setting.pitch*(1+(rng()*2-1)*(setting.variation||0))));
 return {asset,pitch};
}
export class LevelSound {
 constructor(){this.playing=new Set();this.zones=new Map();this.failedZones=new Set();this.floor=null}
 close(v){if(!v)return;v.clip.pause();v.clip.src='';try{v.source?.disconnect();v.gain?.disconnect();v.pan?.disconnect()}catch{}}
 stop(){for(const v of this.playing)this.close(v);this.playing.clear();for(const v of this.zones.values())this.close(v);this.zones.clear();this.failedZones.clear();this.floor=null}
 voice(asset,pitch,context,loop=false){
  const clip=new Audio(asset.data);clip.loop=loop;clip.playbackRate=pitch;clip.preservesPitch=false;const v={clip};
  if(context?.state==='running')try{v.source=context.createMediaElementSource(clip);v.gain=context.createGain();v.source.connect(v.gain);if(context.createStereoPanner){v.pan=context.createStereoPanner();v.gain.connect(v.pan);v.pan.connect(context.destination)}else v.gain.connect(context.destination)}catch{try{v.source?.disconnect();v.gain?.disconnect();v.pan?.disconnect()}catch{};if(v.source){clip.src='';return null}}
  return v;
 }
 mix(v,volume,pan){if(v.gain){v.gain.gain.value=Math.max(0,Math.min(1,volume));if(v.pan)v.pan.pan.value=pan}else v.clip.volume=Math.max(0,Math.min(1,volume))}
 play(setting,assets,{source,listener,context}={}){
  if(!setting||setting.asset==='default')return false;
  if(setting.asset==='mute')return true;
  const choice=chooseEffect(setting),asset=assets?.[choice.asset];if(asset?.kind!=='sound')return false;
  const mix=spatialMix(source,listener,setting.range);if(!mix.gain)return true;
  try{
   if(this.playing.size>=12){const old=this.playing.values().next().value;this.close(old);this.playing.delete(old)}
   const v=this.voice(asset,choice.pitch,context);if(!v)return false;this.mix(v,setting.volume*mix.gain,mix.pan);this.playing.add(v);
   const done=()=>{this.playing.delete(v);this.close(v)};v.clip.addEventListener('ended',done,{once:true});v.clip.addEventListener('error',done,{once:true});v.clip.play().catch(done);return true;
  }catch{return false}
 }
 event(f,event,pos,listener,context){return this.play(eventSetting(f,event,pos),f?.assetLibrary,{source:pos,listener,context})}
 // Only start loops while inside their radius; cap concurrent zones and stop on exit.
 sync(f,listener,context){
  if(f!==this.floor){for(const v of this.zones.values())this.close(v);this.zones.clear();this.failedZones.clear();this.floor=f}
  const wanted=(f?.soundZones||[]).map((z,i)=>({i,z,...spatialMix(z,listener,z.range)})).filter(v=>v.gain>0).sort((a,b)=>b.gain-a.gain).slice(0,4);
  for(const [i,v] of this.zones)if(!wanted.some(w=>w.i===i)){this.close(v);this.zones.delete(i)}
  for(const i of this.failedZones)if(!wanted.some(w=>w.i===i))this.failedZones.delete(i);
  for(const {i,z,gain,pan} of wanted){
   if(this.failedZones.has(i))continue;
   let v=this.zones.get(i);
   if(!v){const asset=f.assetLibrary?.[z.asset];if(!asset)continue;try{v=this.voice(asset,z.pitch,context,true);if(!v)continue;this.zones.set(i,v);this.mix(v,z.volume*gain,pan);v.clip.play().catch(()=>{if(this.zones.get(i)===v){this.close(v);this.zones.delete(i);this.failedZones.add(i)}})}catch{continue}}
   this.mix(v,z.volume*gain,pan);
  }
 }
}
