// Turnstile loads only after a player requests an account action.
// A token is never persisted or reused. Empty configuration leaves existing auth intact.
export function createTurnstileLoader(win=window,doc=document){
 let pending=null;
 return ()=>{
  if(win.turnstile?.render&&win.turnstile?.ready)return new Promise(resolve=>win.turnstile.ready(()=>resolve(win.turnstile)));
  if(pending)return pending;
  pending=new Promise((resolve,reject)=>{
   const script=doc.createElement('script');
   script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
   script.async=true;
   const timeout=setTimeout(()=>fail(),15000);
   function fail(){clearTimeout(timeout);script.remove();pending=null;reject(Error('Security check could not load. Try again.'))}
   script.onerror=fail;
   script.onload=()=>{if(win.turnstile?.ready)win.turnstile.ready(()=>{clearTimeout(timeout);resolve(win.turnstile)});else fail()};
   doc.head.appendChild(script);
  });
  return pending;
 };
}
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
   if(generation===this.generation&&!this.token)this.status('Complete the security check, then continue.');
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
