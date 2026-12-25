import cairocffi as c, math,re
src=open('../../frontend/lib/brand-mark.ts').read()
P=re.search(r'D_MARK_PATH\s*=\s*\n?\s*"([^"]+)"',src).group(1); W=float(re.search(r'D_MARK_WIDTH\s*=\s*([\d.]+)',src).group(1))
def path(x,d):
    t=re.findall(r'[A-Za-z]|-?\d*\.?\d+',d);i=0;cmd=None;cur=(0,0);st=(0,0)
    while i<len(t):
        if t[i].isalpha(): cmd=t[i];i+=1
        if cmd in 'Zz': x.close_path();cur=st;continue
        rel=cmd.islower();C=cmd.upper();n={'M':2,'L':2,'H':1,'V':1,'C':6,'Q':4}[C];v=[float(a) for a in t[i:i+n]];i+=n
        ox,oy=cur if rel else (0,0)
        if C=='H':v=[v[0]+ox,cur[1]]
        elif C=='V':v=[cur[0],v[0]+oy]
        else:v=[a+(ox if k%2==0 else oy) for k,a in enumerate(v)]
        if C=='M':x.move_to(*v);st=tuple(v);cmd='l' if rel else 'L'
        elif C=='C':x.curve_to(*v)
        elif C=='Q':
            q=v;x.curve_to(cur[0]+2/3*(q[0]-cur[0]),cur[1]+2/3*(q[1]-cur[1]),q[2]+2/3*(q[0]-q[2]),q[3]+2/3*(q[1]-q[3]),q[2],q[3])
        else:x.line_to(*v)
        cur=tuple(v[-2:])
h=lambda s:[int(s[i:i+2],16)/255 for i in(1,3,5)]
def pad(name,inner,outer,ds=3.2):
    s=c.ImageSurface(c.FORMAT_ARGB32,640,640);x=c.Context(s);R=318
    g=c.RadialGradient(320,320,0,320,320,R);g.add_color_stop_rgb(0,*h(inner));g.add_color_stop_rgb(1,*h(outer))
    x.arc(320,320,R,0,7);x.set_source(g);x.fill()
    for r,w,a in((296,26,.18),(296,14,.45),(296,6,1),(254,2,.5)):
        x.arc(320,320,r,0,7);x.set_line_width(w);x.set_source_rgba(*h('#7fe3ff'),a);x.stroke()
    x.translate(320-W*ds/2-4,320-50*ds);x.scale(ds,ds)
    path(x,P);x.set_source_rgba(*h('#6fd0ff'),.25);x.set_line_width(7);x.stroke()
    path(x,P);g=c.LinearGradient(0,0,0,100);g.add_color_stop_rgb(0,*h('#a5ecff'));g.add_color_stop_rgb(1,*h('#4a9bff'));x.set_source(g);x.fill()
    s.write_to_png(f'tex/{name}.png')
pad('rug','#24375f','#111d38');pad('pad','#2a6fc9','#122a55',3.0)
s=c.ImageSurface(c.FORMAT_ARGB32,900,480);x=c.Context(s);x.set_source_rgb(*h('#0e2442'));x.paint()
x.set_source_rgb(*h('#8fdcff'));x.select_font_face('sans-serif',0,1);x.set_font_size(44);x.move_to(255,66);x.show_text('STRATEGY MEETING')
x.set_line_width(4)
def box(a,b,w,hh):x.rectangle(a,b,w,hh);x.set_source_rgba(*h('#3f9be0'),.18);x.fill_preserve();x.set_source_rgba(*h('#59b8f5'),.8);x.stroke()
box(40,100,240,150);box(40,280,240,160);box(620,100,240,340);box(310,100,280,340)
x.move_to(60,220)
for i,y in enumerate((190,205,150,170,125)):x.line_to(100+i*40,y)
x.set_source_rgb(*h('#7fe3ff'));x.stroke()
for i,b in enumerate((60,100,75,120,90)):x.rectangle(64+i*40,425-b,24,b);x.fill()
pts=[(450,150),(360,230),(540,230),(360,350),(540,350),(450,270)]
for a in pts[:5]:x.move_to(*a);x.line_to(*pts[5])
x.stroke()
for a in pts:x.arc(*a,22,0,7);x.set_source_rgb(*h('#4a9bff'));x.fill()
x.set_source_rgb(*h('#7fe3ff'))
for i,w in enumerate((180,120,200,150,90,170)):x.rectangle(640,130+i*48,w,16);x.fill()
s.write_to_png('tex/board.png')
