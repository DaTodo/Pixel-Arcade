"""Original seamless dungeon PBR textures. Uses the shared procedural helpers."""
from pathlib import Path
import importlib.util
import numpy as np
spec=importlib.util.spec_from_file_location("pbr",Path(__file__).with_name("generate-3d-materials.py"))
pbr=importlib.util.module_from_spec(spec);spec.loader.exec_module(pbr)
N,X,Y=pbr.N,pbr.X,pbr.Y
noise,shade,maps=pbr.noise,pbr.shade,pbr.maps
def masonry(name,seed,floor=False):
    rng=np.random.default_rng(seed)
    # Staggered ashlar for walls; large square flagstones for floors.
    w,h=(256,256) if floor else (256,128)
    row=(Y//h).astype(int);xx=(X+(row%2)*w/2 if not floor else X)%N
    col=(xx//w).astype(int)
    chip=noise(rng,24)*5+noise(rng,64)*2
    edge=np.minimum(np.minimum(xx%w,w-xx%w),np.minimum(Y%h,h-Y%h))+chip
    seam=np.clip((8-edge)/6,0,1)
    mottled=noise(rng,6)*24+noise(rng,18)*21+noise(rng,48)*14+noise(rng,130)*8
    patch=rng.uniform(-13,12,(N//h,N//w))[row,col]
    stone=shade([108,104,94] if floor else [121,116,106],mottled+patch)
    stone=stone*(1-seam[:,:,None])+np.array([51,46,40])*seam[:,:,None]
    pitting=np.maximum(0,noise(rng,118)-.14)
    height=(1-seam)*1.8+noise(rng,38)*.23-pitting*.4
    maps(name,stone,height,185+noise(rng,32)*35+seam*52,3.8)
masonry('dungeon-cut-stone',821)
masonry('dungeon-flagstone',822,True)
rng=np.random.default_rng(823)
grain=noise(rng,120,7)*20+noise(rng,40,5)*28+np.sin(2*np.pi*(X/N*24+noise(rng,6,5)*3.1))*6
edge=np.minimum(X%128,128-X%128)
seam=np.clip((3-edge)/3,0,1)
color=shade([105,72,43],grain+noise(rng,9)*18)
color=color*(1-seam[:,:,None])+np.array([38,29,23])*seam[:,:,None]
maps('dungeon-aged-wood',color,(1-seam)*.6+noise(rng,80,7)*.22,173+noise(rng,20)*36,3.5)
print('Created three original dungeon materials (nine texture maps).')
