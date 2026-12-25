import bpy,bmesh,math,random,json,os
from mathutils import Matrix,Vector
random.seed(7)
TEX=os.path.dirname(os.path.abspath(__file__))+'/tex/'
bpy.ops.wm.read_factory_settings(use_empty=True)
OBJS=[];COL=[];MATS={}
M=[Matrix.Identity(4)]
class T:
    # 바닥 좌표 (x,y), 앞이 +y인 물건을 yaw도 돌려 놓는다. 0:+y 90:+x 180:-y 270:-x
    def __init__(s,x,y,yaw=0,z=0):s.m=Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(-yaw),4,'Z')
    def __enter__(s):M.append(M[-1]@s.m)
    def __exit__(s,*a):M.pop()
def lin(hexs):
    return tuple((v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for v in(int(hexs[i:i+2],16)/255 for i in(1,3,5)))
def mat(name,col='#ffffff',tex=None,rough=.6,glow=0,alpha=1,metal=0):
    if name in MATS:return MATS[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;b=n['Principled BSDF'];l=m.node_tree.links
    b.inputs['Base Color'].default_value=(*lin(col),1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if tex:
        t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(TEX+tex,check_existing=True);t.name='ALB';l.new(t.outputs['Color'],b.inputs['Base Color'])
        if alpha==2:l.new(t.outputs['Alpha'],b.inputs['Alpha'])
        if glow:l.new(t.outputs['Color'],b.inputs['Emission Color'])
    elif glow:b.inputs['Emission Color'].default_value=(*lin(col),1)
    b.inputs['Emission Strength'].default_value=glow
    if alpha<1:b.inputs['Alpha'].default_value=alpha
    m['col']=col;m['tex']=tex or '';m['glow']=glow;m['alpha']=alpha
    MATS[name]=m;return m
def add(bm,m,smooth=False,uvscale=None):
    # uvscale: 바닥·벽처럼 반복되는 무늬는 월드 좌표로 UV를 준다
    bm.transform(M[-1]);uv=bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')
    if uvscale:
        for f in bm.faces:
            n=f.normal
            for lp in f.loops:
                p=lp.vert.co
                lp[uv].uv=(p.x/uvscale,-p.y/uvscale) if abs(n.z)>.5 else ((p.x+p.y)/uvscale,p.z/uvscale)
    for v in bm.verts:v.co.y=-v.co.y
    for f in bm.faces:f.normal_flip();f.smooth=smooth
    me=bpy.data.meshes.new('m');bm.to_mesh(me);bm.free();me.materials.append(m)
    o=bpy.data.objects.new('o',me);bpy.context.scene.collection.objects.link(o);OBJS.append(o);return o
def box(x,y,z,w,d,h,m,r=.015,seg=2,uvscale=None):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bm.transform(Matrix.Translation((x+w/2,y+d/2,z+h/2))@Matrix.Diagonal((w,d,h,1)))
    r=min(r,w*.45,d*.45,h*.45)
    if r>.002:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=r,segments=seg,profile=.5,affect='EDGES')
    bm.normal_update();return add(bm,m,r>.03,uvscale)
def cyl(x,y,z,r,h,m,r2=None,seg=24,bev=0,smooth=True):
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=h);bm.transform(Matrix.Translation((x,y,z+h/2)))
    if bev:bmesh.ops.bevel(bm,geom=[e for e in bm.edges if len(e.link_faces)==2 and any(len(f.verts)>4 for f in e.link_faces)],offset=bev,segments=2,affect='EDGES')
    bm.normal_update();o=add(bm,m,smooth)
    for p in o.data.polygons:
        if len(p.vertices)>4:p.use_smooth=False
    return o
def ball(x,y,z,rx,ry,rz,m,sub=2):
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1);bm.transform(Matrix.Translation((x,y,z))@Matrix.Diagonal((rx,ry,rz,1)));bm.normal_update();return add(bm,m,True)
def quad(ps,m,uvs=((0,0),(1,0),(1,1),(0,1))):
    if len({round(p[2],4) for p in ps})==1:
        # 바닥에 까는 판은 항상 위를 보게 한다
        a_=sum(ps[i][0]*ps[(i+1)%4][1]-ps[(i+1)%4][0]*ps[i][1] for i in range(4))
        if a_<0:ps=ps[::-1];uvs=uvs[::-1]
    bm=bmesh.new();f=bm.faces.new([bm.verts.new(p) for p in ps]);u=bm.loops.layers.uv.new('UVMap')
    for lp,q in zip(f.loops,uvs):lp[u].uv=q
    bm.normal_update();return add(bm,m)
