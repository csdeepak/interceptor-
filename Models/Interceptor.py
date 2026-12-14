"""Interceptor 650 V3 concept. Run blender -b -P Interceptor.py from output folder. Dimensions below in mm; visual approximation only."""
import bpy as b, math, os
from math import *
from mathutils import Vector,Quaternion
V=Vector
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
def group(name):
 global col
 col=b.data.collections.new(name);s.collection.children.link(col)
def mat(name,c,metal=0,rough=.4,emit=0):
 m=b.data.materials.new(name); m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 rgb=[(i/255)**2.2 for i in bytes.fromhex(c)]+[1]
 m.diffuse_color=rgb;p.inputs['Base Color'].default_value=rgb;p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if emit:p.inputs['Emission Color'].default_value=rgb;p.inputs['Emission Strength'].default_value=emit
 return m
black=mat('Graphite satin','26272b',.52,.34);paint=mat('Midnight tank','232428',.46,.32);gloss=mat('Piano black','101115',.38,.14);rubber=mat('Sidewall','1a1a1c',0,.62);tread=mat('Road blocks','262628',0,.66);steel=mat('Brushed steel','aaaeb1',.84,.28);dark=mat('Gunmetal','515256',.74,.35);silver=mat('Polished aluminium','dedddd',.88,.18);brown=mat('Chestnut','803e24',0,.47);trim=mat('Leather piping','ab6441');strap=mat('Saddle band','592911');led=mat('Halo','dbefff',.1,.2,5);amber=mat('Amber','ff850e',.2,.24,2);red=mat('Tail','ff1510',.1,.23,4);glass=mat('Optical glass','304356',.6,.12);floor=mat('Studio','b5aea6',0,.8)
def put(o,m,name,bev=0,smooth=True):
 o.name=name
 if col not in list(o.users_collection):
  for c in list(o.users_collection):c.objects.unlink(o)
  col.objects.link(o)
 o.data.materials.append(m)
 if smooth and o.type=='MESH':
  for f in o.data.polygons:f.use_smooth=True
 if bev:
  mod=o.modifiers.new('Edge radius','BEVEL');mod.width=bev/1000;mod.segments=3
  o.modifiers.new('Normals','WEIGHTED_NORMAL')
 return o
def geo(name,verts,faces,m,smooth=True,bev=0):
 d=b.data.meshes.new(name);d.from_pydata([V(p)*.001 for p in verts],[],faces);d.update()
 o=b.data.objects.new(name,d);col.objects.link(o);return put(o,m,name,bev,smooth)
def box(p,size,m,r=3,name='Housing',angle=0):
 b.ops.mesh.primitive_cube_add(size=1,location=V(p)*.001);o=b.context.object
 for v in o.data.vertices:v.co=V([v.co[i]*size[i]*.001 for i in range(3)])
 o.rotation_euler.y=radians(angle);return put(o,m,name,r,False)
def rod(a,z,r,m=black,name='Tube',n=24,be=0):
 d=V(z)-V(a);b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r*.001,depth=d.length*.001,location=(V(z)+V(a))*.0005)
 o=b.context.object;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();put(o,m,name,be)
 for f in o.data.polygons:
  if len(f.vertices)>4:f.use_smooth=False
 return o
def ball(p,sz,m,name='Cover'):
 b.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=V(p)*.001)
 o=b.context.object;o.scale=V(sz)*.001;return put(o,m,name)
def path(points,r,m,name='Rail',smooth=True):
 d=b.data.curves.new(name,'CURVE');d.dimensions='3D';d.bevel_depth=r*.001;d.bevel_resolution=3;d.resolution_u=8;d.use_fill_caps=True
 sp=d.splines.new('BEZIER' if smooth else 'POLY')
 if smooth:
  sp.bezier_points.add(len(points)-1)
  for q,p in zip(sp.bezier_points,points):q.co=V(p)*.001;q.handle_left_type=q.handle_right_type='AUTO'
 else:
  sp.points.add(len(points)-1)
  for q,p in zip(sp.points,points):q.co=(*list(V(p)*.001),1)
 o=b.data.objects.new(name,d);col.objects.link(o);return put(o,m,name)
