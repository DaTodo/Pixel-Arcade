"""Compress Blender's transparent monster sprite atlas for browser delivery."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]/'dist/assets/3d/models'
source=root/'monster-sprites.png'
im=Image.open(source).convert('RGBA')
assert im.size==(768,1152) and im.getchannel('A').getextrema()==(0,255)
for y in range(6):
 for x in range(4):
  bounds=im.crop((x*192,y*192,(x+1)*192,(y+1)*192)).getchannel('A').getbbox()
  assert bounds and bounds[0]>0 and bounds[2]<192 and bounds[1]>0 and bounds[3]<192, (x,y,bounds)
im.save(root/'monster-sprites.webp',quality=86,method=6)
source.unlink()
