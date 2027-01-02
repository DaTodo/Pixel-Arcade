import {BEHAVIOR_MODES} from './ai.js';
// Shared compiler for the data every 3D game needs. Modes still validate
// their own item types, enemies, quest flags and specialized rule settings.
import {str,list,num,check,own} from '../level-schema.js';
import {compileAppearance,compileVisual,compileObjectStyle,compileDoorStyles,modelId,compileAudio} from '../level-assets.js';
export function compileEngineFloor(f,at,{game,map,point,doors,assets,required,lockedMessage}){
 return {...compileAppearance(f,map,assets,game),name:str(f.name,at+' name'),story:str(f.story,at+' story'),
  goal:str(f.goal,at+' goal'),theme:f.theme,required,lockedMessage:f.lockedMessage??lockedMessage,map,
  spawn:{...point(f.spawn?.cell,'spawn'),angle:num(f.spawn?.angle??0,at+' spawn angle')},
  doors:compileDoorStyles(f,doors,assets),
  exit:{...point(f.exit,'exit',false,f.exitOffset??[0,0]),...compileObjectStyle(f.exitStyle,assets,'exit')}};
}
export function compileBehavior(value,at){
 if(value===undefined)return {};
 check(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>['mode','speedScale','visionScale','hearingScale'].includes(k)),at+' invalid behavior component');
 const mode=value.mode??'default';check(BEHAVIOR_MODES.includes(mode),at+' unknown behavior mode');
 return {behavior:{mode,speedScale:num(value.speedScale??1,at+' speed multiplier',.25,3),visionScale:num(value.visionScale??1,at+' vision multiplier',.25,3),hearingScale:num(value.hearingScale??1,at+' hearing multiplier',0,3)}};
}
export function compileEnemyPlacement(e,at,{point,assets,enemyStats,dormant=false,audioGame=null}){
 check(own(enemyStats,e.type),at+' unknown enemy '+e.type);const p=point(e.cell,'enemy',false,e.offset??[0,0]);
 if(dormant)check(e.dormant===undefined||typeof e.dormant==='boolean',at+' invalid dormant flag');
 return {type:e.type,...compileBehavior(e.behavior,at),...(dormant&&e.dormant?{dormant:true}:{}),...p,...compileVisual(e.visual),
  ...(e.model?{model:modelId(e.model,assets)}:{}),...(audioGame&&e.audio?{audio:compileAudio(e.audio,assets,audioGame)}:{}),
  angle:num(e.angle??0,at+' enemy angle'),patrol:[p,...list(e.patrol??[],at+' patrol').map(c=>point(c,'patrol'))]};
}
export function compileItemPlacement(e,at,{types,point,assets,alternates=false}){
 check(types.includes(e.type),at+' unknown item '+e.type);
 return {type:e.type,...point(e.cell,'item',false,e.offset??[0,0]),...compileVisual(e.visual),...compileObjectStyle(e.style,assets),
  ...(alternates?{alternates:list(e.alternates??[],at+' alternates').map(c=>point(c,'alternate item'))}:{})};
}
