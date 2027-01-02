"""Make original, compact glTF 2.0 packs. Run with Python 3 + numpy.
Each named root is one model; dimensions in metres, Y-up, floor origin.
Primitive meshes are shared across the pack. No external models are used.
"""
import json, math, struct
from pathlib import Path
import numpy as np
OUT=Path(__file__).resolve().parents[1]/'dist/assets/3d/models'
OUT.mkdir(parents=True,exist_ok=True)
PI=math.pi
PALETTE={
 'stone':('#777573',.92,0),'lightstone':('#a39b8a',.88,0),'darkstone':('#4c4d50',.94,0),'mortar':('#494846',.96,0),
 'wood':('#805839',.75,0),'woodlight':('#ae8051',.72,0),'wooddark':('#493326',.86,0),
 'iron':('#353d45',.46,.65),'steel':('#819398',.4,.55),'brass':('#be984f',.44,.7),'gold':('#e4b756',.35,.7),
 'ember':('#f6a64d',.58,0),'flame':('#ffef9a',.55,0),'red':('#9d403c',.84,0),'cloth':('#51435c',.94,0),
 'paper':('#d9d1af',.88,0),'schoolgreen':('#5b7771',.59,.22),'cream':('#dbd4b9',.84,0),'black':('#212b30',.8,0),
 'blue':('#425d86',.85,0),'glass':('#527e83',.28,.15),'white':('#e6e0cb',.72,0),'chalk':('#293f39',.93,0),
 'grass':('#506e37',.94,0),'leaf':('#426443',.94,0),'leaflight':('#71934e',.93,0),'leafdark':('#2b4935',.95,0),
 'bark':('#63503d',.95,0),'rock':('#777b78',.95,0),'rockdark':('#525955',.96,0),'earth':('#937a56',.98,0),
 'water':('#477d8b',.3,.15),'skin':('#b8a58d',.76,0),'skin2':('#987960',.79,0),'hair':('#49413c',.9,0),
 'uniform':('#343f4e',.89,0),'uniform2':('#53604c',.88,0),'pants':('#252b32',.93,0),'shoe':('#262323',.65,0),
 'eyes':('#171c20',.6,0),'glow':('#ef9d5b',.6,0)
}
def rgb(h):
 def lin(x):return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
 return [lin(int(h[i:i+2],16)/255) for i in (1,3,5)]
def quat(x=0,y=0,z=0):
 x,y,z=[v/2 for v in (x,y,z)];a,b,c=math.cos(x),math.cos(y),math.cos(z);d,e,f=math.sin(x),math.sin(y),math.sin(z)
 return [d*b*c+a*e*f,a*e*c-d*b*f,a*b*f+d*e*c,a*b*c-d*e*f]
# Face-normal mesh building. All primitive vertices are in [-.5,.5].
def mesh_from_faces(faces):
 pos=[];norm=[]
 for face in faces:
  a,b,c=np.array(face[:3]);n=np.cross(b-a,c-a);l=np.linalg.norm(n)
  if l<1e-8:continue
  n=n/l
  for j in range(1,len(face)-1):
   for v in (face[0],face[j],face[j+1]):pos.append(v);norm.append(n)
 return np.array(pos,dtype='<f4'),np.array(norm,dtype='<f4')
def box():
 a,b=-.5,.5
 return mesh_from_faces([[(a,a,b),(b,a,b),(b,b,b),(a,b,b)],[(b,a,a),(a,a,a),(a,b,a),(b,b,a)],[(b,a,b),(b,a,a),(b,b,a),(b,b,b)],[(a,a,a),(a,a,b),(a,b,b),(a,b,a)],[(a,b,b),(b,b,b),(b,b,a),(a,b,a)],[(a,a,a),(b,a,a),(b,a,b),(a,a,b)]])
def cylinder(n=12,top=.5):
 bottom=[(.5*math.cos(2*PI*i/n),-.5,.5*math.sin(2*PI*i/n)) for i in range(n)]
 upper=[(top*math.cos(2*PI*i/n),.5,top*math.sin(2*PI*i/n)) for i in range(n)]
 faces=[bottom,upper[::-1]] if top else [bottom]
 for i in range(n):
  j=(i+1)%n;faces.append([bottom[j],bottom[i],upper[i],upper[j]] if top else [bottom[j],bottom[i],upper[i]])
 return mesh_from_faces(faces)
