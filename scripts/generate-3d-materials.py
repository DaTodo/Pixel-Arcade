"""Generate original, deterministic PBR texture assets (no source images).
Run from repo root: python scripts/generate-3d-materials.py
Requires numpy and Pillow with WebP encoding support.
"""
from pathlib import Path
import numpy as np
from PIL import Image

N=512
OUT=Path(__file__).resolve().parents[1]/'dist/assets/3d/materials'
Y,X=np.mgrid[0:N,0:N].astype(np.float32)

def noise(rng,cx,cy=None):
    """Periodic interpolated value noise, so neighboring tiles join cleanly."""
    cy=cy or cx
    t=rng.random((cy,cx))
    fx=X*cx/N; fy=Y*cy/N
    ix=fx.astype(int); iy=fy.astype(int)
    dx=fx-ix; dy=fy-iy
    dx=dx*dx*(3-2*dx); dy=dy*dy*(3-2*dy)
    return ((1-dx)*((1-dy)*t[iy%cy,ix%cx]+dy*t[(iy+1)%cy,ix%cx])+
            dx*((1-dy)*t[iy%cy,(ix+1)%cx]+dy*t[(iy+1)%cy,(ix+1)%cx]))-.5

def normal_map(height,strength):
    # Image-space +Y points down; green encodes upward tangent-space normal.
    dx=(np.roll(height,-1,1)-np.roll(height,1,1))*.5*strength
    dy=(np.roll(height,-1,0)-np.roll(height,1,0))*.5*strength
    normal=np.stack((-dx,dy,np.ones_like(dx)),axis=-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    return (normal*.5+.5)*255

def maps(name,base,height,rough,strength):
    folder=OUT/name;folder.mkdir(parents=True,exist_ok=True)
    for map_name,array in [('color',base),('normal',normal_map(height,strength)),('roughness',rough)]:
        arr=np.clip(array,0,255).astype('uint8')
        if arr.ndim==2:arr=np.repeat(arr[:,:,None],3,axis=2)
        Image.fromarray(arr,'RGB').save(folder/(map_name+'.webp'),'WEBP',quality=88 if map_name=='color' else 92,method=6)

def shade(color,delta):
    return np.array(color,dtype=float)+delta[:,:,None]

def main():
    rng=np.random.default_rng(30201)
    # School plaster with worn teal wainscoting, thin stripe and dark skirting.
    n=noise(rng,8)*20+noise(rng,36)*10+noise(rng,90)*6
    fine=noise(rng,140)*.12+noise(rng,36)*.24
    stains=np.maximum(0,noise(rng,9)+noise(rng,16)*.35-.16)
    wall=shade([169,170,153],n-stains*73)
    lower=Y>=310;wall[lower]=shade([94,123,113],n-stains*56)[lower]
    wall[(Y>=304)&(Y<311)]=shade([50,69,66],n*.45)[(Y>=304)&(Y<311)]
    wall[Y>=490]=shade([52,63,59],n)[Y>=490]
    peel=(noise(rng,44)+noise(rng,95)*.35>.42)&lower
    wall[peel]=shade([138,137,118],n)[peel]
    h=fine+peel.astype(float)*.20
    rough=(203+noise(rng,32)*32-stains*26)*np.ones((N,N));rough[lower]-=28
    maps('school-painted-wall',wall,h,rough,2.7)
    # Vinyl/terrazzo floor, four square tiles per wall module; inset grout.
    rng=np.random.default_rng(7121)
    tilex=(X//128).astype(int);tiley=(Y//128).astype(int)
    variation=rng.uniform(-12,12,(4,4))[tiley,tilex]
    mottled=noise(rng,84)*14+noise(rng,18)*13+noise(rng,8)*9
    fleck=(rng.random((N,N))>.965)*rng.uniform(-32,24,(N,N))
    grout=np.minimum(np.minimum(X%128,128-X%128),np.minimum(Y%128,128-Y%128))
    seam=np.clip((2.5-grout)/2.5,0,1)
    floor=shade([111,115,110],variation+mottled+fleck)
    floor=floor*(1-seam[:,:,None])+np.array([48,54,51])*seam[:,:,None]
    h=(1-seam)*.65+noise(rng,90)*.10
    maps('school-terrazzo',floor,h,110+noise(rng,20)*48+seam*110,3.0)
    # Acoustic ceiling panels: stippled paper, recessed grid.
    rng=np.random.default_rng(8113)
    grout=np.minimum(np.minimum(X%256,256-X%256),np.minimum(Y%256,256-Y%256))
    seam=np.clip((3.5-grout)/3.5,0,1)
    pits=np.maximum(0,noise(rng,150)-.20)
    ceil=shade([143,148,140],noise(rng,12)*22-pits*85)
    ceil=ceil*(1-seam[:,:,None])+np.array([53,62,60])*seam[:,:,None]
    maps('school-acoustic-ceiling',ceil,(1-seam)*.44-pits*.5,205+noise(rng,30)*20,2.2)
    # Varnished school furniture, long grain with dark narrow streaks.
    rng=np.random.default_rng(4934)
    warp=noise(rng,6,3)*2.6+noise(rng,12,5)*.8
    rings=np.sin(2*np.pi*(X/N*22+warp))
    grain=noise(rng,128,7)*15+noise(rng,50,5)*22+rings*5
    varnish=noise(rng,12,8)
    wood=shade([114,78,53],grain+varnish*17)
    maps('school-varnished-wood',wood,noise(rng,100,7)*.26+rings*.045,117+varnish*65,2.4)
    # Painted steel. Uneven paint and light scuffs; no bare shiny chrome.
    rng=np.random.default_rng(8374)
    blotch=noise(rng,13)*20+noise(rng,40)*9
    scuff=np.maximum(0,noise(rng,160,22)-.36)
    metal=shade([75,106,100],blotch+scuff*90)
    maps('school-painted-steel',metal,noise(rng,65)*.12-scuff*.25,147+noise(rng,35)*39-scuff*80,2.5)
    print('Generated',len(list(OUT.rglob('*.webp'))),'original PBR texture maps.')
if __name__=='__main__':main()
