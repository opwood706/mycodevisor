exec(open('tex.py').read().split('random.seed(4)')[0])
import random;random.seed(9)
s,x=surf(900,200,'#22345f');text(x,'제1회의실',450,100,120,'#ffffff');s.write_to_png(O+'r1.png')
s,x=surf(1060,180);
g=c.LinearGradient(0,0,0,180);g.add_color_stop_rgb(0,*h('#e9fbff'));g.add_color_stop_rgb(1,*h('#b5ecfa'));x.set_source(g);x.paint();text(x,'제2회의실 · 누구나',530,90,96,'#17294d');s.write_to_png(O+'r2.png')
s,x=surf(1300,380,'#10264a')
text(x,'오늘의 업무 현황',230,48,38,'#bfe6ff')
for i,(t,k) in enumerate((('수집','#5fd0ff'),('분석','#8f9bff'),('설계','#ffd166'),('보고','#5fe0b0'))):
    a=60+i*205;rr(x,a,100,160,90,14);x.set_source_rgba(*h(k),.25);x.fill_preserve();x.set_source_rgb(*h(k));x.set_line_width(4);x.stroke();text(x,t,a+80,145,38,'#ffffff')
    if i<3:x.move_to(a+168,145);x.line_to(a+196,145);x.set_source_rgb(*h('#8fdcff'));x.stroke()
for i,(w,k) in enumerate(((620,'#5fd0ff'),(470,'#8f9bff'),(700,'#5fe0b0'))):
    rr(x,60,232+i*44,770,18,9);x.set_source_rgba(1,1,1,.1);x.fill();rr(x,60,232+i*44,w,18,9);x.set_source_rgb(*h(k));x.fill()
rr(x,900,40,350,300,16);x.set_source_rgba(*h('#5fb4ff'),.14);x.fill()
for i in range(8):v=random.randint(60,220);rr(x,930+i*38,315-v,24,v,5);x.set_source_rgb(*h('#5fd0ff' if i%2 else '#7f9cff'));x.fill()
s.write_to_png(O+'r2wall.png')