def tor(p,R,r,m,name='Ring',axis='Y'):
 b.ops.mesh.primitive_torus_add(major_segments=80,minor_segments=10,major_radius=R*.001,minor_radius=r*.001,location=V(p)*.001,rotation=(pi/2 if axis=='Y' else 0,pi/2 if axis=='X' else 0,0))
 return put(b.context.object,m,name)
def label(txt,p,size,m,side=-1):
 d=b.data.curves.new('Lettering','FONT');d.body=txt;d.align_x='CENTER';d.align_y='CENTER';d.size=size*.001;d.extrude=.001;d.bevel_depth=.00035;d.space_line=.87
 o=b.data.objects.new('Emblem',d);col.objects.link(o);o.location=V(p)*.001;o.rotation_euler=(pi/2,0,pi if side==1 else 0);return put(o,m,'Emblem')
def loft(name,rings,m,close=False):
 n=len(rings[0]);L=len(rings);faces=[]
 for i in range(L if close else L-1):
  for j in range(n):
   k=(j+1)%n;a=i*n;c=(i+1)%L*n;faces.append((a+j,a+k,c+k,c+j))
 if not close:faces.extend([tuple(reversed(range(n))),tuple(range((L-1)*n,L*n))])
 return geo(name,sum(rings,[]),faces,m)
def wheel(x,z,w):
 group('01  Front wheel' if x<0 else '02  Rear wheel')
 def pt(a,y,r):return (x+r*cos(a),y,z+r*sin(a))
 def revolve(prof,m,name):
  return loft(name,[[pt(a*tau/96,y,r) for y,r in prof] for a in range(96)],m,True)
 h=w*.5
 revolve([(h*cos(t), (z+218)/2+(z-218-14)/2*sin(t)) for t in [tau*i/40 for i in range(40)]],rubber,'Tyre carcass')
 revolve([(-h*.72,230),(h*.72,230),(h*.72,214),(h*.59,207),(-h*.59,207),(-h*.72,214)],black,'Alloy rim')
 verts=[];faces=[]
 for i in range(44):
  for j in range(-2,3):
   base=len(verts)
   for dr in [-4,6]:
    for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]:
     t=(j+v*.445)*.436
     a=(i+.4*(j%2)+u*.43+v*.11*(1 if j>=0 else -1))*tau/44
     verts.append(pt(a,(h+dr)*sin(t),(z+218)/2+((z-232)/2+dr)*cos(t)))
   for face in [(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]:faces.append(tuple(base+k for k in face))
 geo('Staggered tread blocks',verts,faces,tread,False,1.6)
 for side in [-1,1]:
  tor((x,side*h*.71,z),224,4.5,gloss)
  tor((x,side*h*.94,z),256,1.3,tread)
 for i in range(10):
  a=i*tau/10
  rod(pt(a,0,30),pt(a+.105,0,214),13,black,'Cast spoke',8,2)
  rod(pt(a+.06,0,116),pt(a-.065,0,212),7,black,'Split spoke',8)
 rod((x,-80,z),(x,80,z),48,black,'Hub',40,3)
 y=-68 if x<0 else 74;R=160 if x<0 else 120
 revolve([(y-3,R),(y+3,R),(y+3,R-34),(y-3,R-34)],steel,'Brake rotor')
 for i in range(8):
  a=tau*i/8;rod(pt(a,y,35),pt(a+.22,y,R-24),12,dark,'Disc carrier',8)
  rod(pt(a,y-5,52),pt(a,y+5,52),5,silver,'Bolt',6)
 for i in range(40):
  a=tau*i/40;r=R-11-12*(i%2)
  rod(pt(a,y-3.3,r),pt(a,y+3.3,r),3.4,rubber,'Rotor inset',10)
 box((x+R-12,y,z+42),(56,42,89),black,12,'Caliper',22)
 rod((x,-116,z),(x,116,z),13,steel,'Axle')
wheel(-700,322,120);wheel(700,325,156)
def fender(x,z,R,width,a1,a2):
 rings=[]
 for i in range(41):
  a=radians(a1+(a2-a1)*i/40)
  rings.append([(x+(R+dr-26*(u/5)**2)*cos(a),width*u/5,z+(R+dr-26*(u/5)**2)*sin(a)) for dr in [0,6] for u in (range(-5,6) if dr==0 else range(5,-6,-1))])
 loft('Curved mudguard',rings,paint)
group('03  Chassis and suspension')
fender(-700,322,354,70,30,128);fender(700,325,387,88,49,136)
for k in [-1,1]:
 y=k*96
 path([(-385,y,774),(-404,y,652),(-299,y,231),(-190,y,184),(167,y,190),(225,y,381),(167,y,675)],18,gloss,'Cradle')
 path([(-382,y,729),(73,y,685),(480,y,694),(902,y,700)],17,gloss,'Seat rail')
 rod((210,y,321),(495,y,697),16,black)
 rod((180,k*111,323),(710,k*111,325),31,black,'Swingarm',10,4)
 a=V((691,k*136,328));d=V((502,k*136,690))-a
 rod(a,a+d,14,steel,'Damper');rod(a+d*.68,a+d*.94,29,dark,'Shock body',36,3)
 u=d.normalized().cross(V((0,1,0)));v=V((0,1,0))
 path([a+d*(.08+.7*i/240)+32*(u*cos(i*pi/12)+v*sin(i*pi/12)) for i in range(241)],5.5,gloss,'Coil spring',False)
 for t in [0,.08,.8,1]:
  p=a+d*t;rod(p,p+d*.036,34 if t not in (0,1) else 22,steel,'Collar',32,2)
 a=V((-700,k*98,322));d=V((260,0,554))
 rod(a-d*.045,a+d,21,steel,'Fork stanchion');rod(a-d*.045,a+d*.43,30,black,'Fork slider',32,4)
 rod(a+d*.43,a+d*.8,28,rubber,'Gaiter')
 for i in range(14):rod(a+d*(.43+.026*i),a+d*(.447+.026*i),34,rubber,'Fork rib',32,3)
 for t in [.8,.98]:
  p=a+d*t;rod((p.x,-118,p.z),(p.x,118,p.z),24,black,'Yoke')
 points=[(181,659),(464,659),(332,458),(244,458)]
 verts=[(x,y*k,z) for y in (86,127) for x,z in points]
 geo('Triangular side cover',verts,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],paint,False,17)
 rod((139,k*108,680),(221,k*108,341),14,gloss)
 rod((122,k*125,324),(206,k*162,309),16,dark)
 rod((382,k*95,503),(431,k*159,383),13,dark)
 rod((421,k*150,386),(548,k*154,326),10,dark)
 for x in [116,431]:
  z=300 if x==116 else 383
  rod((x-29,k*149,z+5),(x+32,k*149,z+5),23,black,'Peg mount',8)
 for x in [290,536]:
  rod((x,k*100,320),(x,k*194,245 if x==290 else 295),11,black,'Exhaust hanger')
 label('INTERCEPTOR\n650',(314,k*130,590),27,gloss,k)
 for x,z in [(114,300),(431,383)]:
  rod((x,k*90,z),(x,k*225,z),14,dark,'Footpeg')
  rod((x,k*160,z),(x,k*222,z),19,rubber,'Footrest')
