import os,sys
os.environ['FL']='2'
from f1 import *
OBJS.clear();COL.clear()
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
NV=lambda:mat('navyw','#2a3c6b',rough=.55);NVD=lambda:mat('navyd','#223158',rough=.5)
pl=mat('planks','#8a5539','planks.png',rough=.35)
shell(pl,NV(),NVD(),4)
box(-.32,16-.001,-.4,16.34,.04,.42,NVD(),.01);box(16-.001,-.32,-.4,.04,16.34,.42,NVD(),.01)
def line(pl_,a,b,z,t=.022):box(*((0,a,z) if pl_=='x' else (a,0,z)),*((.022,b-a) if pl_=='x' else (b-a,.022)),t,GOLD(),0)
def panel(p,a,b,z0,z1):
    line(p,a,b,z0);line(p,a,b,z1)
    for q in(a,b-.022):box(*((0,q,z0) if p=='x' else (q,0,z0)),*((.022,.022)),z1-z0,GOLD(),0)
def pillar(p,a):
    with (T(0,a+.8,90) if p=='x' else T(a,0,0)):
        box(0,0,0,.8,.1,2.42,WAL(),.012);
        for q in((.09,.12,.62,.016),(.09,2.2,.62,.016)):box(q[0],.1,q[1],q[2],.008,q[3],GOLD(),0)
        for q in(.09,.694):box(q,.1,.12,.016,.008,2.09,GOLD(),0)
        box(.33,.1,1.1,.14,.05,.42,GOLD(),.01);box(.35,.12,1.14,.1,.07,.34,mat('sconce','#ffe3ac',glow=4),.02)
def wallrow(p,segs):
    for a,b in segs:panel(p,a,b,.62,2.18);panel(p,a,b,.12,.5)
wallrow('x',[(.3,2.1),(2.3,5.0),(5.15,6.1),(9.9,10.6),(10.8,14.2),(14.4,15.7)])
wallrow('y',[(6.35,9.3),(10.6,11.3),(11.5,14.7),(14.9,15.7)])
pillar('x',8.98);pillar('y',5.3);pillar('y',9.6)
# 창
z0,z1=.2,2.12;quad([(.9,.014,z0),(4.6,.014,z0),(4.6,.014,z1),(.9,.014,z1)],mat('city','#ffffff','city.png',glow=.95))
wf=mat('winf','#6f7f9e',rough=.4)
for i in range(4):box(.86+i*3.7/3,0,z0,.07,.07,z1-z0,wf,.006)
for z in(z0-.05,.82,z1):box(.86,0,z,3.77,.075,.065,wf,.006)
# 간판과 전략 보드
box(6.5,.0,1.35,2.65,.05,.5,GOLD(),.008);quad([(6.53,.054,1.37),(9.12,.054,1.37),(9.12,.054,1.83),(6.53,.054,1.83)],mat('lounge','#ffffff','lounge.png',glow=.55))
box(11.85,0,.82,2.6,.06,1.28,mat('bezel','#7f97b8',rough=.3),.012);quad([(11.9,.064,.86),(14.4,.064,.86),(14.4,.064,2.06),(11.9,.064,2.06)],mat('board','#ffffff','board.png',glow=1.15))
# 엘리베이터
elevator(.12,6.25,90,'1f',mat('steelg','#8b93a5',rough=.35))
quad([(3.55,8.35,.012),(3.55,6.6,.012),(3.1,6.6,.012),(3.1,8.35,.012)],mat('press','#ffffff','press.png',glow=1.2,alpha=2))
# 원목 책상: 서랍 두 벌. 앉는 쪽이 -y
def wdesk(x,y,yaw,w=1.9,d=.85,scr=('s-dash','s-dash2'),lampx=None,two=True):
    with T(x,y,yaw):
        box(-w/2,-d/2,.545,w,d,.055,WAL(),.012,2)
        for s in(-1,1):
            q=s*(w/2-.25);box(q-.22,-d/2+.05,0,.44,d-.1,.545,WAL(),.01)
            for k in range(3):box(q-.19,-d/2+.035,.05+k*.165,.38,.02,.145,mat('walnutd','#7c5038',rough=.45),.006);box(q-.05,-d/2+.022,.135+k*.165,.1,.014,.012,GOLD(),0)
        box(-w/2+.45,d/2-.12,.1,w-.9,.03,.45,WAL(),.006)
        ms=((-.4,14),(.4,-14)) if two else ((0,0),)
        for (mx,ang),sc in zip(ms,scr):monitor(mx,d/2-.2-(0 if two else .05),180+ang,.6,sc,.78,.42,1.25,lambda:mat('mshell','#aab3c4',rough=.35))
        keyb(-.05,-.12,180);box(.22,-.24,.6,.26,.22,.008,NVD(),.003)
        if lampx is not None:
            g=GOLD();cyl(lampx,.12,.6,.075,.02,g);tube([(lampx,.12,.61),(lampx+.1,.16,.82),(lampx-.04,.05,.98)],.012,g,6)
            with T(lampx-.07,.02,0,.93):cyl(0,0,0,.075,.09,g,r2=.03);disc(0,0,.001,.06,mat('bulb','#ffe6b0',glow=3),seg=16)
    a=math.radians(yaw);c,s=abs(math.cos(a)),abs(math.sin(a));W_,D_=w*c+d*s,w*s+d*c;hit(x-W_/2,y-D_/2,W_,D_)