def disc(x,y,z,r,m,rot=0,seg=64):
    bm=bmesh.new();vs=[bm.verts.new((x+r*math.cos(a),y+r*math.sin(a),z)) for a in(2*math.pi*i/seg for i in range(seg))];f=bm.faces.new(vs);u=bm.loops.layers.uv.new('UVMap')
    for lp in f.loops:
        dx,dy=(lp.vert.co.x-x)/r,(lp.vert.co.y-y)/r;c,s=math.cos(rot),math.sin(rot);lp[u].uv=(.5+.5*(dx*c+dy*s),.5-.5*(-dx*s+dy*c))
    bm.normal_update();return add(bm,m)
def tube(pts,r,m,seg=8):
    bm=bmesh.new();rings=[]
    P=[Vector(p) for p in pts]
    for i,p in enumerate(P):
        d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized();a=d.orthogonal().normalized() if i==0 else (rings_a-d*rings_a.dot(d)).normalized();rings_a=a;b=d.cross(a)
        rings.append([bm.verts.new(p+a*r*math.cos(t)+b*r*math.sin(t)) for t in(2*math.pi*k/seg for k in range(seg))])
    for A,B in zip(rings,rings[1:]):
        for k in range(seg):bm.faces.new((A[k],A[(k+1)%seg],B[(k+1)%seg],B[k]))
    bm.faces.new(rings[0][::-1]);bm.faces.new(rings[-1]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);return add(bm,m,True)
