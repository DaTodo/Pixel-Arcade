// Month-only age screen. Do not persist birth month/year.
// Pure age evaluation: returns a decision without retaining a date of birth.
export function ageEligibility(month,year,now=new Date()){
 if(!Number.isInteger(month)||!Number.isInteger(year)||month<1||month>12||year<now.getUTCFullYear()-130||year>now.getUTCFullYear())return 'invalid';
 const months=(now.getUTCFullYear()-year)*12+now.getUTCMonth()+1-month;
 return months<0?'invalid':months>156?'eligible':'guest';
}
const guestKey='rpf-age-guest-until';
let memoryUntil=0;
// Check whether this browser is temporarily restricted to guest play.
export function guestBlocked(now=Date.now()){
 let until=memoryUntil;
 try{until=Math.max(until,Number(localStorage.getItem(guestKey))||0)}catch{}
 try{until=Math.max(until,Number(sessionStorage.getItem(guestKey))||0)}catch{}
 return until>now;
}
export function blockGuestSignup(now=Date.now()){
 memoryUntil=now+24*60*60*1000;
 try{localStorage.setItem(guestKey,String(memoryUntil))}catch{}
 try{sessionStorage.setItem(guestKey,String(memoryUntil))}catch{}
}
