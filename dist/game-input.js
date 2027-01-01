// Held keyboard and pointer controls are independent. Clearing gameplay input
// invalidates all held sources so a canceled gesture cannot stick after pause.
export class GameInput {
 constructor(onChange=()=>{}){this.keys=new Set();this.keyboard=new Set();this.pointers=new Map();this.stick={x:0,y:0};this.stickId=null;this.onChange=onChange}
 sync(){this.keys.clear();for(const code of this.keyboard)this.keys.add(code);for(const codes of this.pointers.values())for(const code of codes)this.keys.add(code);this.onChange(this.keys)}
 keyDown(code){if(!this.keyboard.has(code)){this.keyboard.add(code);this.sync()}}
 keyUp(code){if(this.keyboard.delete(code))this.sync()}
 setPointer(id,codes){this.pointers.set(id,new Set(codes));this.sync()}
 movePointer(id,codes){if(this.pointers.has(id))this.setPointer(id,codes)}
 releasePointer(id){if(this.pointers.delete(id))this.sync()}
 // The joystick is analog and belongs to one pointer at a time. The vector object
 // is shared with the running game, so it is updated in place.
 startStick(id,vector){if(this.stickId!==null)return false;this.stickId=id;this.moveStick(id,vector);return true}
 moveStick(id,vector){if(this.stickId===id){this.stick.x=vector.x;this.stick.y=vector.y}}
 releaseStick(id){if(this.stickId===id)this.resetStick()}
 resetStick(){this.stickId=null;this.stick.x=this.stick.y=0}
 clear(){this.keyboard.clear();this.pointers.clear();this.resetStick();this.sync()}
}
// Converts a thumb offset in CSS pixels to a vector of length 0 to 1. A small center
// zone is neutral, and full speed arrives before the rim so it is easy to hold.
export function stickVector(dx,dy,radius){
 const distance=Math.hypot(dx,dy);
 if(!(radius>0)||!(distance>radius*.16))return {x:0,y:0};
 const strength=Math.min(1,(distance/radius-.16)/.54);
 return {x:dx/distance*strength,y:dy/distance*strength};
}
