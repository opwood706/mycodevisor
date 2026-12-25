import sys,time
fl=sys.argv.pop(1);SZ=int(sys.argv.pop(1));SP=int(sys.argv.pop(1))
if fl[0]=='r':
    import os;os.environ['RM']=fl[1];from rooms import *
elif fl=='1':from f1 import *
else:from f2 import *
import numpy as np
D=os.path.dirname(os.path.abspath(__file__))+'/out/';os.makedirs(D,exist_ok=True)
json.dump(COL,open(D+f'col{fl}.json','w'))
def kind(o):
    a=o.data.materials[0]['alpha'];g=o.data.materials[0]['glow'];return 'clear' if a!=1 else 'glow' if g>=.3 else 'solid'
G={'solid':[],'glow':[],'clear':[]}
for o in OBJS:G[kind(o)].append(o)
R={}
for k,os_ in G.items():
    if not os_:continue
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_:o.select_set(True)
    bpy.context.view_layer.objects.active=os_[0];bpy.ops.object.join();R[k]=bpy.context.view_layer.objects.active;R[k].name=k
o=R['solid'];me=o.data
bm=bmesh.new();bm.from_mesh(me);dead=[f for f in bm.faces if f.normal.z<-.9 and f.calc_center_median().z<.04]
bmesh.ops.delete(bm,geom=dead,context='FACES');bm.to_mesh(me);bm.free();print('uv-dead',len(dead))
lm=me.uv_layers.new(name='LM');me.uv_layers.active=lm;lm.active_render=False
t=time.time();bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.0008,area_weight=0,correct_aspect=False,scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT');print('uv',time.time()-t,flush=True)
img=bpy.data.images.new('LM',SZ,SZ,float_buffer=True)
for m in me.materials:
    n=m.node_tree.nodes;q=n.new('ShaderNodeTexImage');q.image=img;n.active=q;q.select=True
s=cyc(SP);s.cycles.use_adaptive_sampling=False;s.render.bake.margin=6;s.render.bake.use_clear=True
t=time.time();bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=6);print('bake',time.time()-t,flush=True)
a=np.empty(SZ*SZ*4,np.float32);img.pixels.foreach_get(a);np.save(D+f'lm{fl}.npy',a.reshape(SZ,SZ,4)[::-1,:,:3].astype(np.float16))
# 내보내기용 재질: 색·무늬만 남긴다
for m in list(bpy.data.materials):
    nt=m.node_tree;b=nt.nodes.get('Principled BSDF')
    if not b:continue
    b.inputs['Emission Strength'].default_value=0;b.inputs['Metallic'].default_value=0
    for l in list(b.inputs['Emission Color'].links):nt.links.remove(l)
    for l in list(b.inputs['Alpha'].links):nt.links.remove(l)
    b.inputs['Alpha'].default_value=1
    for q in list(nt.nodes):
        if q.type=='TEX_IMAGE' and q.image==img:nt.nodes.remove(q)
for l in [x for x in bpy.data.objects if x.type!='MESH']:bpy.data.objects.remove(l)
bpy.ops.export_scene.gltf(filepath=D+f'f{fl}.glb',export_format='GLB',export_normals=False,export_extras=True,export_materials='EXPORT',export_animations=False,export_image_format='AUTO')
print('glb',os.path.getsize(D+f'f{fl}.glb')/1e6)
