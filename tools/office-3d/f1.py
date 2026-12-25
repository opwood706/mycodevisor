from kit import *
import sys
tile=mat('tile','#e3e8f0','tile.png',rough=.25);wall=mat('wall','#dfe3ec',rough=.7);trim=mat('trim','#8794b0',rough=.45);frame=mat('frame','#8c99b3',rough=.4)
shell(tile,wall,W(),2)
for a in((0,0,16,.03),(0,0,.03,16)):box(a[0],a[1],0,a[2],a[3],.1,trim,.004)
# 받침과 네온
base=mat('base','#8ea3cf',rough=.4)
for z,h,m,o in((-.55,.25,base,.1),(-.3,.3,base,.02)):box(-.3-o*.2,16-.001,z,16.3+o,.02+o,h,m,.01);box(16-.001,-.3-o*.2,z,.02+o,16.3+o,h,m,.01)
box(0,16.03,-.2,16.05,.02,.09,NEON(),0);box(16.03,0,-.2,.02,16.05,.09,NEON(),0)
# 창: 옅은 하늘 유리
def win(pl,a,b,n):
    z0,z1=.28,2.05;sky=mat('sky','#ffffff','sky.png',glow=.75)
    q=[(.012,b,z0),(.012,a,z0),(.012,a,z1),(.012,b,z1)] if pl=='x' else [(a,.012,z0),(b,.012,z0),(b,.012,z1),(a,.012,z1)]
    quad(q,sky)
    for i in range(n+1):
        p=a+(b-a)*i/n-.045
        box(*((0,p,z0) if pl=='x' else (p,0,z0)),*((.07,.09) if pl=='x' else (.09,.07)),z1-z0,frame,.008)
    for z in(z0-.07,z1):box(*((0,a-.045,z) if pl=='x' else (a-.045,0,z)),*((.08,b-a+.09) if pl=='x' else (b-a+.09,.08)),.08,frame,.008)
win('x',8.2,15.4,5);win('y',9.0,15.7,5)
def door(pl,a):
    w,hh=1.3,1.9;
    with (T(0,a+w,90) if pl=='x' else T(a,0,0)):
        box(0,0,0,.08,.09,hh,frame,.008);box(w-.08,0,0,.08,.09,hh,frame,.008);box(0,0,hh-.08,w,.09,.08,frame,.008);box(.08,0,0,w-.16,.05,hh-.08,mat('doorw','#d3dae8',rough=.45),.006)
        box(w*.62,.045,.45,.14,.012,1.15,mat('doorg','#a5cdf2',glow=.5),0);tube([(w*.8,.05,.85),(w*.8,.1,.85),(w*.86,.1,.85)],.014,CHROME(),6)
door('x',3.3);door('y',5.3)
# 엘리베이터
def elevator(x,y,yaw,sign,steel,glassy=GLASSD):
    S=2.45;H=2.55
    with T(x+S/2,y+S/2,yaw):
        a=S/2;cab=mat('cab','#a9bfdd',rough=.35);inn=mat('cabin','#86a5cc',rough=.4)
        box(-a,-a,0,S,S,.05,steel,.01);box(-a+.1,-a+.1,.05,S-.2,S-.2,.012,mat('cabf','#c3d3ea',rough=.3),0)
        for i in range(3):
            w=(S-.24)/3;box(-a+.12+i*w+.01,-a+.05,.08,w-.02,.04,1.95,inn,.01);box(-a+.05,-a+.12+i*w+.01,.08,.04,w-.02,1.95,inn,.01);box(a-.09,-a+.12+i*w+.01,.08,.02,w-.02,1.95,glassy(),0)
        for z in(.95,1.45):box(-a+.15,-a+.095,z,S-.3,.025,.04,NEON(),0);box(-a+.095,-a+.15,z,.025,S-.3,.04,NEON(),0)
        for sx in(-1,1):
            for sy in(-1,1):box(sx*(a-.06)-.06,sy*(a-.06)-.06,0,.12,.12,H,steel,.012)
        # 앞면: 문틀과 열린 유리문
        box(-.78,a-.12,0,.14,.16,2.0,steel,.012);box(.64,a-.12,0,.14,.16,2.0,steel,.012);box(-.78,a-.12,1.9,1.56,.16,.16,steel,.012);box(-.12,a+.03,1.95,.24,.02,.06,DARK(),.004)
        box(-a+.12,a-.06,.05,a-.9,.02,1.95,glassy(),0);box(.78,a-.06,.05,a-.9,.02,1.95,glassy(),0);box(-.64,a-.09,.05,.26,.02,1.85,glassy(),0);box(.38,a-.09,.05,.26,.02,1.85,glassy(),0)
        box(.86,a-.03,.85,.12,.03,.32,W(),.008);cyl(.92,a,.98,.0,0.001,W()) if 0 else None;box(.89,a+.001,1.05,.06,.006,.06,NEON(),0)
        box(-a,-a,2.05,S,S,.08,steel,.012);box(-a-.02,a,2.13,S+.04,.02,.05,NEON(),0);box(a,-a-.02,2.13,.02,S+.04,.05,NEON(),0)
        for r in((-a-.06,-a-.06,S+.12,.22),(-a-.06,a-.16,S+.12,.22),(-a-.055,-a+.16,.215,S-.32),(a-.16,-a+.16,.215,S-.32)):box(r[0],r[1],H-.32,r[2],r[3],.34,steel,.02)
        box(-a,-a,H-.2,S,S,.03,mat('roofg','#bfe0f8',rough=.2,glow=.25),0);box(.2,-.4,H-.165,.5,.3,.02,mat('lamp','#ffffff',glow=2),0)
        quad([(-.42,a+.09,2.08),(.42,a+.09,2.08),(.42,a+.09,2.46),(-.42,a+.09,2.46)],mat('sg'+sign,'#ffffff',sign+'.png',glow=1),((1,0),(0,0),(0,1),(1,1)) if 0 else ((0,0),(1,0),(1,1),(0,1)));box(-.45,a+.055,2.05,.9,.03,.44,DARK(),.01)
    hit(x,y,S,S)
