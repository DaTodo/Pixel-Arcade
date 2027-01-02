import {LevelSound} from './level-sound.js';
import {MarshAudio} from './marsh-audio.js';
// ===== MODULE IMPORTS =====
// The arcade shell connects the HTML, input, models, graphics, audio and account system.
import {BellAudio} from './after-bell-audio.js';
import {loadThree,BellRenderer} from './after-bell-renderer.js';
import {DungeonRenderer} from './dungeon-renderer.js';
import {loadDungeonData} from './dungeon-data.js';
import {loadBellData} from './after-bell-data.js';
import {readPlaytest} from './level-editor/editor-core.js';
import {W,H,games,drawArt} from './games.js';
import {characterClasses,getClass,describeCharacter,attributes,attributeNames} from './dungeon-characters.js';
import {GameInput,joystickAt,landscapeAction} from './game-input.js';
import {gamePath} from './game-pages.js';
import {ageEligibility,guestBlocked,blockGuestSignup} from './age-screen.js';
import {CaptchaGate,createTurnstileLoader,captchaOptions} from './turnstile.js';
import {turnstileSiteKey} from './turnstile-config.js';
import {connectCloud,ArcadeCloud,cloudConfigured,signupMetadata} from './cloud.js';
// ===== SHARED GAME STATE AND CANVAS =====
// $ is a shorthand for finding HTML elements by id; ctx is the shared 2D drawing context.
const $=id=>document.getElementById(id), canvas=$('playfield'), ctx=canvas.getContext('2d');
let joystickPointer=null;
// Combine keyboard and touch sources into one held-key Set that all game models read.
const input=new GameInput(held=>{if(joystickPointer!==null&&!input.pointers.has(joystickPointer)){joystickPointer=null;paintJoystick(0,0);if(active?.id==='marsh')model?.setJoystick(0,0,false)}for(const b of document.querySelectorAll('[data-key]'))b.classList.toggle('held',held.has(b.dataset.key))});
const keys=input.keys;
// Editor tests run locally and never update official scores.
const studioParams=new URLSearchParams(location.search);
const editorPlaytest=new URLSearchParams(location.search).get('playtest')==='1'&&['bell','depths'].includes(document.body.dataset.gamePage);
const editorData=async(game,loader)=>editorPlaytest?{...readPlaytest(game,sessionStorage),source:'editor'}:loader();
ctx.imageSmoothingEnabled=false;
// active is the selected game definition; model is the run instance; mode is the UI state.
let active=null,model=null,mode='idle',last=performance.now(),sound=false,audio=null,upgradePending=false;
// Serialize cloud actions and use runEpoch to discard stale asynchronous results.
let cloudQueue=Promise.resolve(),runEpoch=0,localRunNotice='',selectedClass='warrior',sheetMode=null;
function queueCloud(task){const result=cloudQueue.then(task);cloudQueue=result.catch(()=>{});return result}
let cloud=null,cloudRun=null,scoreTab='personal',authMode='login',recovery=false,boardRequest=0,cloudReady=false;
// ===== LOCAL RECORDS AND SOUND SETTINGS =====
// Device scores/preferences live in localStorage, independently of online records.
let records={};
try{records=JSON.parse(localStorage.getItem('pixel-arcade-scores')||'{}')||{};sound=localStorage.getItem('pixel-arcade-sound')==='true'}catch{}
function save(){try{localStorage.setItem('pixel-arcade-scores',JSON.stringify(records));localStorage.setItem('pixel-arcade-sound',sound)}catch{}}
// Marsh Hunter now counts ducks, so keep legacy point totals separate.
function scoreKey(id){return id==='marsh'?'marsh-ducks-v1':id}
function best(id){return Math.max(0,Number(records[scoreKey(id)])||0)}
function record(score){if(editorPlaytest){$('best').textContent='EDITOR PLAYTEST';return}if(active&&score>best(active.id)){records[scoreKey(active.id)]=score;save()}if(active)$('best').textContent='BEST '+best(active.id)}
// Short legacy arcade sound effects, used by the original Canvas games.
function tone(kind){if(!sound||!audio||audio.state!=='running')return;try{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type='square';o.frequency.setValueAtTime(kind==='shoot'?340:kind==='hit'?100:620,t);o.frequency.exponentialRampToValueAtTime(kind==='pop'?250:kind==='hit'?55:200,t+.07);g.gain.setValueAtTime(.025,t);g.gain.exponentialRampToValueAtTime(.001,t+.08);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.085)}catch{}}
// Dungeon Depths uses a looped ambience track; BellAudio separately handles 3D horror.
const ambience=new Audio();ambience.loop=true;ambience.volume=.20;ambience.preload="none";let ambienceWanted=false;
function syncAmbience(){const wanted=sound&&active?.id==="depths"&&mode==="running"&&!document.hidden;if(wanted===ambienceWanted)return;ambienceWanted=wanted;if(wanted){if(!ambience.getAttribute('src'))ambience.src="/dungeon-ambience.ogg";ambience.play().catch(()=>{})}else ambience.pause()}
function releaseMouse(){if(document.pointerLockElement===canvas)document.exitPointerLock?.()}
const bellAudio=new BellAudio();
const levelSound=new LevelSound();
function levelFx(kind,pos){return !!(sound&&mode==='running'&&!document.hidden&&['depths','bell'].includes(active?.id)&&levelSound.event(model?.floor,kind,pos,model?.p,audio))}
const marshAudio=new MarshAudio();
function syncMarshAudio(){marshAudio.sync(audio,sound&&active?.id==='marsh'&&mode==='running'&&!document.hidden)}
function bellStep(running){if(!levelFx('footstep',model?.p))bellAudio.playerStep(running)}
function syncBellAudio(dt=0){if(!sound||mode!=='running'||document.hidden||!['depths','bell'].includes(active?.id))levelSound.stop();else levelSound.sync(model?.floor,model?.p,audio);bellAudio.sync(audio,sound&&active?.id==='bell'&&mode==='running'&&!document.hidden,model,dt)}
function updateSound(){$('focusBellSound').textContent=sound?'Sound on':'Sound off';$('focusBellSound').setAttribute('aria-pressed',String(sound));$('sound').textContent='Sound: '+(sound?'on':'off');$('sound').setAttribute('aria-pressed',String(sound))}
$('sound').onclick=()=>{sound=!sound;if(sound){try{audio ||=new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}}updateSound();save();syncAmbience();syncBellAudio();syncMarshAudio();if(sound&&active?.id==='bell'&&mode==='running')bellAudio.prime(audio)};
$('focusBellSound').onclick=()=>$('sound').click();
updateSound();
// ===== GAME LIBRARY AND LEADERBOARDS =====
// Generate the game cards from the registry (games.js).
function renderLibrary(){$('gameGrid').innerHTML=games.map(g=>'<article class="gameCard"><a class="cover" href="'+gamePath(g.id)+'" aria-label="Play '+g.title+'"><canvas id="cover-'+g.id+'" width="320" height="180" aria-hidden="true"></canvas><span class="genre">'+g.genre+'</span></a><div class="cardBody"><h3><a class="gameNameLink" href="'+gamePath(g.id)+'">'+g.title+'</a></h3><p>'+g.details+'</p><div class="cardBottom"><span class="record">BEST <b>'+best(g.id).toLocaleString()+'</b></span><a class="playButton" href="'+gamePath(g.id)+'">▶ Play</a></div></div></article>').join('');for(let g of games){let c=$('cover-'+g.id);drawArt(c.getContext('2d'),g.id,c.width,c.height)}}
function renderScores(){
 $('scoresSub').textContent=cloud?.username?'Your device and cloud records.':'Device records are available without an account.';
 $('scoreList').replaceChildren();for(const g of games){let row=document.createElement('article');row.className='scoreRow';let info=document.createElement('div');let name=document.createElement('h3');name.textContent=g.title;let local=document.createElement('p');local.textContent=g.ranked===false?'Local adventure · device best':cloud?.username?'Device: '+best(g.id).toLocaleString()+' · Cloud best':'Personal best on this device';info.append(name,local);let value=document.createElement('strong');value.textContent=cloud?.username&&g.ranked!==false?(cloud.bests[g.id]??0).toLocaleString():best(g.id).toLocaleString();row.append(info,value);$('scoreList').append(row)}
 if(scoreTab==='community')loadBoard();
}
function showTab(which){scoreTab=which;$('scoreList').hidden=which!=='personal';$('communityPanel').hidden=which!=='community';$('personalTab').classList.toggle('activeTab',which==='personal');$('communityTab').classList.toggle('activeTab',which==='community');renderScores()}
// Load only the selected ranked leaderboard; ignore stale requests if the player switches tabs.
async function loadBoard(){let req=++boardRequest,el=$('boardList');el.textContent='Loading scores…';if(!cloud){el.textContent=cloudConfigured?'Online scores unavailable. Try again shortly.':'Online leaderboard will be available after the database is connected.';return}try{const rows=await cloud.leaderboard($('boardGame').value,$('boardPeriod').value);if(req!==boardRequest)return;el.replaceChildren();if(!rows?.length){el.textContent='No completed runs yet. Be the first!';return}for(let i=0;i<rows.length;i++){let r=rows[i],row=document.createElement('article');row.className='scoreRow rankingRow';let rank=document.createElement('span');rank.className='rank';rank.textContent='#'+(i+1);let n=document.createElement('span');n.className='rankName';n.textContent=r.username;let score=document.createElement('strong');score.textContent=Number(r.score).toLocaleString();row.append(rank,n,score);el.append(row)}}catch(e){if(req===boardRequest)el.textContent='Could not load leaderboard: '+e.message}}
const avatars={pilot:['🛸','Pilot'],robot:['🤖','Robot'],knight:['⚔️','Knight'],chicken:['🐔','Chicken'],fox:['🦊','Fox'],star:['⭐','Star']};
const achievements=[
 ['first_run','First Score','Finish a game with a positive score.','★'],
 ['ten_runs','Regular Player','Finish 10 XP-eligible scoring runs.','◆'],
 ['twenty_five_runs','Arcade Veteran','Finish 25 XP-eligible scoring runs.','✦'],
 ['explorer','Explorer','Score in 3 different games.','◇'],
 ['all_games','Full Arcade','Score in 5 different ranked arcade games.','▦'],
 ['level_ten','Level Ten','Reach player level 10.','▲']
];
let avatarSaving=false;
// ===== ACCOUNT PROGRESSION =====
// Display the server-provided profile, XP, avatar, levels and achievements.
function renderProgress(){
 const p=cloud?.progress;
 $('progressPanel').hidden=!cloud?.username||!p;
 $('progressStatus').textContent=cloud?.username?(cloud.progressError||(!p?'Loading player progress…':'')):'';
 if(!p)return;
 const xp=Number(p.xp)||0, level=Number(p.level)||1, selected=avatars[p.avatar]?p.avatar:'pilot';
 $('playerAvatar').textContent=avatars[selected][0];
 $('playerLevel').textContent='Level '+level;
 $('playerXP').textContent=xp.toLocaleString()+' XP';
 $('xpMeter').value=xp%100;
 $('nextLevel').textContent=(100-xp%100)+' XP to level '+(level+1);
 $('avatarPicker').replaceChildren();
 for(const [id,[icon,name]] of Object.entries(avatars)){
  const b=document.createElement('button');b.type='button';b.className='avatarChoice';b.title=name;b.setAttribute('aria-label',name+' avatar');b.setAttribute('aria-pressed',String(id===selected));b.textContent=icon;b.disabled=avatarSaving;
  b.onclick=async()=>{if(avatarSaving||id===selected)return;avatarSaving=true;$('avatarStatus').textContent='Saving…';renderProgress();try{await cloud.setAvatar(id);$('avatarStatus').textContent='Avatar saved.'}catch(e){$('avatarStatus').textContent=e.message}finally{avatarSaving=false;renderProgress()}};
  $('avatarPicker').append(b);
 }
 const earned=new Set(p.achievements||[]);
 $('achievementCount').textContent=achievements.filter(a=>earned.has(a[0])).length+'/'+achievements.length;
 $('achievementList').replaceChildren();
 for(const [id,name,description,icon] of achievements){
  const item=document.createElement('li');item.className='achievement '+(earned.has(id)?'earned':'locked');
  const mark=document.createElement('span');mark.className='achievementMark';mark.textContent=earned.has(id)?icon:'🔒';mark.setAttribute('aria-hidden','true');
  const info=document.createElement('div');const title=document.createElement('strong');title.textContent=name;const detail=document.createElement('p');detail.textContent=description;info.append(title,detail);
  const status=document.createElement('span');status.className='achievementStatus';status.textContent=earned.has(id)?'Earned':'Locked';item.append(mark,info,status);$('achievementList').append(item);
 }
}
function renderAccount(){
 $('accountUnavailable').hidden=cloudReady;$('authPanel').hidden=!cloudReady||!!cloud?.user||recovery;$('profilePanel').hidden=!cloudReady||!cloud?.user||recovery;$('recoveryPanel').hidden=!cloudReady||!recovery;
 $('accountNav').textContent=cloud?.username||'Account';$('adminLink').hidden=!cloud?.isAdmin;let studioLink=$('studioOwnerLink');if(!studioLink){studioLink=document.createElement('a');studioLink.id='studioOwnerLink';studioLink.href='/studio/';studioLink.textContent='Game Studio';studioLink.className=$('adminLink').className;$('adminLink').after(studioLink)}studioLink.hidden=!cloud?.isAdmin;$('deleteAccountButton').hidden=!!cloud?.isAdmin;$('deleteAccountUnavailable').hidden=!cloud?.isAdmin;
 if(cloud?.user){$('profileTitle').textContent=cloud.username?'Welcome, '+cloud.username:'Choose a player name';$('playerName').value=cloud.username||'';$('profileStatus').textContent=cloud.lastError||''}
 renderProgress();
 if(!$('scores').hidden)renderScores();
}
// ===== AUTHENTICATION UI =====
// Password visibility, confirmation, age screening, CAPTCHA and signed-in account actions.
function setPasswordVisible(button,visible){
 const input=$(button.dataset.passwordInput);
 input.type=visible?'text':'password';
 button.textContent=visible?'Hide':'Show';
 button.setAttribute('aria-pressed',String(visible));
 button.setAttribute('aria-label',(visible?'Hide ':'Show ')+(input.id==='confirmPassword'?'confirm password':'password'));
}
const passwordToggles=document.querySelectorAll('[data-password-input]');
for(const button of passwordToggles)button.onclick=()=>setPasswordVisible(button,$(button.dataset.passwordInput).type==='password');
function hidePasswords(){for(const button of passwordToggles)setPasswordVisible(button,false)}
function clearPasswordMismatch(){
 if($('confirmPassword').getAttribute('aria-invalid')==='true'){
  $('confirmPassword').removeAttribute('aria-invalid');
  $('authStatus').textContent='';
 }
}
$('password').addEventListener('input',clearPasswordMismatch);
$('confirmPassword').addEventListener('input',clearPasswordMismatch);
const loadTurnstile=createTurnstileLoader();
const authCaptcha=new CaptchaGate({siteKey:turnstileSiteKey,container:$('authCaptcha'),status:message=>$('authStatus').textContent=message,load:loadTurnstile});
const deleteCaptcha=new CaptchaGate({siteKey:turnstileSiteKey,container:$('deleteCaptcha'),status:message=>$('deleteStatus').textContent=message,load:loadTurnstile});
let ageTicket=null,ageTicketUntil=0,ageRequest=0;
const ageMonths=['January','February','March','April','May','June','July','August','September','October','November','December'];
for(const [i,name] of ageMonths.entries())$('birthMonth').add(new Option(name,String(i+1)));
const currentYear=new Date().getUTCFullYear();
for(let year=currentYear;year>=currentYear-130;year--)$('birthYear').add(new Option(String(year),String(year)));
function clearBirth(){ $('birthMonth').value='';$('birthYear').value=''; }
function showAgeStep(){
 authCaptcha.reset();
 ageTicket=null;ageTicketUntil=0;clearBirth();
 $('email').value='';$('password').value='';$('confirmPassword').value='';hidePasswords();
 const blocked=guestBlocked();
 $('authForm').hidden=true;$('ageForm').hidden=blocked;$('ageGuest').hidden=!blocked;
 $('ageStatus').textContent='';$('ageSubmit').disabled=false;
}
$('ageForm').onsubmit=async e=>{
 e.preventDefault();if(!cloud||authMode!=='signup'||$('ageSubmit').disabled)return;
 if(guestBlocked()){showAgeStep();return}
 const month=Number($('birthMonth').value),year=Number($('birthYear').value);
 const result=ageEligibility(month,year);
 if(result==='invalid'){$('ageStatus').textContent='Please select a valid birth month and year.';return}
 if(result==='guest'){blockGuestSignup();showAgeStep();return}
 const request=++ageRequest;
 $('ageSubmit').disabled=true;$('ageStatus').textContent='Checking…';
 clearBirth();
 try{
  const ticket=await cloud.rpc('arcade_signup_ticket',{p_birth_month:month,p_birth_year:year});
  if(request!==ageRequest||authMode!=='signup')return;
  if(!ticket){blockGuestSignup();showAgeStep();return}
  ageTicket=ticket;ageTicketUntil=Date.now()+14*60*1000;
  $('ageForm').hidden=true;$('ageGuest').hidden=true;$('authForm').hidden=false;
  $('signupUsername').focus();
 }catch(e){if(request===ageRequest)$('ageStatus').textContent='Account registration is temporarily unavailable. Please try again or continue as a guest.'}
 finally{if(request===ageRequest)$('ageSubmit').disabled=false}
};
function selectAuth(mode){
 authCaptcha.reset();
 authMode=mode;const signup=mode==='signup';
 $('loginTab').classList.toggle('activeTab',!signup);$('signupTab').classList.toggle('activeTab',signup);
 $('authSubmit').textContent=signup?'Create account':'Sign in';
 $('password').autocomplete=signup?'new-password':'current-password';
 $('signupUsernameField').hidden=!signup;
 $('signupUsername').disabled=!signup;$('signupUsername').required=signup;
 $('signupUsername').value='';
 $('confirmPasswordField').hidden=!signup;
 $('confirmPassword').disabled=!signup;$('confirmPassword').required=signup;
 $('confirmPassword').value='';clearPasswordMismatch();hidePasswords();
 $('authStatus').textContent='';$('resetButton').hidden=signup;
 ++ageRequest;ageTicket=null;ageTicketUntil=0;clearBirth();$('ageStatus').textContent='';$('ageSubmit').disabled=false;
 $('ageForm').hidden=true;$('ageGuest').hidden=true;$('authForm').hidden=false;
 $('password').value='';
 if(signup)showAgeStep();
}
$('personalTab').onclick=()=>showTab('personal');$('communityTab').onclick=()=>showTab('community');
for(let g of games.filter(g=>g.ranked!==false)){let o=document.createElement('option');o.value=g.id;o.textContent=g.title;$('boardGame').append(o)}
$('boardGame').onchange=loadBoard;$('boardPeriod').onchange=loadBoard;$('loginTab').onclick=()=>selectAuth('login');$('signupTab').onclick=()=>selectAuth('signup');
const redirectUrl=()=>location.origin+'/';
$('authForm').onsubmit=async e=>{
 e.preventDefault();if(!cloud||$('authSubmit').disabled)return;
 const email=$('email').value.trim(),password=$('password').value,signup=authMode==='signup';
 if(signup&&(!ageTicket||Date.now()>=ageTicketUntil||guestBlocked())){showAgeStep();return}
 let metadata;
 if(signup){try{metadata=signupMetadata($('signupUsername').value,ageTicket)}catch(e){$('authStatus').textContent=e.message;$('signupUsername').focus();return}}
 clearPasswordMismatch();
 if(signup&&password!==$('confirmPassword').value){
  $('confirmPassword').setAttribute('aria-invalid','true');
  $('authStatus').textContent='Passwords do not match. Please re-enter your password.';
  $('confirmPassword').focus();return;
 }
 const captchaToken=authCaptcha.take();if(captchaToken===null)return;
 const controls=[$('authSubmit'),$('loginTab'),$('signupTab'),$('resetButton')];
 for(const control of controls)control.disabled=true;
 $('authStatus').textContent='Connecting…';
 try{
  const result=signup?await cloud.client.auth.signUp({email,password,options:{emailRedirectTo:redirectUrl(),data:metadata,...captchaOptions(captchaToken)}}):await cloud.client.auth.signInWithPassword({email,password,options:captchaOptions(captchaToken)});
  if(result.error)throw result.error;
  if(signup)selectAuth('login');
  $('password').value='';$('confirmPassword').value='';hidePasswords();
  $('authStatus').textContent=result.data.session?'Signed in.':'Check your email to confirm your account, then return to sign in.';
 }catch(e){if(signup){showAgeStep();$('ageStatus').textContent=(e.message||'Account registration did not complete.')+' Complete the eligibility step again to retry.'}else $('authStatus').textContent=e.message}finally{authCaptcha.reset();for(const control of controls)control.disabled=false}
};
$('resetButton').onclick=async()=>{
 if(!cloud||$('resetButton').disabled)return;
 const email=$('email').value.trim();
 if(!$('email').checkValidity()||!email){$('authStatus').textContent='Enter your email address first.';return}
 const captchaToken=authCaptcha.take();if(captchaToken===null)return;
 const controls=[$('authSubmit'),$('loginTab'),$('signupTab'),$('resetButton')];for(const c of controls)c.disabled=true;
 try{let {error}=await cloud.client.auth.resetPasswordForEmail(email,{redirectTo:redirectUrl(),...captchaOptions(captchaToken)});if(error)throw error;$('authStatus').textContent='If that account exists, check your email for a reset link.'}catch(e){$('authStatus').textContent=e.message}finally{authCaptcha.reset();for(const c of controls)c.disabled=false}
};
$('profileForm').onsubmit=async e=>{e.preventDefault();if(!cloud)return;try{await cloud.setName($('playerName').value.trim());$('profileStatus').textContent='Player name saved.'}catch(e){$('profileStatus').textContent=e.message}};
$('signOut').onclick=async()=>{try{let {error}=await cloud.client.auth.signOut();if(error)throw error;recovery=false;await cloud.sync(null);fetch('/studio/session',{method:'DELETE',credentials:'same-origin'}).catch(()=>{})}catch(e){$('profileStatus').textContent=e.message}};
let deletingAccount=false;
function resetDeleteDialog(){
 deleteCaptcha.reset();
 $('deletePassword').value='';$('deletePassword').type='password';$('deletePasswordToggle').textContent='Show';$('deletePasswordToggle').setAttribute('aria-pressed','false');$('deletePasswordToggle').setAttribute('aria-label','Show current password');
 $('deleteConfirm').value='';$('deleteStatus').textContent='';
}
$('deleteAccountButton').onclick=()=>{if(!cloud?.user||cloud.isAdmin)return;resetDeleteDialog();$('deleteDialog').showModal()};
$('deletePasswordToggle').onclick=()=>{const input=$('deletePassword'),visible=input.type==='password';input.type=visible?'text':'password';$('deletePasswordToggle').textContent=visible?'Hide':'Show';$('deletePasswordToggle').setAttribute('aria-pressed',String(visible));$('deletePasswordToggle').setAttribute('aria-label',visible?'Hide current password':'Show current password')};
$('cancelDelete').onclick=()=>{if(!deletingAccount)$('deleteDialog').close()};
$('deleteDialog').addEventListener('close',resetDeleteDialog);
$('deleteDialog').addEventListener('cancel',e=>{if(deletingAccount)e.preventDefault()});
$('deleteForm').onsubmit=async e=>{
 e.preventDefault();if(deletingAccount||!cloud?.user)return;
 const password=$('deletePassword').value,confirmation=$('deleteConfirm').value;
 if(confirmation!=='DELETE'){ $('deleteStatus').textContent='Type DELETE to confirm.';return}
 const captchaToken=deleteCaptcha.take();if(captchaToken===null)return;
 $('deletePassword').value='';deletingAccount=true;$('confirmDelete').disabled=$('cancelDelete').disabled=true;$('deleteStatus').textContent='Verifying password and deleting your account…';
 try{await cloud.deleteAccount(password,confirmation,captchaToken);$('deleteDialog').close();selectAuth('login');$('email').value='';$('password').value='';$('authStatus').textContent='Your online account was deleted. You can still play as a guest.'}
 catch(e){$('deleteStatus').textContent=e.message}
 finally{deleteCaptcha.reset();deletingAccount=false;$('confirmDelete').disabled=$('cancelDelete').disabled=false}
};
$('recoveryForm').onsubmit=async e=>{e.preventDefault();try{let {error}=await cloud.client.auth.updateUser({password:$('newPassword').value});if(error)throw error;$('newPassword').value='';recovery=false;renderAccount();$('profileStatus').textContent='Password updated.'}catch(e){$('recoveryStatus').textContent=e.message}};
// Initialize Supabase only when public cloud configuration exists.
async function initCloud(){if(!cloudConfigured){renderAccount();return}try{const client=await connectCloud();cloud=new ArcadeCloud(client,renderAccount);cloudReady=true;client.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY'){recovery=true;view('account')}setTimeout(()=>cloud.sync(session),0)});const {data,error}=await client.auth.getSession();if(error)throw error;await cloud.sync(data.session)}catch(e){cloudReady=false;$('cloudStatus').textContent='Online account service is unavailable. Guest play still works.';renderAccount()}}

// ===== NAVIGATION AND GAME LIFECYCLE =====
// Leaving a game clears input, invalidates pending starts, and disposes its model.
function view(name){if(document.body.dataset.gamePage&&name!=='game'){location.assign('/'+(name==='library'?'':'#'+name));return}if(name!=='account')authCaptcha.reset();if(active&&model)record(model.score);if(name!=='game'){runEpoch++;mode='idle';input.clear();cloudRun=null;model?.dispose?.();model=null;active=null;upgradePending=false;if(isFocused())void exitGameView()}for(let id of ['library','scores','game','account'])$(id).hidden=id!==name;document.querySelectorAll('.navlink').forEach(b=>b.classList.toggle('active',b.dataset.view===name));if(name==='library')renderLibrary();if(name==='scores')renderScores();if(name==='account')renderAccount();window.scrollTo({top:0,behavior:'instant'})}
// The cabinet overlay provides starter instructions, pause, game over and upgrade choices.
function overlay(label,title,description,button,fn){lookPointer=null;$('overlay').hidden=false;$('overLabel').textContent=label;$('overTitle').textContent=title;$('overText').textContent=description;$('upgradeChoices').replaceChildren();$('overButton').hidden=!button;$('overButton').textContent=button||'';$('overButton').onclick=fn||null}
function hideOverlay(){$('overlay').hidden=true}
// Shared contract passed into each game: keys, HUD, sound, score and finish callbacks.
function api(){return {keys,fx:kind=>{if(!levelFx(kind,model?.p))tone(kind)},levelFx,studioSound:(a,e)=>{if(sound&&mode==='running'&&!document.hidden)levelSound.play({asset:a.asset,volume:a.volume,pitch:1},model?.floor?.assetLibrary,{source:e,listener:model?.p,context:audio})},footstep:bellStep,bellEvent:(kind,pos)=>{if(!levelFx(kind,pos))bellAudio.event(kind,pos,model)},marshEvent:kind=>marshAudio.event(kind),stance:active=>{$('gameCrouch').setAttribute('aria-pressed',String(active));$('gameCrouch').textContent=active?'STAND':'CROUCH'},hud:(a,b,c)=>{$('stat1').textContent=a;$('stat2').textContent=b;$('stat3').textContent=c;record(model?.score||0)},finish:(score,result={})=>{record(score);mode='over';input.clear();const id=active.id,epoch=runEpoch,run=cloudRun,client=cloud;cloudRun=null;const summary=editorPlaytest?'Editor playtest · score not saved':'Personal best: '+best(id).toLocaleString();overlay(result.won?(active.id==='marsh'?'HUNT COMPLETE':'CHAPTER COMPLETE'):'GAME OVER',result.title||'Score: '+score.toLocaleString(),(result.description?result.description+' · ':'')+summary+(run?' · Saving cloud score…':localRunNotice?' · '+localRunNotice:''),'Play again',start);if(run)queueCloud(()=>client.finish(run,score)).then(()=>{if(mode==='over'&&active?.id===id&&runEpoch===epoch)$('overText').textContent=summary+' · Cloud score saved.'}).catch(e=>{if(mode==='over'&&active?.id===id&&runEpoch===epoch)$('overText').textContent='Local best saved. Online score not saved: '+e.message})},chapter:(label,title,description)=>{if(mode!=='running')return;mode='story';input.clear();overlay(label,title,description,'Continue',()=>{if(mode==='story'){mode='running';hideOverlay()}})},upgrade:choices=>{if(mode==='over')return;mode='upgrade';upgradePending=true;input.clear();overlay('LEVEL UP','Choose an upgrade','Select one ability to continue.',null);for(let c of choices){let b=document.createElement('button');b.className='upgrade';b.textContent=c.name;b.onclick=()=>{if(!upgradePending)return;c.apply();upgradePending=false;mode='running';hideOverlay()};$('upgradeChoices').appendChild(b)}}}}
const signed=n=>n>=0?'+'+n:String(n);
// ===== DUNGEON DEPTHS RPG UI =====
// Character classes, equipment, character stats and turn-based controls.
function statGrid(character){
 return '<div class="classStats">'+attributes.map(stat=>'<span class="'+(stat===getClass(character.id).primary?'statPrimary':'')+'" title="'+attributeNames[stat]+'"><small>'+stat+'</small><b>'+character.stats[stat]+' <small>('+signed(character.modifiers[stat])+')</small></b></span>').join('')+'</div>';
}
function metrics(character,live=false){
 return '<div class="classMetrics"><span>HP '+(live?character.hp+'/'+character.maxHp:character.startingHP)+'</span><span>AC '+character.defense+'</span><span>ATK '+signed(character.attack)+'</span><span>INIT '+signed(character.initiative)+'</span><span>'+character.reach.toFixed(1)+' TILE REACH</span><span>MOVE '+String(character.movement)+' TILES</span></div>';
}
function renderClassChoice(id){
 selectedClass=getClass(id).id;
 for(const button of $('classGrid').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.classId===selectedClass));
 const c=describeCharacter(getClass(selectedClass));
 $('classPreview').innerHTML='<div class="classSummary"><h3>'+c.name+' · '+c.weapon+' (d'+c.sides+')</h3><p>'+c.skill.name+' — '+c.skill.description+' '+c.skill.uses+' uses per floor.</p></div>'+metrics(c);
 $('beginChapter').textContent='Begin Chapter I as '+c.name;
}
async function showClassSelection(){
 if(isFocused())await exitGameView();
 if(active?.id!=='depths')return;
 runEpoch++;cloudRun=null;model?.dispose?.();model=null;input.clear();mode='classSelect';$('cabinet').hidden=true;$('gameButtons').hidden=true;$('classSelect').hidden=false;
 const grid=$('classGrid');grid.replaceChildren();
 for(const template of characterClasses){
  const c=describeCharacter(template),button=document.createElement('button');button.type='button';button.className='classCard';button.dataset.classId=c.id;button.setAttribute('aria-pressed','false');
  button.innerHTML='<strong>'+c.name+'</strong><span class="classRole">'+c.role+'</span><span class="classWeapon">'+template.primary+' · '+c.weapon+' · d'+c.sides+'</span>'+statGrid(c);
  button.onclick=()=>renderClassChoice(c.id);grid.appendChild(button);
 }
 renderClassChoice(selectedClass);$('classTitle').scrollIntoView({block:'nearest'});
}
function syncDepthControls(){
 if(active?.id!=='depths'||!model)return;
 const b=$('gameUse'),skill=!!model.encounter,label=skill?'SKILL '+model.skillUses:'USE';
 if(b.textContent!==label){b.textContent=label;b.setAttribute('aria-label',skill?'Use '+model.template.skill.name:'Interact with door or chest')}
 const c=model.encounter,turn=!c||c.phase==='player',act=!c||model.canAct(),n=model.inventory.count('potion');
 b.disabled=skill&&(model.skillUses===0||!act);$('gameAction').disabled=!act;$('gameGuard').disabled=!act;$('gameCrouch').disabled=!!c;
 $('gamePotion').textContent='Potion ('+n+')';$('gamePotion').disabled=!act||!n||model.hp>=model.maxHp;$('gameTarget').disabled=!c||!turn||model.livingFoes().length<2;
 $('depthStrike').disabled=!act;$('depthGuard').disabled=!c||!act;$('depthUse').textContent=c?model.template.skill.name+' ('+model.skillUses+')':'Use';$('depthUse').disabled=b.disabled;$('depthCrouch').disabled=!!c;$('depthCrouch').textContent=model.p.crouched?'Stand':'Crouch';$('depthCrouch').setAttribute('aria-pressed',String(model.p.crouched));
 for(const id of ['depthDash','depthBonus','depthWithdraw'])$(id).hidden=!c;
 $('depthDash').disabled=!c||!act;$('depthWithdraw').disabled=!c||!act;$('depthBonus').disabled=!c||!turn||!c.bonusAvailable;$('depthBonus').textContent=model.bonusName+' (B)';
 $('gameEndTurn').hidden=!c;$('gameEndTurn').disabled=!turn;$('gameDisengage').hidden=!c;$('gameDisengage').disabled=!act;
}
function renderCharacterSheet(){
 const c=model.characterSheet(),bag=c.inventory,combat=!!model.encounter;
 $('sheetTitle').textContent=c.name+' · Level '+c.level;
 const equipped=Object.entries(bag.equipped).map(([slot,id])=>'<div class="gearSlot"><small>'+slot.toUpperCase()+'</small><strong>'+(bag.items.find(item=>item.id===id)?.name||'Empty')+'</strong>'+(slot==='trinket'&&id?'<button type="button" data-unequip="trinket" '+(combat?'disabled':'')+'>Remove</button>':'')+'</div>').join('');
 const items=bag.items.map(item=>{const worn=bag.equipped[item.slot]===item.id;return '<div class="inventoryItem"><div><strong>'+item.name+(item.count>1?' ×'+item.count:'')+'</strong><small>'+item.description+'</small></div>'+(item.slot==='consumable'?'<button type="button" data-drink="1" '+((c.hp>=c.maxHp||combat&&!model.canAct())?'disabled':'')+'>Drink</button>':worn?'<span class="equippedLabel">Equipped</span>':'<button type="button" data-equip="'+item.id+'" '+(combat?'disabled':'')+'>Equip</button>')+'</div>'}).join('');
 $('sheetContent').innerHTML='<div class="sheetBody">'+statGrid(c)+metrics(c,true)+'<p><strong>'+c.weapon+'</strong> · d'+c.sides+' '+signed(c.damage)+' damage · '+getClass(c.id).primary+' attack</p><p><strong>'+c.skill.name+'</strong> · '+c.skillUses+'/'+c.skill.uses+' uses. '+c.skill.description+'</p><p>XP '+c.xp+' · Noise '+Math.round(c.noise*100)+'% base · Healing bonus '+signed(c.healingBonus)+' HP</p><h3>Equipment</h3><div class="gearSlots">'+equipped+'</div><h3>Inventory</h3><p>'+(combat?'Gear is locked during combat. A potion uses your action; movement remains available.':'Equip gear to change your combat stats. Chests contain equipment and draughts.')+'</p><div class="inventoryList">'+items+'</div></div>';
}
function openCharacterSheet(){
 if(active?.id!=='depths'||!model||!['running','paused'].includes(mode))return;
 releaseMouse();sheetMode=mode;mode='sheet';input.clear();renderCharacterSheet();$('characterDialog').showModal();
}
$('sheetContent').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!model||mode!=='sheet')return;
 if(b.dataset.equip)model.equipItem(b.dataset.equip);else if(b.dataset.unequip)model.unequipItem(b.dataset.unequip);else if(b.dataset.drink&&model.usePotion()&&model.encounter){$('characterDialog').close();return}renderCharacterSheet();syncDepthControls();
});
function depthAction(fn){return ()=>{if(mode==='running'&&active?.id==='depths'&&model){fn(model);syncDepthControls()}}}
 $('depthStrike').onclick=depthAction(m=>m.requestStrike());$('depthUse').onclick=depthAction(m=>m.encounter?m.startSkill():m.interact());
 $('depthGuard').onclick=depthAction(m=>m.startGuard());$('depthCrouch').onclick=depthAction(m=>m.toggleCrouch());
 $('depthDash').onclick=depthAction(m=>m.startDash());$('depthBonus').onclick=depthAction(m=>m.startBonus());$('depthWithdraw').onclick=depthAction(m=>m.startWithdraw());$('depthGear').onclick=openCharacterSheet;
 $('depthLock').onclick=()=>{if(mode!=='running'||active?.id!=='depths')return;if(document.pointerLockElement===canvas){releaseMouse();return}try{const result=canvas.requestPointerLock?.();result?.catch?.(()=>{})}catch{}};
 document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===canvas;const b=$('depthLock');b.setAttribute('aria-pressed',String(locked));b.textContent=locked?'Unlock mouse (Esc)':'Lock mouse';if(!locked)input.clear()});
 $('gameTarget').onclick=()=>{if(mode==='running'&&active?.id==='depths')model?.cycleTarget()};
