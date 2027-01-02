// Hand-off between the level editor and the real games. Drafts stay in this browser.
export const PLAYTEST_KEY='rpf-playtest-';
export const isPlaytest=(search=globalThis.location?.search||'')=>new URLSearchParams(search).get('playtest')==='1';
export function savePlaytest(game,draft,storage=localStorage){storage.setItem(PLAYTEST_KEY+game,JSON.stringify(draft))}
// Returns null outside ?playtest=1 so normal visits always use the published level.
export function playtestDraft(game,search=globalThis.location?.search||'',storage=globalThis.localStorage){
 if(!isPlaytest(search))return null;
 try{return JSON.parse(storage.getItem(PLAYTEST_KEY+game))}catch{return null}
}
