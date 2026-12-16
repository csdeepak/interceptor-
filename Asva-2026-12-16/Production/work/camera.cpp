#include <cstdio>
#include <cstdlib>
#include <vector>
#include <cmath>
#include <algorithm>
#include <cstdint>
#include <fcntl.h>
#include <io.h>
#include <omp.h>
using namespace std;
typedef unsigned char byte8;
const int W=1920,H=864;
constexpr float pi=3.141592654f;
struct C{float r=0,g=0,b=0;
C operator+(const C&d)const{return {r+d.r,g+d.g,b+d.b};}
C operator-(const C&d)const{return {r-d.r,g-d.g,b-d.b};}
C operator*(float v)const{return {r*v,g*v,b*v};}
C operator*(C d)const{return {r*d.r,g*d.g,b*d.b};}
float gray()const{return .27f*r+.61f*g+.12f*b;}
};
float sat(float a){return min(1.f,max(0.f,a));}
float sq(float x){return x*x;}
float sm(float k,float b,float a){float u=sat((a-k)/(b-k));return u*u*(3-2*u);}
float g(float x){return 1.f/(1+sq(x));}
float el(float x,float y,float a,float b){return 1/(1+sq(x/a)+sq(y/b));}
C lut(float f){return {f,f,f};}
C mix(C a,C b,float f){return a+(b-a)*f;}
C glow(C c,C ray){return c+ray*(lut(1)-c*.00325f);}
struct Img{
int w=0,h=0,n=0; vector<byte8> raw;
void load(const char* name,int x,int y,int z=3){
w=x;h=y;n=z;raw.resize(x*y*z);
if(!name)return;FILE*f=fopen(name,"rb"); if(!f||fread(raw.data(),1,raw.size(),f)!=raw.size()){fprintf(stderr,"bad file %s\n",name);exit(2);}fclose(f);}
C rgb(const byte8*p)const{return {p[0]*1.f,p[1]*1.f,p[2]*1.f};}
C at(float x,float y,float *alpha=nullptr) const{
x=clamp(x,0.f,w-1.002f);y=clamp(y,0.f,h-1.002f);
int ix=int(x),iy=int(y);float u=x-ix,v=y-iy;
auto p=raw.data()+n*(ix+iy*w),q=p+n*w;
if(alpha)*alpha=((p[3]*(1-u)+p[3+n]*u)*(1-v)+(q[3]*(1-u)+q[3+n]*u)*v)/255.f;
return mix(mix(rgb(p),rgb(p+n),u),mix(rgb(q),rgb(q+n),u),v);}
C pt(float x,float y)const{return rgb(raw.data()+n*(clamp(int(x),0,w-1)+w*clamp(int(y),0,h-1)));}
C soft(float x,float y,float a)const{
if(a<=.25f)return at(x,y);C r=at(x,y)*2.f;
for(int i=0;i<12;i++){float t=i*2.399963f,rr=sqrtf((i+1)/12.f)*a;r=r+at(x+cosf(t)*rr,y+sinf(t)*rr);}return r*(1.f/14);}
};
Img night,front,parts,motor,live,road,rider,run,street,glove,logo;
C glare(float x,float y,float w,float a,C col){
float d=(x*x+y*y)/(w*w);float v=1/(1+d);
return col*(a*(v*.56f+v*v*1.2f+.08f*el(x,y,w*8,w*.042f)+.14f*el(x,y,w*3.2f,w*.38f)));}
C car(int frame,float x,float y,C back){
// Use a moving edge matte on the trailing lamp of the recorded car.
float sy=52+y*.972f,sx=25+x*.97f,lag=max(0.f,(frame-108.f)/24.f);
float off=(frame-108)*109.58f+lag*lag*610;
if(frame>=105){
float cut=1460+135*sm(-10,110,sy)-55*sm(188,314,sy)-110*sm(290,615,sy)+158*sm(620,860,sy);
sx+=off;
float mask=sm(cut+23,cut-24,sx);
if(mask==0)return back;
C ca=live.at(sx,sy)*C{.98f,.975f,.958f};
ca=mix(ca,live.at(sx-31,sy),.28f);
return mix(back,ca,mask);}
return live.at(sx,sy)*C{1,1.02f,1.05f};
}
C plaza(float t,float X,float Y){
float u=(t-4.5f)/3.f;
float x=836+(X-960)*(.869f-.017f*u)+9*u;
float y=519+(Y-432)*(.869f-.017f*u)-2*u;
// Distant facade and nearer gate have independent motion in the tracking shot
float far=sm(775,624,x)*sm(680,460,y)*sm(20,90,x);
float xx=x+far*35*(1-u);
float yy=y+far*5*u;
C c=night.at(xx*1.5f,yy*1.5f);
if(far>.001f&&y>387&&y<475){
float k=sm(385,420,y)*sm(477,444,y)*far;
float v=fmodf(xx+415*u+1510,698.f);
C z=night.at((59+v*.738f)*1.5f,yy*1.5f);if(v<143)z=mix(night.at((59+(698+v)*.738f)*1.5f,yy*1.5f),z,sm(0,143,v));
c=mix(c,z,.86f*k);
float cx=780-920*u;
c=glow(c,C{194,33,10}*(far*el(x-cx,y-438,56,4)));}
float flick=.85f+.12f*sinf(t*2.2f);
c=glow(c,glare(x-1243,y-435,47,flick,C{66,1,0}));
c=glow(c,glare(xx-240,yy-153,36,.28f,C{124,75,28}));
return c*C{.976f,1.025f,1.11f};}
C film(int f,float X,float Y){
float t=f/24.f;
if(f<60){
float u=t/2.5f;
float w=404+155*u;
float x=946+69*u+(X-960)*w/W;
float y=313+6*sinf(t*1.8f)+(Y-432)*w/W;
float fade=sm(.16f,.95f,t);
C c=front.soft(x*3,y*3,(1-fade)*14.f);
float h=sm(.79f,.84f,t);
float r=el(x-981,y-311,66,65);
c=c*(.58f+.31f*fade+.10f*h)*C{.93f,1.005f,1.09f};
if(r>.42f)c=c*(1.f-(1-h)*sm(.42f,.54f,r)*.91f);
c=glow(c,glare(x-981,y-307,50,h*(.34f+.7f*g((t-.87f)*10)),C{95,116,130}));
return c*sm(-.04f,.61f,t);
}
if(f<180){
C n=f<105?C{}:plaza(t,X,Y);
return f<=124?car(f,X,Y,n):n;}
if(f<225){float u=(f-180)/45.f;
float w=915-155*u;
return live.at(765+X*w/W,150+u*34+Y*w/W)*C{1.075f,1.036f,1.0f};}
if(f<255){float u=(f-225)/30.f;
float w=895-75*u;
return live.at(785+54*u+X*w/W,5+u*33+Y*w/W)*C{1.11f,1.075f,1.01f};}
if(f<285){
float u=(f-255)/30.f,w=1290-140*u;
float x=891+127*u+(X-960)*w/W;
float y=462+47*u+(Y-432)*w/W;
return glove.at(x,y)*C{.95f,.99f,1.05f};}
if(f<315){
float u=(f-285)/30.f,w=552-48*u;
float x=813+105*u+(X-960)*w/W;
float y=556+57*u+(Y-432)*w/W;
C c=parts.at(3*x,3*y);
return c*(1.f+.05f*sinf(4*t))*C{1.06f,1.04f,1.07f};}
if(f<330){
float u=(f-315)/15.f;
return motor.at(3*(596+25*u+(X-960)*.232f),3*(445-13*u+(Y-432)*.232f))*1.06f;}
float u=(f-330)/30.f;
float x=847-129*u+(X-960)*(.23f+.088f*u);
float y=309+46*u+(Y-432)*(.23f+.088f*u);
C c=parts.at(3*x,3*y);
c=glow(c,glare(x-650,y-363,48,sm(.72f,1.01f,u),C{196,169,123}));
return c;}