def sphere(n=12,m=8):
 rings=[]
 for j in range(m+1):
  t=PI*j/m;r=.5*math.sin(t);rings.append([(r*math.cos(2*PI*i/n),.5*math.cos(t),r*math.sin(2*PI*i/n)) for i in range(n)])
 faces=[]
 for j in range(m):
  for i in range(n):
   k=(i+1)%n
   if j==0:faces.append([rings[j][i],rings[j+1][k],rings[j+1][i]])
   elif j==m-1:faces.append([rings[j][i],rings[j][k],rings[j+1][i]])
   else:faces.append([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]])
 # Correct winding robustly based on direction to center.
 out=[]
 for f in faces:
  a,b,c=np.array(f[:3]);out.append(f if np.dot(np.cross(b-a,c-a),np.mean(f,axis=0))>0 else f[::-1])
 return mesh_from_faces(out)
GEOS={'box':box(),'cyl':cylinder(),'cone':cylinder(top=0),'sphere':sphere(),'rock':sphere(7,4),'hex':cylinder(6)}
class Pack:
 def __init__(self,name):
  self.name=name;self.bin=bytearray();self.views=[];self.acc=[];self.meshes=[];self.nodes=[];self.materials=[];self.geo={};self.mat={};self.mesh_cache={};self.roots=[];self.entries=[]
 def accessor(self,a):
  offset=len(self.bin);self.bin.extend(a.tobytes());i=len(self.views);self.views.append({'buffer':0,'byteOffset':offset,'byteLength':a.nbytes,'target':34962})
  idx=len(self.acc);self.acc.append({'bufferView':i,'componentType':5126,'count':len(a),'type':'VEC3','min':a.min(axis=0).tolist(),'max':a.max(axis=0).tolist()});return idx
 def material(self,key):
  if key not in self.mat:
   h,r,m=PALETTE[key];self.mat[key]=len(self.materials);mat={'name':key,'pbrMetallicRoughness':{'baseColorFactor':rgb(h)+[1],'metallicFactor':m,'roughnessFactor':r}}
   if key in ('flame','ember','glow'):mat['emissiveFactor']=[v*.45 for v in rgb(h)]
   self.materials.append(mat)
  return self.mat[key]
 def mesh(self,shape,mat):
  key=(shape,mat)
  if key not in self.mesh_cache:
   if shape not in self.geo:
    pos,norm=GEOS[shape];self.geo[shape]={'POSITION':self.accessor(pos),'NORMAL':self.accessor(norm)}
   self.mesh_cache[key]=len(self.meshes);self.meshes.append({'name':shape+'-'+mat,'primitives':[{'attributes':self.geo[shape],'material':self.material(mat)}]})
  return self.mesh_cache[key]
 def node(self,name,parent=None,pos=(0,0,0),angles=(0,0,0),scale=(1,1,1),mesh=None):
  d={'name':name}
  if pos!=(0,0,0):d['translation']=list(pos)
  if angles!=(0,0,0):d['rotation']=quat(*angles)
  if scale!=(1,1,1):d['scale']=list(scale)
  if mesh is not None:d['mesh']=mesh
  i=len(self.nodes);self.nodes.append(d)
  if parent is not None:self.nodes[parent].setdefault('children',[]).append(i)
  return i
 def asset(self,id,label,description):
  root=self.node(id);self.roots.append(root);self.entries.append({'id':id,'name':label,'description':description,'pack':self.name});return root
 def part(self,root,mat,x,y,z,w,h,d,shape='box',rx=0,ry=0,rz=0,name=None):
  return self.node(name or mat,root,(x,y,z),(rx,ry,rz),(w,h,d),self.mesh(shape,mat))
 def save(self):
  doc={'asset':{'version':'2.0','generator':'RetroPlayForge original model generator'},'scene':0,'scenes':[{'nodes':self.roots}],'nodes':self.nodes,'meshes':self.meshes,'materials':self.materials,'accessors':self.acc,'bufferViews':self.views,'buffers':[{'byteLength':len(self.bin)}]}
  js=json.dumps(doc,separators=(',',':')).encode();js+=b' ' * (-len(js)%4);data=bytes(self.bin);data+=b'\0'*(-len(data)%4)
  out=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(data))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(data),b'BIN\0')+data
  (OUT/(self.name+'.glb')).write_bytes(out)
  print(self.name,len(self.entries),'models',len(out),'bytes')
