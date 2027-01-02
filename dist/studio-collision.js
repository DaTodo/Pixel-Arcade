// Shared furniture collision geometry. Map X/Y correspond to 3D X/Z.
// Model bounds store ratios of the fitted GLB's longest side; box bounds
// store world-cell dimensions. Legacy solids keep their full cell footprint.
export const objectPosition=d=>({x:d.cell[0]+.5+(d.offset?.[0]||0),y:d.cell[1]+.5+(d.offset?.[1]||0)});
export const collisionMode=d=>d.collision?.mode||(d.solid?'cell':'none');
export const groundAt=(map,x,y)=>({5:.14,6:.28,7:.42}[map[Math.floor(y)]?.[Math.floor(x)]]||0);
export function decorationBox(d,map=[]){
 const mode=collisionMode(d);if(mode==='none')return null;
 const {x,y}=objectPosition(d),c=d.collision;
 if(mode==='cell')return {x:d.cell[0]+.5,y:d.cell[1]+.5,width:1,depth:1,height:1.17,bottom:groundAt(map,x,y),angle:0,legacy:true};
 if(!c?.size)return null;
 const k=mode==='model'?(d.scale??.8):1,[width,height,depth]=c.size.map(n=>n*k);
 const angle=(d.rotation||0)*Math.PI/180,[ox,oy,oz]=c.offset||[0,0,0],cos=Math.cos(angle),sin=Math.sin(angle);
 return {x:x+ox*cos+oz*sin,y:y-ox*sin+oz*cos,width,depth,height,bottom:groundAt(map,x,y)+(d.lift||0)+oy,angle};
}
// Exact circle vs oriented rectangle, rather than only testing four body corners.
export function hitsBox(b,x,y,r=0,bottom=-Infinity,top=Infinity){
 if(!b||top<=b.bottom||bottom>=b.bottom+b.height)return false;
 const dx=x-b.x,dy=y-b.y,c=Math.cos(b.angle),s=Math.sin(b.angle);
 const u=Math.max(0,Math.abs(dx*c-dy*s)-b.width/2),v=Math.max(0,Math.abs(dx*s+dy*c)-b.depth/2);
 return u*u+v*v<=r*r+1e-10;
}
export function boxCorners(b){
 const c=Math.cos(b.angle),s=Math.sin(b.angle);
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[b.x+u*b.width/2*c+v*b.depth/2*s,b.y-u*b.width/2*s+v*b.depth/2*c]);
}
// Separating-axis test; touching faces are allowed (e.g. locker banks).
export function boxesOverlap(a,b){
 if(!a||!b||a.bottom+a.height<=b.bottom+1e-6||b.bottom+b.height<=a.bottom+1e-6)return false;
 const ac=boxCorners(a),bc=boxCorners(b);
 for(const angle of [a.angle,a.angle+Math.PI/2,b.angle,b.angle+Math.PI/2]){
  const project=p=>p.map(([x,y])=>x*Math.cos(angle)-y*Math.sin(angle)),u=project(ac),v=project(bc);
  if(Math.max(...u)<=Math.min(...v)+1e-6||Math.max(...v)<=Math.min(...u)+1e-6)return false;
 }return true;
}
export function collisionWarnings(decorations,map){
 const boxes=decorations.map(d=>decorationBox(d,map)),warnings=[];
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++)if(boxesOverlap(boxes[i],boxes[j]))warnings.push({a:i,b:j,message:(decorations[i].name||decorations[i].model)+' overlaps '+(decorations[j].name||decorations[j].model)});
 return warnings;
}
export function attachStudioCollision(map,decorations=[]){
 map.studioBoxes=decorations.map((d,index)=>{const b=decorationBox(d,map);return b&&{...b,index}}).filter(Boolean);
 // Keep the legacy set for older callers and saved levels.
 map.studioSolids=new Set(decorations.filter(d=>collisionMode(d)==='cell').map(d=>d.cell.join(',')));
 return map;
}
export function bodyBlocked(map,x,y,r=0,height=.8){
 const bottom=groundAt(map,x,y);
 return (map.studioBoxes||[]).some(b=>hitsBox(b,x,y,r,b.legacy?-Infinity:bottom,b.legacy?Infinity:bottom+height));
}
// Convert arbitrary world position into the existing cell + fractional offset schema.
export function snappedPosition(x,y,snap=0){
 const coord=n=>snap===1?Math.floor(n)+.5:snap?Math.round(n/snap)*snap:n;
 const values=[coord(x),coord(y)].map(n=>Math.round(n*10000)/10000),cell=values.map(Math.floor);
 return {cell,offset:values.map((n,i)=>Math.round((n-cell[i]-.5)*10000)/10000)};
}
// Visibility samples a ray at eye height; low or suspended furniture can
// obstruct movement without necessarily hiding a standing character.
export function studioSightBlocked(map,a,b,low=false,ignoreIndex=-1){
 if(!map.studioBoxes?.length)return false;
 const dx=b.x-a.x,dy=b.y-a.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.025));
 const az=groundAt(map,a.x,a.y)+(a.crouched?.34:.62),bz=groundAt(map,b.x,b.y)+(low||b.crouched?.34:.62);
 for(let i=1;i<n;i++){const t=i/n,z=az+(bz-az)*t;if(map.studioBoxes.some(box=>box.index!==ignoreIndex&&hitsBox(box,a.x+dx*t,a.y+dy*t,0,z-.001,z+.001)))return true}
 return false;
}
