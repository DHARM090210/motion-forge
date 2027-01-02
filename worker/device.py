"""Optional Blender turntable for an authorized phone screenshot. Runs on the user's PC."""
import bpy,sys,math
from pathlib import Path
source,out=sys.argv[sys.argv.index('--')+1:][:2]
source=Path(source).resolve()
out=Path(out).resolve()
if not source.is_file() or source.suffix.lower() not in ['.jpeg','.jpg','.png']:raise ValueError('Select a phone screenshot')
out.mkdir(exist_ok=False,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=4
scene.cycles.use_denoising=False
scene.render.resolution_x=1080
scene.render.resolution_y=1920
scene.render.resolution_percentage=100
scene.render.fps=30
scene.frame_end=120
scene.render.filepath=str(out/'phone-')
scene.render.image_settings.file_format='PNG'
scene.world=bpy.data.worlds.new('Daylight')
scene.world.color=(0.85,0.91,1)
scene.view_settings.view_transform='Standard'
def paint(name,color,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*color,1)
 p.inputs['Metallic'].default_value=metal
 p.inputs['Roughness'].default_value=.24
 return m
def body(name,size,z,mat,rounding):
 bpy.ops.mesh.primitive_cube_add(location=(0,0,z))
 o=bpy.context.object;o.name=name;o.dimensions=size
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(mat)
 b=o.modifiers.new('Polished edges','BEVEL');b.width=rounding;b.segments=8
 return o
bpy.ops.object.empty_add();pivot=bpy.context.object
body('Aluminium',(2.08,4.36,.25),0,paint('Titanium',(.20,.24,.32),.87),.115).parent=pivot
body('Bezel',(2.024,4.326,.10),.115,paint('Glass',(.008,.012,.025),.45),.05).parent=pivot
img=bpy.data.images.load(str(source))
ratio=img.size[0]/img.size[1]
if not .41<=ratio<=.54:raise ValueError('Use a viewport screenshot, not an entire web page.')
bpy.ops.mesh.primitive_plane_add(location=(0,0,.168))
screen=bpy.context.object;screen.parent=pivot
w=min(1.94,4.22*ratio)
screen.scale=(w/2,w/ratio/2,1)
m=bpy.data.materials.new('Live screen');m.use_nodes=True
nodes=m.node_tree.nodes;links=m.node_tree.links
tex=nodes.new('ShaderNodeTexImage');tex.image=img
em=nodes.new('ShaderNodeEmission');links.new(tex.outputs[0],em.inputs[0]);links.new(em.outputs[0],nodes.get('Material Output').inputs[0])
screen.data.materials.append(m)
body('Backdrop',(30,30,.1),-2,paint('Porcelain',(.87,.91,.99)),.01)
bpy.ops.object.light_add(type='AREA',location=(-3,4,5));bpy.context.object.data.energy=180;bpy.context.object.data.size=5
bpy.ops.object.camera_add(location=(0,0,9));scene.camera=bpy.context.object;scene.camera.data.lens=52
for f,x,y,z in [(1,-.10,-.55,-.11),(50,.08,.14,.03),(90,-.05,.35,.06),(120,0,0,0)]:
 pivot.rotation_euler=(x,y,z);pivot.keyframe_insert('rotation_euler',frame=f)
if '--still' in sys.argv:
 scene.render.resolution_percentage=40;scene.frame_set(1);scene.render.filepath=str(out/'check.png');bpy.ops.render.render(write_still=True)
else:bpy.ops.render.render(animation=True)
