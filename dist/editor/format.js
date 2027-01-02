// Pure helpers shared by every game's editor mode. No DOM access, so Node can test them.
// Keep [x, y] pairs on one line: saving an untouched file must reproduce it exactly.
export const serialize=value=>JSON.stringify(value,null,2).replace(/\[\s*(-?[\d.]+),\s*(-?[\d.]+)\s*\]/g,'[$1, $2]')+'\n';
export const normalize=text=>text.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').trimEnd()+'\n';
export const sameCell=(a,b)=>!!a&&!!b&&a[0]===b[0]&&a[1]===b[1];
export const slug=name=>String(name).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^[^a-z]+|-+$/g,'');
// Every cell in the box between two corners, in either drag direction.
export function boxCells(a,b){
 const out=[];for(let y=Math.min(a[1],b[1]);y<=Math.max(a[1],b[1]);y++)for(let x=Math.min(a[0],b[0]);x<=Math.max(a[0],b[0]);x++)out.push([x,y]);return out;
}
// Cells between two pointer samples, so a fast drag leaves no gaps.
export function lineCells(a,b){
 const n=Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]),1);
 return Array.from({length:n+1},(_,i)=>[Math.round(a[0]+(b[0]-a[0])*i/n),Math.round(a[1]+(b[1]-a[1])*i/n)]);
}
// Snapshot undo. States are strings, so an edit can never mutate history.
export class History{
 constructor(state,limit=100){this.limit=limit;this.reset(state)}
 reset(state){this.past=[];this.now=state;this.future=[]}
 push(state){if(state===this.now)return false;this.past.push(this.now);if(this.past.length>this.limit)this.past.shift();this.now=state;this.future=[];return true}
 undo(){if(!this.past.length)return null;this.future.push(this.now);return this.now=this.past.pop()}
 redo(){if(!this.future.length)return null;this.past.push(this.now);return this.now=this.future.pop()}
}