rod((-393,0,706),(430,0,673),35,black)
group('04  Parallel twin and exhausts')
box((-64,0,342),(419,338,248),black,80,'Crankcase')
for k in [-1,1]:
 rod((-93,k*137,347),(-93,k*195,347),118,black,'Engine case',64,12)
 rod((-93,k*180,347),(-93,k*201,347),88,paint,'Cover',64,7)
 label('ROYAL\nENFIELD',(-93,k*204,347),26,dark,k)
 for i in range(9):
  a=i*tau/9;x=-93+102*cos(a);z=347+102*sin(a)
  rod((x,k*193,z),(x,k*200,z),5,steel,'Case bolt',6)
 box((-155,79*k,542),(178,142,218),black,25,'Cylinder',-12)
 for i in range(10):
  z=462+i*18;x=-137-i*3.8
  box((x,82*k,z),(211,164,9),dark if i%3 else steel,4,'Fin',-12)
 box((-177,k*84,647),(211,166,72),black,31,'Cam cover',-10)
 path([(-266,k*91,579),(-352,k*112,508),(-310,k*143,313),(-231,k*174,192),(40,k*183,188),(268,k*199,220)],24,black,'Exhaust header')
 a=V((232,k*197,212));d=V((685,k*33,162))
 for t,l,r in [(0,.18,33),(.12,.08,43),(.18,.82,63)]:
  rod(a+d*t,a+d*(t+l),r,black,'Silencer',48,7)
 rod(a+d,a+d*1.014,45,dark,'End cap',48);rod(a+d*1.014,a+d*1.018,32,rubber,'Outlet')
