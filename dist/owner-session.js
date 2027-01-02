// Sign in via the existing arcade. The server, not browser flags or usernames,
// decides whether an authenticated account is the owner.
import {connectCloud} from './cloud.js';
const $=id=>document.getElementById(id);
let clientPromise;
const client=()=>clientPromise??=connectCloud();
async function authorize(){
 const c=await client();if(!c)throw Error('Account service unavailable.');
 const {data,error}=await c.auth.getSession();if(error||!data.session)throw Error('Sign in to your RetroPlayForge owner account first.');
 const r=await fetch('/studio/session',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token},credentials:'same-origin'});
 if(!r.ok)throw Error('This account is not authorized to use Studio.');
}
async function lock(){try{await fetch('/studio/session',{method:'DELETE',credentials:'same-origin'})}finally{location.assign('/')}}
if($('unlockStudio'))$('unlockStudio').onclick=async()=>{const b=$('unlockStudio');b.disabled=true;$('ownerStatus').textContent='Checking owner access…';try{await authorize();location.reload()}catch(e){$('ownerStatus').textContent=e.message;b.disabled=false}};
else{
 $('lockStudio')?.addEventListener('click',lock);
 // Renew short-lived cookie during an active editing session. If the account
 // has been revoked, fail closed on the next server access and leave drafts local.
 async function renew(){try{await authorize()}catch(e){const status=$('saveStatus')||$('studioAccessStatus');if(status)status.textContent='Studio access expired — export your draft and sign in again.'}}
 setInterval(renew,4*60*1000);
}
