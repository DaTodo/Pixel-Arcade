import assert from 'node:assert/strict';
import {monitorRig,poseMonitor} from '../dist/assets/3d/monitor-animation.js';
const make=()=>({rotation:{x:0,y:0,z:0}});
const root=make(),names={};for(const n of ['head','spine','leftArm','rightArm','leftLeg','rightLeg','leftElbow','rightElbow','leftKnee','rightKnee','leftAnkle','rightAnkle'])names[n]=make();
root.getObjectByName=n=>names[n];
const rig=monitorRig(root);assert.ok(rig);
function step(state,moving,distance,time=1,heading=0,caught=false){return poseMonitor(rig,{time,distance,moving,state,heading,caught,look:state==='SEARCH'?.8:0},1/60)}
for(let i=0;i<100;i++)step('PATROL',true,.20);
assert.ok(rig.motion>.9);assert.ok(names.leftLeg.rotation.x<-.2);assert.ok(names.rightKnee.rotation.x>.12);
const patrol= Math.abs(names.leftLeg.rotation.x);
for(let i=0;i<100;i++)step('CHASE',true,.20);
assert.ok(rig.run>.9);assert.ok(Math.abs(names.leftLeg.rotation.x)>patrol+.2);assert.ok(names.rightKnee.rotation.x>.5);
assert.ok(names.leftElbow.rotation.x<-.5);
for(let i=0;i<100;i++)step('SEARCH',false,.20);
assert.ok(rig.motion<.01&&Math.abs(names.leftLeg.rotation.x)<.01);assert.ok(names.head.rotation.y<-.7);
root.rotation.y=Math.PI-.05;step('PATROL',false,0,1,-Math.PI+.05);assert.ok(root.rotation.y>Math.PI-.05,'turn takes shortest path');
for(let i=0;i<100;i++)step('CHASE',false,0,1,0,true);assert.ok(names.leftArm.rotation.x<-1);
const legacy=monitorRig(root,{head:names.head,arms:[names.leftArm,names.rightArm],legs:[names.leftLeg,names.rightLeg]});assert.ok(legacy);
console.log('Hall monitor walk, sprint, search, catch, joint motion and softened turning verified');
