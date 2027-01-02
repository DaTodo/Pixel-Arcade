// Optional Studio scene objects travel in campaign.json and use the same schema in both games.
export const DECOR_PACKS=['dungeon','school','outdoor','characters','monsters'];
export const MAX_DECOR=100,MAX_LIGHTS=8;
const check=(ok,msg)=>{if(!ok)throw Error('Studio: '+msg)};
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function compileStudio(f,map,assets){
 const result={};
 const position=(o,label)=>{
  check(o&&typeof o==='object'&&Array.isArray(o.cell)&&o.cell.length===2&&o.cell.every(Number.isInteger),label+' needs a cell');
  const [x,y]=o.cell;check([0,5,6,7,8,9].includes(map[y]?.[x]),label+' must be on walkable terrain');
  const offset=o.offset??[0,0];check(Array.isArray(offset)&&offset.length===2&&offset.every(v=>finite(v,-.49,.49)),label+' offset outside cell');
  return {cell:[x,y],offset:[...offset],x:x+.5+offset[0],y:y+.5+offset[1]};
 };
 if(f.decorations!==undefined){
  check(Array.isArray(f.decorations)&&f.decorations.length<=MAX_DECOR,'maximum '+MAX_DECOR+' decorations');
  result.decorations=f.decorations.map((o,i)=>{
   const p=position(o,'Decoration '+(i+1));check(DECOR_PACKS.includes(o.pack),'unknown model pack');
   check(typeof o.model==='string'&&/^[a-z0-9-]{1,80}$/.test(o.model)&&(!o.model.startsWith('custom-')||assets[o.model]?.kind==='character'),'unknown decoration model');
   const scale=o.scale??.8,rotation=o.rotation??0,lift=o.lift??0;check(finite(scale,.1,3)&&finite(rotation,-180,180)&&finite(lift,-.25,2),'decoration transform out of range');
   return {...p,pack:o.pack,model:o.model,scale,rotation,lift};
  });
 }
 if(f.lights!==undefined){
  check(Array.isArray(f.lights)&&f.lights.length<=MAX_LIGHTS,'maximum '+MAX_LIGHTS+' custom lights');
  result.lights=f.lights.map((o,i)=>{
   const p=position(o,'Light '+(i+1)),color=o.color??'#ffb66a',intensity=o.intensity??18,range=o.range??4,height=o.height??.8,flicker=o.flicker??0;
   check(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color),'light color must be #RRGGBB');
   check(finite(intensity,0,100)&&finite(range,1,12)&&finite(height,.1,2)&&finite(flicker,0,1),'light settings out of range');
   return {...p,color,intensity,range,height,flicker};
  });
 }
 return result;
}
