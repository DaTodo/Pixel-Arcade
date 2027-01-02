"""Original articulated monitor designs, shared indexed meshes and embedded fabric/skin textures."""
import math, base64, io
import numpy as np
from PIL import Image
PI=math.pi

# Profile samples: y, half-width, half-depth, optional forward offset.
# Ring surfaces have smooth, averaged normals and separate UV seam vertices.
def loft(profile,n=16):
    pos=[];uv=[];faces=[]
    for j,(y,w,d,z) in enumerate(profile):
        for i in range(n+1):
            a=2*PI*i/n
            pos.append((w*math.cos(a),y,z+d*math.sin(a)))
            uv.append((i/n,j/(len(profile)-1)))
    for j in range(len(profile)-1):
        for i in range(n):
            a=j*(n+1)+i;b=a+n+1
            faces.extend([(a,b,a+1),(a+1,b,b+1)])
    # Closed caps, including narrow necks and cuff ends.
    for j,reverse in [(0,False),(len(profile)-1,True)]:
        y,_,_,z=profile[j];c=len(pos);pos.append((0,y,z));uv.append((.5,j/(len(profile)-1)))
        for i in range(n):
            a=j*(n+1)+i;faces.append((c,a,a+1) if not reverse else (c,a+1,a))
    p=np.array(pos,dtype=np.float32);f=np.array(faces,dtype=np.uint16);norm=np.zeros_like(p)
    fn=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
    for i in range(3):np.add.at(norm,f[:,i],fn)
    for j in range(len(profile)):
        a=j*(n+1);b=a+n;norm[a]=norm[b]=norm[a]+norm[b]
    norm/=np.maximum(np.linalg.norm(norm,axis=1,keepdims=True),1e-6)
    return p.astype('<f4'),norm.astype('<f4'),np.array(uv,dtype='<f4'),f.flatten().astype('<u2')
def sphere():
    return loft([(-.5,.002,.002,0),(-.46,.19,.19,0),(-.34,.37,.37,0),(-.15,.477,.477,0),(0,.5,.5,0),(.15,.477,.477,0),(.34,.37,.37,0),(.46,.19,.19,0),(.5,.002,.002,0)])
SHAPES={
 'smooth':sphere(),
 'jacket':loft([(-.5,.40,.355,-.02),(-.41,.43,.39,0),(-.13,.40,.37,0),(.09,.45,.42,0),(.36,.50,.39,-.01),(.45,.39,.34,-.02),(.5,.20,.21,-.02)]),
 'head':loft([(-.50,.17,.17,.035),(-.43,.29,.33,.04),(-.31,.39,.39,.03),(-.12,.47,.44,0),(.06,.49,.465,-.015),(.22,.46,.47,-.02),(.39,.35,.385,-.025),(.49,.12,.14,-.025),(.5,.006,.006,-.025)],24),
 'upperarm':loft([(-.5,.34,.35,0),(-.36,.40,.40,0),(-.06,.46,.45,0),(.24,.50,.48,0),(.44,.42,.42,0),(.5,.20,.20,0)]),
 'forearm':loft([(-.5,.31,.34,0),(-.36,.34,.35,0),(-.08,.40,.44,0),(.26,.47,.47,0),(.46,.46,.45,0),(.5,.31,.32,0)]),
 'thigh':loft([(-.50,.35,.36,0),(-.30,.38,.38,0),(0,.45,.45,0),(.29,.5,.49,0),(.5,.41,.43,0)]),
 'shin':loft([(-.50,.29,.31,0),(-.28,.31,.34,0),(.02,.39,.40,-.025),(.30,.45,.46,0),(.5,.37,.39,0)]),
 'boot':loft([(-.5,.48,.48,.07),(-.36,.49,.49,.07),(-.10,.48,.47,.075),(.14,.40,.42,.035),(.42,.37,.30,-.07),(.5,.34,.28,-.09)],16),
 'cap':loft([(-.5,.43,.43,0),(-.15,.50,.50,0),(.19,.485,.48,0),(.42,.38,.36,-.015),(.5,.22,.21,-.025)]),
 'nose':loft([(-.5,.31,.26,.14),(-.25,.48,.46,.18),(.07,.36,.36,.08),(.5,.16,.18,-.07)],12)
}
def texture_uri(kind):
    # Original grayscale fabric weave and soft skin variation; multiplied by PBR tint.
    rng=np.random.default_rng(419 if kind=='fabric' else 725)
    y,x=np.mgrid[:64,:64]
    if kind=='fabric':
        value=226+9*np.sin(x*PI)+8*np.cos(y*PI)+6*np.cos((x+y)*PI/2)+rng.normal(0,4,(64,64))
    else:
        value=246+3*np.sin(x*PI/16)*np.cos(y*PI/16)+rng.normal(0,2.4,(64,64))
    a=np.uint8(np.clip(value,0,255));image=Image.fromarray(np.repeat(a[:,:,None],3,axis=2))
    buf=io.BytesIO();image.save(buf,format='PNG',optimize=True)
    return 'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()

