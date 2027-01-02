// Shared pose system for the three hall monitors. Only visual transforms are
// animated: the game simulation retains authority over movement and detection.
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const damp=(from,to,rate,dt)=>from+(to-from)*(1-Math.exp(-rate*dt));
const angleDelta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
export function monitorRig(root,legacy=null){
 if(root.rpfMixer&&root.animations?.length&&!legacy)return {root,clipRig:true,mixer:root.rpfMixer,clips:root.animations,active:null,arms:[],legs:[],elbows:[],knees:[],ankles:[]};
 const by=n=>root.getObjectByName(n);
 const head=legacy?.head||by('head'),arms=legacy?.arms||['leftArm','rightArm'].map(by),legs=legacy?.legs||['leftLeg','rightLeg'].map(by);
 if(!head||arms.some(n=>!n)||legs.some(n=>!n))return null;
 const additive=!!by('rpf-posture-v2'),jaw=additive?by('jawJoint'):null;
 if(additive)root.traverse(n=>{if(n.isBone&&!n.userData.rpfRestRotation)n.userData.rpfRestRotation=[n.rotation.x,n.rotation.y,n.rotation.z]});
 return {root,head,arms,legs,jaw,additive,spine:by('spine'),elbows:['leftElbow','rightElbow'].map(by),knees:['leftKnee','rightKnee'].map(by),ankles:['leftAnkle','rightAnkle'].map(by),motion:0,run:0,search:0,caught:0,bob:0};
}
// Creator-authored postures are the rest pose. Motion offsets layer on top;
// legacy rigid models and imported animation clips retain their original behavior.
function rot(node,axis,target,rate,dt){if(node){const rest=node.userData?.rpfRestRotation?.['xyz'.indexOf(axis)]??0;node.rotation[axis]=damp(node.rotation[axis],rest+target,rate,dt)}}
export function resetMonitorPose(rig){if(!rig||rig.clipRig)return;if(rig.additive){rig.root.traverse(n=>{const rest=n.userData?.rpfRestRotation;if(rest)n.rotation.set(...rest)})}else for(const n of [rig.head,rig.spine,...rig.arms,...rig.legs,...rig.elbows,...rig.knees,...rig.ankles])if(n)n.rotation.set(0,0,0);rig.motion=rig.run=rig.search=rig.caught=rig.bob=0}
export function poseMonitor(rig,{time=0,distance=0,moving=false,state='PATROL',look=0,caught=false,heading=null,motionScale=1},delta=1/60){
 if(!rig)return 0;
 const dt=clamp(delta,0,.1);
 if(rig.clipRig){
  // Imported standard animation clips: name-based selection is visual only.
  const names=caught||state==='ATTACK'?/attack|hit|strike|bite|lunge/:state==='CHASE'?/run|sprint|walk/:moving?/walk|move|run/:state==='SEARCH'?/search|look|idle/:/idle|stand|rest/;
  const clip=rig.clips.find(c=>names.test(c.name.toLowerCase()))||rig.clips.find(c=>/idle|stand|rest/i.test(c.name))||rig.clips[0];
  if(clip!==rig.activeClip){const next=rig.mixer.clipAction(clip);next.reset().fadeIn(.13).play();rig.active?.fadeOut(.13);rig.active=next;rig.activeClip=clip}
  rig.mixer.update(dt*motionScale);if(heading!==null)rig.root.rotation.y+=angleDelta(rig.root.rotation.y,heading)*(1-Math.exp(-15*dt));return 0;
 }
 const movingTo=moving?1:0,runTo=state==='CHASE'?1:0;
 rig.motion=damp(rig.motion,movingTo,9,dt);rig.run=damp(rig.run,runTo,6,dt);rig.search=damp(rig.search,state==='SEARCH'?1:0,5,dt);rig.caught=damp(rig.caught,caught?1:0,10,dt);
 const m=rig.motion*motionScale,r=rig.run*motionScale,c=rig.caught*motionScale,phase=distance*7,step=Math.sin(phase),br=Math.sin(time*2.4)*.012;
 rig.bob=damp(rig.bob,Math.abs(step)*m*(.032+.054*r),12,dt);
 // Ease into turns, then rotate shoulders/neck independently of the head.
 if(heading!==null)rig.root.rotation.y+=angleDelta(rig.root.rotation.y,heading)*(1-Math.exp(-15*dt));
 rot(rig.spine||rig.root,'x',.035+.12*r+.22*c+br,9,dt);
 if(rig.spine){rot(rig.spine,'y',step*m*(.055+.04*r),10,dt);rot(rig.spine,'z',step*m*.028,10,dt)}
 rot(rig.head,'y',clamp(-look,-1.1,1.1),9,dt);
 rot(rig.head,'x',rig.search*.13*Math.sin(time*2)+.035*r-.13*c,8,dt);
 rot(rig.head,'z',rig.search*.05*Math.sin(time*1.4),6,dt);
 if(rig.jaw)rot(rig.jaw,'x',c*.055+m*.008*Math.sin(time*6),8,dt);
 for(let i=0;i<2;i++){
  const s=Math.sin(phase+i*Math.PI),side=i===0?-1:1;
  // Negative shoulder rotation brings hands forward; knee flex bends heel back.
  const leg=-s*m*(.34+.39*r),knee=Math.max(0,-s)*m*(.28+.64*r);
  rot(rig.legs[i],'x',leg,15,dt);
  rot(rig.knees[i],'x',.04+knee,17,dt);
  rot(rig.ankles[i],'x',-leg*.4-knee*.3,15,dt);
  rot(rig.arms[i],'x',(1-c)*(s*m*(.27+.51*r)-.10*r)-c*1.20,15,dt);
  rot(rig.arms[i],'z',side*(.075+.07*r+.05*c),12,dt);
  rot(rig.elbows[i],'x',-.10-m*(.14+.42*r)-Math.max(0,-s)*m*.25-.22*c,15,dt);
 }
 return rig.bob;
}
