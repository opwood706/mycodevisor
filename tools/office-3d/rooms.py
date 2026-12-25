import os,sys
from kit import *
RM=os.environ['RM'];RW,RD,RH=12,9.6,3.6
tile=mat('tile','#e3e8f0','tile.png',rough=.25);wall=mat('wall','#dfe3ec',rough=.7);frame=mat('frame','#8c99b3',rough=.4);trim=mat('trim','#8794b0',rough=.45);base=mat('base','#8ea3cf',rough=.4);sil=mat('silver','#c4cfe3',rough=.4);NVW=mat('navyw','#2a3c6b',rough=.55);NVD=mat('navyd','#223158',rough=.5);pale=mat('pale','#e6eefb',rough=.4)
box(0,0,-.3,RW,RD,.3,tile,0,uvscale=2)
box(-.3,-.3,-.3,.3,RD+.3,RH+.3,wall,0);box(0,-.3,-.3,RW,.3,RH+.3,wall,0)
box(-.32,-.32,RH,.34,RD+.34,.05,W(),.012);box(-.02,-.32,RH,RW+.04,.34,.05,W(),.012)
box(0,0,0,RW,.03,.1,trim,.004);box(0,0,0,.03,RD,.1,trim,.004)
box(-.3,RD-.001,-.42,RW+.34,.05,.42,base,.01);box(RW-.001,-.3,-.42,.05,RD+.35,.42,base,.01)
box(0,RD+.05,-.22,RW+.05,.02,.09,NEON(),0);box(RW+.05,0,-.22,.02,RD+.07,.09,NEON(),0)
def win(pl,a,b,n,z0=.45,z1=3.0,pic='sky'):
    m=mat(pic,'#ffffff',pic+'.png',glow=.8)
    q=[(.012,b,z0),(.012,a,z0),(.012,a,z1),(.012,b,z1)] if pl=='x' else [(a,.012,z0),(b,.012,z0),(b,.012,z1),(a,.012,z1)]
    quad(q,m)
    for i in range(n+1):
        p=a+(b-a)*i/n-.045;box(*((0,p,z0) if pl=='x' else (p,0,z0)),*((.07,.09) if pl=='x' else (.09,.07)),z1-z0,frame,.008)
    for z in(z0-.07,z1):box(*((0,a-.045,z) if pl=='x' else (a-.045,0,z)),*((.08,b-a+.09) if pl=='x' else (b-a+.09,.08)),.08,frame,.008)
def table(x,y,w,d,leg=2,h=.615):
    box(x,y,h-.055,w,d,.055,W(),.025,3);box(x+.03,y+d-.005,h-.05,w-.06,.014,.025,NEON(),0);box(x+w-.005,y+.03,h-.05,.014,d-.06,.025,NEON(),0)
    for i in range(leg):
        q=x+.45+i*(w-.9)/(leg-1);box(q-.09,y+.3,0,.18,d-.6,h-.055,sil,.03)
def laptop(x,y,yaw,z=.615,scr='s-dash'):
    with T(x,y,yaw,z):
        g=mat('alu','#cdd5e2',rough=.35);box(-.27,-.18,0,.54,.36,.02,g,.008);quad([(-.23,-.03,.0212),(.23,-.03,.0212),(.23,.15,.0212),(-.23,.15,.0212)],mat('keys','#ffffff','keys.png'))
        # 화면은 앉은 사람(+y) 쪽을 본다
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bm.transform(Matrix.Translation((0,-.235,.17))@Matrix.Rotation(math.radians(14),4,'X')@Matrix.Diagonal((.54,.018,.34,1)));bm.normal_update();add(bm,g)
        c,s=math.cos(math.radians(14)),math.sin(math.radians(14));P=lambda u,v:(u,-.235+.0105*c-v*s,.17+v*c+.0105*s)
        quad([P(-.25,-.15),P(.25,-.15),P(.25,.15),P(-.25,.15)],mat(scr,'#ffffff',scr+'.png',glow=1.0),((1,0),(0,0),(0,1),(1,1)))