def make_dungeon():
 p=Pack('dungeon');b=p.part
 r=p.asset('stone-wall','Stone wall','Modular masonry wall with offset blocks')
 b(r,'mortar',0,1.25,0,2.4,2.5,.32)
 for i in range(5):
  for j in range(4):
   x=-.9+j*.6;w=.573
   if i%2:x+=.12;w=.52
   b(r,['stone','lightstone','darkstone'][(i*3+j)%3],x,.25+i*.5,.183,w,.464,.09)
 r=p.asset('stone-arch','Stone arch','Walk-through masonry arch, open center')
 for x in [-.86,.86]:
  for j in range(4):b(r,'stone',x,.22+j*.44,0,.43,.415,.55)
 for i in range(9):
  a=PI*i/8;b(r,'lightstone' if i%3==0 else 'stone',.85*math.cos(a),1.68+.85*math.sin(a),0,.35,.43,.55,rz=a-PI/2)
 r=p.asset('stone-pillar','Stone pillar','Stacked stone column with capital and base')
 for y,w,h in [(.12,.84,.24),(.33,.65,.18),(1.34,.48,1.84),(2.35,.65,.18),(2.56,.84,.24)]:b(r,'stone' if w<.8 else 'lightstone',0,y,0,w,h,w)
 for y in [.66,1.1,1.54,1.98]:b(r,'darkstone',0,y,0,.49,.022,.49)
 r=p.asset('stone-stairs','Stone stairs','Six ascending stone treads')
 for j in range(6):b(r,'stone',0,(j+1)*.13,-.75+j*.3,1.5,(j+1)*.26,.31);b(r,'lightstone',0,(j+1)*.26+.015,-.75+j*.3,1.54,.034,.32)
 r=p.asset('iron-gate','Iron gate','Framed vertical bars')
 for x in [-.84,.84]:b(r,'darkstone',x,1.2,0,.2,2.4,.36)
 for y in [.18,1.12,2.15]:b(r,'iron',0,y,0,1.52,.09,.16)
 for x in np.linspace(-.65,.65,7):b(r,'iron',float(x),1.15,0,.055,2.05,.06);b(r,'steel',float(x),2.28,0,.12,.25,.12,'cone')
 r=p.asset('dungeon-door','Reinforced door','Wood plank door with iron bracing')
 for x in np.linspace(-.48,.48,7):b(r,'wood' if int(round(x*100))%2 else 'woodlight',float(x),1.05,0,.155,2.1,.17)
 for y in [.32,1.76]:b(r,'iron',0,y,.11,1.16,.11,.07)
 b(r,'iron',.38,1.02,.12,.17,.27,.08);b(r,'brass',.38,1.02,.19,.12,.12,.1,'sphere')
 r=p.asset('treasure-chest','Treasure chest','Gold-trimmed wooden loot chest')
 b(r,'wood',0,.32,0,1.05,.64,.68);b(r,'woodlight',0,.7,0,1.08,.18,.7)
 for x in [-.4,.4]:
  b(r,'iron',x,.33,.35,.09,.65,.045);b(r,'brass',x,.8,0,.095,.035,.72)
 b(r,'brass',0,.51,.36,.2,.25,.06);b(r,'iron',0,.51,.40,.045,.085,.03)
 r=p.asset('barrel','Oak barrel','Staved wood barrel with iron hoops')
 b(r,'wood',0,.52,0,.72,1.04,.72,'cyl');b(r,'woodlight',0,1.04,0,.65,.04,.65,'cyl')
 for y in [.17,.87]:b(r,'iron',0,y,0,.745,.1,.745,'cyl')
 r=p.asset('wall-torch','Wall torch','Iron bracket, timber shaft and sculpted flame')
 b(r,'iron',0,.5,-.15,.23,.45,.1);b(r,'wood',0,.62,0,.1,.72,.1,'cyl',rx=-.25);b(r,'iron',0,.99,.09,.25,.17,.25,'cyl')
 b(r,'ember',0,1.23,.09,.23,.44,.23,'cone');b(r,'flame',0,1.14,.1,.13,.31,.13,'cone')
 r=p.asset('dungeon-crate','Supply crate','Heavy wooden crate and cross braces')
 b(r,'wooddark',0,.42,0,.84,.84,.84)
 for x in [-.33,.33]:b(r,'woodlight',x,.42,.43,.12,.84,.06)
 for y in [.09,.75]:b(r,'woodlight',0,y,.43,.86,.12,.06)
 b(r,'wood',0,.42,.44,.11,.95,.06,rz=-PI/4)
 r=p.asset('altar','Stone altar','Carved plinth with dark cloth and candle')
 b(r,'darkstone',0,.16,0,1.52,.32,.92);b(r,'stone',0,.61,0,1.25,.65,.74);b(r,'lightstone',0,1.02,0,1.56,.2,.95);b(r,'cloth',0,1.13,0,.52,.025,.86);b(r,'cloth',0,.86,.47,.52,.5,.025)
 for x in [-.52,.52]:b(r,'cream',x,1.25,0,.08,.25,.08,'cyl');b(r,'flame',x,1.43,0,.09,.14,.09,'cone')
 r=p.asset('stone-rubble','Stone rubble','Small cover pile of broken rocks')
 for i,(x,z,w) in enumerate([(-.43,.1,.48),(.13,-.18,.64),(.48,.18,.4),(-.08,.35,.34),(.02,.01,.45)]):b(r,'rock' if i%2 else 'darkstone',x,w*.37,z,w,w*.72,w*.8,'rock',ry=i*.62)
 return p
