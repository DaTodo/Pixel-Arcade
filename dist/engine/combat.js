// Combat math and health are reusable across real-time and turn-based rules.
// The engine does not choose animations, turns, rewards or game-over screens.
export const die=(sides,rng=Math.random)=>1+Math.floor(rng()*sides);
export function attackRoll(rng,bonus,armor,sides,damageBonus=0,advantage=false){
 const attackDice=[die(20,rng),...(advantage?[die(20,rng)]:[])],roll=Math.max(...attackDice),hit=roll===20||(roll!==1&&roll+bonus>=armor);
 const damageDice=hit?[die(sides,rng),...(roll===20?[die(sides,rng)]:[])]:[];
 const extraDice=hit&&advantage?[die(6,rng),...(roll===20?[die(6,rng)]:[])]:[];
 return {roll,attackDice,advantage,hit,critical:roll===20,damage:hit?[...damageDice,...extraDice].reduce((a,b)=>a+b,0)+damageBonus:0,bonus,armor,sides,damageDice,extraDice,damageBonus};
}
// Wrap a live record so ECS callers and legacy HUD/rules observe the same HP.
const cache=new WeakMap();
export function healthComponent(record){
 if(!cache.has(record))cache.set(record,{
  get current(){return record.hp},set current(v){if(Number.isFinite(v))record.hp=Math.max(0,Math.min(this.max,v))},
  get max(){return record.maxHp??1},get alive(){return record.hp>0},
  damage(amount){return damage(record,amount)},heal(amount){return heal(record,amount)}
 });
 return cache.get(record);
}
export function damage(record,amount){
 if(!Number.isFinite(amount)||amount<0||!Number.isFinite(record.hp))return 0;
 const before=Math.max(0,record.hp);record.hp=Math.max(0,before-amount);return before-record.hp;
}
export function heal(record,amount){
 if(!Number.isFinite(amount)||amount<0||!Number.isFinite(record.hp)||record.hp<=0)return 0;
 const before=record.hp,max=record.maxHp??1;
 record.hp=Math.max(before,Math.min(max,before+amount));return record.hp-before;
}
export function fixedAttack(record,amount){const applied=damage(record,amount);return {hit:applied>0,damage:applied,defeated:record.hp<=0}}