def rugq(x,y,w,d,m,z=.012):quad([(x,y+d,z),(x+w,y+d,z),(x+w,y,z),(x,y,z)],m)
def cab(x,y,w,d,n,h=.62):
    box(x,y,.05,w,d,h-.05,W(),.02);box(x-.03,y-.0,h,w+.06,d+.04,.04,sil,.012);box(x+.05,y+d-.03,0,w-.1,.02,.05,trim,0)
    cw=w/n
    for i in range(n):box(x+i*cw+.03,y+d-.004,.09,cw-.06,.014,h-.15,pale,.006);box(x+i*cw+cw/2-.09,y+d+.012,h-.17,.18,.02,.018,CHROME(),0)
if RM=='1':
    # 제1회의실: 남색 가운데 벽, 긴 회의 탁자, 왼쪽 스크린(화면은 앱이 비춘다)
    win('y',.55,3.55,2);win('y',8.45,11.45,2)
    box(4,0,0,4,.08,RH-.02,NVW,.01)
    for a,b,z0,z1 in((4.15,7.85,.85,3.4),(4.15,7.85,.12,.72)):
        for z in(z0,z1):box(a,.08,z,b-a,.012,.018,GOLD(),0)
        for q in(a,b-.018):box(q,.08,z0,.018,.012,z1-z0,GOLD(),0)
    for q in(3.9,8.0):box(q,.0,0,.1,.13,RH-.02,WAL(),.01);box(q+.03,.13,.3,.04,.015,RH-.7,NEON(),0)
    quad([(4.65,.1,2.35),(7.35,.1,2.35),(7.35,.1,2.95),(4.65,.1,2.95)],mat('r1','#ffffff','r1.png',glow=.9))
    cab(4.6,.08,2.8,.5,4);plant(4.95,.33,.5,.66,3,12);mug(5.75,.35,.66,'#7fb2ea');cyl(6.1,.33,.66,.13,.03,W())
    for z,m in((.66,'#e9edf5'),(.69,'#8794b0'),(.72,'#f3f5fa')):box(6.25,.2,z,.3,.24,.028,mat('bk'+m,m),.004)
    cyl(6.98,.33,.66,.22,.04,W(),seg=36,bev=.008)
    # 스크린 틀과 천장 프로젝터
    y0,y1,z0,z1=2.2,7.2,.5625,3.375
    box(0,y0-.09,z0-.09,.045,y1-y0+.18,z1-z0+.18,DARK(),.012);box(0,y0-.16,z1+.05,.14,y1-y0+.32,.13,W(),.03)
    box(.0,y0-.02,z0-.13,.05,y1-y0+.04,.022,NEON(),0)
    box(0,4.66,3.5,6.6,.08,.05,sil,.01);box(6.33,4.67,3.27,.05,.05,.24,sil,0);box(6.06,4.42,3.09,.56,.56,.18,W(),.04,3);cyl(6.05,4.7,3.1,.0,.001,W()) if 0 else None;box(6.03,4.61,3.1,.05,.18,.14,DARK(),.01)
    rugq(2.45,1.95,7.9,5.5,mat('ruga','#ffffff','rug-a.png',rough=.9))
    table(3.2,3.6,5.6,2.2,3)
    box(3.7,4.685,.6155,4.6,.03,.004,NEON(),0)
    for x in(5.2,7.0):box(x-.22,4.58,.6155,.44,.24,.012,DARK(),.006)
    for i,x in enumerate((4.2,6,7.8)):
        chair(x,3.05,0);chair(x,6.35,180);laptop(x,3.95,180,scr=('s-code','s-dash','s-light')[i]);laptop(x,5.45,0,scr=('s-light','s-dash2','s-code')[i])
    chair(9.4,4.7,270);laptop(8.42,4.7,90,scr='s-dash')
    mug(3.62,3.95,.615);mug(5.3,5.45,.615,'#7fb2ea');mug(8.5,5.42,.615,'#8fd0a8');mug(5.2,3.95,.615,'#f2cf74')
    for x,y in((6.85,3.85),(6.9,5.35),(4.95,5.3)):box(x-.13,y-.17,.615,.26,.34,.008,mat('paper','#ffffff'),.002)
    plant(.62,.65,1.25,0,1);plant(11.4,.6,1.2,0,6);plant(.55,9.05,1.15,0,9)
    # 오른쪽 유리 벽
    box(RW-.08,0,.05,.05,2.5,2.7,GLASS(),0);box(RW-.1,0,0,.09,2.5,.06,trim,.008);box(RW-.1,0,2.72,.09,2.5,.06,trim,.008);box(RW-.1,2.44,0,.09,.08,2.78,trim,.008)
