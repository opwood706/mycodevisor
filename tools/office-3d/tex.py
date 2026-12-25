import cairocffi as c, math, random, re
exec(open('pads.py').read().split("pad('rug'")[0])
KO='Noto Sans KR' if 'KR' in __import__('subprocess').run('fc-list :lang=ko family',shell=True,capture_output=True,text=True).stdout else 'Noto Sans CJK KR'
O='tex/'
__import__('os').makedirs(O,exist_ok=True)
def surf(w,h_,bg=None):
    s=c.ImageSurface(c.FORMAT_ARGB32,w,h_);x=c.Context(s)
    if bg:x.set_source_rgb(*h(bg));x.paint()
    return s,x
def rr(x,a,b,w,hh,r):
    x.new_sub_path();x.arc(a+w-r,b+r,r,-math.pi/2,0);x.arc(a+w-r,b+hh-r,r,0,math.pi/2);x.arc(a+r,b+hh-r,r,math.pi/2,math.pi);x.arc(a+r,b+r,r,math.pi,1.5*math.pi);x.close_path()
def text(x,t,cx,cy,size,col,bold=1):
    x.select_font_face(KO,0,bold);x.set_font_size(size);e=x.text_extents(t);x.move_to(cx-e[2]/2-e[0],cy-e[3]/2-e[1]);x.set_source_rgb(*h(col));x.show_text(t)
random.seed(4)
# tile 2x2 units
s,x=surf(512,512,'#e3e8f0')
for i in range(60):
    x.set_source_rgba(1,1,1,.10 if i%2 else 0);x.set_line_width(random.uniform(4,22));a=random.uniform(0,512);x.move_to(a,0);x.curve_to(a+60,170,a-60,340,a+random.uniform(-90,90),512);x.stroke()
x.set_source_rgb(*h('#bac6d9'));x.set_line_width(3);x.rectangle(0,0,512,512);x.stroke();s.write_to_png(O+'tile.png')
# planks 4x4 units
def planks(name,rows,cols,joint,n=1024):
    s,x=surf(n,n);R=n/rows
    for r in range(rows):
        o=random.random()*n
        for k in range(-3,3):
            L=n/2;a=o+k*L;b=random.choice(cols)
            x.rectangle(a,r*R,L,R);x.set_source_rgb(*h(b));x.fill()
            x.save();x.rectangle(a,r*R,L,R);x.clip()
            for g in range(16):
                y=r*R+random.random()*R;x.set_source_rgba(.12,.05,.02,random.uniform(.05,.2));x.set_line_width(random.uniform(.6,2.2));x.move_to(a,y);x.curve_to(a+L*.3,y+random.uniform(-5,5),a+L*.7,y+random.uniform(-5,5),a+L,y);x.stroke()
            x.restore();x.set_source_rgb(*h(joint));x.set_line_width(2.4);x.move_to(a,r*R);x.line_to(a,r*R+R);x.stroke()
        x.move_to(0,r*R);x.line_to(n,r*R);x.set_source_rgb(*h(joint));x.set_line_width(2.4);x.stroke()
    s.write_to_png(O+name)
planks('planks.png',16,['#8a5539','#7f4c32','#935d3f','#86523a','#79472e'],'#54301e')
planks('walnut.png',3,['#6e4630','#734a33','#69422d'],'#6a432e',512)
# carpet noise
def carpet(name,col):
    s,x=surf(512,512,col)
    for i in range(16000):
        v=random.random();x.set_source_rgba(v>.5,v>.5,v>.5,.05);x.rectangle(random.random()*512,random.random()*512,2,2);x.fill()
    s.write_to_png(O+name)
carpet('navy.png','#2b4270');carpet('cream.png','#d9d4c9')
# art-deco rug
def rug(name,w,hh):
    s,x=surf(w,hh,'#2c4371');x.set_source_rgb(*h('#b89a6a'))
    for m,l in((26,5),(40,2.5),(90,3)):x.set_line_width(l);x.rectangle(m,m,w-2*m,hh-2*m);x.stroke()
    x.set_line_width(3)
    for sx in(0,1):
        for sy in(0,1):
            x.save();x.translate(w*sx,hh*sy);x.scale(1-2*sx,1-2*sy)
            for q in(150,210,270):x.move_to(90,q);x.line_to(q,90);x.stroke()
            x.move_to(90,90);x.line_to(280,280);x.stroke();x.restore()
    x.move_to(w/2,90);x.line_to(w-280,hh/2);x.line_to(w/2,hh-90);x.line_to(280,hh/2);x.close_path();x.stroke()
    for i in range(9000):x.set_source_rgba(0,0,0,.07);x.rectangle(random.random()*w,random.random()*hh,2,2);x.fill()
    s.write_to_png(O+name)