ch=lambda x,y,yaw:chair(x,y,yaw,'#34497d','chairn')
def books(x,y,yaw=0,z=.6):
    with T(x,y,yaw,z):
        for k,cc in enumerate(('#e9edf5','#8794b0','#f3f5fa')):box(-.14+.01*k,-.1,k*.03,.28,.2,.028,mat('bk'+cc,cc),.004)
# 소파. 앞이 +y
def sofa(x,y,yaw,w,col,name,pill):
    m=mat(name,col,rough=.62);p=mat('pil'+pill,pill,rough=.7);d=.95
    with T(x,y,yaw):
        for sx in(-1,1):
            for sy in(-1,1):cyl(sx*(w/2-.12),sy*(d/2-.12),0,.018,.12,GOLD(),r2=.026,seg=10)
        box(-w/2,-d/2,.11,w,d,.17,m,.03,3)
        n=max(2,round((w-.36)/.72));cw=(w-.36)/n
        for i in range(n):
            q=-w/2+.18+i*cw;box(q+.008,-d/2+.2,.27,cw-.016,d-.2,.13,m,.04,4);box(q+.008,-d/2+.1,.38,cw-.016,.2,.36,m,.05,4)
            for u in(.25,.5,.75):
                for zz in(.5,.63):ball(q+cw*u,-d/2+.302,zz,.017,.01,.017,mat(name+'b',col,rough=.8),1)
        box(-w/2,-d/2,.2,w,.14,.56,m,.045,4)
        for s in(-1,1):box(s*(w/2-.09)-.09,-d/2,.2,.18,d,.36,m,.05,4)
        for s in((-1,1) if w>2 else (1,)):
            with T(s*(w/2-.36),-d/2+.36,s*14,.4):
                o=ball(0,0,.17,.19,.075,.18,p,3)
    a=math.radians(yaw);c,s=abs(math.cos(a)),abs(math.sin(a));W_,D_=w*c+d*s,w*s+d*c;hit(x-W_/2,y-D_/2,W_,D_)
def ctable(x,y,w,d,top):
    box(x-w/2,y-d/2,.3,w,d,.04,top,.012)
    for sx in(-1,1):
        for sy in(-1,1):box(x+sx*(w/2-.05)-.015,y+sy*(d/2-.05)-.015,0,.03,.03,.3,GOLD(),0)
    box(x-w/2+.04,y-d/2+.04,.1,w-.08,d-.08,.02,top,.006);cyl(x-.3,y,.34,.15,.018,W());mug(x-.33,y,.355,'#d8c7b0');box(x+.15,y-.12,.34,.34,.24,.02,W(),.006);leaves(x+.32,y,.36,7,.12,.03,[mat('leaf2','#57a85c')],1);hit(x-w/2,y-d/2,w,d)
def slamp(x,y):
    cyl(x,y,.33,.24,.025,WAL(),seg=32)
    for k in range(3):a=k*2.09;tube([(x+.18*math.cos(a),y+.18*math.sin(a),.33),(x+.2*math.cos(a),y+.2*math.sin(a),0)],.012,GOLD(),6)
    cyl(x,y,.355,.07,.02,GOLD());cyl(x,y,.37,.016,.16,GOLD());cyl(x,y,.5,.13,.2,mat('shade','#fff0cf',glow=1.7),r2=.105,seg=28);light('POINT',(x,y,.85),9,'#ffd9a0',.12);hit(x-.22,y-.22,.44,.44)
