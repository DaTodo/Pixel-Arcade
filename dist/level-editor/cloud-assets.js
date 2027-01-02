// Owner-only R2 via the existing same-origin session cookie.
const API='/studio/api/';
async function call(path,options){
 const response=await fetch(API+path,{credentials:'same-origin',cache:'no-store',...options});
 let result;try{result=await response.json()}catch{}
 if(!response.ok){const error=Error(result?.error||(response.status===401?'Studio session expired. Sign in again.':'Storage request failed ('+response.status+')'));error.status=response.status;throw error}
 return result;
}
export const cloudStatus=()=>call('status');
export const cloudAssets=()=>call('assets').then(r=>r.records);
export async function uploadAsset(item,{source='',license=''}={}){
 const form=new FormData();form.set('kind',item.kind);form.set('name',item.name);form.set('source',source);form.set('license',license);
 for(const [slot,file] of Object.entries(item.files))form.set(slot,file,file.name);
 return call('assets',{method:'POST',body:form});
}