def build_monitors(Pack,palette):
    palette.update({
        'uniform':('#354657',.92,0),'uniform2':('#676b52',.92,0),'prefect-coat':('#713a44',.94,0),
        'monitor-pants':('#303841',.9,0),'work-pants':('#4e524c',.93,0),'dark-pants':('#302c34',.91,0),
        'uniform-trim':('#273442',.9,0),'work-trim':('#464d3d',.92,0),'prefect-trim':('#492c38',.91,0),
        'night-skin':('#b3a38b',.79,0),'work-skin':('#9f876d',.78,0),'prefect-skin':('#b4a58f',.78,0),
        'eye-shadow':('#675c57',.95,0),'tired-eye':('#beafa0',.75,0),'iris':('#7b8174',.66,0),'mouth':('#66534d',.9,0),
        'night-hair':('#403e39',.91,0),'work-hair':('#756c5c',.91,0),'prefect-hair':('#393235',.93,0),
        'leather':('#22252a',.72,0),'sole':('#16181c',.93,0),'stitch':('#a0a49b',.95,0),'badge-face':('#c6a25e',.48,.45),
        'id-card':('#bdc2b7',.74,0),'id-photo':('#647c76',.85,0),'shirt':('#c6c1ad',.87,0)
    })
    fabric={'uniform','uniform2','prefect-coat','monitor-pants','work-pants','dark-pants','uniform-trim','work-trim','prefect-trim','shirt'}
    skin={'night-skin','work-skin','prefect-skin'}
    class MonitorPack(Pack):
        def __init__(self):
            super().__init__('characters')
            self.extra_json={'images':[{'name':k,'uri':texture_uri(k)} for k in ['fabric','skin']],
                             'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}],
                             'textures':[{'source':i,'sampler':0} for i in range(2)]}
        def attribute(self,a,kind,component=5126):
            self.bin.extend(b'\0'*(-len(self.bin)%4));offset=len(self.bin);self.bin.extend(a.tobytes())
            i=len(self.views);self.views.append({'buffer':0,'byteOffset':offset,'byteLength':a.nbytes,'target':34963 if kind=='SCALAR' else 34962})
            idx=len(self.acc);self.acc.append({'bufferView':i,'componentType':component,'count':len(a),'type':kind,'min':np.atleast_1d(a.min(axis=0)).tolist(),'max':np.atleast_1d(a.max(axis=0)).tolist()});return idx
        def material(self,key):
            new=key not in self.mat;idx=super().material(key)
            if new and key in fabric|skin:self.materials[idx]['pbrMetallicRoughness']['baseColorTexture']={'index':0 if key in fabric else 1}
            return idx
        def mesh(self,shape,mat):
            if shape not in SHAPES:return super().mesh(shape,mat)
            key=(shape,mat)
            if key not in self.mesh_cache:
                if shape not in self.geo:
                    pos,norm,uv,ind=SHAPES[shape];self.geo[shape]=({'POSITION':self.attribute(pos,'VEC3'),'NORMAL':self.attribute(norm,'VEC3'),'TEXCOORD_0':self.attribute(uv,'VEC2')},self.attribute(ind,'SCALAR',5123))
                at,ind=self.geo[shape];self.mesh_cache[key]=len(self.meshes);self.meshes.append({'name':shape+'-'+mat,'primitives':[{'attributes':at,'indices':ind,'material':self.material(mat)}]})
            return self.mesh_cache[key]
    p=MonitorPack();b=p.part
    for id,label,desc,coat,trim,skinmat,hair,pants,variant in [
      ('hall-monitor-night','Night Monitor','Weathered night-duty uniform, peaked cap, weary eyes and brass badge','uniform','uniform-trim','night-skin','night-hair','monitor-pants',0),
      ('hall-monitor-janitor','Custodian','Heavy work jacket, knit cap, stooped shoulders and utility pockets','uniform2','work-trim','work-skin','work-hair','work-pants',1),
      ('hall-monitor-prefect','The Prefect','Tall, narrow silhouette, long maroon coat, glasses and ID card','prefect-coat','prefect-trim','prefect-skin','prefect-hair','dark-pants',2)]:
        r=p.asset(id,label,desc)
        width=[.58,.68,.51][variant];shoulder=width*.51;headW=[.35,.38,.33][variant];depth=[.34,.41,.31][variant]
        spine=p.node('spine',r,(0,1.02,0))
        b(spine,coat,0,.41,0,width,.79,depth,'jacket')
        b(spine,trim,0,.105,.012,width*.92,.065,depth*.98,'smooth')
        # Collar, placket, lapels, pockets and buttons.
        b(spine,'shirt',0,.68,depth*.42,.21,.27,.035,'smooth')
        for side in [-1,1]:
            b(spine,trim,side*.091,.655,depth*.49,.083,.25,.035,'smooth',rz=side*.40)
            b(spine,trim,side*width*.30,.35,depth*.46,.16,.105,.038,'smooth')
            b(spine,coat,side*width*.30,.403,depth*.49,.18,.043,.025,'smooth')
            b(spine,trim,side*width*.35,.74,.01,.16,.042,.17,'smooth')
        b(spine,trim,0,.34,depth*.50,.018,.46,.021,'smooth')
        for y in [.26,.39,.52]:b(spine,'leather',0,y,depth*.53,.030,.030,.022,'smooth')
        if variant==0:
            b(spine,'badge-face',-.151,.58,.177,.105,.12,.026,'smooth');b(spine,'brass',-.151,.59,.191,.05,.05,.014,'smooth')
            b(spine,trim,.16,.31,.16,.12,.22,.055,'smooth')
        elif variant==1:
            b(spine,'steel',-.16,.57,.205,.14,.075,.025,'smooth');b(spine,'leather',.23,.12,.13,.13,.23,.11,'smooth')
            b(spine,'steel',.25,.16,.184,.045,.20,.024,'smooth')
        else:
            for side in [-1,1]:
                b(spine,coat,side*.105,-.03,.0,.24,.29,depth*.91,'jacket',rz=side*.10)
                b(spine,trim,side*.047,.53,.168,.019,.39,.019,'smooth',rz=side*.16)
            b(spine,'id-card',0,.35,.188,.13,.17,.02,'box');b(spine,'id-photo',0,.38,.20,.075,.065,.009,'box')
        b(spine,skinmat,0,.87,0,.16,.23,.16,'smooth')
        head=p.node('head',spine,(0,.94,0));b(head,skinmat,0,.16,0,headW,.46,.33,'head')
        # Raised brow, recessed tired sockets, eyeballs, eyelids and a sculpted nose.
        for side in [-1,1]:
            x=side*headW*.225
            b(head,'eye-shadow',x,.203,.145,.112,.069,.038,'smooth',rz=side*.09)
            b(head,'tired-eye',x,.204,.167,.076,.035,.021,'smooth')
            b(head,'iris',x,.204,.180,.027,.029,.012,'smooth')
            b(head,'eyes',x,.204,.187,.013,.016,.008,'smooth')
            b(head,skinmat,x,.223,.177,.083,.016,.02,'smooth',rz=side*.12)
            b(head,hair,x,.253,.164,.105,.023,.028,'smooth',rz=side*(.20 if variant!=1 else .09))
            b(head,skinmat,side*headW*.49,.157,-.008,.064,.112,.074,'smooth')
            b(head,'eye-shadow',side*headW*.5,.16,.025,.026,.063,.019,'smooth')
            b(head,skinmat,side*.105,.139,.117,.094,.074,.030,'smooth')
        b(head,skinmat,0,.157,.172,.077,.125,.085,'nose')
        b(head,'mouth',0,.075,.159,.107,.019,.021,'smooth')
        b(head,skinmat,0,.061,.151,.092,.023,.025,'smooth')
        b(head,hair,0,.326,-.035,headW*1.02,.17,.33,'smooth')
        if variant==0:
            b(head,coat,0,.381,-.012,headW*1.23,.15,.40,'cap')
            b(head,trim,0,.335,.024,headW*1.18,.054,.34,'cap')
            b(head,'leather',0,.315,.157,headW*1.12,.047,.235,'smooth',rx=.14)
            b(head,'badge-face',0,.373,.177,.074,.079,.022,'smooth')
        elif variant==1:
            b(head,trim,0,.352,-.012,headW*1.13,.19,.36,'cap')
            b(head,coat,0,.31,-.004,headW*1.15,.056,.35,'cap')
            b(head,hair,0,.102,.156,.135,.029,.022,'smooth')
        else:
            for side in [-1,1]:
                x=side*.077
                for dy in [-.035,.035]:b(head,'leather',x,.204+dy,.186,.105,.014,.016,'smooth')
                for dx in [-.052,.052]:b(head,'leather',x+dx,.204,.186,.014,.074,.015,'smooth')
            b(head,'leather',0,.211,.191,.049,.012,.015,'smooth')
            b(head,hair,-.045,.335,.045,.24,.083,.28,'smooth',rz=-.20)
        # Articulation: elbows inside shoulders; knees and ankles inside hips.
        for side,name in [(-1,'left'),(1,'right')]:
            arm=p.node(name+'Arm',spine,(side*(shoulder+.035),.72,0))
            b(arm,coat,0,-.18,0,.195 if variant!=1 else .23,.38,.195,'upperarm')
            elbow=p.node(name+'Elbow',arm,(0,-.35,0))
            b(elbow,coat,0,0,0,.153 if variant!=1 else .18,.15,.16,'smooth')
            b(elbow,coat,0,-.15,0,.176 if variant!=1 else .21,.32,.18,'forearm')
            b(elbow,trim,0,-.285,0,.167,.065,.17,'smooth')
            b(elbow,skinmat,0,-.365,.009,.118,.173,.124,'smooth')
            b(elbow,skinmat,-side*.05,-.332,.047,.047,.086,.057,'smooth',rz=-side*.25)
            leg=p.node(name+'Leg',r,(side*.145,1.04,0))
            b(leg,pants,0,-.238,0,.246,.50,.24,'thigh')
            knee=p.node(name+'Knee',leg,(0,-.48,0))
            b(knee,pants,0,0,0,.179,.16,.19,'smooth')
            b(knee,pants,0,-.218,0,.205,.46,.21,'shin')
            ankle=p.node(name+'Ankle',knee,(0,-.43,0))
            b(ankle,'leather',0,-.031,.062,.225,.22,.38,'boot')
            b(ankle,'sole',0,-.105,.07,.23,.06,.38,'boot')
            for z in [.08,.135]:b(ankle,'stitch',0,.036,z,.105,.014,.019,'smooth')
    return p