else:
    # 제2회의실: 모두가 쓰는 밝은 공용 방. 책상 섬 2개 12자리
    win('x',.6,3.9,2);win('x',5.0,8.9,3)
    box(3.35,.0,.85,5.3,.05,1.62,mat('bezel','#7f97b8',rough=.3),.015);quad([(3.4,.056,.9),(8.6,.056,.9),(8.6,.056,2.42),(3.4,.056,2.42)],mat('r2wall','#ffffff','r2wall.png',glow=1.05))
    box(4.35,0,2.68,3.3,.05,.62,sil,.012);quad([(4.4,.056,2.72),(7.6,.056,2.72),(7.6,.056,3.26),(4.4,.056,3.26)],mat('r2','#ffffff','r2.png',glow=.95))
    box(3.35,.0,.78,5.3,.07,.03,NEON(),0)
    for y,c,t in((1.5,'#7fb0f2','#d9e7fb'),(5.1,'#74cdb0','#dcf3ec')):
        box(1.9,y,0,8.2,3.6-.05,.006,mat('zt'+c,t,rough=.35),0)
        for q in((1.9,y,8.2,.045),(1.9,y+3.505,8.2,.045),(1.9,y,.045,3.55),(10.055,y,.045,3.55)):box(q[0],q[1],0,q[2],q[3],.01,mat('zl'+c,c,glow=.35),0)
    for k,y in enumerate((2.6,6.2)):
        table(2.4,y,7.2,1.4,4);box(2.7,y+.685,.6155,6.6,.03,.004,NEON(),0)
        for i,x in enumerate((3.6,6,8.4)):
            chair(x,y-.55,0);chair(x,y+1.95,180)
            laptop(x,y+.32,180,scr=('s-code','s-dash','s-light')[(i+k)%3]);laptop(x,y+1.08,0,scr=('s-light','s-dash2','s-code')[(i+k)%3])
            mug(x+.55,y+(.3 if i%2 else 1.1),.615,('#e59aa6','#7fb2ea','#f2cf74','#8fd0a8')[(i+2*k)%4])
        plant(4.8,y+.7,.4,.615,k,10);plant(7.2,y+.7,.4,.615,k+3,10)
    # 커피 바와 책장
    cab(8.95,.03,2.0,.55,3,.7);box(9.1,.12,.74,.42,.36,.46,DARK(),.03,3);box(9.17,.44,.8,.28,.06,.05,STEEL(),.005);cyl(9.31,.47,.765,.05,.08,W(),seg=16);box(9.2,.485,1.05,.2,.004,.06,NEON(),0)
    for i in range(4):cyl(9.75+.14*i,.35,.74,.045,.1,mat('cup%d'%i,('#e59aa6','#7fb2ea','#f2cf74','#8fd0a8')[i]),seg=16)
    cyl(10.6,.32,.74,.2,.04,W(),seg=36,bev=.008)
    box(.9,.03,0,2.1,.45,1.75,W(),.015);
    for r in range(3):
        box(.97,.1,.12+r*.55,1.96,.39,.47,NVD,0)
        x=1.0;rn=random.Random(r+2)
        while x<2.8:
            w=rn.uniform(.05,.1);h=rn.uniform(.28,.42);c=rn.choice(('#4267f5','#a7c7ff','#ffffff','#6ba4ff','#59d0ff','#ffd166','#8b7bff'))
            if rn.random()<.86:box(x,.2,.13+r*.55,w,.3,h,mat('bkk'+c,c),.004)
            x+=w+.008
    plant(1.4,.26,.45,1.75,5,12)
    cyl(1.05,8.75,0,.62,.08,sil,seg=60,bev=.012);cyl(1.05,8.75,.08,.57,.04,NEON(),seg=60);cyl(1.05,8.75,.12,.59,.04,W(),seg=60,bev=.01)
    plant(.55,4.45,1.0,0,1);plant(11.45,.55,1.15,0,6);plant(11.4,9.05,1.15,0,9)
world('#dbe6fb',.72);light('SUN',(0,0,9),1.75,'#fffaf2',.14,(math.radians(38),math.radians(18),math.radians(25)))
print('POLY',sum(len(o.data.polygons) for o in OBJS))
if len(sys.argv)>1 and sys.argv[1]=='pre':preview('/tmp/pr'+RM+'.png',samples=20,tgt=(5.8,4.7,.9),eye=(15.8,15.4,8.8))
