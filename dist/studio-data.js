// Optional Studio scene objects travel in campaign.json and use the same schema in both games.
export const DECOR_PACKS=['dungeon','school','outdoor','characters','monsters'];
export const MAX_DECOR=100,MAX_LIGHTS=8,MAX_TRIGGERS=64;
export const TRIGGER_CONDITIONS={depths:["sigil","relic","wardenDefeated"],bell:["key","fuse","power"]};
const check=(ok,msg)=>{if(!ok)throw Error('Studio: '+msg)};
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function compileStudio(f,map,assets,game){
 const result={};
 const doorKeys=new Set((f.doors||[]).map(c=>c.join(',')));
 for(let y=0;y<f.map?.length;y++)for(let x=0;x<f.map[y].length;x++)if(f.map[y][x]==='D')doorKeys.add(x+','+y);
 const occupied=new Set([f.spawn?.cell,f.exit,...(f.enemies||[]).flatMap(e=>[e.cell,...(e.patrol||[])]),...(f.items||[]).flatMap(i=>[i.cell,...(i.alternates||[])]),...(f.props||[]).map(p=>p.cell),...(f.chests||[]).map(p=>p.cell)].filter(Array.isArray).map(c=>c.join(',')));
 const solids=new Set();
 const name=o=>{check(o.name===undefined||typeof o.name==='string'&&o.name.trim().length>0&&o.name.length<=64,'object name must be 1–64 characters');return o.name||undefined};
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
   const solid=o.solid??false;check(typeof solid==='boolean','solid must be true or false');
   if(solid){const key=p.cell.join(',');check(!doorKeys.has(key)&&!occupied.has(key)&&!solids.has(key),'solid decoration conflicts with a door, gameplay object or another solid at '+key);solids.add(key)}
   return {...p,name:name(o),pack:o.pack,model:o.model,scale,rotation,lift,solid};
  });
 }
 if(f.lights!==undefined){
  check(Array.isArray(f.lights)&&f.lights.length<=MAX_LIGHTS,'maximum '+MAX_LIGHTS+' custom lights');
  result.lights=f.lights.map((o,i)=>{
   const p=position(o,'Light '+(i+1)),color=o.color??'#ffb66a',intensity=o.intensity??18,range=o.range??4,height=o.height??.8,flicker=o.flicker??0;
   check(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color),'light color must be #RRGGBB');
   check(finite(intensity,0,100)&&finite(range,1,12)&&finite(height,.1,2)&&finite(flicker,0,1),'light settings out of range');
   return {...p,name:name(o),color,intensity,range,height,flicker};
  });
 }
 if(f.triggers!==undefined){
  check(Array.isArray(f.triggers)&&f.triggers.length<=MAX_TRIGGERS,'maximum '+MAX_TRIGGERS+' triggers');
  result.triggers=f.triggers.map((o,i)=>{
   const p=position(o,'Trigger '+(i+1)),action=o.action??'message',condition=o.condition??'',once=o.once??true,lockOnStart=o.lockOnStart??false,message=o.message??'';
   check(!solids.has(p.cell.join(','))&&!doorKeys.has(p.cell.join(',')),'trigger must be on clear floor');
   check(['message','open-door'].includes(action),'unknown trigger action');
   check(typeof once==='boolean'&&typeof lockOnStart==='boolean','invalid trigger flags');
   check(condition===''||(game?TRIGGER_CONDITIONS[game]:Object.values(TRIGGER_CONDITIONS).flat()).includes(condition),'unknown trigger condition');
   check(typeof message==='string'&&message.length<=44&&(action!=='message'||message.trim()),'trigger message must be 1–44 characters (optional for door actions)');
   if(action==='open-door')check(Array.isArray(o.target)&&o.target.length===2&&o.target.every(Number.isInteger)&&doorKeys.has(o.target.join(',')),'trigger needs an existing target door');
   return {...p,name:name(o),action,condition,once,message,...(action==='open-door'?{target:[...o.target],lockOnStart}:{})};
  });
 }
 return result;
}