float wrap(float a,float l){return a-l*floorf(a/l);}
float reflect(float a,float l){return l-fabsf(wrap(a,2*l)-l);}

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
struct TrackShot{
float scale,cx,cy,dist,time,vel,phase,height,light,shift,heave;
TrackShot(float t){
time=t-15;
float u=time/2.5f;
if(t<17.5f){scale=1.61f-u*.16f;cx=401+337*u;cy=858-100*u;}
else if(t<20.625f){float q=(t-17.5f)/3.125f;scale=.638f+.069f*q;cx=424+246*q;cy=609+4*sinf(q*5);}
else {float q=(t-20.625f)/1.25f;scale=1.845f+.19f*q;cx=692+85*q;cy=341-33*q;}
dist=810*time+44*time*time;
vel=810+88*time;
height=cy+432/scale;
phase=(time*8.2f+time*time*.52f)*pi;
shift=3.8f*sinf(t*8.7f)+4.6f*sinf(t*3.2f);
heave=1.5f*sinf(time*20)+1.2f*sinf(time*11.88f)+.91f*sinf(time*34);
light=.77f+.085f*sinf(time*2.31f)+.28f*sq(g((reflect(dist-545,1490)-120.f)/241.f));}
C shade(float X,float Y) const{
float wx=cx+(X-960)/scale,wy=cy+(Y-432)/scale;
float ry=663+(wy-1140)*.55f, rx=wx*.56f+43;
C bg=movingRoad(rx,ry,dist,vel/1310.f);
float ground=1140+heave;
if(wy>910){
float d=(wy-ground);
float body=el(wx-650,d+20,585,42);
float tire1=el(wx-219,d,134,10),tire2=el(wx-1068,d,139,9);
float occlusion=(1-.65f*body)*(1-.88f*tire1)*(1-.88f*tire2);
bg=bg*occlusion;
bg=glow(bg,C{57,58,48}*el(wx+408,d-2,386,39));}
float x=wx,y=wy-heave;
float pitch=.005f*sinf(4.8f*time)+.009f*(g((time-2.48f)*15)+g((time-6.23f)*12));
float torso=sm(727,294,y);
float nod=sin(time*4.03f)*.017f+.037f*g((time-2.55f)*5)-.033f*g((time-6.f)*4);
x+=torso*(shift+nod*(y-535));
y-=torso*(heave*.94f+2.8f*sinf(time*8.f)+nod*(x-743));
y+=(x-623)*pitch*sm(1090,740,y);
float a=0;
if(x>=0&&x<1285&&y>15&&y<1222){
C r=rider.at(x,y,&a);
bool frontwheel=x<530;
float xx=x-(frontwheel?216:1066),yy=y-(frontwheel?940:934);
float rr=xx*xx+yy*yy;
if(rr>7850&&rr<25200){
float rad=sqrtf(rr);
float rrmax=frontwheel?134.f:138.f;
float z=sm(87,95,rad)*sm(rrmax,rrmax-8,rad);
if(frontwheel)z*=sm(30,49,fabsf(xx+yy*.44f-6))+sm(5,23,yy);
else z*=sm(0,15,yy)+(1-sm(0,15,yy))*sm(105,120,xx);
z=sat(z)*sm(50,15,fabsf(rad-111));
if(z>.001f){
float theta=atan2f(yy,xx)+phase,sh=.59f+.12f*sinf(theta*12)+.05f*sinf(theta*24-.52f);
r=mix(r,C{45,41,39}*(.78f+.15f*yy/136.f+.14f*sinf(theta*12)),z);
a+=(sh-a)*z;}
}
if(rr>110*110&&rr<201*201)r=r*(1+.055f*sinf(phase*5+xx*.036f+yy*.029f));
float spec=sq(g((x+320-dist*.86f+1300*floorf((dist*.86f-x+330)/1300))/180.f));
C lightcol=C{.98f,1.012f,1.12f}*light+C{.41f,.245f,.10f}*spec;
r=r*lightcol;
if(y<297&&y>173&&x>642&&x<850){
float visor=sm(1,.76f,sq((x-731)/99)+sq((y-227)/56));
float ref=reflect((x-610)*10+dist*1.3f,2170);
r=glow(r,road.at(ref,188+(y-222)*3)*(.28f*visor));}
bg=mix(bg,r,a);}
bg=glow(bg,glare(wx-276,wy-588,45,.91f,C{102,112,119}));
bg=glow(bg,glare(wx-1079,wy-696,29,.9f,C{66,1,0}));
float occl=0;
for(float t0:{.13f,2.46f,4.93f,6.79f}){
float at=(time-t0)*8400;
float mask=sm(303,41,fabsf(X-966-at+.038f*Y));
occl+=mask*.75f;}
return mix(bg,C{9,11,14},sat(occl));}
};
C highway(float t,float X,float Y){
float u=t-21.875f;
float tilt=sm(24.22f,24.91f,t);
float sc=.663f+.023f*sm(0,2.5f,u)+.098f*tilt;
float xx=660+sc*(X-960)+224*tilt;
float yy=411+sc*(Y-432)+28*tilt;
float pan=sat((t-24.23f)*4.25f)*sm(25.2f,24.66f,t);
C b=street.at(xx,yy);
if(pan>0){C s=C{};for(int i=-4;i<=4;i++)s=s+street.pt(xx+i*pan*2.7f,yy);b=s*(1.f/9);}
b=b*C{.795f,.89f,.99f};
if(t>24.98f)return b;
float d=3.1f+11.9f*(24.65f-t);
d=max(d,.8f);
float h=2620/d;
float s=h/1380;
float ax=324+.865f*h;
float ay=432+.456f*h;
float dx=xx-ax,dy=yy-ay;
float ox=ax+174*s,oy=ay-69*s;
float shadow=el(dx+176*s,dy+30*s,395*s,68*s);


float splash=el(dx-270*s,dy-173*s,299*s,92*s);
b=glow(b,C{44,47,44}*(splash*sat(b.gray()*.023f)));
float fore=el(dx-1*s,dy,130*s,20*s),aft=el(dx+410*s,dy+86*s,139*s,21*s);
float shadow2=el(dx+171*s,dy+38*s,308*s,35*s);
b=b*(1-.72f*shadow)*(1-.91f*fore)*(1-.95f*aft)*(1-.57f*shadow2);

float lean=.019f*sinf(3.45f*u)+.015f;
float x=682+(dx+dy*lean)/s;
float y=1393+(dy-dx*lean)/s;
float move=.005f*h*sinf(14*u);
float hx=ax+s*(-22+776*lean);
float hy=ay-s*773+move;
y-=move/s*sm(1380,850,y);
x+=sm(570,190,y)*5*sinf(u*6);
if(x>=0&&y>=0&&x<1121&&y<1401){
float alpha=0;C a=run.at(x,y,&alpha);
float z=.60f+.30f*g((d-16.f)/2.7f)+.27f*g((d-6.4f)/2.4f);
a=a*C{1.01f,.985f,1.03f}*z;
b=mix(b,a,alpha);}
float fq=.84f+g((d-7)/2.1f);
b=glow(b,glare(xx-hx,yy-hy,3+93*s,fq,C{140,158,179}));
b=glow(b,glare(xx-hx,yy-hy,2+32*s,1.13f,C{140,148,167}));
return b;}

