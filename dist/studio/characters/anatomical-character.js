// Original lofted, UV-mapped meshes with blended skeletal weights. No external
// art, external image URLs or character-generation service. Model is authored in
// browser at build time; exported GLB is self-contained, standard glTF 2.0.
import {normalizeCharacter} from './character-core.js';
import {deflateFixed,facialMaps} from './face-textures.js';
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const encoder=new TextEncoder();
function crc32(a){let c=0xffffffff;for(const b of a){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function concat(parts){const a=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let off=0;for(const p of parts){a.set(p,off);off+=p.length}return a}
function be32(n){const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n);return a}
function chunk(name,bytes){const body=concat([encoder.encode(name),bytes]);return concat([be32(bytes.length),body,be32(crc32(body))])}
// PNG RGB, deterministic zlib stored blocks. 128x128 material maps stay small
// enough for existing local-shelf budget even without browser canvas encoding.
export function pngRGB(w,h,data,compressed=false){if(data.length!==w*h*3)throw Error('Incorrect PNG data');const raw=new Uint8Array((w*3+1)*h);for(let y=0;y<h;y++){const width=w*3,row=y*width,start=y*(width+1);if(!compressed){raw.set(data.subarray(row,row+width),start+1);continue}
 // PNG's reversible Sub/Up filters improve compression without losing detail.
 let best=Infinity,filter=0;for(let f=0;f<3;f++){let score=0;for(let x=0;x<width;x++){const pred=f===1&&x>=3?data[row+x-3]:f===2&&y>0?data[row+x-width]:0,d=(data[row+x]-pred)&255;score+=Math.min(d,256-d)}if(score<best){best=score;filter=f}}
 raw[start]=filter;for(let x=0;x<width;x++){const pred=filter===1&&x>=3?data[row+x-3]:filter===2&&y>0?data[row+x-width]:0;raw[start+1+x]=(data[row+x]-pred)&255}
 }
 let a=1,b=0;for(const x of raw){a=(a+x)%65521;b=(b+a)%65521}const blocks=[new Uint8Array([0x78,0x01])];for(let k=0;k<raw.length;k+=65535){const len=Math.min(65535,raw.length-k),inv=(~len)&65535;blocks.push(new Uint8Array([k+len===raw.length?1:0,len&255,len>>>8,inv&255,inv>>>8]),raw.subarray(k,k+len))}blocks.push(be32((b<<16)|a));const ihdr=concat([be32(w),be32(h),new Uint8Array([8,2,0,0,0])]);return concat([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',compressed?deflateFixed(raw):concat(blocks)),chunk('IEND',new Uint8Array())])}
function hash(x,y){let n=Math.imul(x+53,374761393)^Math.imul(y+91,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295}
function noise(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,s=fx*fx*(3-2*fx),t=fy*fy*(3-2*fy);return mix(mix(hash(ix,iy),hash(ix+1,iy),s),mix(hash(ix,iy+1),hash(ix+1,iy+1),s),t)}
export function skinMaps(input,size=128){const c=normalizeCharacter(input);if(![64,128,256].includes(size))throw Error('Unsupported texture resolution');const h=new Float32Array(size*size),col=new Uint8Array(size*size*3),normal=new Uint8Array(col.length),rough=new Uint8Array(col.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=x/size,v=y/size,n=noise(u*8,v*8),detail=noise(u*42,v*42),grain=hash(x,y),line=Math.abs(Math.sin(u*18+Math.sin(v*16)*2.4+n*4)),vein=Math.exp(-line*line*55)*c.veins,crack=c.skinStyle==='cracked'||c.skinStyle==='stone'?Math.max(0,1-line*15):0,scale=c.skinStyle==='scaled'?Math.abs(Math.sin(u*TAU*13)*Math.sin(v*TAU*17)):0;
 const style=c.skinStyle==='mottled'?1.45:c.skinStyle==='pale'?.62:c.skinStyle==='natural'?.45:1.05;
 const shade=clamp(.94-(1-n)*c.weather*.58*style-detail*c.weather*.14-vein*.26-crack*.34+scale*.14+(grain-.5)*.07,0,1);
 const i=y*size+x,j=i*3;h[i]=detail*.12+(grain-.5)*.055-crack*.4+scale*.23-vein*.05;
 col[j]=Math.round(shade*255);col[j+1]=Math.round(clamp(shade-vein*.065,0,1)*255);col[j+2]=Math.round(clamp(shade+vein*.08-(n<.38?c.weather*.05:0),0,1)*255);
 rough[j]=255;rough[j+1]=Math.round(clamp(c.roughness+(detail-.5)*.23+crack*.15,.15,1)*255);rough[j+2]=0}
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const at=(a,b)=>h[((b+size)%size)*size+(a+size)%size],dx=(at(x+1,y)-at(x-1,y))*1.9,dy=(at(x,y+1)-at(x,y-1))*1.9,l=Math.hypot(dx,dy,1),i=(y*size+x)*3;normal[i]=Math.round((-.5*dx/l+.5)*255);normal[i+1]=Math.round((-.5*dy/l+.5)*255);normal[i+2]=Math.round((.5/l+.5)*255)}
 return [pngRGB(size,size,col,true),pngRGB(size,size,normal,true),pngRGB(size,size,rough,true)]}
// Geometry builder: connected ring surfaces across the main limb joints.
// A ring's weights interpolate upper/lower bones, so elbows and knees deform
// naturally; torso, head, hands and clothes overlap at anatomical seams.
export function anatomicalMesh(T,input){const c=normalizeCharacter(input),parts=new Map(),bones=[],B=c.build,L=c.legs,G=c.gaunt;
 const hip=.89*L,shoulder=hip+.54,neck=shoulder+.13,headY=neck+.11*c.head,forward=c.hunch*.16,hs=c.head,headSpan=.34*hs*c.skullLength,headBase=headY-.16*hs;
 const H=c.height/(headY+Math.max(.18*c.head+headSpan-.34*hs,c.hairstyle==='bald'?0:.12*c.head+.10)),scale=(v)=>v.map(x=>x*H);
 const bone=(name,parent,world)=>{const position=scale(world),p=parent===null?[0,0,0]:bones[parent].world;const id=bones.length;bones.push({name,parent,world:position,translation:position.map((x,i)=>x-p[i])});return id};
 const pelvis=bone('pelvis',null,[0,hip,0]),spine=bone('spine',pelvis,[0,hip,0]),chest=bone('chest',spine,[0,hip+.29,forward*.23]),neckBone=bone('neck',chest,[0,shoulder,forward*.8]),head=bone('head',neckBone,[0,neck,forward]),jawJoint=bone('jawJoint',head,[0,headBase+headSpan*.34,forward+.025*hs]);
 const fill=key=>{if(!parts.has(key))parts.set(key,{positions:[],uvs:[],joints:[],weights:[],indices:[]});return parts.get(key)};
 // Ring axis is vertical. Each row: [center x,y,z, rx,rz, joint A,joint B, blend].
 function loft(mat,rows,segments=18,deform=null){const p=fill(mat),start=p.positions.length/3;for(let i=0;i<rows.length;i++){const [cx,cy,cz,rx,rz,j0,j1=j0,w=0]=rows[i];for(let j=0;j<=segments;j++){const a=j/segments*TAU,dx=Math.cos(a),dz=Math.sin(a),r=deform?deform(i,a,dx,dz):[1,1,0];p.positions.push(...scale([cx+dx*rx*r[0],cy,cz+dz*rz*r[1]+r[2]]));p.uvs.push(j/segments,i/(rows.length-1));p.joints.push(j0,j1,0,0);p.weights.push(1-w,w,0,0)}}
 const stride=segments+1;for(let i=0;i<rows.length-1;i++)for(let j=0;j<segments;j++){const a=start+i*stride+j,b=a+stride;p.indices.push(a,b,a+1,b,b+1,a+1)}
 // Cap ends with centre vertices; independent normals at the bottom/top.
 for(const [row,rev] of [[0,true],[rows.length-1,false]]){const [x,y,z,,,j0,j1=j0,w=0]=rows[row],idx=p.positions.length/3;p.positions.push(...scale([x,y,z]));p.uvs.push(.5,.5);p.joints.push(j0,j1,0,0);p.weights.push(1-w,w,0,0);for(let j=0;j<segments;j++){const k=start+row*stride+j;rev?p.indices.push(idx,k,k+1):p.indices.push(idx,k+1,k)}}
 }
 const single=(mat,x,y,z,rx,ry,rz,joint,segments=14)=>loft(mat,Array.from({length:9},(_,i)=>{const a=-Math.PI/2+i*Math.PI/8;return [x,y+Math.sin(a)*ry,z,Math.max(.0005,Math.cos(a)*rx),Math.max(.0005,Math.cos(a)*rz),joint]}),segments);
 const torsoMat=c.outfitStyle==='clothed'?'outfit':'skin',legMat=c.outfitStyle==='skin'?'skin':'pants',narrow=1-G*.32,depth=1-G*.2;
 const torsoRows=[];for(let i=0;i<=24;i++){const t=i/24,y=hip-.10+t*(neck-hip+.10),z=forward*t*t,waist=.19+Math.sin(t*Math.PI)*.08-Math.exp(-(((t-.27)*7)**2))*G*.055,rx=(waist*(1-.62*Math.pow(t,11)))*B*narrow,rz=(.12+.047*Math.sin(t*Math.PI))*(1-.48*Math.pow(t,10))*depth;const upper=t>.49;torsoRows.push([0,y,z,rx,rz,upper?chest:pelvis,spine,upper?1-clamp((t-.49)*3,0,1):clamp(t*3,0,1)])}
 loft(torsoMat,torsoRows,28,(i,a,dx,dz)=>{const t=i/24,front=Math.max(0,dz),rib=(Math.sin(t*TAU*5)*.5+.5)*c.ribs*.018*front*(t>.32&&t<.88?1:0),sternum=Math.exp(-dx*dx*32)*front*.014*c.ribs;return [1,1,rib+sternum]});
 // Pelvis covering, including skin-style creatures: no explicit anatomy.
 single('pants',0,hip-.075,0,.21*B*narrow,.17,.145*depth,pelvis,20);
 // Sculpt one continuous head surface with localized forehead, nose, socket,
 // cheek, jaw and mouth depressions; mesh details follow that same surface.
 const g=(x,w)=>Math.exp(-((x/w)**2)),eyeX=.059*hs*c.eyeSpacing,eyeT=.60,mouthT=.29,mouthR=.063*hs*c.mouthWidth,open=.006+.026*c.mouth;
 function skullRow(t){const rad=Math.max(.006,Math.sin(t*Math.PI)**.60),jawScale=t<.40?mix(.62*c.jaw*c.chin,1,t/.40):1;
  return [0,headBase+t*headSpan,forward+.024*t+.023*c.jawForward*g(t-.15,.19),.146*hs*rad*jawScale*c.skullWidth,.129*hs*rad,head,jawJoint,clamp((.37-t)*5,0,1)]}
 function faceDelta(t,x,front){const sockets=g(Math.abs(x)-eyeX,.035*hs)*g(t-eyeT,.095),brow=g(Math.abs(x)-eyeX,.047*hs)*g(t-.695-c.brow*.033,.064)*(.007+.017*c.browRidge);
  const nose=g(x,.023*hs*c.noseWidth)*g(t-(.49-.035*(c.noseLength-1)),.13*c.noseLength)*(.023+.025*c.noseBridge),tip=g(x,.035*hs*c.noseWidth)*g(t-.455,.044)*.018;
  const cheek=g(Math.abs(x)-.091*hs,.032*hs)*g(t-.45,.09)*(.008+c.cheeks*.035-G*.028);
  const mouth=g(x,mouthR)*g(t-mouthT,.045+c.mouth*.065)*(.009+c.mouth*.017),chin=g(x,.058*hs)*g(t-.13,.052)*(.014*c.chin);
  return front*(brow+nose+tip+cheek-mouth+chin-sockets*(.013+.029*c.eyeDepth)+c.forehead*.021*g(t-.84,.16)+c.faceAsymmetry*x*.12);
 }
 const skull=Array.from({length:33},(_,i)=>skullRow(i/32));
 loft('face',skull,40,(i,a,dx,dz)=>[1,1,faceDelta(i/32,dx*skull[i][3],Math.max(0,dz))]);
 function surface(x,t){const r=skullRow(clamp(t,.005,.995)),front=Math.sqrt(Math.max(.001,1-(x/r[3])**2));return r[2]+r[4]*front+faceDelta(t,x,front)}
 // Surface-conforming elliptical patches are recessed by the sculpt above;
 // eyelids, irises and lips follow local curvature rather than floating spheres.
 function patch(mat,cx,t,rx,ry,bulge,joint,lower=false,curve=0){const p=fill(mat),start=p.positions.length/3,rings=2,seg=mat==='dark'||mat==='lips'?24:12;for(let i=0;i<=rings;i++)for(let j=0;j<=seg;j++){const r=i/rings,a=j/seg*TAU,x=cx+Math.cos(a)*rx*r,y=t+Math.sin(a)*ry*r/headSpan+curve*(mat==='brow'?Math.cos(a)*r:(Math.cos(a)*r)**2);const blend=lower?clamp((t+.025-y)*12,0,1):0;p.positions.push(...scale([x,headBase+y*headSpan,surface(x,y)+.001+bulge*(1-r*r)]));p.uvs.push(j/seg,r);p.joints.push(joint,jawJoint,0,0);p.weights.push(1-blend,blend,0,0)}
 const stride=seg+1;for(let i=0;i<rings;i++)for(let j=0;j<seg;j++){const a=start+i*stride+j,b=a+stride;p.indices.push(a,b,b+1,a,b+1,a+1)}}
 for(const side of [-1,1]){
  const x=side*eyeX,ey=eyeT+side*c.faceAsymmetry*.022,rx=.035*hs*c.eyeSize,ry=.018*hs*c.eyeSize*(1-.55*c.eyelid);
  patch('socket',x,ey,rx*1.27,ry*1.6,.001,head);
  patch('sclera',x,ey,rx,ry,.007,head);
  patch('eyes',x,ey,rx*.42,ry*.93,.011,head);patch('pupil',x,ey,rx*.19,ry*.55,.013,head);
  patch('glint',x-rx*.13,ey+.007,rx*.09,ry*.18,.015,head);
  patch('brow',x,ey+.09+c.brow*.038,rx*1.1,.0045*hs,.002,head,false,side*c.brow*.025);
  const nostrilX=side*.019*hs*c.noseWidth;patch('socket',nostrilX,.421,.009*hs,.004*hs,.001,head);
  const earX=side*.145*hs*c.skullWidth;
  single('skin',earX,headY+c.earPoint*.016,forward-.006,.024*c.earSize,.049*c.earSize*(1+c.earPoint*.65),.028*c.earSize,head,12);
  single('ear',earX,headY+.002,forward+.012,.014*c.earSize,.030*c.earSize,.016*c.earSize,head,10);
 }
 const curve=c.smile*.075;
 patch('lips',0,mouthT,mouthR*1.13,(open+.006*hs*c.lips),.0025,head,true,curve);
 patch('dark',0,mouthT,mouthR,open,.004,head,true,curve);
 if(c.mouth>.23){for(let i=0;i<8;i++){const x=(i-3.5)*mouthR*.21,cy=mouthT+open/headSpan*.53+curve*(x/mouthR)**2;patch('teeth',x,cy,mouthR*.10,Math.min(.008,open*.27),.006,head);
 if(c.mouth>.52)patch('teeth',x,mouthT-open/headSpan*.62+curve*(x/mouthR)**2,mouthR*.10,Math.min(.006,open*.22),.006,jawJoint)}}
 if(c.hairstyle!=='bald'){single(c.hairstyle==='helmet'?'accent':'hair',0,headY+.12*c.head,forward-.018,.155*c.head,.10*c.head,.146*c.head,head,20);if(c.hairstyle==='long')single('hair',0,headY-.06,forward-.105,.15,.22,.07,head)}
 for(const side of [-1,1]){
  const label=side<0?'left':'right',ax=side*.265*B*narrow,armY=shoulder-.035,elbowY=armY-.31*c.limbs,wristY=elbowY-.30*c.limbs,ex=ax+side*.045,wx=ex+side*.035;
  const collar=bone(label+'Collar',chest,[side*.09*B,armY,forward*.75]),arm=bone(label+'Arm',collar,[ax,armY,forward*.75]),elbow=bone(label+'Elbow',arm,[ex,elbowY,forward*.75]),hand=bone(label+'Hand',elbow,[wx,wristY,forward*.75]);
  const rows=[];for(let i=0;i<=22;i++){const t=i/22,upper=t<=.5,local=upper?t*2:(t-.5)*2,x=upper?mix(ax,ex,local):mix(ex,wx,local),y=upper?mix(armY+.07,elbowY,local):mix(elbowY,wristY,local),rad=upper?mix(.095,.046,local)+Math.sin(local*Math.PI)*.019:mix(.061,.027,local)+Math.sin(local*Math.PI)*.013;rows.unshift([x,y,forward*.75,rad*B*narrow,rad*.86*B*narrow,arm,elbow,clamp((t-.38)/.24,0,1)])}
  loft(c.outfitStyle==='clothed'?'outfit':'skin',rows,18);
  single('skin',wx,wristY-.05,forward*.75,.055*B,.072,.031,hand,14);
  for(let i=0;i<4;i++){const fx=wx+(i-1.5)*.022,fl=(.07+.018*(1-Math.abs(i-1.5)/1.5))*c.fingers;loft('skin',[[fx+side*.015,wristY-.092-fl,forward*.75+.015,.006,.007,hand],[fx,wristY-.092-fl*.48,forward*.75,.010,.011,hand],[fx,wristY-.082,forward*.75,.013,.012,hand]],10)}
  single('skin',wx-side*.049,wristY-.04,forward*.75+.02,.016,.045,.016,hand,10);
  const lx=side*.115*B,ky=hip*.51,ay=.12,leg=bone(label+'Leg',pelvis,[lx,hip,0]),knee=bone(label+'Knee',leg,[lx,ky,-.026]),ankle=bone(label+'Ankle',knee,[lx,ay,0]);
  const rowsLeg=[];for(let i=0;i<=24;i++){const t=i/24,upper=t>=.5,local=upper?(t-.5)*2:t*2,y=upper?mix(ky,hip+.03,local):mix(ay,ky,local),rad=upper?mix(.067,.116,local)+Math.sin(local*Math.PI)*.017:mix(.043,.069,local)+Math.sin(local*Math.PI)*.021;rowsLeg.push([lx,y,-.026*Math.sin(t*Math.PI),rad*B*narrow,rad*.89*depth,knee,leg,clamp((t-.36)/.28,0,1)])}
  loft(legMat,rowsLeg,20);
  single(c.outfitStyle==='skin'?'skin':'dark',lx,.069,.068,.081*B,.069,.156,ankle,16);
 }
 const mats={skin:c.skin,face:c.skin,socket:'#403a39',sclera:'#d8d3bc',pupil:'#101014',glint:'#f4eee3',brow:c.hair,lips:c.skin,ear:c.skin,outfit:c.outfit,pants:c.pants,hair:c.hair,accent:c.accent,eyes:c.eyes,dark:'#151419',teeth:'#c6c2ac'};
 const pose={pelvis:[c.pelvisTilt,0,0],spine:[c.lean,0,0],chest:[c.upperCurve,0,0],neck:[c.neckTilt,0,0],head:[0,0,c.headTilt]};
 for(const side of [-1,1]){const l=side<0?'left':'right',asym=side*c.poseAsymmetry;
  pose[l+'Collar']=[0,side*c.shoulderRoll,side*c.shoulderTilt];pose[l+'Arm']=[-c.armForward+asym*.45,0,side*c.armSpread];pose[l+'Elbow']=[-c.elbowBend,0,0];pose[l+'Hand']=[c.wristTilt,0,side*c.wristTilt*.4];pose[l+'Leg']=[-c.hipBend+asym*.16,side*c.footTurn,side*c.stanceWidth];pose[l+'Knee']=[c.kneeBend,0,0];pose[l+'Ankle']=[c.hipBend-c.kneeBend,0,-side*c.stanceWidth*.65];
 }
 return {c,bones,parts,mats,pose};
}
// Keep texture bytes for the current appearance while sliders adjust geometry.
const mapCache=new Map();
function cachedMaps(key,create){if(mapCache.has(key))return mapCache.get(key);const maps=create();if(mapCache.size>=5)mapCache.delete(mapCache.keys().next().value);mapCache.set(key,maps);return maps}
function exportMaps(c,res){const body=JSON.stringify([c.skinStyle,c.weather,c.veins,c.roughness]),face=JSON.stringify([res,c.pores,c.wrinkles,c.eyeShadows,c.scars,c.blemishes,c.lipTint,c.roughness]);return [...cachedMaps('body:'+body,()=>skinMaps(c)),...cachedMaps('face:'+face,()=>facialMaps(c,res,pngRGB))]}
export function createAnatomicalGLB(T,input,faceResolution=512){
 const {c,bones,parts,mats,pose}=anatomicalMesh(T,input),doc={asset:{version:'2.0',generator:'RetroPlayForge Anatomical Creator'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'character',children:[1,2]}],meshes:[{primitives:[]}],skins:[{joints:bones.map((_,i)=>i+2),skeleton:2}],materials:[],images:[],textures:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]},chunks=[];let offset=0;
 function view(bytes,target){const pad=(4-offset%4)%4;if(pad){chunks.push(new Uint8Array(pad));offset+=pad}const i=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.byteLength,...(target?{target}:{})})-1;chunks.push(bytes);offset+=bytes.byteLength;return i}
 function acc(a,type,componentType,target,count,min,max){return doc.accessors.push({bufferView:view(new Uint8Array(a.buffer,a.byteOffset,a.byteLength),target),componentType,count,type,...(min?{min,max}:{})})-1}
 for(const img of exportMaps(c,faceResolution)){const b=view(img),i=doc.images.push({bufferView:b,mimeType:'image/png'})-1;doc.textures.push({source:i})}
 const inv=[];for(const b of bones){const [x,y,z]=b.world;inv.push(1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1)}doc.skins[0].inverseBindMatrices=acc(new Float32Array(inv),'MAT4',5126,0,bones.length);
 doc.nodes.push({name:'anatomical surface',mesh:0,skin:0});// Standard glTF rest-pose rotations plus explicit marker for additive runtime motion.
 const posed=[],skinMatrices=[];for(const b of bones){const q=new T.Quaternion().setFromEuler(new T.Euler(...(pose[b.name]||[0,0,0]))),local=new T.Matrix4().compose(new T.Vector3(...b.translation),q,new T.Vector3(1,1,1)),world=b.parent===null?local:posed[b.parent].clone().multiply(local);posed.push(world);skinMatrices.push(world.clone().multiply(new T.Matrix4().makeTranslation(...b.world.map(v=>-v))));doc.nodes.push({name:b.name,translation:b.translation,rotation:q.toArray()})}
 // Keep feet on the floor after crouch/lean; compute actual weighted posed bounds.
 let minY=Infinity;const v=new T.Vector3(),tmp=new T.Vector3();for(const p of parts.values())for(let i=0;i<p.positions.length/3;i++){v.fromArray(p.positions,i*3);let y=0;for(let j=0;j<4;j++){const w=p.weights[i*4+j];if(w)y+=tmp.copy(v).applyMatrix4(skinMatrices[p.joints[i*4+j]]).y*w}minY=Math.min(minY,y)}
 if(Number.isFinite(minY))doc.nodes[0].translation=[0,-minY,0];
 doc.nodes[0].children.push(doc.nodes.length);doc.nodes.push({name:'rpf-posture-v2'});
 for(let i=0;i<bones.length;i++){const p=bones[i].parent;if(p!==null)(doc.nodes[p+2].children??=[]).push(i+2)}
 for(const [key,p] of parts){const geometry=new T.BufferGeometry(),pos=new Float32Array(p.positions),ix=new Uint16Array(p.indices);geometry.setAttribute('position',new T.BufferAttribute(pos,3));geometry.setIndex(new T.BufferAttribute(ix,1));geometry.computeVertexNormals();geometry.computeBoundingBox();
 const color=new T.Color(mats[key]),face=key==='face',texture=face||['skin','outfit','pants','hair','lips','ear'].includes(key),offsetMap=face?3:0;if(key==='lips')color.multiplyScalar(.62+.25*(1-c.lipTint));if(key==='ear')color.multiplyScalar(.7);const material={name:key,pbrMetallicRoughness:{baseColorFactor:[color.r,color.g,color.b,1],roughnessFactor:c.roughness,metallicFactor:0,...(texture?{baseColorTexture:{index:offsetMap},metallicRoughnessTexture:{index:offsetMap+2}}:{})},...(texture?{normalTexture:{index:offsetMap+1,scale:face?.55:.65}}:{})};if(key==='eyes')material.emissiveFactor=[color.r*.13,color.g*.13,color.b*.13];
 const m=doc.materials.push(material)-1,count=pos.length/3;
 const attributes={POSITION:acc(pos,'VEC3',5126,34962,count,geometry.boundingBox.min.toArray(),geometry.boundingBox.max.toArray()),NORMAL:acc(geometry.attributes.normal.array,'VEC3',5126,34962,count),TEXCOORD_0:acc(new Float32Array(p.uvs),'VEC2',5126,34962,count),JOINTS_0:acc(new Uint8Array(p.joints),'VEC4',5121,34962,count),WEIGHTS_0:acc(new Float32Array(p.weights),'VEC4',5126,34962,count)};
 doc.meshes[0].primitives.push({attributes,indices:acc(ix,'SCALAR',5123,34963,ix.length),material:m});geometry.dispose()}
 doc.nodes[0].extras={preset:c,faceResolution};const pad=(4-offset%4)%4;chunks.push(new Uint8Array(pad));offset+=pad;doc.buffers[0].byteLength=offset;
 const json=encoder.encode(JSON.stringify(doc)),jl=Math.ceil(json.length/4)*4,total=28+jl+offset,out=new Uint8Array(total),dv=new DataView(out.buffer);dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);dv.setUint32(12,jl,true);dv.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+jl);out.set(json,20);dv.setUint32(20+jl,offset,true);dv.setUint32(24+jl,0x004e4942,true);let k=28+jl;for(const b of chunks){out.set(b,k);k+=b.length}if(out.length>768*1024&&faceResolution>128)return createAnatomicalGLB(T,c,faceResolution/2);if(out.length>768*1024)throw Error('Model exceeds 768 KiB asset budget');return out;
}