# 금테 유리 칸막이
def part(x0,y0,L,pl_):
    H0,H1=.5,1.0;P=(lambda p,q,z,l,t,h:(x0+p,y0+q,z,l,t,h)) if pl_=='y' else (lambda p,q,z,l,t,h:(x0+q,y0+p,z,t,l,h))
    n=max(1,round(L/1.45));S=L/n
    box(*P(0,-.05,0,L,.1,H0),NV(),.008);box(*P(-.02,-.06,H0,L+.04,.12,.035),GOLD(),.006);box(*P(-.02,-.03,H1,L+.04,.06,.045),GOLD(),.008)
    for q in(0,L-.05):box(*P(q,-.03,H0,.05,.06,H1-H0),GOLD(),.006)
    for i in range(n):
        for s in(-.056,.05):
            for z in(.08,.41):box(*P(i*S+.1,s,z,S-.2,.006,.014),GOLD(),0)
            for q in(.1,S-.114):box(*P(i*S+q,s,.08,.014,.006,.344),GOLD(),0)
        box(*P(i*S+.03,-.008,H0+.03,S-.06,.016,H1-H0-.03),mat('glassw','#dfeaf6',alpha=.2),0)
    if pl_=='y':hit(x0,y0-.05,L,.1)
    else:hit(x0-.05,y0,.1,L)
def rugq(x,y,w,d,m,rot=False,z=.012):
    box(x,y,0,w,d,z-.002,NVD(),0) if 0 else None
    q=[(x,y+d,z),(x+w,y+d,z),(x+w,y,z),(x,y,z)];quad(q,m,((0,0),(1,0),(1,1),(0,1)) if not rot else ((0,0),(0,1),(1,1),(1,0)))
RA=mat('ruga','#ffffff','rug-a.png',rough=.85);CR=mat('cream','#d9d4c9','cream.png',rough=.9);NC=mat('navyc','#2b4270','navy.png',rough=.9)
# 디자인·SNS
rugq(.7,.5,4.3,5.0,RA,True)
wdesk(3.0,3.95,270,1.85,.85,('s-media','s-dash'),.75);wdesk(3.0,2.0,270,1.85,.85,('s-dash2','s-media'),None)
wdesk(2.15,3.95,90,1.85,.85,('s-code',),None,False);wdesk(2.15,2.0,90,1.85,.85,('s-dash',),None,False)
ch(4.25,3.95,270);ch(4.25,2.0,270);ch(.95,3.95,90);ch(.95,2.0,90);books(1.85,4.6)
part(5.15,.15,2.7,'x');plant(4.85,.45,1.0,0,3)
# 주식·경제·뉴스
wdesk(7.0,1.35,180,2.0,.95,('s-media','s-media'),None);wdesk(9.02,1.35,180,2.0,.95,('s-dash','s-dash2'),.8);ch(7.0,2.75,180);ch(9.02,2.75,180);books(6.25,1.5)
part(10.7,.15,3.6,'x')
# 전략 회의 라운지
rugq(11.6,1.1,4.0,4.1,CR)
sofa(11.65,2.75,90,2.3,'#2f4a8a','sofab','#c07a45');sofa(13.5,4.75,180,2.5,'#b9683a','sofao','#2f4a8a');sofa(15.4,2.6,270,2.3,'#2f4a8a','sofab','#c07a45');sofa(13.4,1.0,0,1.05,'#2f4a8a','sofab','#c07a45');ctable(13.5,2.75,1.35,.85,WAL())
slamp(11.75,4.45);slamp(15.35,4.4);plant(11.1,.5,1.1,0,8);plant(15.5,.5,1.1,0,9)
# 총괄 비서 원형 데스크
cx,cy=7.6,7.3;cyl(cx,cy,0,2.5,.012,NC,seg=96);
for r in(2.5,2.36,3.05):arc(cx,cy,.0,r-.02,r+.015,.016,0,360,GOLD(),120)
top=W();
arc(cx,cy,.05,1.2,1.78,.5,8,68,NV(),120);arc(cx,cy,.55,1.1,1.86,.06,8,68,top,120,.014);arc(cx,cy,.47,1.78,1.80,.025,8,68,NEON(),120);arc(cx,cy,.03,1.76,1.80,.035,8,68,GOLD(),120)
arc(cx,cy,.05,1.2,1.78,.5,112,338,NV(),120);arc(cx,cy,.55,1.1,1.86,.06,112,338,top,120,.014);arc(cx,cy,.47,1.78,1.80,.025,112,338,NEON(),120);arc(cx,cy,.03,1.76,1.80,.035,112,338,GOLD(),120)
for i in range(6):
    a0=122+i*34.5;arc(cx,cy,.66,1.70,1.715,.62,a0,a0+33.4,mat('ps%d'%(i%2),'#ffffff',('s-dash.png','s-media.png')[i%2],glow=1.0),120,tex_inner=True);arc(cx,cy,.61,1.69,1.735,.05,a0,a0+33.4,mat('psf','#9db7d6',rough=.3),120)
