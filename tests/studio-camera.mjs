import assert from 'node:assert/strict';
import {StudioViewport,panOffset} from '../dist/level-editor/studio-viewport.js';
const almost=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const pixels=panOffset(10,0,0,.7,10,60,400);
almost(pixels.x,-20*Math.tan(Math.PI/6)/400*10);almost(pixels.y,0);almost(pixels.height,0);
const vertical=panOffset(0,10,.65,.78,10,60,400),zoomed=panOffset(0,10,.65,.78,5,60,400);
for(const key of Object.keys(vertical))almost(zoomed[key],vertical[key]/2);
// Verify the screen-space translation is independent of yaw and pitch in
// magnitude and not along the viewing direction.
for(const yaw of [0,.65,Math.PI,Math.PI*1.5])for(const pitch of [.24,.78,1.5]){
 const v=panOffset(23,-12,yaw,pitch,10,58,420);
 almost(Math.hypot(v.x,v.y,v.height),Math.hypot(23,12)*20*Math.tan(58*Math.PI/360)/420);
 almost(v.x*Math.cos(pitch)*Math.sin(yaw)+v.y*Math.cos(pitch)*Math.cos(yaw)+v.height*Math.sin(pitch),0);
}
const listeners={},el={style:{},addEventListener(name,fn){listeners[name]=fn},focus(){},setPointerCapture(){},getBoundingClientRect(){return {width:700,height:420}}};
const view=new StudioViewport({clientHeight:420},{textContent:''},()=>{});
let position,target,picks=0;view.renderer={domElement:el};
view.camera={fov:58,position:{set:(...v)=>position=v},lookAt:(...v)=>target=v};view.center={x:10,y:12,height:0};view.distance=10;view.pick=()=>picks++;
view.bind(el);view.cameraAt();
const send=(name,params={})=>listeners[name]({pointerId:1,button:0,clientX:100,clientY:100,shiftKey:false,preventDefault(){},...params});
const relative=()=>position.map((v,i)=>v-target[i]),before=relative(),yaw=view.yaw,pitch=view.pitch;
send('pointerdown',{shiftKey:true});send('pointermove',{clientX:150,clientY:130});send('pointerup',{clientX:150,clientY:130});
assert.notDeepEqual(view.center,{x:10,y:12,height:0});assert.equal(view.yaw,yaw);assert.equal(view.pitch,pitch);relative().forEach((v,i)=>almost(v,before[i]));assert.equal(picks,0);
const center={...view.center};send('pointerdown',{button:1});send('pointermove',{clientX:120});send('pointerup',{clientX:120});assert.notDeepEqual(view.center,center);assert.equal(picks,0);
send('pointerdown',{shiftKey:true});send('pointerup',{shiftKey:true});assert.equal(picks,0);
send('pointerdown');send('pointermove',{clientX:102,clientY:101});send('pointerup',{clientX:102,clientY:101});assert.equal(picks,1);assert.equal(view.yaw,yaw);
send('pointerdown');send('pointermove',{clientX:125});send('pointerup',{clientX:125});assert.notEqual(view.yaw,yaw);assert.equal(picks,1);
view.setMode('pan');assert.equal(el.style.cursor,'grab');const angle=view.yaw;
send('pointerdown');send('pointermove',{pointerId:2,clientX:200});assert.equal(view.drag.moved,false);
send('pointermove',{clientX:120});send('pointerup',{clientX:120});assert.equal(view.yaw,angle);assert.equal(picks,1);
send('pointerdown');send('pointerup');assert.equal(picks,1);
send('pointerdown');send('pointercancel');assert.equal(view.drag,null);
send('pointerdown');send('lostpointercapture');assert.equal(view.drag,null);
const oldZoom=view.distance;send('wheel',{deltaY:-100});assert(view.distance<oldZoom);
view.map=Array.from({length:12},()=>Array(20).fill(0));view.raw={spawn:{cell:[3,4]}};view.resetCamera();assert.deepEqual(view.center,{x:10,y:6,height:0});
view.setMode('walk');const walkYaw=view.walkYaw;send('pointerdown',{shiftKey:true});send('pointermove',{clientX:125});send('pointerup',{clientX:125});assert.notEqual(view.walkYaw,walkYaw);assert.equal(picks,1);
console.log('Studio camera: screen-space pan, zoom-dependent precision, Shift/middle/touch-mode drag, click protection, pointer cancellation and walk/reset verified.');
view.setMode('orbit');view.objectMove=true;const moveYaw=view.yaw;let movedHit=null;view.pick=(e,groundOnly)=>{movedHit=groundOnly};
send('pointerdown');send('pointermove',{clientX:150});send('pointerup',{clientX:150});assert.equal(movedHit,true);assert.equal(view.yaw,moveYaw);
view.onCell=(cell,hit)=>{movedHit=hit};send('pointerdown',{altKey:true});send('pointermove',{clientY:70});send('pointerup',{clientY:70});assert(movedHit.liftDelta>0);
