// Declarative first-person game presets. This is deliberately NOT a scripting API.
// Original arcade games omit gameSettings and retain all their original rules.
export const GAME_PRESETS=Object.freeze({
 exploration:{combat:'none',enemyAttack:'off',light:'daylight',hud:{map:true,health:false,inventory:true,score:false,progression:false}},
 escape:{combat:'none',enemyAttack:'capture',light:'torch',hud:{map:false,health:false,inventory:true,score:false,progression:false}},
 action:{combat:'realtime',enemyAttack:'damage',light:'torch',hud:{map:true,health:true,inventory:true,score:true,progression:false}},
 rpg:{combat:'turns',enemyAttack:'damage',light:'torch',hud:{map:true,health:true,inventory:true,score:true,progression:true}}
});
const defaults={combat:'none',enemyAttack:'off',light:'daylight',classId:'warrior',maxHealth:100,walkSpeed:2.4,crouchSpeed:1,sprintSpeed:4,stamina:100,attackDamage:15,attackRange:1.5,attackInterval:.45,enemyInterval:1.2,lightRadius:5,transitionHeal:0,playerName:'Player',description:'Explore the world and complete its objectives.',hud:{map:true,health:false,inventory:true,score:false,progression:false}};
export function compileGameProfile(raw){
 if(raw===undefined)return undefined;
 const fail=k=>{throw Error('Game settings: invalid '+k)};
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!Object.hasOwn(defaults,k)))fail('profile');
 const p={...defaults,...raw,hud:{...defaults.hud,...raw.hud}};
 for(const [k,valid] of Object.entries({combat:['none','realtime','turns'],enemyAttack:['off','damage','capture'],light:['daylight','torch','orb'],classId:['warrior','rogue','mage','ranger','cleric','bard']}))if(!valid.includes(p[k]))fail(k);
 if(p.combat==='turns'&&p.enemyAttack!=='damage')fail('turn-based combat requires damage');
 for(const [k,[min,max]] of Object.entries({maxHealth:[1,10000],walkSpeed:[.2,6],crouchSpeed:[.1,4],sprintSpeed:[.2,8],stamina:[0,1000],attackDamage:[1,1000],attackRange:[.5,6],attackInterval:[.1,5],enemyInterval:[.2,10],lightRadius:[2,30],transitionHeal:[0,1000]}))if(!Number.isFinite(p[k])||p[k]<min||p[k]>max)fail(k);
 for(const [k,max] of [['playerName',32],['description',240]])if(typeof p[k]!=='string'||!p[k].trim()||p[k].length>max)fail(k);
 if(raw.hud!==undefined&&(!raw.hud||typeof raw.hud!=='object'||Array.isArray(raw.hud)))fail('HUD');
 for(const [k,v] of Object.entries(p.hud))if(!Object.hasOwn(defaults.hud,k)||typeof v!=='boolean')fail('HUD '+k);
 return p;
}
export function presetProfile(id){if(!Object.hasOwn(GAME_PRESETS,id))throw Error('Unknown game preset');return compileGameProfile(GAME_PRESETS[id])}
