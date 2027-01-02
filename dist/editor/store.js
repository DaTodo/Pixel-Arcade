// Reading, saving and remembering level files. Nothing is ever sent to a server.
import {normalize} from './format.js';
const draftKey=id=>'rpf-editor-'+id;
export const readDraft=id=>{try{return JSON.parse(localStorage.getItem(draftKey(id)))}catch{return null}};
export const writeDraft=(id,draft)=>{try{localStorage.setItem(draftKey(id),JSON.stringify(draft));return true}catch{return false}};
export const clearDraft=id=>{try{localStorage.removeItem(draftKey(id))}catch{}};
export async function fetchFiles(mode){
 const out={};await Promise.all(mode.files.map(async f=>{const r=await fetch(new URL('../'+f.path,import.meta.url),{cache:'no-cache'});if(!r.ok)throw Error(f.path+' could not be loaded (HTTP '+r.status+')');out[f.key]=normalize(await r.text())}));return out;
}
const walk=async(dir,parts)=>{for(const p of parts)dir=await dir.getDirectoryHandle(p);return dir};
const fileAt=async(root,path)=>{const parts=path.split('/'),name=parts.pop();return (await walk(root,parts)).getFileHandle(name)};
let root=null;
// Accept the repository folder or its dist folder. Only files that already exist are replaced.
async function pickRoot(mode){
 const picked=await showDirectoryPicker({id:'retroplayforge',mode:'readwrite'});
 for(const parts of [['dist'],[]])try{const dir=await walk(picked,parts);await fileAt(dir,mode.files[0].path);return dir}catch{}
 throw Error('That folder has no '+mode.files[0].path+'. Choose your Pixel-Arcade folder.');
}
export const canSaveToFolder=()=>typeof globalThis.showDirectoryPicker==='function';
// outputs: [{path,text,base?}]. base is what the editor loaded; a different file on disk needs a yes first.
export async function saveToFolder(mode,outputs,confirmOverwrite){
 const dir=root||await pickRoot(mode),targets=[];
 try{for(const o of outputs){const handle=await fileAt(dir,o.path),text=await (await handle.getFile()).text();targets.push({...o,handle,crlf:text.includes('\r\n'),changed:o.base!==undefined&&normalize(text)!==o.base&&normalize(text)!==o.text})}}catch(e){root=null;throw e}
 const changed=targets.filter(t=>t.changed).map(t=>t.path);
 if(changed.length&&!confirmOverwrite(changed))return false;
 for(const t of targets){const w=await t.handle.createWritable();await w.write(t.crlf?t.text.replace(/\n/g,'\r\n'):t.text);await w.close()}
 root=dir;return true;
}
export function download(path,text){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:path.endsWith('.js')?'text/javascript':'application/json'}));a.href=url;a.download=path.split('/').at(-1);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