def make_school():
 p=Pack('school');b=p.part
 r=p.asset('school-locker','School locker','Vented steel locker with handle')
 b(r,'schoolgreen',0,1.08,0,.68,2.16,.49);b(r,'black',0,1.08,.253,.64,.025,.025)
 for y in [1.74,1.81,1.88,1.95]:b(r,'black',0,y,.255,.38,.024,.022)
 b(r,'steel',.24,1.13,.28,.065,.18,.06);b(r,'white',-.17,1.57,.255,.15,.08,.018)
 r=p.asset('school-desk','Student desk','Laminate top, metal legs, notebook')
 b(r,'woodlight',0,.81,0,.68,.11,1.12)
 for x in [-.25,.25]:
  for z in [-.43,.43]:b(r,'steel',x,.37,z,.065,.74,.065)
 b(r,'black',0,.69,-.43,.55,.09,.055);b(r,'paper',0,.88,.1,.32,.025,.41,ry=.12)
 r=p.asset('school-chair','Classroom chair','Molded seat and steel frame')
 b(r,'schoolgreen',0,.45,0,.43,.07,.43);b(r,'schoolgreen',0,.76,-.195,.43,.36,.065,rx=-.1)
 for x in [-.17,.17]:
  for z in [-.16,.16]:b(r,'steel',x,.22,z,.038,.44,.038)
 for x in [-.17,.17]:b(r,'steel',x,.64,-.18,.04,.38,.04)
 r=p.asset('teacher-desk','Teacher desk','Wood desk with drawer stack and cup')
 b(r,'woodlight',0,.84,0,1.6,.12,.72);b(r,'wood',-.56,.41,0,.42,.76,.62);b(r,'wood',.56,.41,0,.42,.76,.62)
 for x in [-.56,.56]:
  for y in [.19,.42,.65]:b(r,'wooddark',x,y,.32,.38,.19,.035);b(r,'steel',x,y,.35,.16,.027,.045)
 b(r,'paper',.15,.92,.13,.35,.035,.43);b(r,'cream',-.55,.99,-.12,.11,.18,.11,'cyl')
 r=p.asset('chalkboard','Chalkboard','Wall board with chalk ledge')
 b(r,'woodlight',0,.61,0,2.1,1.22,.11);b(r,'chalk',0,.61,.065,2,.99,.04);b(r,'steel',0,.105,.11,2,.06,.18);b(r,'white',-.65,.15,.14,.11,.027,.027)
 for i in range(4):b(r,'cream',-.48,.88-i*.13,.092,.65-i*.1,.012,.008)
 r=p.asset('bookshelf','Classroom bookshelf','Five shelves with colorful books')
 for x in [-.48,.48]:b(r,'wood',x,.95,0,.09,1.9,.4)
 for y in [.08,.48,.88,1.28,1.68,1.86]:b(r,'woodlight',0,y,0,.96,.06,.4)
 b(r,'wooddark',0,.95,-.19,.96,1.9,.04)
 for j in range(4):
  for i in range(6):
   h=.2+.025*((j+i)%4);b(r,['red','blue','schoolgreen','cream','wood'][((i+2*j)%5)],-.35+i*.13,[.12,.52,.92,1.32][j]+h/2,.03,.1,h,.29)
 r=p.asset('file-cabinet','File cabinet','Steel three-drawer storage cabinet')
 b(r,'schoolgreen',0,.67,0,.56,1.34,.61)
 for y in [.23,.67,1.11]:b(r,'steel',0,y,.31,.52,.39,.035);b(r,'black',0,y+.07,.34,.23,.045,.035);b(r,'paper',0,y-.04,.34,.16,.065,.01)
 r=p.asset('water-fountain','Water fountain','Wall-mounted metal drinking fountain')
 b(r,'schoolgreen',0,.55,0,.55,1.1,.42);b(r,'steel',0,1.13,0,.62,.12,.46);b(r,'black',0,1.2,0,.43,.035,.29);b(r,'steel',-.18,1.25,-.12,.09,.13,.09,'cyl')
 r=p.asset('school-clock','Wall clock','Round analog clock with markers')
 b(r,'black',0,.23,0,.46,.08,.46,'cyl',rx=PI/2);b(r,'white',0,.23,.05,.405,.025,.405,'cyl',rx=PI/2)
 for i in range(12):
  a=i*PI/6;b(r,'black',.16*math.sin(a),.23+.16*math.cos(a),.071,.012,.029,.014,rz=-a)
 b(r,'black',.027,.28,.082,.018,.12,.017,rz=-.45);b(r,'black',-.05,.2,.083,.015,.15,.017,rz=-1.9)
 r=p.asset('school-bench','Hall bench','Wooden bench with metal frame')
 b(r,'woodlight',0,.47,0,1.6,.09,.42)
 for x in [-.64,.64]:b(r,'black',x,.22,0,.09,.44,.34)
 r=p.asset('trash-can','Waste bin','Round metal bin with dark lid')
 b(r,'steel',0,.35,0,.43,.7,.43,'cyl');b(r,'black',0,.72,0,.47,.07,.47,'cyl');b(r,'black',0,.77,0,.27,.03,.27,'cyl')
 r=p.asset('school-cart','Janitor cart','Utility cart with wheels, handle, and bucket')
 for x in [-.33,.33]:
  for z in [-.23,.23]:b(r,'black',x,.12,z,.17,.17,.085,'cyl',rx=PI/2)
 b(r,'schoolgreen',0,.24,0,.92,.12,.58);b(r,'schoolgreen',0,.76,0,.92,.10,.58)
 for x in [-.41,.41]:
  for z in [-.23,.23]:b(r,'steel',x,.48,z,.045,.48,.045)
 b(r,'red',.17,.985,0,.29,.35,.29,'cyl');b(r,'steel',-.38,.95,0,.045,.36,.045);b(r,'steel',-.38,1.12,0,.045,.045,.48)
 return p