$('gamePotion').onclick=()=>{if(mode==='running'&&active?.id==='depths')model?.usePotion();syncDepthControls()};
$('gameEndTurn').onclick=()=>{if(mode==='running'&&active?.id==='depths'){model?.endPlayerTurn();syncDepthControls()}};
$('gameDisengage').onclick=()=>{if(mode==='running'&&active?.id==='depths'){model?.disengage();syncDepthControls()}};
$('beginChapter').onclick=()=>void start(true);
$('characterSheet').onclick=openCharacterSheet;$('focusSheet').onclick=openCharacterSheet;$('closeSheet').onclick=()=>$('characterDialog').close();
$('characterDialog').addEventListener('close',()=>{if(mode==='sheet')mode=sheetMode||'running';sheetMode=null});
// Instantiate the selected model and begin a local or ranked run.
function playRun(run,notice=''){
 cloudRun=run;localRunNotice=notice;input.clear();upgradePending=false;model=active.id==='depths'?new active.Game(api(),Math.random,{classId:selectedClass}):new active.Game(api());
 mode='running';setPauseLabel('Pause');hideOverlay();model.update(0);model.draw(ctx,0);syncDepthControls();syncLandscape();
}
// ===== START GAME =====
// Resume audio from a user gesture and invalidate previous runs before loading a new one.
async function start(confirmed=false){
 if(!active||mode==='starting')return;
 if(active.id==='depths'){if(confirmed!==true){await showClassSelection();return}if(mode!=='classSelect')return;$('classSelect').hidden=true;$('cabinet').hidden=false;$('gameButtons').hidden=false;}
 if(sound){try{audio ||=new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}}
 const game=active,epoch=++runEpoch,client=cloud,owner=client?.user?.id;
 if(editorPlaytest){try{readPlaytest(game.id,sessionStorage)}catch(error){mode='ready';overlay('EDITOR PLAYTEST','Unable to load draft',error.message,'Return to editor',()=>location.assign('/level-editor/?game='+game.id));return}}
 input.clear();upgradePending=false;cloudRun=null;model?.dispose?.();model=null;releaseMouse();
 // After the Bell lazily loads WebGL; failure falls back to a retry overlay.
 if(game.id==='bell'){
  bellAudio.stop();if(sound)bellAudio.prime(audio);
  mode='starting';overlay('3D HORROR','Loading school…','Initializing the 3D renderer.',null);
  try{const [T,data]=await Promise.all([loadThree(),editorData(game.id,loadBellData)]);if(runEpoch!==epoch||active!==game||mode!=='starting')return;if(data.source==='fallback')console.warn('After the Bell: using validated backup map',data.error);model=new game.Game(api(),Math.random,{data});model.quality=bellQuality;model.mount(new BellRenderer(T,$('screen'),model));localRunNotice=editorPlaytest?'Editor playtest · no saved scores':'Local adventure · no ranked score'+(data.source==='fallback'?' · Backup map':'');mode='running';setPauseLabel('Pause');hideOverlay();model.update(0);model.draw(ctx,0);syncLandscape()}
  catch(e){if(runEpoch!==epoch||active!==game)return;model?.dispose?.();model=null;$('bellScene')?.remove();canvas.width=W;canvas.height=H;drawArt(ctx,'bell',W,H);mode='ready';overlay('3D UNAVAILABLE','Unable to start 3D','Check that WebGL and the network are available. Other arcade games still work.','Try again',start);console.warn('After the Bell:',e)}
  return;
 }
 // The dungeon uses the same simulation in WebGL and raycast mode.
 if(game.id==='depths'){
  mode='starting';overlay('DUNGEON DEPTHS','Entering the dungeon…','Loading the real-time 3D environment.',null);
  const [T,data]=await Promise.all([loadThree().catch(error=>{console.warn('Dungeon Depths: Three.js unavailable',error);return null}),editorData(game.id,loadDungeonData)]);
  if(data.source==='fallback')console.warn('Dungeon Depths: using validated backup map',data.error);
  if(runEpoch!==epoch||active!==game||mode!=='starting')return;
  model=new game.Game(api(),Math.random,{classId:selectedClass,data});model.quality=bellQuality;
  if(T){try{model.mount(new DungeonRenderer(T,$('screen'),model))}catch(error){console.warn('Dungeon Depths: WebGL unavailable',error)}}
  localRunNotice=editorPlaytest?'Editor playtest · no saved scores':(model.renderer?'Local adventure · 3D':'Local adventure · compatibility mode')+(data.source==='fallback'?' · Backup map':'');mode='running';setPauseLabel('Pause');hideOverlay();model.update(0);model.draw(ctx,0);syncDepthControls();syncLandscape();return;
 }
 // Local adventures never start a ranked server run.
 if(game.ranked===false){playRun(null,'Local adventure · no ranked score');return}
 if(!owner||!client.username){playRun(null);return}
 mode='starting';overlay('RANKED RUN','Starting game','Connecting to the score server…',null);
 const stillCurrent=()=>runEpoch===epoch&&active===game&&mode==='starting';
 try{
  const run=await queueCloud(async()=>{
   if(!stillCurrent())return null;
   if(client.user?.id!==owner)throw Error('Account changed.');
   return await client.begin(game.id);
  });
  if(!stillCurrent())return;
  if(!run||run.error||!run.id||client.user?.id!==owner)throw Error(run?.error||'Ranked run unavailable.');
  playRun(Promise.resolve(run));
 }catch(e){
  if(!stillCurrent())return;
  mode='localReady';
  overlay('LOCAL PLAY','Online score unavailable',e.message+' You can still play and save your device best.','Play locally',()=>{if(runEpoch===epoch&&active===game&&mode==='localReady')playRun(null,'Local run only.')});
 }
}
// Select a game, reset the canvas and configure controls/instructions/quality buttons.
function launch(id){let picked=games.find(g=>g.id===id);if(!picked)return;runEpoch++;cloudRun=null;view('game');active=picked;input.clear();model?.dispose?.();model=null;canvas.width=W;canvas.height=H;ctx.imageSmoothingEnabled=false;mode='ready';$('classSelect').hidden=true;$('cabinet').hidden=false;$('gameButtons').hidden=false;$('characterSheet').hidden=picked.id!=='depths';$('focusSheet').hidden=picked.id!=='depths';$('gameUse').disabled=false;$('gameAction').disabled=false;$('gameGuard').disabled=false;$('gameCrouch').disabled=false;$('gameEndTurn').hidden=true;$('gameDisengage').hidden=true;$('gameUse').textContent='USE';$('depthExtra').hidden=picked.id!=='depths';$('gameTitle').textContent=active.title;$('gameSubtitle').textContent=active.genre;$('instructions').innerHTML=active.keys;$('cabinet').classList.toggle('firstPerson',!!active.firstPerson);$('cabinet').classList.toggle('bell3D',active.id==='bell');$('cabinet').classList.toggle('marshPreview',active.id==='marsh');$('bellQuality').hidden=!['bell','depths'].includes(active.id);$('focusBellQuality').hidden=!['bell','depths'].includes(active.id);$('focusBellSound').hidden=!['bell','marsh'].includes(active.id);$('gameGuard').textContent=active.id==='bell'?'SPRINT':'GUARD';$('gameGuard').setAttribute('aria-label',active.id==='bell'?'Hold to sprint':'Guard on your turn');updateBellQuality();$('cabinet').classList.toggle('oneButton',active.id==='sky');$('cabinet').classList.toggle('movementOnly',active.id==='coop'||active.id==='survive');$('gameCrouch').setAttribute('aria-pressed','false');$('gameCrouch').textContent='CROUCH';const action=$('gameAction'),actionLabel=active.id==='sky'?'BOOST':active.id==='star'||active.id==='marsh'?'FIRE':active.id==='bell'?'LIGHT':active.firstPerson?'STRIKE':'SWORD';action.textContent=actionLabel;action.setAttribute('aria-label',actionLabel);$('focusTitle').textContent=active.title;$('touchHint').textContent=active.id==='marsh'?'Hold the joystick to flush the flock. Tap FIRE to hit as many as you can. Release to crouch for the next round.':active.id==='bell'?'Joystick: walk and strafe. Swipe the view to look, hold SPRINT, tap CROUCH, LIGHT or USE.':active.firstPerson?'Tap CROUCH to move quietly, watch enemy suspicion, then STRIKE when SNEAK ATTACK appears. Use the joystick to walk and strafe, and drag the view to turn. On your turn move within your budget, take one action, then tap End turn. Disengage after moving away. USE for doors/chests. Drag to look.':active.id==='sky'?'Tap the playfield or BOOST to fly.':active.id==='survive'||active.id==='coop'?'Drag the joystick to move in eight directions.':'Drag the joystick to move; hold '+actionLabel+' with your other thumb.';$('stat1').textContent='SCORE 0';$('stat2').textContent='READY';$('stat3').textContent='';$('best').textContent='BEST '+best(id);setPauseLabel('Pause');drawArt(ctx,id,W,H);if(active.id==='depths')void showClassSelection();else {overlay(active.genre,active.title,active.help,active.preview?'Explore marsh':'Start game',start);syncLandscape()}}
// Pause/resume simulation without resetting the model.
function pause(){if(mode==='running'){mode='paused';releaseMouse();input.clear();model?.clearInput?.();setPauseLabel('Resume');overlay('PAUSED','Take a breather','Your game is right where you left it.','Resume',pause)}else if(mode==='paused'){mode='running';setPauseLabel('Pause');hideOverlay()}}
document.addEventListener('click',e=>{let b=e.target.closest('[data-view],[data-play],.logo');if(!b)return;if(b.classList.contains('logo'))return;else if(b.dataset.play)location.assign(gamePath(b.dataset.play));else view(b.dataset.view)});
function setPauseLabel(label){$('pause').textContent=label;$('focusPause').textContent=label}
// ===== MOBILE FULLSCREEN AND ORIENTATION =====
// Landscape can enter a CSS fallback game view without requiring native fullscreen permission.
const cabinet=$('cabinet'),focusToolbar=cabinet.querySelector('.focusToolbar');
let fallbackFocus=false,focusTransition=false,autoFocus=false,landscapeDismissed=false;
const landscapeMedia=matchMedia('(orientation: landscape) and (max-height: 600px) and (any-pointer: coarse)');
// Determine automatic enter/exit from orientation and interaction capabilities.
function syncLandscape(){
 const landscape=landscapeMedia.matches;
 if(!landscape)landscapeDismissed=false;
 const action=landscapeAction({landscape,eligible:!!active&&!cabinet.hidden&&!$('game').hidden&&mode!=='classSelect',transition:focusTransition,dismissed:landscapeDismissed,focused:isFocused(),autoFocused:autoFocus});
 if(action==='exit'){autoFocus=false;fallbackFocus=false;setFocusMode(false)}
 if(action==='enter'){autoFocus=true;fallbackFocus=true;setFocusMode(true)}
}
landscapeMedia.addEventListener('change',syncLandscape);
function isFocused(){return cabinet.classList.contains('focusMode')}
function setFocusMode(on){
 cabinet.classList.toggle('focusMode',on);document.body.classList.toggle('gameFocus',on);
 focusToolbar.hidden=!on;$('focusNative').hidden=!on||!autoFocus||document.fullscreenElement===cabinet||typeof cabinet.requestFullscreen!=='function'||document.fullscreenEnabled===false;$('full').setAttribute('aria-pressed',String(on));
 for(const el of document.querySelectorAll('body > header,body > footer,#game > .gameTop,#game > .gameDetails'))el.inert=on;
 input.clear();lookPointer=null;mouseX=null;
}
// Try native fullscreen, with a fallback for browsers that restrict it.
async function enterGameView(){
 if(focusTransition||(isFocused()&&!autoFocus))return;
 focusTransition=true;autoFocus=false;fallbackFocus=false;
 try{
  if(typeof cabinet.requestFullscreen==='function'&&document.fullscreenEnabled!==false){
   try{await cabinet.requestFullscreen()}catch{}
  }
  fallbackFocus=document.fullscreenElement!==cabinet;setFocusMode(true);
  $('focusExit').focus({preventScroll:true});
 }finally{focusTransition=false}
}
async function exitGameView(dismiss=false){
 if(focusTransition)return;
 focusTransition=true;
 try{
  if(document.fullscreenElement===cabinet){try{await document.exitFullscreen()}catch{if(document.fullscreenElement===cabinet)return}}
  landscapeDismissed=dismiss&&landscapeMedia.matches;autoFocus=false;fallbackFocus=false;setFocusMode(false);$('full').focus({preventScroll:true});
 }finally{focusTransition=false}
}
document.addEventListener('fullscreenchange',()=>{
 if(document.fullscreenElement===cabinet){fallbackFocus=false;setFocusMode(true)}
 else if(isFocused()&&!fallbackFocus){landscapeDismissed=landscapeMedia.matches;autoFocus=false;setFocusMode(false);$('full').focus({preventScroll:true})}
});
$('pause').onclick=pause;$('focusPause').onclick=pause;$('restart').onclick=()=>{if(active)start()};
$('full').onclick=()=>void (isFocused()?exitGameView(true):enterGameView());$('focusExit').onclick=()=>void exitGameView(true);$('focusNative').onclick=()=>void enterGameView();
// ===== AFTER THE BELL QUALITY SETTING =====
// Store low/medium/high locally; renderer handles resolution/shadow settings.
let bellQuality='medium';try{const q=localStorage.getItem('bell-quality');if(['low','medium','high'].includes(q))bellQuality=q}catch{}
function updateBellQuality(){const label=bellQuality[0].toUpperCase()+bellQuality.slice(1);$('bellQuality').textContent='Quality: '+label;$('focusBellQuality').textContent=label;if(['bell','depths'].includes(active?.id)&&model)model.quality=bellQuality}
function cycleBellQuality(){bellQuality=['low','medium','high'][(['low','medium','high'].indexOf(bellQuality)+1)%3];try{localStorage.setItem('bell-quality',bellQuality)}catch{}updateBellQuality()}
$('bellQuality').onclick=cycleBellQuality;$('focusBellQuality').onclick=cycleBellQuality;
// ===== KEYBOARD CONTROLS =====
// Keyboard events dispatch actions or add held keys; pause/focus loss clears input.
const playable=new Set(['ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyC','KeyF','KeyI','KeyT','KeyH','KeyR','KeyG','KeyV','KeyB','KeyX','Space','KeyZ','Escape','KeyP','Enter']);
window.addEventListener('keydown',e=>{
 if(mode==='sheet'){if(['Escape','KeyI'].includes(e.code)){e.preventDefault();$('characterDialog').close()}return}
 if(!active||!playable.has(e.code)||(!active.firstPerson&&!(active.id==='marsh'&&e.code==='KeyR')&&['KeyQ','KeyE','KeyC','KeyF','KeyI','KeyT','KeyH','KeyR','KeyG','KeyV','KeyB','KeyX'].includes(e.code)))return;
 if(e.target instanceof HTMLButtonElement&&['Space','Enter'].includes(e.code)&&(mode!=='running'||e.target.id==='gameCrouch'))return;
 if(['Space','Enter'].includes(e.code)&&e.target instanceof HTMLButtonElement&&e.target.closest('.focusToolbar,.gameButtons,.depthExtra'))return;
 e.preventDefault();
 if(!e.repeat&&(e.code==='Escape'||e.code==='KeyP')){if(e.code==='Escape'&&document.pointerLockElement===canvas){releaseMouse();return}pause();return}
 if(mode==='ready'&&e.code==='Enter'){start();return}
 if(active?.id==='depths'&&e.code==='KeyI'&&!e.repeat){openCharacterSheet();return}
 if(mode==='running'){
  if(active.id==='marsh'&&e.code==='KeyR'){if(!e.repeat)model.startReload();return}
  if(active.firstPerson&&e.code==='KeyC'){if(!e.repeat)model.toggleCrouch();return}
  if(active.firstPerson&&e.code==='KeyE'){if(!e.repeat)model.interact();return}
  if(active.id==='sky'&&['Space','ArrowUp','KeyW','KeyZ'].includes(e.code)){if(!e.repeat)model.pulse();return}
  input.keyDown(e.code)
 }
});
window.addEventListener('keyup',e=>input.keyUp(e.code));
window.addEventListener('blur',()=>{input.clear();if(mode==='running')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){input.clear();if(mode==='running')pause()}});
window.addEventListener('pagehide',()=>{input.clear();ambience.pause();bellAudio.stop();marshAudio.sync(audio,false);releaseMouse()});
// ===== TOUCH JOYSTICK AND ACTION BUTTONS =====
// Pointer IDs allow simultaneous movement, looking and button presses.
const pad=$('directionPad'),action=$('gameAction'),guard=$('gameGuard'),use=$('gameUse'),crouch=$('gameCrouch');
function capture(el,e){try{el.setPointerCapture(e.pointerId)}catch{}}
function primaryPointer(e){return e.pointerType!=='mouse'||e.button===0}
function paintJoystick(x,y){const knob=$('joystickKnob'),r=pad.getBoundingClientRect(),travel=Math.min(r.width,r.height)*.28;knob.style.setProperty('--stick-x',x*travel+'px');knob.style.setProperty('--stick-y',y*travel+'px');knob.classList.toggle('engaged',x!==0||y!==0)}
// Translate CSS pointer position into a virtual stick and shared movement keys.
function sampleJoystick(e,initial){const v=joystickAt(e.clientX,e.clientY,pad.getBoundingClientRect(),!!active?.firstPerson);paintJoystick(v.x,v.y);if(active?.id==='marsh'){model?.setJoystick(v.x,v.y,true);if(initial)input.setPointer(e.pointerId,[]);return}if(initial)input.setPointer(e.pointerId,v.keys);else input.movePointer(e.pointerId,v.keys)}
pad.addEventListener('pointerdown',e=>{
 if(mode!=='running'||!primaryPointer(e)||joystickPointer!==null)return;
 e.preventDefault();joystickPointer=e.pointerId;capture(pad,e);sampleJoystick(e,true);
});
pad.addEventListener('pointermove',e=>{if(mode==='running'&&joystickPointer===e.pointerId)sampleJoystick(e,false)});
action.addEventListener('pointerdown',e=>{
 if(mode!=='running'||!primaryPointer(e))return;
 e.preventDefault();capture(action,e);
 if(active.id==='sky')model.pulse()
 else if(active.id==='marsh')model.requestFire()
 else input.setPointer(e.pointerId,['Space']);
});
guard.addEventListener('pointerdown',e=>{if(mode!=='running'||!active?.firstPerson||!primaryPointer(e))return;e.preventDefault();capture(guard,e);input.setPointer(e.pointerId,['KeyQ'])});
crouch.addEventListener('click',()=>{if(mode==='running'&&active?.firstPerson)model.toggleCrouch()});
use.addEventListener('pointerdown',e=>{if(mode!=='running'||!active?.firstPerson||!primaryPointer(e))return;e.preventDefault();if(model.encounter)model.startSkill();else model.interact();syncDepthControls()});
for(const el of [pad,action,guard,use])el.addEventListener('lostpointercapture',e=>input.releasePointer(e.pointerId));
for(const event of ['pointerup','pointercancel'])window.addEventListener(event,e=>input.releasePointer(e.pointerId));
// ===== MARSH HUNTER DESKTOP MOUSE AIM =====
// Account for object-fit letterboxing so aim is in logical coordinates.
function marshAim(e){const r=canvas.getBoundingClientRect(),w=Math.min(r.width,r.height*W/H),h=w*H/W;if(w<=0)return;
 model.aimAt((e.clientX-r.left-(r.width-w)/2)*W/w,(e.clientY-r.top-(r.height-h)/2)*H/h)}