for i in range(4):
    a=math.radians(150+i*48)
    with T(cx+1.38*math.cos(a),cy+1.38*math.sin(a),90-math.degrees(a),.612):quad([(-.25,-.14,.003),(.25,-.14,.003),(.25,.14,.003),(-.25,.14,.003)],mat('s-dash'))
ch(cx,cy-.35,0);a=math.radians(42);monitor(cx+1.3*math.cos(a),cy+1.3*math.sin(a),225,.61,'s-dash',.62,.38,1.1,lambda:mat('mshell','#aab3c4'))
with T(cx+1.4*math.cos(math.radians(18)),cy+1.4*math.sin(math.radians(18)),252,.61):quad([(-.24,0,.03),(.24,0,.03),(.24,0,.4),(-.24,0,.4)],mat('holo','#ffffff','holo.png',glow=.8));quad([(.24,-.01,.03),(-.24,-.01,.03),(-.24,-.01,.4),(.24,-.01,.4)],mat('holo'))
for a in list(range(10,67,9))+list(range(116,337,10)):hit(cx+1.45*math.cos(math.radians(a))-.17,cy+1.45*math.sin(math.radians(a))-.17,.34,.34)
# 여우 발판
fx,fy=10.75,7.35;cyl(fx,fy,0,1.15,.07,NVD(),seg=80,bev=.015);arc(fx,fy,.0,1.15,1.19,.05,0,360,GOLD(),110);disc(fx,fy,.0715,1.08,mat('pad','#ffffff','pad.png',glow=1.1),-math.pi/4,80);hit(fx-.8,fy-.8,1.6,1.6)
# 개발 라운지
rugq(.75,10.6,3.75,4.6,CR)
sofa(.75,12.35,90,2.6,'#2f4a8a','sofab','#c07a45');sofa(2.85,10.55,0,2.3,'#b9683a','sofao','#2f4a8a');sofa(2.55,14.75,180,2.5,'#2f4a8a','sofab','#c07a45');ctable(2.6,12.65,1.5,.95,mat('ctop','#2a2e3b',rough=.35))
slamp(.6,10.55);slamp(.5,14.2);slamp(4.15,14.75);plant(.55,15.3,1.35,0,11,26);part(4.95,10.6,4.9,'x')
# 코드 검토
rugq(5.7,11.5,4.5,3.8,RA)
wdesk(7.95,12.75,0,2.1,.9,('s-code',),.85,False) if 0 else None
wdesk(7.95,12.72,0,2.1,.88,('s-code','s-dash'),None);wdesk(7.95,13.62,180,2.1,.92,('s-code','s-dash2'),-.85);ch(7.95,11.55,0);ch(7.95,14.75,180);books(7.2,12.55)
# 매니저 구역
quad([(10.7,16,.008),(16,16,.008),(16,6.95,.008),(10.7,6.95,.008)],NC,((0,0),(2,0),(2,3.4),(0,3.4))) if 0 else [quad([(a,b+4.2,.008),(a+c_,b+4.2,.008),(a+c_,b,.008),(a,b,.008)],NC,((0,0),(c_/2.6,0),(c_/2.6,1.6),(0,1.6))) for a,b,c_ in((11.9,7.55,4.1),(10.75,11.78,5.25))]
part(11.95,7.45,4.0,'y');part(11.55,12.0,4.4,'y');part(10.75,12.1,3.5,'x')
wdesk(13.75,9.1,180,2.1,.92,('s-dash','s-dash2'),.85);ch(13.75,10.3,180);ch(13.75,8.0,0);books(14.55,9.2)
wdesk(13.65,13.7,180,2.1,.92,('s-dash2','s-dash'),.85);ch(13.65,14.9,180);ch(13.65,12.6,0);plant(12.92,13.75,.3,.6,5,10);plant(11.4,15.1,1.2,0,14)
world('#c9d6f2',.42);light('SUN',(0,0,9),1.15,'#fff3e2',.15,(math.radians(36),math.radians(16),math.radians(25)))
light('AREA',(8,8,6),330,'#fff1de',9)
for p in((.45,4,2.25),(.45,12.4,2.25),(.45,1.2,2.25),(7.8,.45,2.25),(13.1,.45,2.25)):light('SPOT',p,28,'#cfe0ff',.05,(0,0,0),1.5,.9)
for p in((.3,9.38,1.3),(5.7,.3,1.3),(10,.3,1.3)):light('POINT',p,7,'#ffcf8a',.06)
light('POINT',(fx,fy,.45),10,'#63c8ff',.4);light('POINT',(cx,cy,1.5),14,'#9fd8ff',.4)
print('POLY',sum(len(o.data.polygons) for o in OBJS),len(OBJS))
if len(sys.argv)>1 and sys.argv[1]=='pre':preview('/tmp/p2.png',samples=24)
