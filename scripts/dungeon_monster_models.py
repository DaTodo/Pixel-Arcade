"""Original dungeon creature GLB models with articulated rigid meshes.
Coordinates: metres, Y up, +Z forward. No imported art or models.
"""
import math
import numpy as np
from hall_monitor_models import loft,sphere
PI=math.pi
SHAPES={
 'soft':sphere(),
 'hood':loft([(-.5,.32,.33,0),(-.28,.46,.42,0),(0,.5,.48,-.03),(.28,.37,.37,-.08),(.49,.07,.13,-.08),(.5,.005,.005,-.08)],16),
 'cloak':loft([(-.5,.49,.34,-.04),(-.36,.42,.30,0),(.02,.33,.29,0),(.34,.45,.32,-.01),(.49,.22,.19,0)],14),
 'plate':loft([(-.5,.32,.32,0),(-.4,.44,.41,0),(.12,.49,.46,0),(.3,.45,.44,0),(.5,.25,.27,0)],8),
 'talon':loft([(-.5,.025,.025,.30),(-.26,.18,.21,.24),(.05,.33,.30,.10),(.35,.45,.40,-.03),(.5,.4,.37,-.08)],8)
}
def build_monsters(Pack,palette):
 palette.update({
 'shadecloth':('#355b61',.93,0),'shade-dark':('#1a3039',.95,0),'shade-hem':('#528c85',.88,0),'mask':('#b4c4b5',.91,0),'void-face':('#14212e',.95,0),
 'soul-light':('#a1f7d5',.39,0),'stone-rune':('#f9ac47',.48,0),'stone-body':('#656b79',.93,0),'stone-edge':('#9ca3ab',.89,0),'stone-crack':('#393e4c',.98,0),
 'warden-plate':('#8c634c',.65,.44),'warden-edge':('#c99560',.52,.55),'warden-dark':('#38303a',.86,.15),'warden-robes':('#4f395a',.92,0),'ember-eye':('#ffe0a2',.52,0),'rust':('#6d3d36',.88,0),
 'bone':('#c8bc99',.91,0),'bone-dark':('#91846d',.93,0),'rustmail':('#6d6e70',.65,.37),'hide':('#586b46',.9,0),'hide-dark':('#304a39',.94,0),'hide-light':('#8e9b59',.9,0),'fang':('#d6c8a0',.84,0),
 'golem':('#5a565e',.95,0),'golem-edge':('#88828a',.93,0),'crystal':('#8f75d1',.37,.15),'crystal-light':('#c8b8ff',.4,0)
 })
 class MonsterPack(Pack):
  def attribute(self,a,kind,component=5126):
   self.bin.extend(b'\0'*(-len(self.bin)%4));o=len(self.bin);self.bin.extend(a.tobytes());i=len(self.views)
   self.views.append({'buffer':0,'byteOffset':o,'byteLength':a.nbytes,'target':34963 if kind=='SCALAR' else 34962})
   j=len(self.acc);self.acc.append({'bufferView':i,'componentType':component,'count':len(a),'type':kind,'min':np.atleast_1d(a.min(axis=0)).tolist(),'max':np.atleast_1d(a.max(axis=0)).tolist()});return j
  def mesh(self,shape,mat):
   if shape not in SHAPES:return super().mesh(shape,mat)
   key=(shape,mat)
   if key not in self.mesh_cache:
    if shape not in self.geo:
     pos,norm,uv,idx=SHAPES[shape];self.geo[shape]=({'POSITION':self.attribute(pos,'VEC3'),'NORMAL':self.attribute(norm,'VEC3')},self.attribute(idx,'SCALAR',5123))
    attrs,ind=self.geo[shape];self.mesh_cache[key]=len(self.meshes);self.meshes.append({'name':shape+'-'+mat,'primitives':[{'attributes':attrs,'indices':ind,'material':self.material(mat)}]})
   return self.mesh_cache[key]
  def material(self,key):
   i=super().material(key)
   if key in ('soul-light','stone-rune','ember-eye','crystal-light'):
    self.materials[i]['emissiveFactor']=[v*.8 for v in self.materials[i]['pbrMetallicRoughness']['baseColorFactor'][:3]]
   return i
 p=MonsterPack('monsters');b=p.part
 def part(parent,mat,xyz,scale,shape='soft',**kw):return b(parent,mat,*xyz,*scale,shape,**kw)
 def eyes(head,mat,spacing,y,z,w=.08,h=.04):
  for side in [-1,1]:part(head,mat,(side*spacing,y,z),(w,h,.035),'soft')
 # Jointed humanoid frame. Separate weapon/hand and boot parts can be animated.
 def limbs(root,spine,arms,legs,trim,scale=1,armWidth=.2,legWidth=.22,clawed=False):
  for side,name in [(-1,'left'),(1,'right')]:
   a=p.node(name+'Arm',spine,(side*.32*scale,.56*scale,0));part(a,arms,(0,-.16*scale,0),(armWidth*scale,.37*scale,armWidth*scale),'plate')
   e=p.node(name+'Elbow',a,(0,-.32*scale,0));part(e,arms,(0,-.15*scale,0),(armWidth*.88*scale,.34*scale,armWidth*.92*scale),'plate')
   part(e,trim,(0,-.355*scale,.025),(armWidth*.85*scale,.19*scale,armWidth*.85*scale),'soft')
   if clawed:
    for i in range(3):part(e,'fang',((i-1)*.055*scale,-.46*scale,.04),(.035*scale,.16*scale,.05*scale),'talon')
   l=p.node(name+'Leg',root,(side*.145*scale,1.0*scale,0));part(l,legs,(0,-.23*scale,0),(legWidth*scale,.48*scale,legWidth*scale),'plate')
   k=p.node(name+'Knee',l,(0,-.46*scale,0));part(k,legs,(0,-.207*scale,0),(legWidth*.8*scale,.45*scale,legWidth*.85*scale),'plate')
   f=p.node(name+'Ankle',k,(0,-.43*scale,0));part(f,trim,(0,-.035*scale,.062*scale),(legWidth*scale,.15*scale,.32*scale),'plate')
 # Hollow Shade: ragged teal robes and bone mask with spectral eyes.
 r=p.asset('hollow-shade','Hollow Shade','Hooded specter in torn teal robes; original Dungeon Depths enemy')
 sp=p.node('spine',r,(0,1.02,0));part(sp,'shadecloth',(0,.32,0),(.60,.72,.36),'cloak')
 part(sp,'shade-dark',(0,.02,0),(.61,.24,.36),'cloak')
 for i in range(7):part(sp,'shadecloth',((i-3)*.075,-.16+(.045*(i%2)),.04 if i%2 else -.07),(.13,.36+.08*(i%3),.15),'talon',rz=(i-3)*.11)
 for side in [-1,1]:
  part(sp,'shade-hem',(side*.14,.48,.16),(.07,.34,.035),'plate',rz=side*.3)
 part(sp,'shade-dark',(0,.32,.18),(.43,.08,.035),'plate')
 h=p.node('head',sp,(0,.75,0));part(h,'shade-dark',(0,.20,-.026),(.48,.55,.42),'hood')
 part(h,'void-face',(0,.18,.175),(.32,.38,.045),'soft')
 part(h,'mask',(0,.15,.19),(.255,.30,.08),'plate')
 for side in [-1,1]:part(h,'void-face',(side*.074,.20,.233),(.105,.075,.03),'soft')
 eyes(h,'soul-light',.074,.20,.249,.065,.028)
 part(h,'void-face',(0,.08,.236),(.045,.048,.03),'plate')
 limbs(r,sp,'shadecloth','shade-dark','mask',.96,.18,.18,True)
 # Stone Sentinel: blocky armor with rock fragments and golden runes.
 r=p.asset('stone-sentinel','Stone Sentinel','Armored animated masonry guardian with amber rune core')
 sp=p.node('spine',r,(0,1.02,0));part(sp,'stone-crack',(0,.32,0),(.62,.69,.41),'plate')
 part(sp,'stone-body',(0,.41,.025),(.67,.57,.44),'plate')
 for side in [-1,1]:
  part(sp,'stone-edge',(side*.30,.59,.01),(.32,.25,.42),'rock',rz=side*.12)
  part(sp,'stone-edge',(side*.17,.37,.216),(.28,.19,.07),'plate',rz=side*.15)
  part(sp,'stone-crack',(side*.21,.17,.215),(.22,.055,.04),'box',rz=side*.36)
 part(sp,'stone-crack',(0,.31,.24),(.23,.25,.035),'plate');part(sp,'stone-rune',(0,.31,.265),(.13,.13,.03),'box',rz=PI/4)
 h=p.node('head',sp,(0,.67,0));part(h,'stone-body',(0,.18,0),(.43,.39,.37),'plate')
 part(h,'stone-edge',(0,.28,.105),(.42,.11,.18),'plate')
 part(h,'stone-crack',(0,.18,.182),(.31,.087,.04),'box');eyes(h,'stone-rune',.085,.18,.213)
 part(h,'stone-crack',(0,.09,.19),(.21,.018,.025),'box')
 limbs(r,sp,'stone-body','stone-body','stone-edge',1.0,.26,.26)
 # Hollow Warden: tall horned boss, ornate chest, blade and tattered cape.
 r=p.asset('hollow-warden','Hollow Warden','Horned bronze-armored chapter boss with ember eyes and broad sword')
 sp=p.node('spine',r,(0,1.18,0));part(sp,'warden-dark',(0,.40,0),(.72,.83,.45),'plate')
 part(sp,'warden-plate',(0,.48,.035),(.78,.67,.46),'plate')
 for side in [-1,1]:
  part(sp,'warden-edge',(side*.42,.72,0),(.37,.28,.44),'plate',rz=side*.20)
  part(sp,'warden-plate',(side*.20,.38,.255),(.33,.32,.08),'plate',rz=side*.22)
  part(sp,'warden-robes',(side*.20,.08,-.22),(.36,.70,.13),'cloak',rz=side*.10)
 part(sp,'warden-edge',(0,.46,.278),(.15,.31,.036),'plate')
 part(sp,'stone-rune',(0,.49,.302),(.115,.115,.026),'box',rz=PI/4)
 h=p.node('head',sp,(0,.82,0));part(h,'warden-dark',(0,.17,0),(.48,.51,.46),'plate')
 part(h,'warden-plate',(0,.25,.055),(.50,.38,.43),'plate')
 for side in [-1,1]:
  part(h,'warden-edge',(side*.17,.13,.21),(.12,.25,.10),'plate',rz=-side*.15)
  part(h,'warden-plate',(side*.28,.34,-.005),(.16,.40,.16),'talon',rz=side*2.48)
  part(h,'warden-edge',(side*.36,.49,-.025),(.095,.24,.10),'talon',rz=side*2.85)
 part(h,'warden-dark',(0,.22,.235),(.36,.095,.04),'plate');eyes(h,'ember-eye',.088,.23,.261,.095,.034)
 part(h,'warden-edge',(0,.31,.244),(.066,.20,.065),'plate')
 limbs(r,sp,'warden-plate','warden-dark','warden-edge',1.15,.26,.27)
 # Attach sword to the right forearm pivot. Blade sits inside silhouette.
 right=next(i for i in p.nodes[sp]['children'] if p.nodes[i]['name']=='rightArm')
 elbow=next(i for i in p.nodes[right]['children'] if p.nodes[i]['name']=='rightElbow')
 blade=p.node('weapon',elbow,(.03,-.42,.11),angles=(0,0,-.19))
 part(blade,'warden-dark',(0,-.03,0),(.10,.24,.10),'cyl');part(blade,'warden-edge',(0,-.19,0),(.30,.065,.08),'box')
 part(blade,'steel',(0,-.65,0),(.18,.88,.065),'plate');part(blade,'warden-edge',(0,-.62,.04),(.027,.74,.022),'box')
 # Ashbone Guard: skeleton with rib cage, battered helmet, sword arm.
 r=p.asset('ashbone-guard','Ashbone Guard','Undead skeletal guard with battered helmet and ribcage')
 sp=p.node('spine',r,(0,1.05,0));part(sp,'bone',(0,.34,-.10),(.11,.65,.13),'cyl')
 for y in [.14,.26,.38,.50]:
  for side in [-1,1]:part(sp,'bone',(side*.13,y,.035),(.24,.06,.18),'soft',rz=side*.16)
 part(sp,'rustmail',(0,.58,0),(.51,.14,.30),'plate')
 h=p.node('head',sp,(0,.70,0));part(h,'bone',(0,.19,0),(.37,.42,.33),'soft')
 for side in [-1,1]:part(h,'void-face',(side*.078,.2,.155),(.12,.101,.043),'soft')
 eyes(h,'ember-eye',.078,.20,.18,.045,.024)
 part(h,'bone-dark',(0,.052,.11),(.23,.09,.14),'plate')
 for i in range(5):part(h,'bone',((i-2)*.032,.07,.18),(.025,.046,.035),'box')
 part(h,'rustmail',(0,.34,-.025),(.42,.22,.38),'plate')
 limbs(r,sp,'bone','bone','bone-dark',1,.123,.13)
 for side,name in [(-1,'left'),(1,'right')]:
  a=next(i for i in p.nodes[sp]['children'] if p.nodes[i]['name']==name+'Arm');part(a,'rustmail',(0,0,0),(.21,.15,.21),'plate')
 # Mirefang Crawler: six-legged cave beast with mandibles and tapered carapace.
 r=p.asset('mirefang-crawler','Mirefang Crawler','Six-legged cave creature with mossy carapace and ivory mandibles')
 sp=p.node('spine',r,(0,.56,0));part(sp,'hide-dark',(0,.04,-.29),(.76,.50,.92),'soft')
 for j in range(4):part(sp,'hide',(0,.12,-.60+j*.24),(.78-j*.075,.46,.28),'plate')
 h=p.node('head',sp,(0,.02,.40));part(h,'hide',(0,.04,0),(.48,.37,.42),'plate')
 for side in [-1,1]:
  part(h,'hide-light',(side*.15,.15,.15),(.16,.14,.12),'rock')
  part(h,'soul-light',(side*.125,.08,.206),(.09,.065,.05),'soft')
  part(h,'fang',(side*.17,-.025,.26),(.10,.27,.13),'talon',rx=-PI/2,rz=-side*.3)
 for side,name in [(-1,'left'),(1,'right')]:
  for j in range(3):
   leg=p.node(name+'CrawlerLeg'+str(j),sp,(side*.30,0,-.39+j*.32))
   part(leg,'hide-dark',(side*.22,.04,0),(.51,.12,.13),'plate',rz=side*.22)
   knee=p.node(name+'CrawlerKnee'+str(j),leg,(side*.43,.08,0))
   part(knee,'hide',(side*.12,-.27,.03),(.13,.58,.14),'talon',rz=side*.43)
 # Rift Golem: floating crystals in a massive stone construct.
 r=p.asset('rift-golem','Rift Golem','Ancient heavy quartz-stone construct with violet crystal core')
 sp=p.node('spine',r,(0,1.10,0));part(sp,'golem',(0,.35,0),(.95,.83,.59),'rock')
 for side in [-1,1]:
  part(sp,'golem-edge',(side*.46,.58,0),(.44,.40,.48),'rock')
  for j in range(2):part(sp,'crystal',(side*(.46+.08*j),.80+.11*j,-.06),(.15,.50,.17),'cone',rz=side*.6)
 part(sp,'crystal',(0,.39,.27),(.28,.42,.19),'hex');part(sp,'crystal-light',(0,.39,.38),(.14,.23,.08),'hex')
 h=p.node('head',sp,(0,.80,0));part(h,'golem',(0,.18,0),(.47,.41,.42),'rock');eyes(h,'crystal-light',.10,.19,.19,.07,.05)
 limbs(r,sp,'golem','golem','golem-edge',1.07,.32,.31)
 return p
