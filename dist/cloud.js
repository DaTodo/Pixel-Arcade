import {cloudConfig} from './cloud-config.js';
export const cloudConfigured=Boolean(cloudConfig.url && cloudConfig.publishableKey);
// Loads the official browser client only when a project has been configured.
export async function connectCloud(){
 if(!cloudConfigured)return null;
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cloudConfig.url))throw new Error('Invalid Supabase project URL.');
 if(cloudConfig.publishableKey.startsWith('sb_secret_'))throw new Error('Use the publishable key, never a secret key.');
 if(!window.supabase){await new Promise((resolve,reject)=>{const el=document.createElement('script');el.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';el.onload=resolve;el.onerror=()=>reject(new Error('Could not load the account service.'));document.head.appendChild(el);});}
 if(!window.supabase?.createClient)throw new Error('Account service unavailable.');
 return window.supabase.createClient(cloudConfig.url,cloudConfig.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
}
// ===== BACKEND ADAPTER =====
// The game models never call Supabase directly. This adapter wraps authorized database RPC functions.
// Usernames are public display names, never authorization claims.
export function signupMetadata(username,ageTicket){
 const name=typeof username==='string'?username.trim():'';
 if(!/^[A-Za-z0-9_]{3,20}$/.test(name))throw Error('Use 3–20 letters, numbers or underscores for your username.');
 if(!ageTicket)throw Error('Complete the account eligibility check first.');
 return {arcade_age_ticket:ageTicket,arcade_username:name};
}
export class ArcadeCloud{
 constructor(client,onChange=()=>{}){this.client=client;this.onChange=onChange;this.user=null;this.isAdmin=false;this.username=null;this.bests={};this.progress=null;this.progressError='';this.generation=0;this.lastError=''}
 // Shared error handling for database function calls.
 async rpc(name,args={}){let {data,error}=await this.client.rpc(name,args);if(error)throw Error(error.message);return data}
 // Refresh profile, personal bests, progression and admin access after an auth change.
 async sync(session){const current=++this.generation;this.user=session?.user||null;this.isAdmin=false;this.username=null;this.bests={};this.progress=null;this.progressError='';this.lastError='';this.onChange();
 if(!this.user)return;
 try{const [name,rows]=await Promise.all([this.rpc('arcade_my_profile'),this.rpc('arcade_personal_bests')]);if(current!==this.generation)return;this.username=name||null;this.bests=Object.fromEntries((rows||[]).map(r=>[r.game_id,r.score]))}catch(e){if(current===this.generation)this.lastError=e.message}
 if(current===this.generation&&this.username){try{const progress=await this.rpc('arcade_my_progress');if(current===this.generation)this.progress=progress}catch(e){if(current===this.generation)this.progressError='Player progression is not available yet.'}}
 if(current===this.generation){try{const allowed=await this.rpc('arcade_is_admin');if(current===this.generation)this.isAdmin=allowed===true}catch{} }
 if(current===this.generation)this.onChange()
 }
 async setName(name){await this.rpc('arcade_set_profile',{p_username:name});const {data}=await this.client.auth.getSession();await this.sync(data.session)}
 async setAvatar(avatar){const owner=this.user?.id;const saved=await this.rpc('arcade_set_avatar',{p_avatar:avatar});if(this.user?.id===owner&&this.progress){this.progress={...this.progress,avatar:saved};this.onChange()}return saved}
 // Start a server-issued ranked run; no guest or unregistered run is submitted.
 begin(gameId){if(!this.user||!this.username)return null;const owner=this.user.id;const pending=this.rpc('arcade_begin_run',{p_game_id:gameId,p_version:'1'}).then(id=>({id,owner})).catch(error=>({error:error.message,owner}));return pending}
 // Submit a finished run only for the account that originally started it.
 async finish(pending,score){if(!pending)return null;const run=await pending;if(run.error)throw Error(run.error);if(this.user?.id!==run.owner)throw Error('Account changed during the run.');const saved=await this.rpc('arcade_finish_run',{p_run_id:run.id,p_score:score});if(!Number.isInteger(saved)||saved!==score)throw Error('Run rejected or expired; no online score or XP awarded.');const {data}=await this.client.auth.getSession();await this.sync(data.session);return saved}
 // Account deletion includes confirmation, authentication and CAPTCHA checks.
 async deleteAccount(password,confirmation,captchaToken){
  const owner=this.user?.id,email=this.user?.email;
  if(!owner||!email||this.isAdmin)throw Error('Account deletion is not available for this account.');
  if(confirmation!=='DELETE'||!password)throw Error('Enter your password and type DELETE.');
  const {data,error}=await this.client.auth.signInWithPassword({email,password,...(captchaToken?{options:{captchaToken}}:{})});
  if(error||data?.user?.id!==owner||!data?.session?.access_token)throw Error('Password verification failed. Sign in again and retry.');
  const {data:result,error:failure}=await this.client.functions.invoke('arcade-delete-account',{body:{confirmation},headers:{Authorization:'Bearer '+data.session.access_token}});
  if(failure||result?.ok!==true){
   let message='Account deletion could not be completed. Please sign in again and retry.';
   if(failure?.context&&typeof failure.context.json==='function'){try{const payload=await failure.context.json();if(typeof payload?.message==='string')message=payload.message}catch{}}
   throw Error(message);
  }
  // The Auth user and its sessions have been deleted; clear this browser session.
  try{await this.client.auth.signOut({scope:'local'})}catch{}
  await this.sync(null);
  return true;
 }
 // Read a public leaderboard for a specific game and time period.
 leaderboard(game,period){return this.rpc('arcade_leaderboard',{p_game_id:game,p_period:period})}
}
