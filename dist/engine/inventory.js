// Shared inventory state. Games provide item definitions and equipment slots;
// custom Studio quest items use the same quantities, not a separate flag/counter.
export class InventoryStore{
 constructor({resolve=()=>null,slots=[],removableSlots=slots,initial=[],equipped={}}={}){
  this.resolve=resolve;this.slots=[...slots];this.removableSlots=[...removableSlots];
  this.items=new Map(initial);this.equipped={...equipped};this.custom=new Map();
 }
 info(id){return this.custom.get(id)||this.resolve(id)||null}
 count(id){return this.items.get(id)||0}
 add(id,amount=1){
  const def=this.info(id);if(!def||!Number.isInteger(amount)||amount<1)return false;
  const cap=def.stackLimit??(def.slot==='consumable'?1000000:1),n=this.count(id);
  if(n+amount>cap)return false;this.items.set(id,n+amount);return true
 }
 remove(id,amount=1){if(!Number.isInteger(amount)||amount<1||this.count(id)<amount||Object.values(this.equipped).includes(id))return false;
  const n=this.count(id)-amount;if(n)this.items.set(id,n);else this.items.delete(id);return true}
 consume(id){return this.info(id)?.slot==='consumable'&&this.remove(id)}
 equip(id){const def=this.info(id);if(!def||!this.slots.includes(def.slot)||!this.count(id))return false;this.equipped[def.slot]=id;return true}
 unequip(slot){if(!this.removableSlots.includes(slot))return false;this.equipped[slot]=null;return true}
 setCount(id,count){if(!this.info(id)||!Number.isInteger(count)||count<0)return false;const current=this.count(id);return count===current?true:count>current?this.add(id,count-current):this.remove(id,current-count)}
 // Namespaced quest items cannot overwrite built-in/equippable IDs. One
 // definition per ID per run; use a stable key across chapters.
 grantQuestItem(key,name,amount=1){
  if(typeof key!=='string'||!/^custom-[a-z0-9][a-z0-9_-]{0,32}$/.test(key)||typeof name!=='string'||!name.trim()||name.length>64||!Number.isInteger(amount)||amount<1)return false;
  if(!this.custom.has(key)){if(this.resolve(key)||this.custom.size>=128)return false;this.custom.set(key,{name,slot:'quest',stackLimit:1000000,description:'Quest item'})}
  if(this.custom.get(key).name!==name)return false;
  return this.add(key,amount)
 }
 // Validate and commit the inventory portion of an event as a single transaction.
 applyQuestActions(actions){
  const oldItems=this.items,oldCustom=this.custom;
  this.items=new Map(oldItems);this.custom=new Map(oldCustom);
  for(const a of actions){
   const ok=a.action==='grant-item'?this.grantQuestItem(a.key,a.itemName,a.amount):this.custom.has(a.key)&&this.remove(a.key,a.amount);
   if(!ok){this.items=oldItems;this.custom=oldCustom;return false}
  }
  return true
 }
 sheet(){return {equipped:{...this.equipped},items:[...this.items].map(([id,count])=>({id,count,...this.info(id)}))}}
}
