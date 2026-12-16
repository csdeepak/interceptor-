const fs=require('fs');
let s=fs.readFileSync('work/camera.cpp','utf8');
let a=s.indexOf('C movingRoad('),b=s.indexOf('struct TrackShot',a)
s=s.slice(0,a)+`
void smoothRoad(){
vector<byte8> dst(road.raw);
for(int y=0;y<road.h;y++){
int radius=y>549?19:14;
C total={};
for(int x=-radius;x<radius;x++)total=total+road.pt(x,y);
for(int x=0;x<road.w;x++){
total=total+road.pt(x+radius,y);
C c=total*(1.f/(radius*2+1));
int k=3*(y*road.w+x);dst[k]=byte8(c.r);dst[k+1]=byte8(c.g);dst[k+2]=byte8(c.b);
total=total-road.pt(x-radius,y);
}
}
road.raw.swap(dst);
}
C roadTex(float x,float y){
float u=wrap(x,1930.f);
auto c=road.at(u,y);if(u<240)c=mix(road.at(1930+u,y),c,sm(0,240,u));return c;}
C movingRoad(float x,float y,float dist,float intensity){
float q=max(0.f,y-550.f);
float xs=x-dist;
float yy=clamp(y,0.f,722.f);
C c=roadTex(xs,yy);
if(q>.01f){
float r=sm(0,8,q);
float div=1.f+q*.0195f;
float xm=(x-360.f)/div-dist+360.f;
C roadgray=roadTex(xm,603+q*.53f);
float luminance=roadgray.gray();
float m=sat(1.f-fabsf(q-100.f)*.29f);
C concrete=C{42,42,46}+lut( (luminance-50.f)*.095f+2.f*sinf(q*.6f)+.8f*sinf(q*1.922f));
float laneLight=sm(9.f,26.f,q);
float length=wrap(xm,590.f);
float line=sm(6,38,length)*sm(211,176,length)*m;
C streetlight=roadTex(xs,560.f+q*.245f);
C d=concrete+C{110,106,97}*line+streetlight*C{.44f,.36f,.27f}*laneLight;
c=mix(c,d,r);
}
return c*C{.79f,.84f,.94f};
}
`+s.slice(b)
s=s.replace('logo.load("work/logo.raw",760,380,4);','logo.load("work/logo.raw",760,380,4);smoothRoad();')
s=s.replace('float lagold','float lagold')
s=s.replace('float shadow=el(dx+165*s,dy+32*s,295*s,52*s);','float shadow=el(dx+176*s,dy+30*s,395*s,68*s);')
s=s.replace('b=b*(1-.73f*shadow);','')
s=s.replace('b=glow(b,C{118,120,106}*el(dx-154*s,dy-54*s,235*s,52*s));',`
float splash=el(dx-270*s,dy-173*s,299*s,92*s);
b=glow(b,C{44,47,44}*(splash*sat(b.gray()*.023f)));
float fore=el(dx-1*s,dy,130*s,20*s),aft=el(dx+410*s,dy+86*s,139*s,21*s);
float shadow2=el(dx+171*s,dy+38*s,308*s,35*s);
b=b*(1-.72f*shadow)*(1-.91f*fore)*(1-.95f*aft)*(1-.57f*shadow2);
`)
s=s.replace('C{195,209,224}','C{140,158,179}').replace('C{184,188,197}','C{140,148,167}');
s=s.replace('float x=856-65*u','float x=847-129*u').replace('float y=303+13*u','float y=309+46*u').replace('x-797,y-344','x-650,y-363');
s=s.replace('float u=(f-180)/45.f;','float u=(f-180)/45.f;').replace('float w=924-110*u;', 'float w=915-155*u;').replace('100+u*27+Y*w/W','150+u*34+Y*w/W')
s=s.replace('float x=841','float x=841');
s=s.replace('float h=2620/d;','float h=2620/d;');
fs.writeFileSync("work/camera.cpp",s)