def arc(cx,cy,z,r0,r1,h,a0,a1,m,seg=40,bev=0,tex_inner=False):
    n=max(3,int(seg*abs(a1-a0)/360)+2);bm=bmesh.new();u=bm.loops.layers.uv.new('UVMap');V=[]
    for i in range(n):
        a=math.radians(a0+(a1-a0)*i/(n-1));V.append([bm.verts.new((cx+r*math.cos(a),cy+r*math.sin(a),zz)) for r,zz in((r0,z),(r1,z),(r1,z+h),(r0,z+h))])
    for i in range(n-1):
        for k in range(4):
            f=bm.faces.new((V[i][k],V[i+1][k],V[i+1][(k+1)%4],V[i][(k+1)%4]))
            if tex_inner:
                for lp in f.loops:
                    j=i if lp.vert in V[i] else i+1;lp[u].uv=(j/(n-1),1 if lp.vert.co.z>z+h/2 else 0)
    bm.faces.new(V[0][::-1]);bm.faces.new(V[-1]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    if bev:
        es=[e for e in bm.edges if e.verts[0].co.z>z+h-.001 and e.verts[1].co.z>z+h-.001 and len(e.link_faces)==2 and abs(e.link_faces[0].normal.dot(e.link_faces[1].normal))<.5];bmesh.ops.bevel(bm,geom=es,offset=bev,segments=2,affect='EDGES')
    bm.normal_update();return add(bm,m)
def hit(x,y,w,d,walk=False):COL.append([round(v,2) for v in(x,y,w,d)])
# ---- 재질 ----
W=lambda:mat('white','#f3f5fa',rough=.4)
NEON=lambda:mat('neon','#8fe6ff',glow=3.2)
STEEL=lambda:mat('steel','#9fabc2',rough=.35)
DARK=lambda:mat('dark','#1b2233',rough=.4)
GOLD=lambda:mat('gold','#c9a262',rough=.35)
WAL=lambda:mat('walnut','#6e4630','walnut.png',rough=.45)
GLASS=lambda:mat('glass','#b7dcff',alpha=.24,rough=.1)
GLASSD=lambda:mat('glassd','#8fc4ee',alpha=.36,rough=.1)
CHROME=lambda:mat('chrome','#aeb6c6',rough=.25)
# ---- 물건 ---- (중심 기준, 앞은 +y)
def chair(x,y,yaw,col='#3764c4',name='chairb'):
    c=mat(name,col,rough=.5)
    with T(x,y,yaw):
        for i in range(5):
            a=math.radians(72*i+18);cx,cy=math.cos(a),math.sin(a);tube([(0,0,.085),(cx*.13,cy*.13,.075),(cx*.27,cy*.27,.055)],.017,CHROME(),6);ball(cx*.27,cy*.27,.03,.03,.03,.03,DARK(),1)
        cyl(0,0,.07,.035,.2,CHROME(),seg=12);cyl(0,0,.24,.022,.1,DARK(),seg=10);box(-.13,-.13,.31,.26,.26,.03,DARK())
        box(-.3,-.28,.335,.6,.6,.075,c,.035,3)
        # 등받이: 살짝 휜 판 + 가로 봉제선
        for k in range(4):
            z=.44+k*.165;b=-.29-.012*k-.01*(k==3);w=.56-.03*(k==3);box(-w/2,b,z,w,.075,.16,c,.028,3)
        box(-.05,-.345,.3,.1,.05,.4,DARK())
        for s in(-1,1):tube([(s*.31,-.24,.36),(s*.35,-.2,.42),(s*.35,-.17,.57),(s*.35,.0,.6),(s*.35,.13,.6)],.017,CHROME(),6);box(s*.35-.035,-.12,.6,.07,.27,.03,DARK(),.012)
def monitor(x,y,yaw,z=.6,scr='s-light',w=.78,h=.45,glow=1.0,shell=DARK):
    with T(x,y,yaw,z):
        cyl(0,-.03,0,.13,.015,shell(),seg=20);box(-.03,-.05,.01,.06,.03,.2,shell(),.008);box(-w/2,-.03,.13,w,.045,h,shell(),.012)
        quad([(-w/2+.025,.0165,.155),(w/2-.025,.0165,.155),(w/2-.025,.0165,.13+h-.025),(-w/2+.025,.0165,.13+h-.025)],mat(scr,'#ffffff',scr+'.png',glow=glow),((1,0),(0,0),(0,1),(1,1)))
def keyb(x,y,yaw,z=.6):
    with T(x,y,yaw,z):
        box(-.24,-.075,0,.48,.15,.018,STEEL(),.006);quad([(-.23,-.068,.0195),(.23,-.068,.0195),(.23,.068,.0195),(-.23,.068,.0195)],mat('keys','#ffffff','keys.png'))
        ball(.35,.01,.012,.035,.055,.022,mat('mouse','#dfe5ef'))
def mug(x,y,z=.6,col='#e59aa6'):
    m=mat('mug'+col,col);cyl(x,y,z,.05,.11,m,seg=18);tube([(x+.045,y,z+.085),(x+.085,y,z+.08),(x+.085,y,z+.035),(x+.045,y,z+.025)],.01,m,6);disc(x,y,z+.1105,.042,mat('coffee','#4a2f25'),seg=18)
def desk(x,y,w,d,yaw=0):
    # 중심 (x,y), 앉는 쪽이 -y
    with T(x,y,yaw):
        box(-w/2,-d/2,.55,w,d,.05,W(),.016,2)
        for s in(-1,1):box(s*(w/2-.03)-.03,-d/2+.03,0,.06,d-.06,.55,W(),.01)
        box(-w/2+.06,d/2-.1,.14,w-.12,.04,.41,W(),.006);box(-w/2+.02,d/2-.012,.515,w-.04,.016,.022,NEON(),0)
def leaves(x,y,z,n,L,wid,m,up=.9,seed=0):
    rn=random.Random(seed)
    for i in range(n):
        a=i*2.399+rn.uniform(-.2,.2);t=i/n;tilt=.25+t*up;l=L*rn.uniform(.8,1.1);bm=bmesh.new();prev=None;S=7;px,pz=0,0;ang=math.pi/2-tilt*.45
        for k in range(S+1):
            u_=k/S;ww=wid*math.sin(math.pi*min(1,.12+u_*.88))**.8*(1 if u_<.98 else .02);c,s=math.cos(a),math.sin(a)
            q=[bm.verts.new((x+c*px-s*e*ww,y+s*px+c*e*ww,z+pz+(-.18*ww if e==0 else .12*ww))) for e in(-1,0,1)]
            if prev:
                for j in(0,1):bm.faces.new((prev[j],q[j],q[j+1],prev[j+1]))
            prev=q;px+=math.cos(ang)*l/S;pz+=math.sin(ang)*l/S;ang-=tilt*.28
        bm.normal_update();g=add(bm,m[i%len(m)],True)
def plant(x,y,s=1,z=0,seed=0,n=22):
    g=[mat('leaf1','#3f8f4c',rough=.45),mat('leaf2','#57a85c',rough=.45),mat('leaf3','#2f7440',rough=.45)]
    cyl(x,y,z,.15*s,.3*s,W(),r2=.21*s,bev=.012);cyl(x,y,z+.285*s,.185*s,.02*s,mat('soil','#4b382c'),seg=20)
    for k in range(3):tube([(x,y,z+.3*s),(x+.04*s*math.cos(k*2.1),y+.04*s*math.sin(k*2.1),z+.5*s),(x+.07*s*math.cos(k*2.1),y+.07*s*math.sin(k*2.1),z+.66*s)],.014*s,g[2],6)
    leaves(x,y,z+.34*s,n//2,.52*s,.075*s,g,1.0,seed);leaves(x,y,z+.55*s,n//2,.5*s,.07*s,g,.75,seed+5);
    if z==0:hit(x-.2*s,y-.2*s,.4*s,.4*s)
def shell(floor_m,wall_m,cap_m,uv,H=2.4):
    box(0,0,-.3,16,16,.3,floor_m,0,uvscale=uv)
    box(-.3,-.3,-.3,.3,16.3,H+.3,wall_m,0);box(0,-.3,-.3,16,.3,H+.3,wall_m,0)
    box(-.32,-.32,H,.34,16.34,.05,cap_m,.012);box(-.02,-.32,H,16.04,.34,.05,cap_m,.012)
# ---- 굽기·내보내기 ----
def light(kind,loc,energy,col='#ffffff',size=1,rot=(0,0,0),spot=1.2,blend=.8):
    d=bpy.data.lights.new('l',kind);d.energy=energy;d.color=lin(col)
    if kind=='AREA':d.size=size
    elif kind=='SPOT':d.spot_size=spot;d.spot_blend=blend;d.shadow_soft_size=size
    elif kind=='SUN':d.angle=size
    else:d.shadow_soft_size=size
    o=bpy.data.objects.new('l',d);o.location=(loc[0],-loc[1],loc[2]);o.rotation_euler=rot;bpy.context.scene.collection.objects.link(o);return o
def world(col,s):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(*lin(col),1);w.node_tree.nodes['Background'].inputs[1].default_value=s
def cyc(samples):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=samples;s.cycles.use_denoising=True;s.cycles.max_bounces=5;s.cycles.transparent_max_bounces=12;s.cycles.use_adaptive_sampling=True;s.view_settings.view_transform='Standard';s.render.threads_mode='AUTO';return s
def join():
    bpy.ops.object.select_all(action='DESELECT')
    for o in OBJS:o.select_set(True)
    bpy.context.view_layer.objects.active=OBJS[0];bpy.ops.object.join();o=bpy.context.view_layer.objects.active;o.name='office'
    # 같은 재질 합치기는 join이 처리한다
    OBJS[:]=[o];return o
def preview(path,w=1344,h=756,samples=24,eye=None,tgt=(7.6,7.6,.4),fov=36):
    s=cyc(samples);cam=bpy.data.cameras.new('c');cam.angle=2*math.atan(math.tan(math.radians(fov)/2)*w/h);o=bpy.data.objects.new('c',cam);s.collection.objects.link(o);s.camera=o
    d=Vector((.62,-.95,.62)).normalized()*25 if eye is None else None
    t=Vector((tgt[0],-tgt[1],tgt[2]));o.location=t+d if eye is None else Vector((eye[0],-eye[1],eye[2]));o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler()
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.film_transparent=True;s.render.filepath=path;bpy.ops.render.render(write_still=True)
