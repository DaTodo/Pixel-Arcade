// Held keyboard and pointer controls are independent. Clearing gameplay input
// invalidates all held sources so a canceled gesture cannot stick after pause.
// ===== INPUT STATE =====
// Merge multiple held input sources so one finger release does not erase another finger’s controls.
export class GameInput {
 constructor(onChange=()=>{}){this.keys=new Set();this.keyboard=new Set();this.pointers=new Map();this.onChange=onChange}
 sync(){this.keys.clear();for(const code of this.keyboard)this.keys.add(code);for(const codes of this.pointers.values())for(const code of codes)this.keys.add(code);this.onChange(this.keys)}
 keyDown(code){if(!this.keyboard.has(code)){this.keyboard.add(code);this.sync()}}
 keyUp(code){if(this.keyboard.delete(code))this.sync()}
 setPointer(id,codes){this.pointers.set(id,new Set(codes));this.sync()}
 movePointer(id,codes){if(this.pointers.has(id))this.setPointer(id,codes)}
 releasePointer(id){if(this.pointers.delete(id))this.sync()}
 clear(){this.keyboard.clear();this.pointers.clear();this.sync()}
}
// Eight directions; the center is neutral and the next touch may slide between
// directions without lifting. Coordinates use the element's CSS pixels.
export function directionsAt(x,y,rect){
 if(!(rect.width>0&&rect.height>0))return [];
 const dx=(x-rect.left-rect.width/2)/(rect.width/2);
 const dy=(y-rect.top-rect.height/2)/(rect.height/2);
 const ax=Math.abs(dx),ay=Math.abs(dy);
 if(Math.max(ax,ay)<.24)return [];
 const result=[];
 if(ax>=ay*.414&&ax>0)result.push(dx<0?'ArrowLeft':'ArrowRight');
 if(ay>=ax*.414&&ay>0)result.push(dy<0?'ArrowUp':'ArrowDown');
 return result;
}

// Circular dead zone and clamped eight-way virtual joystick.
export function joystickAt(x,y,rect,firstPerson=false){
 if(!(rect.width>0&&rect.height>0))return {x:0,y:0,keys:[]};
 const radius=Math.min(rect.width,rect.height)/2,dx=(x-rect.left-rect.width/2)/radius,dy=(y-rect.top-rect.height/2)/radius;
 const length=Math.hypot(dx,dy),scale=Math.max(1,length);
 if(length<.22)return {x:0,y:0,keys:[]};
 const ax=Math.abs(dx),ay=Math.abs(dy),keys=[];
 if(ax>=ay*.414&&ax>0)keys.push(dx<0?(firstPerson?'KeyA':'ArrowLeft'):(firstPerson?'KeyD':'ArrowRight'));
 if(ay>=ax*.414&&ay>0)keys.push(dy<0?(firstPerson?'KeyW':'ArrowUp'):(firstPerson?'KeyS':'ArrowDown'));
 return {x:dx/scale,y:dy/scale,keys};
}
// Pure orientation decision function; main.js applies the actual fullscreen/UI transition.
export function landscapeAction({landscape,eligible,transition,dismissed,focused,autoFocused}){
 if(!landscape)return autoFocused&&focused?'exit':null;
 return eligible&&!transition&&!dismissed&&!focused?'enter':null;
}