box((78,0,553),(146,215,116),dark,28,'Intake')
for y in [-105,105]:rod((-66,y,556),(150,y,556),41,black,'Intake manifold')
rod((184,-138,330),(184,138,330),26,steel)
for z in [269,380]:rod((182,-88,z),(700,-88,z),6,dark,'Chain')
rod((700,-96,325),(700,-87,325),68,dark,'Sprocket',32,3)
group('05  Tank and trim')
def power(t,e):return copysign(abs(t)**e,t)
def section(x,w,top,bottom,extra=0):
 return [(x,(w+extra)*power(cos(a*tau/64),.78),(top+bottom)/2+((top-bottom)/2+extra)*power(sin(a*tau/64),.79)) for a in range(64)]
profile=[(-407,16,799,744),(-394,75,845,720),(-358,134,902,700),(-290,171,943,690),(-218,184,957,688),(-137,187,954,688),(-82,185,945,688),(-62,184,941,688),(-48,182,938,688),(-28,180,933,688),(39,169,911,689),(104,149,873,693),(157,126,823,699),(184,98,772,706),(190,57,754,716)]
tank=loft('Sculpted fuel tank',[section(*p) for p in profile],paint)
tank.data.materials.append(gloss)
for f in tank.data.polygons:
 if f.index//64 in (6,8):f.material_index=1
mod=tank.modifiers.new('Tank curvature','SUBSURF');mod.levels=2;mod.render_levels=2
rod((-219,0,947),(-219,0,969),46,steel,'Filler cap',48,4)
tor((-219,0,967),37,2,black,axis='Z')
for k in [-1,1]:
 label('ROYAL\nENFIELD',(-218,k*189,814),38,gloss,k)
 o=ball((55,k*160,783),(96,23,57),rubber,'Knee pad');o.rotation_euler.z=-k*.26
 for i in range(-4,5):
  x=55+i*16;y=k*(181-i*4.2-7*(i/4)**2);h=44-1.6*i*i
  rod((x-6,y+k*2,783-h),(x+6,y-k*2,783+h),2,black,'Pad rib')
group('06  Chestnut bench and tail')
box((531,0,729),(710,292,62),brown,29,'Flat bench')
for i in range(15):
 x=204+i*46.6
 box((x,0,751),(47,288,33),brown,16,'Leather rib')
for k in [-1,1]:
 path([(180,k*117,738),(206,k*146,738),(852,k*146,738),(884,k*117,738)],2.6,trim,'Piping',False)
for x,w,m in [(608,42,strap),(590,2,trim),(626,2,trim)]:
 path([(x,-149,703),(x,-148,747),(x,-135,767),(x,-83,770),(x,83,770),(x,135,767),(x,148,747),(x,149,703)],w/2 if w<10 else 1,m,'Stitching')
box((608,0,738),(42,300,68),strap,12,'Passenger strap')
path([(797,-137,691),(876,-127,691),(897,-89,691),(897,89,691),(876,127,691),(797,137,691)],7,red,'Tail LED')
box((980,0,565),(10,176,102),dark,4,'Plate',-22)
rod((877,0,645),(986,0,569),9,black)
for k in [-1,1]:
 rod((676,k*83,684),(791,k*74,658),10,black,'Fender stay')
 rod((504,k*94,678),(503,k*142,678),18,steel,'Shock mounting stud')
 rod((700,k*95,326),(700,k*149,326),15,black,'Rear stud')
 rod((880,k*85,700),(879,k*133,676),10,black,'Signal stay')
group('07  Cockpit and lighting')
rod((-553,0,768),(-650,0,768),94,black,'Lamp shell',64,16)
rod((-648,0,768),(-661,0,768),89,glass,'Lens',64)
tor((-658,0,768),90,4,silver,'Bezel','X');tor((-664,0,768),78,5,led,'Halo','X')
for z in [734,802]:
 rod((-657,0,z),(-671,0,z),26,dark,'Projector')
 ball((-671,0,z),(10,21,21),glass);tor((-675,0,z),20,2,led,'DRL','X')
