// Original class templates and shared tabletop-style attribute formulas.
export const attributes=Object.freeze(['STR','DEX','CON','INT','WIS','CHA']);
export const attributeNames=Object.freeze({STR:'Strength',DEX:'Dexterity',CON:'Constitution',INT:'Intelligence',WIS:'Wisdom',CHA:'Charisma'});
export const mod=score=>Math.floor((score-10)/2);
const stats=(...scores)=>Object.freeze(Object.fromEntries(attributes.map((key,i)=>[key,scores[i]])));
const define=(id,name,role,values,primary,baseHP,armor,weapon,sides,reach,light,noise,skill)=>Object.freeze({id,name,role,stats:stats(...values),primary,baseHP,armor,weapon,sides,reach,light,noise,skill:Object.freeze(skill)});
// ===== CLASS BALANCE =====
// Each define() call specifies base stats, HP, weapon die/range, light and special skill.
export const characterClasses=Object.freeze([
 define('warrior','Warrior','Durable frontline fighter',[16,12,16,9,11,10],'STR',36,1,'Longsword',8,1.60,'torch',1.00,{name:'Power Strike',description:'Heavy d12 attack, +2 damage, −1 accuracy.',sides:12,attack:-1,damage:2,uses:2}),
 define('rogue','Rogue','Quiet movement and precise surprise strikes',[10,16,12,12,14,11],'DEX',34,0,'Dagger',6,1.60,'torch',.81,{name:'Shadow Strike',description:'Two d20, keep highest; bonus d6 damage.',sides:6,advantage:true,uses:2}),
 define('mage','Mage','Arcane attacks and an illuminating orb',[8,12,12,17,14,10],'INT',32,0,'Arcane staff',8,2.85,'orb',1.00,{name:'Arcane Burst',description:'Powerful d12 spell, +2 spell damage.',sides:12,damage:2,uses:2}),
 define('ranger','Ranger','Ranged attacks and fieldcraft',[11,16,13,10,15,10],'DEX',34,0,'Longbow',8,2.75,'torch',.94,{name:'Piercing Shot',description:'Accurate d10 shot with +2 accuracy.',sides:10,attack:2,uses:2}),
 define('cleric','Cleric','Armored mystic and restorative magic',[12,10,14,10,17,12],'WIS',36,2,'Runic mace',6,1.60,'orb',1.04,{name:'Mend',description:'Restore d8 + WIS + 3 HP.',heal:8,healBonus:3,uses:2}),
 define('bard','Bard','Charisma-driven magic and resolve',[9,14,12,11,12,17],'CHA',34,0,'Resonant wand',6,2.55,'torch',.96,{name:'Rally',description:'Restore d6 + CHA HP; guard and focus.',heal:6,healBonus:0,rally:true,uses:2})
]);
export const getClass=id=>characterClasses.find(c=>c.id===id)||characterClasses[0];
export const classMovement=Object.freeze({warrior:3,rogue:4,mage:3,ranger:3.75,cleric:2.75,bard:3.5});
// Convert attribute modifiers into combat and movement statistics for a given level.
export function deriveCharacter(template,scores=template.stats,level=1){
 const m=Object.fromEntries(attributes.map(key=>[key,mod(scores[key])]));
 const proficiency=2+Math.floor((level-1)/2);
 return {
  modifiers:m,proficiency,movement:classMovement[template.id]??3,attack:proficiency+m[template.primary],damage:Math.max(0,1+m[template.primary]),
  defense:11+m.DEX+template.armor+Math.floor((level-1)/3),
  initiative:m.DEX,startingHP:template.baseHP+4*m.CON,hpGrowth:6+2*Math.max(0,m.CON),
  noise:Math.max(.62,Math.min(1.2,template.noise*(1-.065*(m.DEX-1)))),
  crouchSpeed:1.04+Math.max(0,m.DEX-1)*.045,
  healingBonus:Math.max(0,m.WIS)*2,
  skillHealing:Math.max(0,m[template.primary])+(template.skill.healBonus||0)
 };
}
// Format character data for the character selection and sheet.
export function describeCharacter(template,scores=template.stats,level=1){
 const d=deriveCharacter(template,scores,level);
 return {id:template.id,name:template.name,role:template.role,stats:{...scores},...d,weapon:template.weapon,sides:template.sides,reach:template.reach,light:template.light,skill:template.skill};
}

