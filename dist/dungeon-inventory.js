// Run-local equipment. Item IDs are stable so a later save format can serialize them.
export const slots=Object.freeze(['weapon','armor','trinket']);
// ===== ITEM DEFINITIONS =====
// Items have a slot and stat modifiers; IDs are used throughout the campaign.
export const gear=Object.freeze({
 'field-armor':{name:'Padded brigandine',slot:'armor',defense:1,noise:1.04,description:'+1 AC; 4% more footstep noise'},
 'iron-armor':{name:'Iron ward',slot:'armor',defense:2,noise:1.18,movement:-.5,description:'+2 AC; 18% louder; −0.5 tile movement'},
 'swift-charm':{name:'Quickstep charm',slot:'trinket',initiative:2,noise:.90,description:'+2 initiative; 10% quieter movement'},
 'ember-charm':{name:'Ember talisman',slot:'trinket',healing:4,defense:1,description:'+4 potion healing; +1 AC'}
});
// Resolve starter gear from the class template or normal gear from the catalog.
export function itemInfo(id,template){
 if(id==='starter-weapon')return {name:template.weapon,slot:'weapon',description:'Starting weapon'};
 if(id==='tempered-weapon')return {name:'Tempered '+template.weapon.toLowerCase(),slot:'weapon',attack:1,damage:1,description:'+1 attack and +1 damage'};
 if(id==='starter-armor')return {name:'Travel gear',slot:'armor',description:'Class armor included in base AC'};
 if(id==='potion')return {name:'Healing draught',slot:'consumable',description:'Restore 20 HP plus healing bonuses. Costs your action in combat.'};
 return gear[id]||null;
}
// Run-local item quantities, equipment slots and consumable handling.
export class Inventory{
 constructor(template){this.template=template;this.items=new Map([['starter-weapon',1],['starter-armor',1],['potion',1]]);this.equipped={weapon:'starter-weapon',armor:'starter-armor',trinket:null}}
 count(id){return this.items.get(id)||0}
 add(id){if(!itemInfo(id,this.template))return false;if(id!=='potion'&&this.count(id))return false;this.items.set(id,this.count(id)+1);return true}
 consume(id){if(id!=='potion'||!this.count(id))return false;const n=this.count(id)-1;if(n)this.items.set(id,n);else this.items.delete(id);return true}
 equip(id){const item=itemInfo(id,this.template);if(!item||!slots.includes(item.slot)||!this.count(id))return false;this.equipped[item.slot]=id;return true}
 unequip(slot){if(slot!=='trinket')return false;this.equipped.trinket=null;return true}
 bonuses(){const b={attack:0,damage:0,defense:0,initiative:0,healing:0,movement:0,noise:1};for(const id of Object.values(this.equipped)){const item=itemInfo(id,this.template);if(!item)continue;for(const k of ['attack','damage','defense','initiative','healing','movement'])b[k]+=item[k]||0;b.noise*=item.noise||1}return b}
 sheet(){return {equipped:{...this.equipped},items:[...this.items].map(([id,count])=>({id,count,...itemInfo(id,this.template)}))}}
}
// Merge equipment modifiers with the character’s derived stats.
export function withEquipment(derived,inventory){const b=inventory.bonuses();return {...derived,movement:Math.max(1,derived.movement+b.movement),attack:derived.attack+b.attack,damage:derived.damage+b.damage,defense:derived.defense+b.defense,initiative:derived.initiative+b.initiative,healingBonus:derived.healingBonus+b.healing,noise:derived.noise*b.noise}}

