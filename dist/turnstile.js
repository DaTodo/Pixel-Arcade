// Turnstile loads only after a player requests an account action.
// A token is never persisted or reused. Empty configuration leaves existing auth intact.
// Load the CAPTCHA provider only when authentication requires it.
export function createTurnstileLoader(win=window,doc=document){
 let pending=null,loaded=null,attempt=0;
 return ()=>{
  if(loaded)return Promise.resolve(loaded);
  if(pending)return pending;
  const name='rpfTurnstileLoaded'+(++attempt);
  const job=new Promise((resolve,reject)=>{
   const script=doc.createElement('script');
   // Cloudflare explicit rendering: when using an async script, let the API's
   // onload callback signal readiness; turnstile.ready() is not supported.
   script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload='+name;
   script.async=true;
   let settled=false;
   const timeout=setTimeout(fail,15000);
   function finish(){if(settled)return false;settled=true;clearTimeout(timeout);delete win[name];return true}
   function fail(){if(!finish())return;script.remove();reject(Error('Security check could not load. Try again.'))}
   win[name]=()=>{
    if(!win.turnstile?.render){fail();return}
    if(!finish())return;
    loaded=win.turnstile;
    resolve(loaded);
   };
   script.onerror=fail;
   try{doc.head.appendChild(script)}catch{fail()}
  });
  pending=job.catch(error=>{pending=null;throw error});
  return pending;
 };
}
// Manage challenge state and single-use verification tokens.
export class CaptchaGate{
 constructor({siteKey,container,status,load}){
  this.siteKey=siteKey;this.container=container;this.status=status;this.load=load;
  this.generation=0;this.widget=null;this.api=null;this.token=null;this.loading=false;
 }
 // undefined means disabled, null means pending; a string is single-use.
 take(){
  if(!this.siteKey)return undefined;
  if(this.token){const token=this.token;this.token=null;return token}
  if(!this.loading&&this.widget===null)this.start();
  else this.status('Complete the security check, then continue.');
  return null;
 }
 async start(){
  const generation=++this.generation;
  this.loading=true;this.container.hidden=false;this.status('Loading security check…');
  try{
   const api=await this.load();
   if(generation!==this.generation)return;
   this.api=api;
   this.widget=api.render(this.container,{sitekey:this.siteKey,theme:'dark',appearance:'always',
    callback:token=>{if(generation===this.generation){this.token=token;this.status('Security check complete. Continue to submit.');}},
    'expired-callback':()=>{if(generation===this.generation){this.reset();this.status('Security check expired. Please try again.');}},
    'error-callback':()=>{if(generation===this.generation){this.reset();this.status('Security check failed. Please try again.');}}
   });
   if(generation===this.generation){if(!this.token)this.status('Complete the security check, then continue.');}
   else{try{api.remove(this.widget)}catch{}this.widget=null}
  }catch{if(generation===this.generation){this.reset();this.status('Security check could not load. Try again. Guest play is still available.')}}
  finally{if(generation===this.generation)this.loading=false}
 }
 reset(){
  ++this.generation;this.loading=false;this.token=null;
  if(this.api&&this.widget!==null){try{this.api.remove(this.widget)}catch{}}
  this.widget=null;this.container.replaceChildren();this.container.hidden=true;
 }
}
export function captchaOptions(token){return token?{captchaToken:token}:{}}
