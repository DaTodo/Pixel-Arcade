// Live JSON is the source of truth. The generated copy keeps the game playable
// if a deploy is incomplete, the network is offline, or a designer makes a typo.
import {chapters,enemyStats} from './dungeon-chapters.js';
import {compileDungeonData} from './dungeon-schema.js';
export async function loadDungeonData(fetcher=(...args)=>globalThis.fetch(...args)){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
 try{
  const read=async name=>{const r=await fetcher(new URL('./dungeon-data/'+name,import.meta.url),{cache:'no-cache',signal:controller.signal});if(!r.ok)throw Error(name+' HTTP '+r.status);return r.json()};
  const [campaign,enemies]=await Promise.all([read('campaign.json'),read('enemies.json')]);
  return {...compileDungeonData(campaign,enemies),source:'json'};
 }catch(error){return {chapters,enemyStats,source:'fallback',error}}
 finally{clearTimeout(timer)}
}
