import {decorationBox,hitsBox,collisionMode,groundAt} from './studio-collision.js';
// Optional Studio scene objects travel in campaign.json and use the same schema in both games.
export const DECOR_PACKS=['dungeon','school','outdoor','characters','monsters'];
export const MAX_DECOR=100,MAX_LIGHTS=8,MAX_TRIGGERS=64;
export const ACTION_TYPES=['message','open-door','play-sound','set-light','complete-objective','spawn-enemy','set-flag','add-counter','heal-player','damage-player','award-score','grant-item','spend-item'];
export const TRIGGER_CONDITIONS={depths:["sigil","relic","wardenDefeated"],bell:["key","fuse","power"]};
const check=(ok,msg)=>{if(!ok)throw Error('Studio: '+msg)};
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function compileStudio(f,map,assets,game){
 const result={};
 const doorKeys=new Set((f.doors||[]).map(c=>c.join(',')));
 for(let y=0;y<f.map?.length;y++)for(let x=0;x<f.map[y].length;x++)if(f.map[y][x]==='D')doorKeys.add(x+','+y);
 const occupied=new Set([f.spawn?.cell,f.exit,...(f.enemies||[]).flatMap(e=>[e.cell,...(e.patrol||[])]),...(f.items||[]).flatMap(i=>[i.cell,...(i.alternates||[])]),...(f.props||[]).map(p=>p.cell),...(f.chests||[]).map(p=>p.cell)].filter(Array.isArray).map(c=>c.join(',')));
 const critical=[{cell:f.spawn?.cell,r:.2},{cell:f.exit,offset:f.exitOffset,r:.15},...(f.enemies||[]).flatMap(e=>[{...e,r:.2},...(e.patrol||[]).map(cell=>({cell,r:.2}))]),...(f.items||[]).flatMap(e=>[{...e,r:.08},...(e.alternates||[]).map(cell=>({cell,r:.08}))]),...(f.props||[]).filter(p=>p.type==='breaker').map(p=>({...p,r:.15})),...(f.chests||[]).map(p=>({...p,r:.15}))].filter(p=>Array.isArray(p.cell));
 const conflicts=(b,p)=>{const x=p.cell[0]+.5+(p.offset?.[0]||0),y=p.cell[1]+.5+(p.offset?.[1]||0),g=groundAt(map,x,y);return hitsBox(b,x,y,p.r??.12,g,g+.8)};

 const name=o=>{check(o.name===undefined||typeof o.name==='string'&&o.name.trim().length>0&&o.name.length<=64,'object name must be 1–64 characters');return o.name||undefined};
 const position=(o,label)=>{
  check(o&&typeof o==='object'&&Array.isArray(o.cell)&&o.cell.length===2&&o.cell.every(Number.isInteger),label+' needs a cell');
  const [x,y]=o.cell;check([0,5,6,7,8,9].includes(map[y]?.[x]),label+' must be on walkable terrain');
  const offset=o.offset??[0,0];check(Array.isArray(offset)&&offset.length===2&&offset.every(v=>label.startsWith("Decoration ")?finite(v,-.5,.499999):finite(v,-.49,.49)),label+' offset outside cell');
  return {cell:[x,y],offset:[...offset],x:x+.5+offset[0],y:y+.5+offset[1]};
 };
 // Shared event component: allowlisted, typed conditions and actions only.
 const validKey=k=>typeof k==='string'&&/^[a-z][a-z0-9_-]{0,39}$/.test(k);
 const questKey=k=>typeof k==='string'&&/^custom-[a-z0-9][a-z0-9_-]{0,32}$/.test(k);
 const actions=list=>{check(Array.isArray(list)&&list.length>=1&&list.length<=12,'event needs 1–12 actions');return list.map(compileAction)};
 const compileRules=e=>{
  const out={};
  if(e.conditions!==undefined){check(Array.isArray(e.conditions)&&e.conditions.length<=8,'maximum 8 conditions');out.conditions=e.conditions.map(c=>{
   check(c&&['flag','counter','elapsed','item'].includes(c.type),'unknown condition type');
   if(c.type==='flag'){check(validKey(c.key)&&typeof c.value==='boolean','invalid flag condition');return {type:c.type,key:c.key,value:c.value}}
   check(finite(c.value,0,1000000),'condition threshold outside range');
   if(c.type==='item')check(questKey(c.key)&&Number.isInteger(c.value)&&c.value>=1,'invalid quest item condition');
   if(c.type==='counter')check(validKey(c.key),'invalid counter name');
   return {type:c.type,...(['counter','item'].includes(c.type)?{key:c.key}:{}),value:c.value};
  });check(['all','any'].includes(e.match??'all'),'invalid condition match');out.match=e.match??'all'}
  return out;
 };
  const targetKey=(target,label)=>{check(Array.isArray(target)&&target.length===2&&target.every(Number.isInteger),label+' needs a target cell');return target.join(',')};
  const compileAction=(a)=>{
   check(a&&typeof a==='object'&&ACTION_TYPES.includes(a.action??'message'),'unknown trigger action');
   const action=a.action??'message',message=a.message??'',lockOnStart=a.lockOnStart??false;
   check(typeof message==='string'&&message.length<=44&&(action!=='message'||message.trim()),'trigger message must be 1–44 characters (optional for other actions)');
   const out={action,message};
   if(action==='open-door'){check(doorKeys.has(targetKey(a.target,'Door trigger')),'trigger needs an existing target door');check(typeof lockOnStart==='boolean','invalid door lock flag');Object.assign(out,{target:[...a.target],lockOnStart})}
   if(action==='play-sound'){check(Object.hasOwn(assets,a.asset)&&assets[a.asset]?.kind==='sound','trigger needs an imported sound');const volume=a.volume??1;check(finite(volume,0,1),'sound volume outside range');Object.assign(out,{asset:a.asset,volume})}
   if(action==='set-light'){const key=targetKey(a.target,'Light action');check((f.lights||[]).some(l=>l.cell.join(',')===key),'trigger needs an existing point light');check(typeof a.enabled==='boolean','light action must specify on or off');Object.assign(out,{target:[...a.target],enabled:a.enabled})}
   if(action==='spawn-enemy'){check(game!=='bell','enemy spawning uses the dungeon engine');const key=targetKey(a.target,'Spawn action');check((f.enemies||[]).filter(e=>e.dormant===true&&e.cell.join(',')===key).length===1,'spawn action needs a unique dormant enemy');Object.assign(out,{target:[...a.target]})}
   if(action==='set-flag'){check(validKey(a.key)&&typeof a.value==='boolean','flag action needs a name and true/false');Object.assign(out,{key:a.key,value:a.value})}
   if(action==='add-counter'){check(validKey(a.key)&&Number.isInteger(a.amount)&&finite(a.amount,-10000,10000),'counter action needs a name and integer amount');Object.assign(out,{key:a.key,amount:a.amount})}
   if(['heal-player','damage-player','award-score'].includes(action)){check((action!=='damage-player'||game!=='bell')&&finite(a.amount,1,1000),'invalid action amount or game');out.amount=a.amount}
   if(['grant-item','spend-item'].includes(action)){
    check(questKey(a.key)&&Number.isInteger(a.amount)&&finite(a.amount,1,1000),'quest item action needs custom- ID and amount 1–1000');
    Object.assign(out,{key:a.key,amount:a.amount});
    if(action==='grant-item'){check(typeof a.itemName==='string'&&a.itemName.trim()&&a.itemName.length<=64,'quest item name must be 1–64 characters');out.itemName=a.itemName.trim()}
   }
   return out;
  };
 if(f.playerSettings!==undefined){
  const settings=f.playerSettings;check(settings&&typeof settings==='object'&&!Array.isArray(settings),'invalid player settings');
  const limits={walkSpeed:[.2,6],crouchSpeed:[.1,4],interactionRange:[.3,3],...(game==='bell'?{sprintSpeed:[.2,8],batteryDrain:[0,10]}:{})};
  result.playerSettings={};for(const [key,value] of Object.entries(settings)){check(limits[key]&&finite(value,...limits[key]),'invalid player setting '+key);result.playerSettings[key]=value}
 }
 if(f.exitTarget!==undefined){check(game==='depths'&&(f.exitTarget==='finish'||Number.isInteger(f.exitTarget)&&f.exitTarget>=0&&f.exitTarget<20),'invalid exit destination');result.exitTarget=f.exitTarget}
 if(f.objectiveConditions!==undefined){const rules=compileRules({conditions:f.objectiveConditions,match:f.objectiveMatch});result.objectiveConditions=rules.conditions;result.objectiveMatch=rules.match}
 if(f.decorations!==undefined){
  check(Array.isArray(f.decorations)&&f.decorations.length<=MAX_DECOR,'maximum '+MAX_DECOR+' decorations');
  result.decorations=f.decorations.map((o,i)=>{
   const p=position(o,'Decoration '+(i+1));check(DECOR_PACKS.includes(o.pack),'unknown model pack');
   check(typeof o.model==='string'&&/^[a-z0-9-]{1,80}$/.test(o.model)&&(!o.model.startsWith('custom-')||assets[o.model]?.kind==='character'),'unknown decoration model');
   const scale=o.scale??.8,rotation=o.rotation??0,lift=o.lift??0;check(finite(scale,.1,3)&&finite(rotation,-180,180)&&finite(lift,-.25,2),'decoration transform out of range');
   const solid=o.solid??false;check(typeof solid==='boolean','solid must be true or false');
   let collision;
   if(o.collision!==undefined){
    const c=o.collision;check(c&&['none','cell','model','box'].includes(c.mode),'invalid collision mode');
    collision={mode:c.mode};
    if(['model','box'].includes(c.mode)){
     check(Array.isArray(c.size)&&c.size.length===3&&c.size.every(v=>finite(v,.001,c.mode==='model'?1:6)),'invalid collision size');
     const offset=c.offset??[0,0,0];check(Array.isArray(offset)&&offset.length===3&&offset.every(v=>finite(v,-3,3)),'invalid collision offset');
     Object.assign(collision,{size:[...c.size],offset:[...offset]});
    }
   }
   const d={...p,name:name(o),pack:o.pack,model:o.model,scale,rotation,lift,solid:collision?collision.mode!=='none':solid,...(collision?{collision}:{})};
   if(o.components!==undefined){
    const c=o.components;check(c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).every(k=>['interaction','animation'].includes(k)),'unknown decoration component');
    d.components={};
    if(c.interaction!==undefined){const e=c.interaction;check(e&&typeof e==='object','invalid interaction component');const prompt=e.prompt??'Use object',range=e.range??1.2,once=e.once??true,consume=e.consume??false;
     check(typeof prompt==='string'&&prompt.trim()&&prompt.length<=44&&finite(range,.3,3)&&typeof once==='boolean'&&typeof consume==='boolean','invalid interaction settings');
     check(!consume||(!d.solid&&once),'collectible must be non-solid and single-use');
     d.components.interaction={prompt,range,once,consume,...compileRules(e),actions:actions(e.actions)};
    }
    if(c.animation!==undefined){check(['spin','bob'].includes(c.animation)&&!d.solid,'animation requires a non-solid decoration');d.components.animation=c.animation}
   }
   const b=decorationBox(d,map);
   if(b){
    const key=p.cell.join(',');
    if(collisionMode(d)==='cell')check(!doorKeys.has(key)&&!occupied.has(key),'solid decoration conflicts with a door or gameplay object at '+key);
    else {check(!critical.some(q=>conflicts(b,q)),'solid decoration conflicts with a gameplay object at '+key);
     check(![...doorKeys].some(k=>{const cell=k.split(',').map(Number);return conflicts(b,{cell,r:.46})}),'solid decoration conflicts with a door at '+key)}
   }
   return d;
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
 // Optional environment and custom goal. Existing maps retain their original renderer.
 if(f.environment!==undefined){check(['interior','outdoor'].includes(f.environment)&&!(game==='bell'&&f.environment==='outdoor'),'outdoor is supported by the dungeon engine');result.environment=f.environment}
 if(f.requireStudioGoal!==undefined){check(typeof f.requireStudioGoal==='boolean','invalid custom goal setting');result.requireStudioGoal=f.requireStudioGoal}
 if(f.triggers!==undefined){
  check(Array.isArray(f.triggers)&&f.triggers.length<=MAX_TRIGGERS,'maximum '+MAX_TRIGGERS+' triggers');
  result.triggers=f.triggers.map((o,i)=>{
   const p=position(o,'Trigger '+(i+1)),condition=o.condition??'',once=o.once??true,on=o.on??'enter';
   check(!(result.decorations||[]).some(d=>conflicts(decorationBox(d,map),p))&&!doorKeys.has(p.cell.join(',')),'trigger must be on clear floor');
   check(typeof once==='boolean'&&['enter','start','timer'].includes(on),'invalid trigger activation');
   check(condition===''||(game?TRIGGER_CONDITIONS[game]:Object.values(TRIGGER_CONDITIONS).flat()).includes(condition)||condition==='studioGoal','unknown trigger condition');
   if(on==='timer')check(finite(o.delay??5,0,3600),'invalid timer delay');
   const base={...p,name:name(o),condition,once:on!=='enter'?true:once,...compileRules(o),...(on==='timer'?{delay:o.delay??5}:{}),...(o.on!==undefined?{on}:{})};
   if(o.actions!==undefined){check(Array.isArray(o.actions)&&o.actions.length>=1&&o.actions.length<=12,'event needs 1–12 actions');return {...base,actions:o.actions.map(compileAction)}}
   return {...base,...compileAction(o)};
  });
 }
 return result;
}
