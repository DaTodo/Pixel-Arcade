import {arcade3D} from '../engine/arcade-games.js';
import {start3DGame} from '../engine/game-loader.js';
import {compileProject,playtestKey} from '../level-editor/editor-core.js';
import {GameInput,joystickAt} from '../game-input.js';
import {LevelSound} from '../level-sound.js';
import {BellAudio} from '../after-bell-audio.js';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const canvas=$('world'),ctx=canvas.getContext('2d'),input=new GameInput(),sounds=new LevelSound(),bellAudio=new BellAudio();
let project,data,model,mode='loading',audio,enabled=false,generation=0,last=performance.now(),drag=null,bagResume=false;
const privateTest=params.get('preview')==='1',isBell=()=>project?.game==='bell',settings=()=>data?.gameSettings;
const clear=()=>{input.clear();drag=null;$('stick').style.transform='translate(-50%,-50%)';if(document.pointerLockElement)document.exitPointerLock?.()};
function overlay(title,message,button='Play',action=start){clear();$('overlay').hidden=false;$('overlayTitle').textContent=title;$('overlayText').textContent=message;$('start').textContent=button;$('start').disabled=!action;$('start').onclick=action}
function active(){return mode==='playing'&&model}
function event(kind,pos){return enabled&&sounds.event(model?.floor,kind,pos,model?.p,audio)}
function beep(kind){if(!enabled||!audio)return;try{const o=audio.createOscillator(),g=audio.createGain();o.type=kind==='hit'?'triangle':'sine';o.frequency.setValueAtTime(kind==='hit'?100:420,audio.currentTime);o.frequency.exponentialRampToValueAtTime(65,audio.currentTime+.1);g.gain.setValueAtTime(.045,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.12);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.13)}catch{}}
function finish(score,result){mode='over';sounds.stop();bellAudio.stop();$('pause').disabled=true;overlay(result?.title||'Game over',(result?.description||'')+(settings()?.hud.score?' · Score '+score:''),'Play again',start)}
const api={keys:input.keys,fx:kind=>{if(!event(kind,model?.p))beep(kind)},levelFx:event,studioSound:(a,e)=>{if(enabled)sounds.play({asset:a.asset,volume:a.volume,pitch:1},model?.floor.assetLibrary,{source:e,listener:model?.p,context:audio})},footstep:running=>bellAudio.playerStep(running),bellEvent:(kind,pos)=>{if(!event(kind,pos))bellAudio.event(kind,pos,model)},hud(){},finish,stance:v=>$('crouch').textContent=v?'Stand':'Crouch',chapter:(title,floor,message)=>{mode='story';sounds.stop();overlay(title+' · '+floor,message,'Continue',resume)}};
function resume(){clear();mode='playing';$('pause').textContent='Pause';$('pause').disabled=false;$('overlay').hidden=true;last=performance.now()}
function pause(){if(mode==='playing'){mode='paused';sounds.stop();bellAudio.stop();$('pause').textContent='Resume';overlay('Paused','Your game is right where you left it.','Resume',resume)}else if(mode==='paused')resume()}
async function start(){const epoch=++generation;mode='loading';model?.dispose();model=null;sounds.stop();overlay('Loading game','Preparing the 3D world…','Loading',null);
 try{
  const base=arcade3D.get(project.game);const result=await start3DGame({...base,allowFallback:false},{api,host:$('screen'),options:{classId:settings()?.classId},quality:'medium',loadData:()=>data,isCurrent:()=>generation===epoch});if(!result)return;
  model=result.model;resume();model.update(0);model.draw(ctx);updateHud()
 }catch(e){if(epoch!==generation)return;mode='ready';overlay('3D unavailable','WebGL and network access are required. '+e.message,'Try again',start)}
}
function updateHud(){
 if(!model)return;const h=settings()?.hud,stats=[model.floor.name];
 if(isBell()){stats.push('Key '+(model.key?'✓':'—'),'Fuse '+(model.fuse?'✓':'—'),'Battery '+Math.ceil(model.battery)+'%')}
 else{if(h?.health??true)stats.push('HP '+Math.ceil(model.hp)+' / '+model.maxHp);if(settings()?.stamina>0)stats.push('Stamina '+Math.ceil(model.stamina));if(h?.progression??true)stats.push('Level '+model.level);if(h?.score??true)stats.push('Score '+model.score)}
 if(settings()?.combat==='turns'||!settings()&&!isBell())stats.push(model.encounter?(model.canAct()?'Your action':'Combat · '+model.encounter.phase):'Exploration');
 const text=stats.join('  ·  ');if($('hud').textContent!==text)$('hud').textContent=text;
 const turn=!!model.encounter;if(!isBell()){for(const id of ['turn','guard','skill'])$(id).hidden=!turn;$( 'turn').disabled=turn&&model.encounter.phase!=='player';for(const id of ['guard','skill'])$(id).disabled=turn&&!model.canAct()}
}
function frame(now){const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;if(active()){model.update(dt);model.draw(ctx);if(mode==='playing'&&!model.renderer){mode='ready';sounds.stop();overlay('3D unavailable','Graphics context lost. Restart the game to restore the 3D scene.','Restart',start)}updateHud();if(mode==='playing'&&enabled){sounds.sync(model.floor,model.p,audio);if(isBell())bellAudio.sync(audio,true,model,dt)}}requestAnimationFrame(frame)}
function doAction(fn){if(active())fn(model)}
$('pause').onclick=$('pauseTouch').onclick=pause;$('use').onclick=()=>doAction(m=>m.interact());$('crouch').onclick=()=>doAction(m=>m.toggleCrouch());$('attack').onclick=()=>doAction(m=>m.requestStrike?.());$('turn').onclick=()=>doAction(m=>m.endPlayerTurn?.());$('guard').onclick=()=>doAction(m=>m.startGuard?.());$('skill').onclick=()=>doAction(m=>m.startSkill?.());$('potion').onclick=()=>doAction(m=>m.usePotion?.());
$('sound').onclick=async()=>{enabled=!enabled;if(enabled){try{audio ||= new (window.AudioContext||window.webkitAudioContext)();await audio.resume();if(isBell())bellAudio.prime(audio)}catch{}}else{sounds.stop();bellAudio.stop()}$('sound').textContent='Sound: '+(enabled?'on':'off')};
$('exitFullscreen').onclick=()=>document.exitFullscreen?.();document.addEventListener('fullscreenchange',()=>{$('exitFullscreen').hidden=!document.fullscreenElement});
$('fullscreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else $('cabinet').requestFullscreen?.().catch(()=>{})};
function openBag(){if(!model||!['playing','paused'].includes(mode))return;bagResume=mode==='playing';mode='bag';clear();sounds.stop();const root=$('bagItems');root.replaceChildren();
 for(const i of model.inventory?.sheet().items||[]){const row=document.createElement('div');row.className='bag-row';const name=document.createElement('span');name.textContent=i.name+' ×'+i.count;row.append(name);if(i.slot==='consumable'&&model.usePotion){const b=document.createElement('button');b.textContent='Use';b.onclick=()=>{model.usePotion();$('bag').close()};row.append(b)}else if(model.equipItem&&['weapon','armor','trinket'].includes(i.slot)){const b=document.createElement('button');b.disabled=model.inventory.equipped[i.slot]===i.id||!!model.encounter;b.textContent=b.disabled?'Equipped / locked':'Equip';b.onclick=()=>{model.equipItem(i.id);$('bag').close()};row.append(b)}root.append(row)}if(!root.childNodes.length)root.textContent='No items collected.';$('bag').showModal()}
$('inventory').onclick=$('inventoryTouch').onclick=openBag;$('closeBag').onclick=()=>$('bag').close();$('bag').onclose=()=>{if(bagResume)resume();else{mode='paused';overlay('Paused','Your game is right where you left it.','Resume',resume)}};
const supported=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','KeyZ','KeyF','KeyQ','KeyR','KeyH','KeyG','KeyT','KeyV','KeyB','KeyX','KeyC','KeyE','KeyI','KeyP']);
addEventListener('keydown',e=>{if(!supported.has(e.code)||e.target.matches?.('input,textarea,select'))return;if(!active())return;e.preventDefault();if(!e.repeat){if(e.code==='KeyE'){model.interact();return}if(e.code==='KeyC'){model.toggleCrouch();return}if(e.code==='KeyI'&&!$('inventory').hidden){openBag();return}if(e.code==='KeyP'){pause();return}}input.keyDown(e.code)});
addEventListener('keyup',e=>input.keyUp(e.code));addEventListener('blur',()=>{if(active())pause();else clear()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&active())pause()});
function hold(button,code){button.onpointerdown=e=>{if(!active())return;e.preventDefault();button.setPointerCapture(e.pointerId);input.setPointer(e.pointerId,[code])};for(const k of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(k,e=>input.releasePointer(e.pointerId))}
hold($('sprint'),'ShiftLeft');hold($('light'),'KeyF');
const joy=$('joystick');function moveJoy(e){if(!active())return;const v=joystickAt(e.clientX,e.clientY,joy.getBoundingClientRect(),true);input.setPointer(e.pointerId,v.keys);$('stick').style.transform='translate(calc(-50% + '+v.x*26+'px),calc(-50% + '+v.y*26+'px))'}
joy.onpointerdown=e=>{e.preventDefault();joy.setPointerCapture(e.pointerId);moveJoy(e)};joy.onpointermove=e=>{if(joy.hasPointerCapture(e.pointerId))moveJoy(e)};for(const k of ['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(k,e=>{input.releasePointer(e.pointerId);$('stick').style.transform='translate(-50%,-50%)'});
canvas.onpointerdown=e=>{if(!active())return;e.preventDefault();if(e.pointerType==='mouse'&&document.pointerLockElement!==canvas){canvas.requestPointerLock?.()?.catch?.(()=>{});return}if(e.pointerType==='mouse'){if(isBell())model.interact();else model.requestStrike?.();return}canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY}};
canvas.onpointermove=e=>{if(!active())return;if(document.pointerLockElement===canvas){model.look(e.movementX*.003,e.movementY*.003);return}if(drag?.id===e.pointerId){model.look((e.clientX-drag.x)*.006,(e.clientY-drag.y)*.006);drag.x=e.clientX;drag.y=e.clientY}};
for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,()=>drag=null);
async function init(){
 try{if(privateTest){project=JSON.parse(sessionStorage.getItem(playtestKey)||'null');if(!project)throw Error('Start a playtest in Game Studio first.');$('backStudio').hidden=false;$('backStudio').href='/level-editor/?game='+project.game+(params.get('project')?'&project='+encodeURIComponent(params.get('project')):'');import('../owner-session.js').catch(()=>{})}
 else{const id=params.get('game');if(!/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(id||''))throw Error('Choose a game from the arcade.');const response=await fetch('/api/studio-games/'+id,{cache:'no-store'});if(!response.ok)throw Error('This game is unavailable or has been unpublished.');project=(await response.json()).project}
 data=compileProject(project);const profile=settings();$('title').textContent=project.title||'Adventure';document.title=$('title').textContent+' | RetroPlayForge';$('description').textContent=profile?.description||'Explore, solve objectives and reach the exit.';
 $('inventory').hidden=$('inventoryTouch').hidden=profile?.hud.inventory===false;$('sprint').hidden=!isBell()&&!(profile?.stamina>0);$('attack').hidden=isBell()||profile?.combat==='none';$('potion').hidden=isBell()||profile?.combat==='none';$('light').hidden=!isBell();$('status').textContent=privateTest?'Private Studio playtest · no scores saved':(['127.0.0.1','localhost'].includes(location.hostname)?'Local demo release · not online':'Community game · unranked');$('help').textContent='WASD / joystick to move · drag or click to lock mouse · E Use · C Crouch'+($('attack').hidden?'':' · Space Attack')+($('sprint').hidden?'':' · Shift Sprint')+($('inventory').hidden?'':' · I Inventory')+(isBell()?' · F Light':'');
 mode='ready';overlay(project.title||'Ready',data.chapters[0].opening,'Start game',start)
 }catch(e){mode='error';overlay('Unable to open game',e.message,'Unavailable',null)}
}
requestAnimationFrame(frame);init();