rug('rug-a.png',1024,780)
# screens
def screen(n,bg,kind):
    s,x=surf(512,300,bg)
    if kind=='code':
        for i in range(9):
            a=36+random.choice((0,30,60));w=random.randint(90,300)
            x.set_source_rgb(*h(random.choice(('#5fb4ff','#8fe3b0','#c9d8f0','#7f9cff'))));x.rectangle(a,28+i*28,w,11);x.fill()
    if kind=='light':
        rr(x,24,24,464,40,8);x.set_source_rgb(*h('#dbe6f8'));x.fill()
        for i,(w,k) in enumerate(((190,'#6ea6ff'),(330,'#7ed7a2'),(280,'#a9b8d3'),(360,'#7ed7a2'),(210,'#6ea6ff'))):x.set_source_rgb(*h(k));rr(x,44,88+i*38,w,16,8);x.fill()
    if kind=='dash':
        for a,b,w,hh in((20,20,220,120),(20,155,220,125),(258,20,234,260)):rr(x,a,b,w,hh,6);x.set_source_rgba(*h('#3fa4ec'),.22);x.fill()
        for i in range(11):v=random.randint(20,95);x.set_source_rgb(*h('#5fd0ff'));x.rectangle(34+i*18,272-v,11,v);x.fill()
        x.set_source_rgb(*h('#8ff0e0'));x.set_line_width(4);x.move_to(34,110)
        for i in range(8):x.line_to(34+i*27,60+random.randint(-28,45))
        x.stroke()
        for i in range(8):x.set_source_rgb(*h(random.choice(('#74baff','#a5d6ff','#5fe0c8'))));x.rectangle(276,42+i*28,random.randint(60,190),10);x.fill()
    if kind=='media':
        for i in range(4):
            for j in range(3):x.set_source_rgb(*h(random.choice(('#7a5cff','#ff7ab8','#4aa8ff','#ffb35c','#5fd9c0','#364a8a'))));rr(x,20+i*121,18+j*92,108,80,6);x.fill()
    s.write_to_png(O+n)
for n,b,k in(('s-code','#12203d','code'),('s-light','#f6f9ff','light'),('s-dash','#0d2140','dash'),('s-dash2','#10264a','dash'),('s-media','#141c3a','media')):screen(n+'.png',b,k)
# hologram
s,x=surf(300,360,'#bfe4ff');x.set_source_rgb(*h('#4b9fe8'))
rr(x,24,24,252,110,12);x.set_line_width(5);x.stroke();x.arc(75,78,24,0,7);x.fill()
for i in range(6):x.rectangle(120 if i<2 else 30,56+i*46 if i<2 else 70+i*46,130 if i<2 else random.randint(120,230),14);x.fill()
s.write_to_png(O+'holo.png')
# windows
def grad(x,w,hh,a,b):
    g=c.LinearGradient(0,0,0,hh);g.add_color_stop_rgb(0,*h(a));g.add_color_stop_rgb(1,*h(b));x.set_source(g);x.paint()
s,x=surf(1200,400);grad(x,1200,400,'#a9ccf6','#e3f0fd')
for a,w in((120,90),(260,40),(560,140),(900,60),(1010,30)):x.move_to(a+160,0);x.line_to(a+160+w,0);x.line_to(a+w,400);x.line_to(a,400);x.close_path();x.set_source_rgba(1,1,1,.3);x.fill()
s.write_to_png(O+'sky.png')
s,x=surf(800,460);grad(x,800,460,'#b9d2ea','#eef5fb')
for lay,(col,mn,mx) in enumerate((('#b4c8dc',140,300),('#9fb6cd',90,220),('#8aa3bd',50,150))):
    a=0
    while a<800:
        w=random.randint(28,66);v=random.randint(mn,mx);x.set_source_rgb(*h(col));x.rectangle(a,460-v,w,v);x.fill()
        for q in range(int(v//18)):
            x.set_source_rgba(1,1,1,.16);x.rectangle(a+5,468-v+q*18,w-10,6);x.fill()
        a+=w+random.randint(0,14)
s.write_to_png(O+'city.png')
# signs
s,x=surf(420,190,'#17386f');rr(x,10,10,400,170,14);x.set_source_rgb(*h('#5fc8ff'));x.set_line_width(7);x.stroke();text(x,'2F',150,95,108,'#e9f8ff');x.move_to(270,132);x.line_to(320,56);x.line_to(370,132);x.close_path();x.fill();s.write_to_png(O+'2f.png')
s,x=surf(420,190,'#0f3352');rr(x,10,10,400,170,14);x.set_source_rgb(*h('#5fe0ff'));x.set_line_width(7);x.stroke();text(x,'1F',150,95,108,'#d9fbff');x.move_to(270,58);x.line_to(320,134);x.line_to(370,58);x.close_path();x.fill();s.write_to_png(O+'1f.png')
s,x=surf(900,200);grad(x,900,200,'#e4faff','#a9ebfa');text(x,'메인화면으로 가기',450,102,104,'#17294d');s.write_to_png(O+'exit.png')
s,x=surf(1100,200,'#1f2f56');text(x,'제2 사무실 · R&D LOUNGE',550,100,84,'#e2c489')
x.set_source_rgb(*h('#a98a56'));x.set_line_width(5);x.rectangle(8,8,1084,184);x.stroke();s.write_to_png(O+'lounge.png')
s,x=surf(700,180);text(x,'눌러서 1층으로',350,88,86,'#bfe9ff');s.write_to_png(O+'press.png')
s,x=surf(512,170,'#59606e')
for j in range(5):
    for i in range(15):rr(x,10+i*33,10+j*31,28,26,5);x.set_source_rgb(*h('#a7b0c0' if (i+j)%7 else '#8d98ab'));x.fill()
s.write_to_png(O+'keys.png')
for n,t,col in(('z-cctv','서울 CCTV','#3f7fe0'),('z-mail','운영 · 메일','#c98322'),('z-ml','머신러닝','#7a5fd0'),('z-content','콘텐츠','#d0588f'),('z-guest','고객 · 직원','#2a9a78')):
    s,x=surf(700,150);text(x,t,350,74,92,col);s.write_to_png(O+n+'.png')
