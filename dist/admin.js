import {connectCloud} from './cloud.js';
const $=id=>document.getElementById(id);
const games={star:'Star Assault',survive:'Last Survivor',dungeon:'Dungeon Legends',sky:'Sky Courier',coop:'Fox in the Chicken Pen'};
const fmt=x=>Number(x||0).toLocaleString();
const date=x=>x?new Date(x).toLocaleDateString():'—';
const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=String(text);if(cls)el.className=cls;return el};
let client,owner=null,access=false,epoch=0,overviewRequest=0,playerPage=0,runPage=0,playerRequest=0,runRequest=0,selected=null,moderating=false;
async function rpc(name,args={}){const {data,error}=await client.rpc(name,args);if(error){if(error.code==='42501')lock('Administrator access required. Sign in to the owner account.');throw Error(error.message)}return data}
function lock(message){epoch++;access=false;owner=null;selected=null;$('adminContent').hidden=true;$('metrics').replaceChildren();$('gameMetrics').replaceChildren();$('playerRows').replaceChildren();$('runRows').replaceChildren();$('adminStatus').textContent=message;if($('moderateDialog').open)$('moderateDialog').close()}
for(const [id,title] of Object.entries(games)){const option=node('option',title);option.value=id;$('runGame').append(option)}
function cell(row,value){const td=node('td',value);row.append(td);return td}
function noRows(target,n,message){const tr=node('tr');const td=cell(tr,message);td.colSpan=n;target.replaceChildren(tr)}
async function overview(){
 const request=++overviewRequest,gen=epoch;
 try{const data=await rpc('arcade_admin_overview');if(!access||gen!==epoch||request!==overviewRequest)return;const entries=[['Registered accounts',data.accounts],['Player profiles',data.profiles],['Accepted completed runs',data.completed],['Ranked players · last 24h',data.players_today],['Rejected scores',data.rejected],['Disqualified scores',data.disqualified]];
 $('metrics').replaceChildren(...entries.map(([label,value])=>{let e=node('article',null,'adminMetric');e.append(node('span',label),node('strong',fmt(value)));return e}));
 const byId=new Map((data.games||[]).map(g=>[g.game_id,g]));$('gameMetrics').replaceChildren(...Object.entries(games).map(([id,title])=>{const g=byId.get(id)||{};const e=node('article',null,'adminGame');e.append(node('h3',title),node('p',fmt(g.completed)+' completed'),node('p',fmt(g.rejected)+' rejected'),node('p','Best: '+(g.best==null?'—':fmt(g.best))));return e}));
 $('adminStatus').textContent='Administrator access verified.';
 }catch(e){if(access&&gen===epoch)$('adminStatus').textContent=e.message}
}
async function players(){
 const request=++playerRequest,gen=epoch;const page=playerPage;$('playerPrev').disabled=$('playerNext').disabled=true;$('playerStatus').textContent='Loading players…';
 try{const rows=await rpc('arcade_admin_players',{p_search:$('playerQuery').value,p_page:page});if(!access||gen!==epoch||request!==playerRequest)return;
 $('playerRows').replaceChildren();for(const p of rows.slice(0,50)){const tr=node('tr');cell(tr,p.username);cell(tr,date(p.created_at));cell(tr,fmt(p.completed));cell(tr,fmt(p.xp));$('playerRows').append(tr)}if(!rows.length)noRows($('playerRows'),4,'No players found.');
 $('playerPage').textContent='Page '+(page+1);$('playerPrev').disabled=page===0;$('playerNext').disabled=rows.length<=50;$('playerStatus').textContent='';
 }catch(e){if(access&&request===playerRequest)$('playerStatus').textContent=e.message}
}
async function runs(){
 const request=++runRequest,gen=epoch,page=runPage;$('runPrev').disabled=$('runNext').disabled=true;$('runStatus').textContent='Loading scores…';
 try{const rows=await rpc('arcade_admin_runs',{p_game:$('runGame').value,p_filter:$('runFilter').value,p_page:page});if(!access||gen!==epoch||request!==runRequest)return;
 $('runRows').replaceChildren();for(const r of rows.slice(0,50)){const tr=node('tr');const player=cell(tr,r.username);player.append(node('small',games[r.game_id]||r.game_id));cell(tr,r.score==null?'—':fmt(r.score));const time=cell(tr,r.duration==null?'—':fmt(r.duration)+' s');time.append(node('small',date(r.event_at)));const status=cell(tr,null);status.append(node('span',r.status,'adminState '+r.status));if(r.moderation_reason)status.append(node('small',r.moderation_reason));const action=cell(tr,null);if(r.status!=='rejected'){const b=node('button',r.status==='disqualified'?'Restore':'Disqualify','secondary');b.type='button';b.onclick=()=>openModeration(r);action.append(b)}else action.textContent='Auto rejected';$('runRows').append(tr)}if(!rows.length)noRows($('runRows'),5,'No matching runs.');
 $('runPage').textContent='Page '+(page+1);$('runPrev').disabled=page===0;$('runNext').disabled=rows.length<=50;$('runStatus').textContent='';
 }catch(e){if(access&&request===runRequest)$('runStatus').textContent=e.message}
}
function openModeration(r){if(!access||moderating)return;selected=r;$('moderateTitle').textContent=r.status==='disqualified'?'Restore score':'Disqualify score';$('moderateDetails').textContent=r.username+' · '+games[r.game_id]+' · '+fmt(r.score)+' points';$('moderateReason').value='';$('moderateStatus').textContent='';$('moderateDialog').showModal()}
$('cancelModerate').onclick=()=>{if(!moderating)$('moderateDialog').close()};
$('moderateDialog').addEventListener('cancel',e=>{if(moderating)e.preventDefault()});
$('moderateForm').onsubmit=async e=>{e.preventDefault();if(!access||!selected||moderating)return;const r=selected,gen=epoch;moderating=true;$('confirmModerate').disabled=$('cancelModerate').disabled=true;
 try{await rpc('arcade_admin_moderate',{p_run:r.id,p_disqualify:r.status!=='disqualified',p_reason:$('moderateReason').value});if(access&&gen===epoch){$('moderateDialog').close();await Promise.all([overview(),players(),runs()]);$('runStatus').textContent='Moderation saved.'}}
 catch(e){if(access&&gen===epoch)$('moderateStatus').textContent=e.message}finally{moderating=false;$('confirmModerate').disabled=$('cancelModerate').disabled=false}
};
$('refreshAdmin').onclick=()=>{if(access)void Promise.all([overview(),players(),runs()])};
$('playerSearch').onsubmit=e=>{e.preventDefault();playerPage=0;void players()};$('playerPrev').onclick=()=>{if(playerPage>0){playerPage--;void players()}};$('playerNext').onclick=()=>{playerPage++;void players()};
$('runGame').onchange=$('runFilter').onchange=()=>{runPage=0;void runs()};$('runPrev').onclick=()=>{if(runPage>0){runPage--;void runs()}};$('runNext').onclick=()=>{runPage++;void runs()};
async function authorize(session){
 const id=session?.user?.id;if(!id){lock('Sign in to the owner account on the arcade first.');return}const gen=++epoch;access=false;$('adminContent').hidden=true;
 try{const allowed=await rpc('arcade_is_admin');if(gen!==epoch)return;if(allowed!==true){lock('This account does not have administrator access.');return}owner=id;access=true;$('adminContent').hidden=false;await Promise.all([overview(),players(),runs()])}
 catch(e){if(gen===epoch)lock('Unable to verify administrator access. '+e.message)}
}
try{client=await connectCloud();if(!client)throw Error('Online accounts unavailable');client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||session?.user?.id!==owner){lock('Checking administrator access…');setTimeout(()=>authorize(session),0)}});const {data,error}=await client.auth.getSession();if(error)throw error;await authorize(data.session)}catch(e){lock(e.message)}