def make_outdoor():
 p=Pack('outdoor');b=p.part
 r=p.asset('pine-tree','Pine tree','Layered evergreen with sturdy trunk')
 b(r,'bark',0,.95,0,.25,1.9,.25,'cyl')
 for i in range(3):b(r,['leafdark','leaf','leaflight'][i],0,1.1+i*.64,0,1.75-i*.40,1.55,1.75-i*.4,'cone')
 r=p.asset('oak-tree','Oak tree','Rounded broadleaf canopy and branching trunk')
 b(r,'bark',0,1.22,0,.37,2.44,.37,'cyl')
 for x,z,y in [(-.5,0,2.3),(.48,.12,2.25),(0,-.45,2.42),(0,.42,2.52),(0,0,3.0)]:b(r,'leaf' if x<=0 else 'leaflight',x,y,z,1.42,1.31,1.4,'sphere')
 b(r,'bark',-.24,1.7,0,.15,1.0,.15,'cyl',rz=.48);b(r,'bark',.25,1.7,.04,.15,1.0,.15,'cyl',rz=-.48)
 r=p.asset('birch-tree','Birch tree','Pale trunk and airy green crown')
 b(r,'cream',0,1.37,0,.20,2.74,.20,'cyl')
 for i in range(6):b(r,'wooddark',.01,.37+i*.34,.09,.15,.035,.035,ry=i*.17)
 for x,y,z,w in [(-.35,2.36,.03,.95),(.34,2.47,.04,1.0),(0,2.88,-.15,1.16),(0,2.48,.38,.88)]:b(r,'leaflight',x,y,z,w,1.03,w,'sphere')
 r=p.asset('boulder','Boulder','Large faceted rock cover')
 b(r,'rock',0,.65,0,1.47,1.3,1.15,'rock',ry=.5);b(r,'rockdark',-.44,.34,.13,.75,.68,.74,'rock',ry=.3)
 r=p.asset('bush','Shrub','Dense low three-lobed foliage')
 for x,y,z,w in [(-.35,.32,0,.78),(.35,.33,.04,.8),(0,.48,-.1,.94),(0,.28,.35,.6)]:b(r,'leaflight' if x>0 else 'leaf',x,y,z,w,.72,w,'rock')
 r=p.asset('grass-clump','Grass clump','Splayed blades for meadow edges')
 for i in range(9):
  a=i*2.4;h=.28+.08*(i%3);b(r,'grass' if i%2 else 'leaflight',.12*math.cos(a),h/2,.12*math.sin(a),.035,h,.035,'cone',rx=.28*math.sin(a),rz=.28*math.cos(a))
 r=p.asset('reeds','Pond reeds','Stalks and cattails for water edges')
 for i in range(7):
  x=(i%3-.9)*.11;z=(i//3-1)*.12;h=.56+(i%3)*.16;b(r,'grass',x,h/2,z,.027,h,.027,'cyl',rz=(i%3-1)*.12);b(r,'wooddark',x,h+.055,z,.053,.16,.053,'cyl')
 r=p.asset('fallen-log','Fallen log','Timber obstacle with exposed end grain')
 b(r,'bark',0,.28,0,.56,1.8,.56,'cyl',rz=PI/2)
 for x in [-.91,.91]:b(r,'woodlight',x,.28,0,.48,.035,.48,'cyl',rz=PI/2);b(r,'wood',x*1.02,.28,0,.21,.04,.21,'cyl',rz=PI/2)
 r=p.asset('wood-fence','Wood fence','Modular two-rail fence section')
 for x in [-.93,.93]:b(r,'wooddark',x,.59,0,.15,1.18,.15);b(r,'woodlight',x,1.25,0,.18,.15,.18,'cone')
 for y in [.4,.87]:b(r,'wood',0,y,0,1.95,.14,.13)
 r=p.asset('campfire','Campfire','Stone ring, crossed logs, and flame')
 for i in range(9):
  a=i*2*PI/9;b(r,'rock',.47*math.cos(a),.13,.47*math.sin(a),.31,.24,.31,'rock')
 for a in [0,PI/3,-PI/3]:b(r,'bark',0,.14,0,.14,.82,.14,'cyl',rx=PI/2,ry=a)
 b(r,'ember',0,.48,0,.48,.68,.48,'cone');b(r,'flame',0,.42,0,.32,.51,.32,'cone')
 r=p.asset('trail-sign','Trail sign','Wooden post with two direction boards')
 b(r,'wooddark',0,.82,0,.12,1.64,.12)
 b(r,'woodlight',.17,1.38,0,.68,.23,.10);b(r,'woodlight',-.19,1.05,0,.7,.22,.10)
 b(r,'wooddark',.25,1.38,.06,.22,.034,.018);b(r,'wooddark',-.27,1.05,.06,.22,.034,.018)
 r=p.asset('outdoor-bridge','Footbridge','Small raised plank crossing with rails')
 for i in range(10):b(r,'woodlight' if i%2 else 'wood',0,.22,-1.08+i*.24,1.15,.15,.23)
 for x in [-.53,.53]:
  b(r,'wooddark',x,.1,0,.13,.2,2.42)
  for z in [-1.05,0,1.05]:b(r,'wooddark',x,.64,z,.08,.92,.08)
  b(r,'wood',x,1.03,0,.085,.10,2.26)
 return p
def characters():
 p=Pack('characters');b=p.part
 for id,label,desc,coat,skin,variant in [
  ('hall-monitor-night','Night Monitor','Dark uniform, brass badge, and stern expression','uniform','skin',0),
  ('hall-monitor-janitor','Custodian','Olive work jacket, cap, and heavy boots','uniform2','skin2',1),
  ('hall-monitor-prefect','The Prefect','Long maroon coat, glasses, and ID lanyard','red','skin',2)]:
  r=p.asset(id,label,desc)
  # +Z is forward; named pivot groups support the game's walk and look animations.
  b(r,coat,0,1.38,0,.63,.81,.36,'sphere');b(r,coat,0,1.16,0,.61,.39,.34)
  b(r,'cream',0,1.66,.14,.24,.23,.1);b(r,'black',0,1.56,.215,.075,.27,.035)
  b(r,'brass' if variant!=1 else 'steel',.17,1.58,.194,.13,.12,.035)
  for y in [1.24,1.37,1.49]:b(r,'black',0,y,.185,.028,.028,.028,'sphere')
  b(r,skin,0,1.86,0,.18,.22,.17,'cyl')
  head=p.node('head',r,(0,1.98,0));b(head,skin,0,.12,0,.37,.49,.34,'sphere');b(head,'hair',0,.3,-.035,.38,.18,.36,'sphere')
  for x in [-.19,.19]:b(head,skin,x,.12,0,.07,.13,.075,'sphere')
  for x in [-.075,.075]:b(head,'eyes',x,.16,.157,.048,.032,.025,'sphere');b(head,'hair',x,.2,.16,.073,.023,.025,rz=(1 if x<0 else -1)*.12)
  b(head,skin,0,.1,.18,.075,.105,.1,'sphere');b(head,'hair',0,.035,.15,.13,.019,.035)
  if variant==0:b(head,'uniform',0,.34,0,.42,.11,.39,'cyl');b(head,'black',0,.31,.14,.37,.04,.23)
  if variant==1:b(head,'uniform2',0,.34,0,.43,.12,.39,'sphere');b(head,'uniform2',0,.31,.15,.39,.035,.25)
  if variant==2:
   for x in [-.08,.08]:b(head,'black',x,.16,.182,.105,.072,.017);b(head,'glass',x,.16,.194,.075,.048,.009)
   b(head,'black',0,.16,.19,.07,.014,.013)
  for side,name in [(-1,'left'),(1,'right')]:
   arm=p.node(name+'Arm',r,(side*.33,1.68,0));b(arm,coat,0,-.25,0,.19,.55,.19,'cyl');b(arm,'black',0,-.51,0,.18,.09,.18,'cyl');b(arm,skin,0,-.62,0,.16,.21,.17,'sphere')
   leg=p.node(name+'Leg',r,(side*.16,.95,0));b(leg,'pants',0,-.37,0,.24,.74,.24,'cyl');b(leg,'shoe',0,-.84,.067,.25,.2,.38,'sphere')
  if variant==2:b(r,'red',0,.95,-.02,.61,.44,.33)
 return p
if __name__=='__main__':
 packs=[make_dungeon(),make_school(),make_outdoor(),characters()]
 for p in packs:p.save()
 (OUT/'catalog.json').write_text(json.dumps([e for p in packs for e in p.entries],indent=2)+'\n')