box((-665,0,768),(12,158,9),black)
for k in [-1,1]:
 rod((-552,k*95,761),(-607,k*65,767),13,black)
 for x,z,sign in [(-606,765,-1),(876,676,1)]:
  rod((x,k*92,z),(x,k*184,z),8,black)
  rod((x,k*182,z),(x+sign*31,k*182,z),22,black,'Indicator',32,4)
  ball((x+sign*32,k*182,z),(8,18,18),amber)
 rod((-508,k*57,863),(-477,k*57,939),49,black,'Gauge',40,4)
 rod((-479,k*57,935),(-475,k*57,944),49,steel,'Gauge bezel',40)
 rod((-475,k*57,944),(-473,k*57,948),44,glass)
 rod((-445,k*41,865),(-416,k*41,917),14,black)
 path([(-417,0,917),(-416,k*123,917),(-404,k*209,965),(-363,k*383,971)],12,gloss,'Handlebar')
 rod((-394,k*260,967),(-361,k*386,972),18,rubber,'Grip')
 box((-396,k*252,967),(64,49,55),black,8,'Switchgear')
 path([(-405,k*248,970),(-458,k*287,966),(-445,k*373,961)],6,black,'Lever')
 rod((-361,k*383,971),(-377,k*428,1062),8,black,'Mirror arm')
 rod((-388,k*425,1063),(-365,k*425,1063),56,black,'Bar end mirror',48,6)
 rod((-365,k*425,1063),(-363,k*425,1063),50,steel)
 path([(-393,k*246,956),(-485,k*205,880),(-495,k*104,732),(-564,k*104,454)],4,rubber,'Cable')
group('08  Stand')
box((91,0,452),(143,200,84),black,21,'Transmission')
for k in [-1,1]:
 path([(-50,k*90,560),(36,k*142,537),(152,k*132,558),(205,k*75,611)],12,rubber,'Inlet hose')
 path([(-294,k*74,621),(-331,k*75,672),(-233,k*60,682)],6,black,'Ignition lead')
 rod((-420,k*54,754),(-345,k*88,714),24,black,'Headstock')
 rod((0,k*99,404),(168,k*87,356),37,black,'Gearbox')
 for i in range(5):
  rod((112,k*(163+i*12),300),(112,k*(169+i*12),300),21,black,'Grip band')
for x in range(190,699,14):
 for z in (269,380):rod((x,-94,z),(x,-96,z),3.5,steel,'Chain roller',8)

rod((131,-105,232),(233,-310,7),11,black);box((238,-311,6),(70,41,10),black)
# Make curve and text geometry portable.
b.ops.object.select_all(action='SELECT')
b.context.view_layer.objects.active=tank
b.ops.object.convert(target='MESH')
b.ops.object.transform_apply(location=False,rotation=True,scale=True)
b.ops.object.editmode_toggle();b.ops.mesh.select_all(action='SELECT');b.ops.mesh.normals_make_consistent(inside=False);b.ops.object.editmode_toggle()
b.ops.object.select_all(action='DESELECT')
b.ops.export_scene.gltf(filepath=os.path.abspath('Interceptor.glb'),export_format='GLB',export_yup=True)
group('09  Studio')
box((0,0,-14),(200000,200000,24),floor,0,'Ground')
def aim(o,p):o.rotation_euler=(V(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(p,w,size):
 b.ops.object.light_add(type='AREA',location=p);o=b.context.object;o.data.energy=w;o.data.shape='DISK';o.data.size=size;aim(o,(0,0,.5))
light((-1.6,-2.2,3.4),180,3);light((1.8,1.3,2.6),230,2);light((1,-3,1),45,2)
s.world=b.data.worlds.new('Daylight');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.42,.42,.42,1)
b.ops.object.camera_add(location=(-2.75,-4.35,1.55));s.camera=b.context.object;aim(s.camera,(0,0,.535));s.camera.data.lens=78
s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.use_denoising=False;s.cycles.max_bounces=4;s.render.resolution_x=1536;s.render.resolution_y=1000;s.render.resolution_percentage=100
s.render.filepath=os.path.abspath('Preview.png')
for area in b.context.screen.areas:
 if area.type=='VIEW_3D':
  area.spaces.active.region_3d.view_perspective='CAMERA';area.spaces.active.overlay.show_overlays=False;area.spaces.active.shading.color_type='MATERIAL'
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Interceptor.blend'),compress=True)
b.ops.render.render(write_still=True)
