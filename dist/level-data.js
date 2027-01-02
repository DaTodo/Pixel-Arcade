// Shared live JSON loader. Fallback keeps a validated level playable after a bad edit.
export async function loadLevelData(folder,compile,backup,fetcher=(...args)=>globalThis.fetch(...args)){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
 try{
  const read=async name=>{const r=await fetcher(new URL('./'+folder+'/'+name,import.meta.url),{cache:'no-cache',signal:controller.signal});if(!r.ok)throw Error(name+' HTTP '+r.status);return r.json()};
  const [campaign,enemies]=await Promise.all([read('campaign.json'),read('enemies.json')]);
  return {...compile(campaign,enemies),source:'json'};
 }catch(error){return {...backup,source:'fallback',error}}
 finally{clearTimeout(timer)}
}
