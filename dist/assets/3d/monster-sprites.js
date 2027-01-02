// Model-derived sprites for the existing 2.5D Dungeon Depths raycaster.
// Atlas: four directions (front/right/back/left), two poses per monster.
// Original pixel art remains a fallback if the image fails or is still loading.
const FRAMES=Object.freeze({shade:[0,60,31,72,160],sentinel:[2,61,38,70,153],warden:[4,31,27,130,164]});
const CELL=192;
let image=null,canvas=null,context=null;
export function monsterFrameInfo(type,relativeAngle,attack=false){
 const spec=FRAMES[type];if(!spec)return null;
 const [row,x,y,w,h]=spec,dir=((Math.round(relativeAngle/(Math.PI/2))%4)+4)%4;
 return {x:dir*CELL+x,y:(row+Number(attack))*CELL+y,width:w,height:h,direction:dir};
}
export function monsterFrame(type,angle,attack,light,hurt=0){
 const frame=monsterFrameInfo(type,angle,attack);if(!frame||typeof Image==='undefined'||typeof document==='undefined')return null;
 if(!image){image=new Image();image.src=new URL('./models/monster-sprites.webp?v=1',import.meta.url).href}
 if(!image.complete||image.naturalWidth!==768||image.naturalHeight!==1152)return null;
 if(!canvas){canvas=document.createElement('canvas');context=canvas.getContext('2d')}
 if(!context)return null;
 const {width,height}=frame;if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 // Preserve sprite alpha when applying directional torchlight and hit flashes.
 // This avoids rectangular halos on Safari, which lacks some canvas filters.
 context.globalCompositeOperation='source-over';context.clearRect(0,0,width,height);
 context.drawImage(image,frame.x,frame.y,width,height,0,0,width,height);
 context.globalCompositeOperation='source-atop';
 if(attack){context.fillStyle='rgba(255,130,64,.13)';context.fillRect(0,0,width,height)}
 if(hurt>0){context.fillStyle='rgba(255,227,170,'+Math.min(.62,hurt*2.2)+')';context.fillRect(0,0,width,height)}
 context.fillStyle='rgba(10,13,20,'+(1-Math.max(0,Math.min(1,light)))+')';context.fillRect(0,0,width,height);
 context.globalCompositeOperation='source-over';
 return canvas;
}