C finalshot(float t,float X,float Y){
float u=sm(25,30.5f,t);
float w=1901.f+62*u;
float x=698+(X-960)*w/W-16*u;
float y=502+(Y-432)*w/W-6*u;
float xx=x;
if(xx<570)xx=x+.000401f*sq(570.f-x);
C c=front.at(xx*3,y*3);
float left=sm(895,95,x);
c=c*(1-.52f*left)*C{.946f,1.007f,1.028f};
c=glow(c,glare(x-977,y-311,48,.44f,C{94,106,114}));
float k=sm(26.08f,27.05f,t);
float tx=380+(X-511)*(.96f-.024f*k),ty=190+(Y-439+8*k);
if(tx>=0&&tx<759&&ty>=0&&ty<379){
float a=0;C letter=logo.at(tx,ty,&a);
float sh=ty<91?sm(26.15f,26.94f,t):(ty>285?sm(27.12f,27.68f,t):sm(26.45f,27.50f,t));
c=mix(c,letter,a*sh);}
return c*sm(29.99f,29.23f,t);}
uint32_t hash32(uint32_t x){x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;return x;}
int main(int argc,char**argv){
_setmode(_fileno(stdout),_O_BINARY);omp_set_num_threads(7);
front.load("work/front.raw",5016,2823);night.load("work/night.raw",2508,1412);
motor.load("work/motor.raw",5016,2823);parts.load("work/parts.raw",5016,2823);live.load(nullptr,1918,934);
street.load("work/street.raw",1672,941);glove.load("work/glove.raw",1672,941);
rider.load("work/rider.raw",1286,1223,4);run.load("work/run.raw",1122,1402,4);road.load("work/road.raw",2172,724);
logo.load("work/logo.raw",760,380,4);smoothRoad();
FILE *fp=fopen("work/live.rgb","rb");int last=-1;
int skip=argc>1?atoi(argv[1]):1;
int start=argc>2?atoi(argv[2]):0;
int end=argc>3?atoi(argv[3]):720;
vector<byte8> dst(W*H*3);
for(int f=start;f<end;f+=skip){
float t=f/24.f;
int frame=-1;
if(f>=60&&f<=124)frame=f>=105?82:int(roundf(4+(f-60)*1.625f));
else if(f>=180&&f<225)frame=192+int((f-180)*1.25f);
else if(f>=225&&f<255)frame=142+int((f-225)*1.25f);
if(frame>=0&&frame!=last){_fseeki64(fp,int64_t(frame)*int64_t(live.raw.size()),SEEK_SET);if(fread(live.raw.data(),1,live.raw.size(),fp)!=live.raw.size())return 3;last=frame;}
TrackShot shot(t);
float jitter=(f>=255&&f<525)?1.52f:.53f;
if(f>=600)jitter=.24f;
float vx=jitter*(.85f*sinf(t*23.51f)+1.071f*sinf(t*14.24f)+.45f*sinf(t*40.85f));
float vy=jitter*(.62f*sinf(t*26.46f)+1.34f*sinf(t*13.258f)+.50f*sinf(t*47.99f));
float shutter=0;
if(f>=591&&f<=599)shutter=.0075f;
#pragma omp parallel for schedule(static)
for(int y=0;y<H;y++){
for(int x=0;x<W;x++){
float X=x+vx,Y=y+vy;
C c;
if(f<360)c=film(f,X,Y);
else if(f<525)c=shot.shade(X,Y);
else if(f<600){
c=highway(t,X,Y);
if(shutter>0){for(int j=1;j<=3;j++)c=c+(highway(t+j*shutter*.37f,X,Y)+highway(t-j*shutter*.37f,X,Y));c=c*(1/7.f);}
}
else c=finalshot(t,X,Y);
float v=1-.176f*(sq((x-960)*.001f)+sq((y-432)*.00189f));
float lum=c.gray(),sh=sat(1-lum/80.f);
c=mix(lut(lum),c,.952f);
c=c*C{1.015f-.05f*sh,1.008f,1.028f+.061f*sh};
float grain=(((hash32(x+y*W+f*1999987u)>>16)/65535.f)-.5f)*4.8f;
float filmtoe=1.8f+grain;
c=c*v+lut(filmtoe);
auto a=dst.data()+3*(y*W+x);
a[0]=byte8(clamp(c.r,0.f,255.f));a[1]=byte8(clamp(c.g,0.f,255.f));a[2]=byte8(clamp(c.b,0.f,255.f));}}
if(fwrite(dst.data(),1,dst.size(),stdout)!=dst.size())return 4;
if(f%60==0)fprintf(stderr,"frame %d\n",f);
}
fclose(fp);return 0;}