canvas.addEventListener('pointermove',e=>{if(mode==='running'&&active?.id==='marsh'&&e.pointerType==='mouse')marshAim(e)});
canvas.addEventListener('pointerdown',e=>{if(mode==='running'&&active?.id==='marsh'&&e.pointerType==='mouse'&&e.button===0){e.preventDefault();marshAim(e);model.raiseMouse();model.requestFire()}});
canvas.addEventListener('pointerleave',()=>{if(active?.id==='marsh'&&model)model.mouseStand=0});
// ===== FIRST-PERSON DRAG LOOK =====
// Touch look captures its own pointer, independent of the joystick.
canvas.addEventListener('pointerdown',e=>{if(mode==='running'&&active?.id==='sky'&&primaryPointer(e)){e.preventDefault();model.pulse()}});
// Drag look is opt-in for first-person adventures. It does not lock the cursor.
let lookPointer=null,lookX=0,lookY=0;
canvas.addEventListener('pointerdown',e=>{if(mode==='running'&&active?.firstPerson&&e.pointerType!=='mouse'&&primaryPointer(e)&&lookPointer===null){e.preventDefault();lookPointer=e.pointerId;lookX=e.clientX;lookY=e.clientY;capture(canvas,e)}});
canvas.addEventListener('pointermove',e=>{if(lookPointer!==e.pointerId)return;const dx=e.clientX-lookX,dy=e.clientY-lookY;lookX=e.clientX;lookY=e.clientY;if(mode==='running'&&active?.firstPerson)model.look(dx/Math.max(1,canvas.getBoundingClientRect().width)*3.2,dy/Math.max(1,canvas.getBoundingClientRect().height)*2.2);else lookPointer=null});
const releaseLook=e=>{if(lookPointer===e.pointerId)lookPointer=null};
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,releaseLook);
window.addEventListener('pointerup',releaseLook);window.addEventListener('pointercancel',releaseLook);window.addEventListener('blur',()=>{lookPointer=null});document.addEventListener('visibilitychange',()=>{if(document.hidden)lookPointer=null});
let mouseX=null,mouseY=null;
 canvas.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){mouseX=e.clientX;mouseY=e.clientY}});
 canvas.addEventListener('pointerleave',()=>{mouseX=null});
 canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||document.pointerLockElement===canvas)return;const dx=mouseX===null?0:e.clientX-mouseX,dy=mouseY===null?0:e.clientY-mouseY;mouseX=e.clientX;mouseY=e.clientY;if(mode==='running'&&active?.firstPerson)model.look(dx/Math.max(1,canvas.getBoundingClientRect().width)*3.2,dy/Math.max(1,canvas.getBoundingClientRect().height)*2.2)});
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas&&mode==='running'&&active?.firstPerson)model.look(e.movementX*.004,e.movementY*.003)});
 canvas.addEventListener('click',e=>{if(mode!=='running'||!active?.firstPerson||e.pointerType==='touch')return;if(active.id==='bell'){if(document.pointerLockElement===canvas){model.interact();return}try{const request=canvas.requestPointerLock?.();request?.catch?.(()=>{})}catch{}return}if(document.pointerLockElement===canvas){model.requestStrike();return}const r=canvas.getBoundingClientRect();model.selectAt((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height)});
 // ===== GAME LOOP =====
 // requestAnimationFrame drives input/model.update(dt), model.draw(ctx), sound and HUD.
 function frame(now){syncAmbience();if(mode!=='running'||!active?.firstPerson)releaseMouse();let dt=Math.min(.05,(now-last)/1000);last=now;syncBellAudio(dt);syncMarshAudio();if(mode==='running'&&model){model.update(dt);model.draw(ctx,dt);syncDepthControls()}requestAnimationFrame(frame)}

const hero=$('heroArt');drawArt(hero.getContext('2d'),'star',hero.width,hero.height,true);renderLibrary();if(document.body.dataset.gamePage)launch(document.body.dataset.gamePage);else if(location.hash==='#account'||location.hash==='#scores')view(location.hash.slice(1));if(editorPlaytest){import('./owner-session.js').catch(()=>{});const a=document.createElement('a');a.href='/level-editor/?game='+document.body.dataset.gamePage+(studioParams.get('project')?'&project='+encodeURIComponent(studioParams.get('project')):'');a.textContent='‹ Return to Game Studio';a.className='secondary';document.querySelector('.gameTop')?.prepend(a);$('gameSubtitle').textContent='Private playtest · scores disabled';try{const p=JSON.parse(sessionStorage.getItem('rpf-level-playtest-v1'));if(p?.title){$('gameTitle').textContent=p.title;document.title=p.title+' | RetroPlayForge'}}catch{}$('best').textContent='EDITOR PLAYTEST';const meta=document.querySelector('meta[name=robots]')||document.head.appendChild(document.createElement('meta'));meta.name='robots';meta.content='noindex,follow'}else initCloud();requestAnimationFrame(frame);



