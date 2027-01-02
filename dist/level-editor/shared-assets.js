// Browser-local reusable asset shelf. Copying into a project keeps exports self-contained.
const DB='rpf-asset-shelf-v1', STORE='assets';
function open(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function query(mode,action){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),req=action(tx.objectStore(STORE));let result;req.onsuccess=()=>result=req.result;tx.oncomplete=()=>{db.close();resolve(result)};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||req.error)}})}
export const shelfList=()=>query('readonly',s=>s.getAll());
export const shelfSave=(id,asset)=>query('readwrite',s=>s.put({id,asset},id));
export const shelfRemove=id=>query('readwrite',s=>s.delete(id));
