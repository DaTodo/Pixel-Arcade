"""Bake 4 viewing directions and idle/windup frames into a transparent model atlas.
Run: blender -b -t 2 --python scripts/render-monster-sprites.py
Source pack: dist/assets/3d/models/monsters.glb
"""
import bpy, math, json, struct
from mathutils import Vector, Quaternion
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
PACK=ROOT/'dist/assets/3d/models/monsters.glb'
OUT=ROOT/'dist/assets/3d/models/monster-sprites.png'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(PACK))
# Set Workbench diffuse colors explicitly from the original linear glTF palette.
buf=PACK.read_bytes();doc=json.loads(buf[20:20+struct.unpack_from('<I',buf,12)[0]])
for m in doc['materials']:
 mat=bpy.data.materials.get(m['name'])
 if mat:mat.diffuse_color=m['pbrMetallicRoughness']['baseColorFactor']
names=['hollow-shade','stone-sentinel','hollow-warden']
originals={n:bpy.data.objects[n] for n in names}
def duplicate(root):
 def copy(obj,parent=None):
  dup=obj.copy();bpy.context.collection.objects.link(dup);dup.parent=parent;dup.matrix_parent_inverse=obj.matrix_parent_inverse.copy()
  for child in obj.children:copy(child,dup)
  return dup
 return copy(root)
def local(obj,name):
 return next((o for o in obj.children_recursive if o.name==name or o.name.split('.')[0]==name),None)
def pose(root,attack):
 if not attack:return
 # GLB pivot groups have converted local axes: local X rotation drives a swing.
 for name,val in [('rightArm',-.85),('rightElbow',-.46),('leftArm',-.33),('leftElbow',-.30),('spine',.17),('head',-.10)]:
  obj=local(root,name)
  if obj:obj.rotation_mode='QUATERNION';obj.rotation_quaternion=obj.rotation_quaternion @ Quaternion((1,0,0),val)
COLS=4;ROWS=6;CELL=192;UNIT=3.15
for row in range(ROWS):
 original=originals[names[row//2]]
 for col in range(COLS):
  obj=duplicate(original);pose(obj,row%2)
  # Rotate in world around vertical; front in Blender is -Y.
  obj.rotation_mode='QUATERNION';obj.rotation_quaternion=Quaternion((0,0,1),col*math.pi/2) @ obj.rotation_quaternion
  bpy.context.view_layer.update()
  pts=[child.matrix_world@Vector(co) for child in obj.children_recursive if child.type=='MESH' for co in child.bound_box]
  low=Vector(tuple(min(p[j] for p in pts) for j in range(3)));high=Vector(tuple(max(p[j] for p in pts) for j in range(3)))
  # Fit each creature to a consistent gameplay silhouette without clipping.
  # Keep similar scale for all directions/poses of each enemy.
  scale=[1.12,1.16,.97][row//2]
  obj.scale*=scale
  centerX=(low.x+high.x)/2;bottom=low.z
  obj.location.x+= (col-(COLS-1)/2)*UNIT-centerX*scale
  obj.location.z+= ((ROWS-1)/2-row)*UNIT-UNIT*.48-bottom*scale
  bpy.context.view_layer.update()
# Hide original source objects and unused models.
for root in list(bpy.context.scene.objects):
 if root.parent is None and root.name in {o['id'] for o in [{'id':doc['nodes'][i]['name']} for i in doc['scenes'][0]['nodes']]}:
  root.hide_render=True
  for child in root.children_recursive:child.hide_render=True
scene=bpy.context.scene;scene.render.engine='BLENDER_WORKBENCH'
s=scene.display.shading;s.light='STUDIO';s.color_type='MATERIAL';s.show_shadows=False;s.show_cavity=True;s.cavity_type='BOTH';s.show_specular_highlight=False;s.background_type='WORLD'
scene.world.color=(.1,.1,.1)
# Transparent background keeps existing raycaster fog and occlusion correct.
scene.render.film_transparent=True
bpy.ops.object.camera_add(location=(0,-35,0));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=ROWS*UNIT;scene.camera=cam
scene.render.resolution_x=COLS*CELL;scene.render.resolution_y=ROWS*CELL;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.filepath=str(OUT)
bpy.ops.render.render(write_still=True)
print('Wrote',OUT)
