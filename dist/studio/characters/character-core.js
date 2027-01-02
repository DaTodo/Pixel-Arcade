// Original, procedural articulated character models. No downloaded meshes,
// textures, paid services, or dependencies beyond the Studio's existing Three.js.
// All geometry is expressed in metres with Y up and +Z facing forward.
export const PRESETS={
 human:{label:'Human',skin:'#c59879',outfit:'#384f69',pants:'#313a47',hair:'#372b26',accent:'#b9c6ce',height:1.8,build:1,head:1,limbs:1,hairstyle:'short',gear:'none',eyes:'#29292c'},
 monitor:{label:'Hall monitor',skin:'#a9a08f',outfit:'#253a50',pants:'#222934',hair:'#242226',accent:'#b5a76a',height:1.9,build:1.12,head:1,limbs:1,hairstyle:'cap',gear:'badge',eyes:'#302b27'},
 knight:{label:'Knight',skin:'#b78868',outfit:'#6a7987',pants:'#394653',hair:'#3b3027',accent:'#d9b971',height:1.85,build:1.22,head:1,limbs:1,hairstyle:'helmet',gear:'sword',eyes:'#302a26'},
 goblin:{label:'Goblin',skin:'#78975a',outfit:'#624837',pants:'#4a4637',hair:'#333d28',accent:'#bca26a',height:1.35,build:.86,head:1.26,limbs:1.12,hairstyle:'bald',gear:'dagger',eyes:'#c7b65c'},
 skeleton:{label:'Skeleton',skin:'#d5cbb2',outfit:'#c4bda8',pants:'#a59e8d',hair:'#403c35',accent:'#8c8982',height:1.8,build:.82,head:1.05,limbs:1,hairstyle:'bald',gear:'none',eyes:'#171d22'},
 stalker:{label:'Hollow stalker',skin:'#b4b1a7',outfit:'#3f4241',pants:'#302f30',hair:'#242323',accent:'#77736b',height:2.15,build:.74,head:1.13,limbs:1.23,hairstyle:'bald',gear:'none',eyes:'#242127',modelStyle:'anatomical',skinStyle:'pale',outfitStyle:'ragged',gaunt:.85,ribs:.84,hunch:.42,weather:.65,veins:.35,eyeDepth:.75,jaw:.82,mouth:.66,fingers:1.25,legs:1.12},
 revenant:{label:'Revenant',skin:'#857e75',outfit:'#463e38',pants:'#45423d',hair:'#272421',accent:'#77716a',height:1.88,build:.92,head:1.08,limbs:1.12,hairstyle:'bald',gear:'none',eyes:'#cec1a1',modelStyle:'anatomical',skinStyle:'mottled',outfitStyle:'ragged',gaunt:.55,ribs:.6,hunch:.22,weather:.82,veins:.52,eyeDepth:.7,jaw:.92,mouth:.42,fingers:1.12,legs:1},
 wraith:{label:'Ash wraith',skin:'#49494c',outfit:'#29272c',pants:'#26252a',hair:'#29292b',accent:'#737882',height:2.3,build:.76,head:.98,limbs:1.25,hairstyle:'long',gear:'none',eyes:'#e8e5cd',modelStyle:'anatomical',skinStyle:'cracked',outfitStyle:'ragged',gaunt:.9,ribs:.9,hunch:.65,weather:.8,veins:.15,eyeDepth:.9,jaw:.75,mouth:.85,fingers:1.4,legs:1.15},
 brute:{label:'Brute',skin:'#657c70',outfit:'#51423b',pants:'#332e2c',hair:'#313e35',accent:'#95765e',height:2.2,build:1.42,head:1.08,limbs:1.1,hairstyle:'mohawk',gear:'club',eyes:'#ecb066'}
};
export const HAIR=['bald','short','long','mohawk','cap','helmet'];
export const GEAR=['none','badge','sword','dagger','club','shield'];
export const COLORS=['skin','outfit','pants','hair','accent','eyes'];
export const RANGES={height:[1,2.6],build:[.65,1.55],head:[.75,1.4],limbs:[.75,1.25]};
export const SCULPT_RANGES={gaunt:[0,1],ribs:[0,1],hunch:[0,1],eyeDepth:[0,1],jaw:[.65,1.45],mouth:[0,1],fingers:[.65,1.5],legs:[.8,1.2]};
// Additive, editable face and posture parameters. Defaults preserve old preset JSON.
export const FACE_RANGES={skullWidth:[.75,1.35],skullLength:[.8,1.25],forehead:[-.6,.6],eyeSize:[.65,1.35],eyeSpacing:[.75,1.25],eyelid:[0,1],brow:[-.65,.65],browRidge:[0,1],noseWidth:[.65,1.45],noseLength:[.65,1.4],noseBridge:[0,1],cheeks:[-.6,.6],chin:[.7,1.35],jawForward:[-.5,.5],mouthWidth:[.65,1.4],lips:[.5,1.5],smile:[-1,1],earSize:[.65,1.5],earPoint:[0,1],faceAsymmetry:[-.5,.5]};
export const POSTURE_RANGES={lean:[-.35,.8],upperCurve:[-.35,.65],neckTilt:[-.5,.5],headTilt:[-.6,.6],shoulderTilt:[-.4,.4],shoulderRoll:[-.4,.5],armSpread:[0,.8],armForward:[-.45,1.1],elbowBend:[0,1.4],wristTilt:[-.6,.6],pelvisTilt:[-.35,.35],hipBend:[-.2,.85],kneeBend:[0,1.2],stanceWidth:[0,.45],footTurn:[-.35,.5],poseAsymmetry:[-.5,.5]};
export const FACE_MATERIAL_RANGES={pores:[0,1],wrinkles:[0,1],eyeShadows:[0,1],scars:[0,1],blemishes:[0,1],lipTint:[0,1]};
const FACE_DEFAULTS={skullWidth:1,skullLength:1,eyeSize:1,eyeSpacing:1,eyelid:.25,browRidge:.35,noseWidth:1,noseLength:1,noseBridge:.4,chin:1,mouthWidth:1,lips:1,earSize:1,pores:.35,wrinkles:.18,eyeShadows:.25,blemishes:.2,lipTint:.25};
export const POSTURES={
 upright:{label:'Upright'},hunched:{label:'Hunched',lean:.34,upperCurve:.42,neckTilt:-.28,armForward:.18,elbowBend:.18,hipBend:.12,kneeBend:.22},
 crouched:{label:'Low / crawler-like',lean:.55,upperCurve:.35,neckTilt:-.37,armForward:.68,elbowBend:.58,hipBend:.65,kneeBend:1.05,stanceWidth:.23},
 shambler:{label:'Shambler',lean:.18,upperCurve:.15,headTilt:.26,shoulderTilt:.25,armForward:.37,elbowBend:.25,hipBend:.13,kneeBend:.18,poseAsymmetry:.4},
 aggressive:{label:'Aggressive',lean:.26,upperCurve:.1,neckTilt:-.12,armSpread:.48,armForward:.4,elbowBend:.65,hipBend:.21,kneeBend:.42,stanceWidth:.28,footTurn:.2},
 distorted:{label:'Distorted',lean:.2,upperCurve:.35,headTilt:-.48,shoulderTilt:-.32,shoulderRoll:.26,armSpread:.3,armForward:.25,elbowBend:.62,wristTilt:.35,poseAsymmetry:-.4}
};
export const EXPRESSIONS={
 neutral:{label:'Neutral',smile:0,brow:0,eyelid:.25,mouth:0},
 stare:{label:'Blank stare',smile:0,brow:.08,eyelid:.05,mouth:.08},
 angry:{label:'Angry',smile:-.4,brow:-.55,eyelid:.55,mouth:.15},
 sinister:{label:'Sinister smile',smile:.9,brow:-.25,eyelid:.43,mouth:.28},
 scream:{label:'Screaming',smile:-.2,brow:.5,eyelid:.06,mouth:1},
 fearful:{label:'Fearful',smile:-.5,brow:.5,eyelid:.12,mouth:.38},
 snarl:{label:'Snarling',smile:-.22,brow:-.5,eyelid:.48,mouth:.66}
};
export function applyPosture(input,id){if(!Object.hasOwn(POSTURES,id))return normalizeCharacter(input);let c={...input,posture:id};for(const key of Object.keys(POSTURE_RANGES))c[key]=POSTURES[id][key]??0;return normalizeCharacter(c)}
export function applyExpression(input,id){if(!Object.hasOwn(EXPRESSIONS,id))return normalizeCharacter(input);const {label,...values}=EXPRESSIONS[id];return normalizeCharacter({...input,...values,expression:id})}
export const MATERIAL_RANGES={weather:[0,1],veins:[0,1],roughness:[.25,1]};
export const SKIN_STYLES=['natural','pale','mottled','cracked','stone','scaled'];
export const OUTFIT_STYLES=['clothed','ragged','skin'];
export const preset=(type='human')=>normalizeCharacter({type,name:PRESETS[type]?.label||'Human'});
export function normalizeCharacter(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid character preset');
 const type=Object.hasOwn(PRESETS,value.type)?value.type:'human',base=PRESETS[type],out={version:1,type,name:typeof value.name==='string'?value.name.trim().slice(0,80):base.label};
 if(!out.name)out.name=base.label;
 for(const [key,[min,max]] of Object.entries({...RANGES,...SCULPT_RANGES,...MATERIAL_RANGES,...FACE_RANGES,...POSTURE_RANGES,...FACE_MATERIAL_RANGES})){const n=value[key];out[key]=typeof n==='number'&&Number.isFinite(n)?Math.max(min,Math.min(max,n)):base[key]??FACE_DEFAULTS[key]??({jaw:1,fingers:1,legs:1,roughness:.82}[key]??0)}
 out.posture=Object.hasOwn(POSTURES,value.posture)?value.posture:'custom';out.expression=Object.hasOwn(EXPRESSIONS,value.expression)?value.expression:'custom';
 out.modelStyle=['articulated','anatomical'].includes(value.modelStyle)?value.modelStyle:base.modelStyle||'articulated';out.skinStyle=SKIN_STYLES.includes(value.skinStyle)?value.skinStyle:base.skinStyle||'natural';out.outfitStyle=OUTFIT_STYLES.includes(value.outfitStyle)?value.outfitStyle:base.outfitStyle||'clothed';
 for(const key of COLORS)out[key]=typeof value[key]==='string'&&/^#[0-9a-f]{6}$/i.test(value[key])?value[key].toLowerCase():base[key];
 out.hairstyle=HAIR.includes(value.hairstyle)?value.hairstyle:base.hairstyle;out.gear=GEAR.includes(value.gear)?value.gear:base.gear;return out;
}
export function readPreset(text){if(typeof text!=='string'||text.length>32000)throw Error('Preset exceeds 32 KB');const data=JSON.parse(text);if(data?.version!==1||!Object.hasOwn(PRESETS,data.type))throw Error('Not a supported RetroPlayForge character preset');return normalizeCharacter(data)}
export const fileStem=name=>name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)||'character';
// Rig nodes have exactly the same pivot names as the shared runtime animation.
// Each shape is a scaled unit mesh; this keeps GLBs small and allows independent
// limb motion without costly skinned meshes or animation data.
export function characterGraph(input){
 const c=normalizeCharacter(input),nodes=[],palette={
  skin:[c.skin,.86,0],outfit:[c.outfit,.84,0],pants:[c.pants,.92,0],hair:[c.hair,.94,0],
  accent:[c.accent,.52,.25],eyes:[c.eyes,.42,0],black:['#20242a',.93,0],white:['#eee7d6',.8,0],steel:['#a9bdc5',.34,.72]
 };
 const add=(name,parent,pos=[0,0,0],shape=null,mat=null,scale=[1,1,1],rot=[0,0,0])=>{const i=nodes.length;nodes.push({name,parent,pos,shape,mat,scale,rot});return i};
 const part=(parent,name,shape,mat,x,y,z,w,h,d,rot)=>add(name,parent,[x,y,z],shape,mat,[w,h,d],rot);
 const g=add('character',null),B=c.build,S=c.type==='skeleton',G=c.type==='goblin',K=c.type==='knight';
 const hip=.92,shoulder=1.48,armL=.35*c.limbs,foreL=.31*c.limbs,legL=.43,shinL=.40,headScale=c.head;
 const spine=add('spine',g,[0,hip,0]);
 if(S){
  part(spine,'pelvis','sphere','skin',0,.04,0,.37*B,.18,.23);
  part(spine,'backbone','cylinder','skin',0,.32,-.04,.09,.55,.09);
  for(let i=0;i<5;i++){const y=.17+i*.083;part(spine,'rib-'+i,'sphere','skin',0,y,.015,.37*B*(1-i*.035),.055,.30)}
  part(spine,'sternum','box','skin',0,.34,.15,.08,.35,.06);
 }else{
  part(spine,'hips','sphere','pants',0,.02,0,.43*B,.26,.29*B);
  part(spine,'torso','sphere','outfit',0,.31,0,.49*B,.66,.31*B);
  part(spine,'belt','cylinder','black',0,.09,0,.44*B,.075,.32*B);
  part(spine,'buckle','box','accent',0,.09,.17*B,.10,.069,.025);
  if(K){part(spine,'breastplate','sphere','steel',0,.38,.09,.48*B,.43,.25*B);part(spine,'chest trim','box','accent',0,.38,.23*B,.075,.33,.025)}
  else {part(spine,'collar','box','accent',0,.55,.13*B,.21,.066,.06);part(spine,'seam','box','black',0,.34,.167*B,.018,.39,.013)}
 }
 part(spine,'neck','cylinder','skin',0,.59,0,.115,.18,.115);
 const head=add('head',spine,[0,.68,0]);
 part(head,'face','sphere','skin',0,.11,0,.29*headScale,.36*headScale,.28*headScale);
 part(head,'jaw','sphere','skin',0,.005,.035,.22*headScale,.15*headScale,.22*headScale);
 for(const side of [-1,1]){
  part(head,'ear','sphere','skin',side*.148*headScale,.10,0,(G?.18:.065)*headScale,(G?.115:.11)*headScale,.065, [0,0,side*(G?.42:0)]);
  part(head,'eye socket','sphere',S?'black':'white',side*.063*headScale,.137*headScale,.124*headScale,.069*headScale,.05*headScale,.035);
  part(head,'pupil','sphere','eyes',side*.063*headScale,.137*headScale,.143*headScale,.035,.034,.015);
  if(!S)part(head,'brow','box','hair',side*.061*headScale,.18*headScale,.12*headScale,.086,.022,.035,[0,0,side*.12]);
 }
 if(!S)part(head,'nose','sphere','skin',0,.079*headScale,.148*headScale,.055,.065,.085);
 part(head,'mouth','box','black',0,.015*headScale,.135*headScale,.11*headScale,.017,.016);
 if(S)for(let i=0;i<5;i++)part(head,'tooth','box','white',(i-2)*.022,.011,.148,.018,.024,.02);
 if(c.hairstyle==='short'||c.hairstyle==='long'){part(head,'hair cap','sphere','hair',0,.24*headScale,-.02,.302*headScale,.16*headScale,.29*headScale);if(c.hairstyle==='long')part(head,'long hair','sphere','hair',0,.035,-.115,.28*headScale,.44,.12)}
 if(c.hairstyle==='mohawk')part(head,'crest','box','hair',0,.30*headScale,-.01,.075,.14,.25);
 if(c.hairstyle==='cap'){part(head,'cap','cylinder','outfit',0,.275*headScale,0,.33,.12,.32);part(head,'visor','box','black',0,.245*headScale,.17,.26,.037,.21)}
 if(c.hairstyle==='helmet'){part(head,'helmet','sphere','steel',0,.22*headScale,-.035,.34*headScale,.30*headScale,.30*headScale);part(head,'helmet band','box','accent',0,.23*headScale,.12,.29,.035,.07)}
 for(const side of [-1,1]){
  const label=side===-1?'left':'right',arm=add(label+'Arm',spine,[side*.295*B,.51,0]);
  part(arm,'upper arm',S?'cylinder':'sphere',S?'skin':K?'steel':'outfit',0,-armL/2,0,(S?.07:.20)*B,armL*1.12,(S?.07:.18)*B);
  if(K)part(arm,'pauldron','sphere','accent',0,-.04,0,.27*B,.20,.25*B);
  const elbow=add(label+'Elbow',arm,[0,-armL,0]);part(elbow,'forearm',S?'cylinder':'sphere',S?'skin':K?'steel':'outfit',0,-foreL/2,0,(S?.061:.15)*B,foreL*1.10,(S?.061:.14)*B);
  part(elbow,'hand','sphere','skin',0,-foreL-.046,.015,(S?.09:.13)*B,.14,.11*B);
  if(label==='right'&&['sword','dagger','club'].includes(c.gear)){
   const weapon=add('held weapon',elbow,[0,-foreL-.045,.07]);
   part(weapon,'handle','cylinder','black',0,0,0,.065,.19,.065);
   if(c.gear==='club')part(weapon,'club','sphere','hair',0,.24,0,.17,.48,.17);
   else{const len=c.gear==='sword'?.6:.28;part(weapon,'guard','box','accent',0,.105,0,.22,.045,.08);part(weapon,'blade','box','steel',0,.13+len/2,0,.085,len,.028);part(weapon,'point','cone','steel',0,.13+len+.055,0,.085,.11,.033)}
  }
  if(label==='left'&&c.gear==='shield'){part(elbow,'shield','cylinder','accent',-.045,-foreL*.7,.10,.38,.07,.49,[Math.PI/2,0,0]);part(elbow,'shield boss','sphere','steel',-.045,-foreL*.7,.15,.13,.13,.085)}
  const leg=add(label+'Leg',g,[side*.13*B,hip,0]);part(leg,'thigh',S?'cylinder':'sphere',S?'skin':'pants',0,-legL/2,0,(S?.085:.22)*B,legL*1.12,(S?.08:.22)*B);
  const knee=add(label+'Knee',leg,[0,-legL,0]);part(knee,'shin',S?'cylinder':'sphere',S?'skin':'pants',0,-shinL/2,0,(S?.07:.17)*B,shinL*1.12,(S?.07:.17)*B);
  const ankle=add(label+'Ankle',knee,[0,-shinL,0]);part(ankle,'boot','box',S?'skin':'black',0,-.046,.054,.19*B,.105,.30*B);
 }
 if(c.gear==='badge')part(spine,'badge','sphere','accent',.13*B,.42,.15*B,.085,.10,.04);
 // Scale proportionally by the requested total body height (excluding accessories).
 const nominal=hip+.68+.11+.18*headScale;nodes[g].scale=[c.height/nominal,c.height/nominal,c.height/nominal];
 return {character:c,nodes,palette};
}
// Compact GLB 2.0 encoder: only triangles, positions, normals, TRS and PBR
// colors, exactly the current game loader's supported subset. Shape geometry
// and mesh/material pairs are shared across all nodes. No external URIs.
export function createCharacterGLB(T,input){
 const {character,nodes,palette}=characterGraph(input);
 const shapes={sphere:()=>new T.SphereGeometry(.5,16,12),box:()=>new T.BoxGeometry(1,1,1),cylinder:()=>new T.CylinderGeometry(.5,.5,1,14),cone:()=>new T.ConeGeometry(.5,1,8)};
 const doc={asset:{version:'2.0',generator:'RetroPlayForge Character Creator'},scene:0,scenes:[{nodes:[0]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]};
 const chunks=[],shapeMap=new Map(),meshMap=new Map(),matMap=new Map();let offset=0;
 function accessor(array,type,componentType,target,count,min,max){const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength),pad=(4-offset%4)%4;if(pad){chunks.push(new Uint8Array(pad));offset+=pad}const view=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.byteLength,target})-1;chunks.push(bytes);offset+=bytes.byteLength;return doc.accessors.push({bufferView:view,componentType,count,type,...(min?{min,max}:{})})-1}
 function geometry(shape){if(shapeMap.has(shape))return shapeMap.get(shape);const g=shapes[shape]();try{g.computeBoundingBox();const p=g.attributes.position,n=g.attributes.normal,ix=g.index;const result={attributes:{POSITION:accessor(p.array,'VEC3',5126,34962,p.count,g.boundingBox.min.toArray(),g.boundingBox.max.toArray()),NORMAL:accessor(n.array,'VEC3',5126,34962,n.count)},indices:accessor(ix.array,'SCALAR',ix.array instanceof Uint32Array?5125:5123,34963,ix.count)};shapeMap.set(shape,result);return result}finally{g.dispose()}}
 function material(key){if(matMap.has(key))return matMap.get(key);const [color,roughnessFactor,metallicFactor]=palette[key],v=new T.Color(color);const i=doc.materials.push({name:key,pbrMetallicRoughness:{baseColorFactor:[v.r,v.g,v.b,1],roughnessFactor,metallicFactor}})-1;matMap.set(key,i);return i}
 for(const n of nodes){const d={name:n.name,translation:n.pos,scale:n.scale};if(n.rot.some(Boolean))d.rotation=new T.Quaternion().setFromEuler(new T.Euler(...n.rot)).toArray();if(n.shape){const k=n.shape+':'+n.mat;if(!meshMap.has(k))meshMap.set(k,doc.meshes.push({primitives:[{...geometry(n.shape),material:material(n.mat)}]})-1);d.mesh=meshMap.get(k)}doc.nodes.push(d)}
 nodes.forEach((n,i)=>{if(n.parent!==null)(doc.nodes[n.parent].children??=[]).push(i)});
 doc.nodes[0].extras={creator:'RetroPlayForge',preset:character};const pad=(4-offset%4)%4;chunks.push(new Uint8Array(pad));offset+=pad;doc.buffers[0].byteLength=offset;
 const json=new TextEncoder().encode(JSON.stringify(doc)),jlen=Math.ceil(json.length/4)*4,total=12+8+jlen+8+offset,bytes=new Uint8Array(total),v=new DataView(bytes.buffer);
 v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,total,true);v.setUint32(12,jlen,true);v.setUint32(16,0x4e4f534a,true);bytes.fill(0x20,20,20+jlen);bytes.set(json,20);
 v.setUint32(20+jlen,offset,true);v.setUint32(24+jlen,0x004e4942,true);let i=28+jlen;for(const chunk of chunks){bytes.set(chunk,i);i+=chunk.length}return bytes;
}