if __name__=='__main__' or True:
  if 'F2' not in globals() and os.environ.get('FL')!='2':
    elevator(.05,.05,0,'2f',mat('steelb','#8e9dbb',rough=.35))
    # 안내 데스크
    cx,cy=7.5,6.9;top=mat('white','#f3f5fa');sil=mat('silver','#c4cfe3',rough=.4)
    A0,A1=-35,150
    arc(cx,cy,.05,1.15,1.72,.5,A0,A1,W(),90);arc(cx,cy,.55,1.02,1.8,.06,A0,A1,W(),90,.014);arc(cx,cy,0,1.2,1.76,.05,A0,A1,sil,90);arc(cx,cy,.04,1.75,1.775,.05,A0,A1,NEON(),90)
    arc(cx,cy,.36,1.715,1.735,.09,A0,A1,mat('band','#a9c2ea',rough=.3),90);arc(cx,cy,.5,1.715,1.732,.02,A0,A1,NEON(),90)
    for a in(20,58,96):arc(cx,cy,.05,1.72,1.7225,.48,a,a+.35,sil,400)
    chair(cx,cy-.35,0);monitor(cx-.45,cy+1.35,200,.61,'s-dash');keyb(cx+.05,cy+1.22,180,.61);box(cx+.55,cy+1.2,.61,.28,.18,.012,mat('paper','#cfe0fb'),.004)
    for ang in(-12,138):
        a=math.radians(ang)
        with T(cx+1.45*math.cos(a),cy+1.45*math.sin(a),90-ang,.61):box(-.16,-.05,0,.32,.1,.02,W(),.006);quad([(-.26,0,.04),(.26,0,.04),(.26,0,.44),(-.26,0,.44)],mat('holo','#ffffff','holo.png',glow=.85));quad([(.26,-.01,.04),(-.26,-.01,.04),(-.26,-.01,.44),(.26,-.01,.44)],mat('holo'))
    plant(cx+1.62,cy-.55,.42,.61,3,12)
    for a in range(A0,A1,20):hit(cx+1.4*math.cos(math.radians(a))-.25,cy+1.4*math.sin(math.radians(a))-.25,.5,.5)
    # 구역 바닥: 옅은 색 판 + 테두리 + 바닥 글씨
    def zone(x,y,w,d,col,tint,label,lx,ly):
        box(x,y,.0,w,d,.006,mat('zt'+label,tint,rough=.35),0)
        for q in((x,y,w,.045),(x,y+d-.045,w,.045),(x,y,.045,d),(x+w-.045,y,.045,d)):box(q[0],q[1],.0,q[2],q[3],.01,mat('zl'+label,col,glow=.35),0)
        quad([(lx,ly+.42,.013),(lx+1.96,ly+.42,.013),(lx+1.96,ly,.013),(lx,ly,.013)],mat(label,col,label+'.png',alpha=2))
    zone(8.45,.12,7.45,3.35,'#7fb0f2','#d9e7fb','z-cctv',8.6,2.95)
    zone(1.1,9.35,2.6,5.25,'#efb566','#fbecd6','z-mail',1.4,9.45)
    zone(3.95,9.35,5.0,5.25,'#a694e6','#e7e2fa','z-ml',6.9,9.45)
    zone(11.0,4.35,3.3,5.3,'#ea94bb','#fae2ed','z-content',12.2,9.18)
    zone(9.9,13.55,5.95,2.25,'#74cdb0','#dcf3ec','z-guest',0,0) if 0 else zone(9.95,13.2,5.8,2.6,'#74cdb0','#dcf3ec','z-guest',10.1,13.25) if 0 else None
    # 창가: 서울 CCTV 4석
    for i in range(4):
        x=9.45+i*1.8;desk(x,2.35,1.72,.85);chair(x,1.2,0);monitor(x-.2,2.5,180,.6,'s-dash' if i%2 else 's-code');keyb(x-.15,2.1,180);mug(x+.6,2.2,.6,['#e59aa6','#7fb2ea','#f2cf74','#8fd0a8'][i]);hit(x-.86,1.93,1.72,.85)
    # 책상 섬 6석
    for i in range(3):
        x=2.4+i*2.2+(.35 if i else 0)
        desk(x,11.35,2.14,.88);desk(x,12.23,2.14,.88,180);chair(x,10.25,0);chair(x,13.33,180)
        monitor(x-.25,11.62,180,.6,'s-code');monitor(x+.25,11.98,0,.6,'s-light' if i!=1 else 's-code');keyb(x-.15,11.12,180);keyb(x+.2,12.48,0);mug(x+.82,11.2,.6,['#7fb2ea','#f2a86a','#e59aa6'][i]);hit(x-1.07,10.93,2.14,1.74)
    # 콘텐츠 2석
    for i,y in enumerate((5.75,8.05)):
        desk(12.95,y,1.9,.9,90);chair(11.8,y,90);monitor(13.1,y-.1,270,.6,'s-media' if i==0 else 's-dash');keyb(12.68,y-.05,270);mug(12.75,y+.7,.6,'#c9b3ea' if i else '#e59aa6');hit(12.5,y-.95,.9,1.9)
    # 고객·직원 공용 긴 책상 4석
    zone(9.95,13.25,5.8,2.5,'#74cdb0','#dcf3ec','z-guest',10.05,15.35) if 0 else None
    box(9.95,13.2,0,5.8,2.45,.006,mat('ztg','#dcf3ec',rough=.35),0)
    for q in((9.95,13.2,5.8,.045),(9.95,15.6,5.8,.045),(9.95,13.2,.045,2.45),(15.705,13.2,.045,2.45)):box(q[0],q[1],0,q[2],q[3],.01,mat('zlg','#74cdb0',glow=.35),0)
    quad([(9.98,13.68,.013),(11.94,13.68,.013),(11.94,13.26,.013),(9.98,13.26,.013)],mat('z-guest','#ffffff','z-guest.png',alpha=2))
    desk(12.85,15.05,5.6,.85);hit(10.05,14.63,5.6,.85)
    for i in range(4):
        x=10.75+i*1.4;chair(x,13.9,0);monitor(x,15.2,180 if i else 180,.6,'s-light' if i%2 else 's-code');keyb(x-.05,14.82,180)
    mug(11.42,14.95,.6);mug(14.25,14.95,.6,'#7fb2ea')
    # 로고 러그
    rx,ry=10.75,11.2;cyl(rx,ry,0,1.6,.02,mat('rugrim','#c9d6ec',rough=.3),seg=72);disc(rx,ry,.0215,1.52,mat('rug','#ffffff','rug.png',glow=.35),-math.pi/4,96)
    # 여우 받침
    fx,fy=14.55,11.75;cyl(fx,fy,0,1.02,.1,sil,seg=72,bev=.02);cyl(fx,fy,.1,.95,.05,NEON(),seg=72);cyl(fx,fy,.15,.98,.05,W(),seg=72,bev=.015);arc(fx,fy,.2,.78,.86,.006,0,360,NEON(),96);hit(fx-1,fy-1,2,2)
    # 피규어 선반
    box(15.1,3.95,0,.78,4.2,.62,W(),.02);box(15.05,3.9,.62,.88,4.3,.05,W(),.014);box(15.08,3.95,.58,.012,4.2,.025,NEON(),0);box(15.876,3.95,.58,.012,4.2,.025,NEON(),0);hit(15.05,3.9,.88,4.3)
    for y in(5.35,6.35,7.35):cyl(15.48,y,.67,.24,.05,W(),seg=36,bev=.01)
    # 둥근 나무
    g=mat('tree','#5fb765',rough=.8);cyl(15.48,4.4,.67,.17,.2,W(),r2=.22,bev=.01)
    for q in((0,0,.42,.34),(-.2,.12,.2,.25),(.2,.1,.22,.25),(.02,-.2,.22,.26),(0,0,.72,.22)):ball(15.48+q[0]*.8,4.4+q[1],.95+q[2]*.8,q[3],q[3],q[3]*.9,g)
    plant(.55,7.6,1.15,0,1);plant(.6,15.3,1.35,0,2);plant(8.1,.5,1.15,0,4);plant(15.5,3.2,.95,0,6)
    # 난간
    rail=mat('rail','#8d9cbc',rough=.35)
    def railing(pl,a,b):
        n=max(1,round((b-a)/1.9));L=(b-a)/n
        P=(lambda p,z,l,t,h:(p,15.9,z,l,t,h)) if pl=='y' else (lambda p,z,l,t,h:(15.9,p,z,t,l,h))
        box(*P(a,.62,b-a,.07,.05),rail,.01);box(*P(a,0,b-a,.07,.05),rail,.01)
        for i in range(n+1):box(*P(a+i*L-.025,0,.05,.06,.64),rail,.008)
        for i in range(n):
            q=a+i*L+.03;box(*((q,15.925,.05,L-.06,.015,.57) if pl=='y' else (15.925,q,.05,.015,L-.06,.57)),GLASS(),0)
    G0,G1=5.4,9.0
    railing('y',0,G0);railing('y',G1,15.95);railing('x',3.4,15.95)
    # 출입문
    pf=mat('port','#b9c8e4',rough=.35);n=NEON()
    box(G0-.3,16.02,-.36,G1-G0+.6,1.25,.32,pf,.06,4);box(G0-.2,16.1,-.045,G1-G0+.4,1.1,.012,W(),0)
    def gate(off,w,m,t):
        x0,x1=G0+off,G1-off;R=.35;pts=[(x0,0),(x0,1.75-R)]+[(x0+R-R*math.cos(math.radians(a)),1.75-R+R*math.sin(math.radians(a))) for a in range(15,90,15)]+[(x0+R,1.75),(x1-R,1.75)]+[(x1-R+R*math.sin(math.radians(a)),1.75-R+R*math.cos(math.radians(a))) for a in range(15,90,15)]+[(x1,1.75-R),(x1,0)]
        bm=bmesh.new();c0=(x0+x1)/2;prev=None
        for i,(px,pz) in enumerate(pts):
            a=Vector(pts[max(i-1,0)]);b=Vector(pts[min(i+1,len(pts)-1)]);d=(b-a).normalized();nn=Vector((d.y,-d.x))*w/2;o=Vector((px,pz))
            q=[bm.verts.new((o.x+s*nn.x,16.0+yy,o.y+s*nn.y)) for s,yy in((-1,-t),(1,-t),(1,t),(-1,t))]
            if prev:
                for k in range(4):bm.faces.new((prev[k],q[k],q[(k+1)%4],prev[(k+1)%4]))
            else:bm.faces.new(q)
            prev=q
        bm.faces.new(prev);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bmesh.ops.bevel(bm,geom=[e for e in bm.edges if len(e.link_faces)==2 and e.link_faces[0].normal.dot(e.link_faces[1].normal)<.3],offset=.03,segments=2,affect='EDGES') if t>.1 else None
        bm.normal_update();add(bm,m)
    gate(.17,.34,pf,.2);gate(.2,.06,n,.215)
    for x in(G0+.36,G0+1.05,G1-1.12,G1-.42):box(x,15.95,0,.06,.08,1.55,rail,.008)
    box(G0+.42,15.98,0,.63,.02,1.5,GLASSD(),0);box(G1-1.06,15.98,0,.64,.02,1.5,GLASSD(),0)
    box(G0+.55,16.2,1.42,G1-G0-.75,.09,.58,mat('signb','#7f93bd',rough=.35),.05,3);quad([(G0+.62,16.295,1.48),(G1-.27,16.295,1.48),(G1-.27,16.295,1.94),(G0+.62,16.295,1.94)],mat('exit','#ffffff','exit.png',glow=.9))
    # 화살표
    bm=bmesh.new();P=[(0,.0),(.42,.36),(.42,.16),(.72,.16),(.72,-.16),(.42,-.16),(.42,-.36)];F=[bm.verts.new((G0-.12+a,16.3,1.71+b)) for a,b in P];B=[bm.verts.new((G0-.12+a,16.2,1.71+b)) for a,b in P]
    bm.faces.new(F);bm.faces.new(B[::-1])
    for i in range(7):bm.faces.new((F[i],F[(i+1)%7],B[(i+1)%7],B[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.normal_update();add(bm,mat('arrow','#bdf1ff',glow=1.1))
    # 조명
    world('#dbe6fb',.68);s=light('SUN',(0,0,9),1.72,'#fffaf2',.12,(math.radians(38),math.radians(18),math.radians(25)))
    print('POLY',sum(len(o.data.polygons) for o in OBJS),len(OBJS))
    if len(sys.argv)>1 and sys.argv[1]=='pre':preview('/tmp/p1.png',samples=20)
