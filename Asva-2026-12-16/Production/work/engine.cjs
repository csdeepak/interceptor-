// Original sound design for Asva. 48 kHz, no samples or external libraries.
const fs = require('node:fs');
const sr=48000, n=sr*30, TAU=2*Math.PI;
const buf=()=>new Float32Array(n);
const {sin,cos,exp,tanh,sqrt,PI,abs,floor,pow,max,min}=Math;
let seed=994512;
function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const noise=()=>rng()*2-1;
const varr=(d)=>1+d*noise();
const clamp=(v,l=0,h=1)=>min(h,max(l,v));
const smooth=(x)=>x*x*(3-2*x);
function curve(...k) {
  let j=0;
  return function(t) {
    while(j<k.length-2 && k[j+2]<t)j+=2;
    if(j>=k.length-2)return k[j+1];
    while(j>0 && k[j]>t)j-=2;
    let p=clamp((t-k[j])/(k[j+2]-k[j]));
    p=.45*p+.55*smooth(p);return (1-p)*k[j+1]+p*k[j+3]
  }
}
function lp(freq){let z=0,a=1-exp(-TAU*freq/sr);return (v)=>z+=a*(v-z)}
function hp(freq){let l=lp(freq);return (v)=>v-l(v)}
function bell(f,q=1){
  const w=TAU*f/sr,a=sin(w)/(2*q),b=a/(1+a),c=2*cos(w)/(1+a),d=(1-a)/(1+a);
  let x=0,y=0,u=0,v=0;
  return (i)=>{let z=b*(i-y)+c*u-d*v;y=x;x=i;v=u;u=z;return z}
}
const read=(a,j)=>{if(j<0 || j>=a.length-1)return 0;let k=floor(j);return a[k]+(j-k)*(a[k+1]-a[k])};
const p1=buf(),p2=buf(),mechanics=buf(),metal=buf(),ambL=buf(),ambR=buf(),outL=buf(),outR=buf();
const rev=curve(0,0,5.164,0,5.26,282,5.48,334,5.61,410,5.7,1560,5.89,2020,6.06,1740,6.43,1290,6.9,1190,7.36,1222,7.95,1180,
  8.055,1770,8.31,3480,8.48,3740,8.64,3060,8.91,2170,9.2,1660,9.63,1250,10.1,1175,10.87,1220,
  11.04,1750,11.39,3190,11.57,3480,11.92,4220,12.07,3970,12.37,2810,12.87,1630,13.4,1200,
  13.66,1320,13.92,2240,14.17,2375,14.54,2040,14.98,2450,15.58,3470,16.22,4430,17.32,5910,
  17.41,5860,17.5,4980,17.595,3970,17.71,3910,18.44,4400,19.49,5060,20.2,5595,21.09,6070,
  21.19,5900,21.35,4480,21.52,4520,22.32,4860,23.18,5310,24.49,6040,24.9,6090,25.16,5140,
  25.37,4350,26.64,4780,27.31,4390,27.6,3810,28.74,3270,30,2990);
const power=curve(0,0,5.551,0,5.7,.66,6.06,.36,6.61,.11,7.92,.09,8.015,.79,8.287,.95,8.377,.37,8.52,.06,9.05,0,9.53,.11,10.84,.1,11.0,.73,11.28,.85,11.49,.58,11.83,.93,11.91,.58,12.04,.05,12.51,.02,13.33,.11,
  13.67,.19,13.86,.69,14.16,.51,14.56,.58,15,.87,16.08,.95,17.305,1,17.38,.16,17.52,.02,17.6,.87,17.86,1,19.11,.89,20.01,.99,21.061,1,21.158,.07,21.27,.01,21.37,.93,24.76,1,24.88,.54,25.15,.07,25.32,.13,25.47,.86,26.38,.81,26.65,.14,27.35,.02,30,.02);
const speed=curve(0,0,14.11,0,15.1,6,17.47,13,21.19,20,24.9,26.5,28,27,30,24);

// Soft mechanical clunks, lever detents, switch, gear selector.
function hit(t,g,f,len=.03,which=metal){
  let a=Math.round(t*sr), b=min(n,a+Math.ceil(sr*len*6)),x=bell(f*3,2.4),z=bell(f*10,6);
  let fr=TAU*f;
  for(let i=a;i<b;i++){
    let s=(i-a)/sr,v=noise(),f0=fr*s+.72*(1-exp(-s*307));
    which[i]+=g*(1-exp(-s*18600))*(.64*sin(f0)*exp(-s/len)+(.4*sin(f0*2.58)+1.65*x(v))*exp(-s*2.45/len)+(.16*sin(f0*6.14)+1.17*z(v)+.32*v)*exp(-s*5.2/len));
  }
}
hit(4.994,.19,813,.007);hit(5.000,.52,287,.011);hit(5.035,.22,522,.006);hit(5.086,.13,1660,.005);hit(5.197,.32,230,.013);hit(5.221,.16,140,.015);hit(5.667,.24,290,.022);
for(let s of [13.47,17.5,21.25,25.23]){
  let g=s<14?.8:1;
  hit(s-.026,.22*g,612,.008);hit(s-.008,.38*g,336,.014);hit(s,.83*g,118,.031);hit(s+.007,.34*g,487,.018);hit(s+.028,.3*g,232,.017);hit(s+.061,.16*g,801,.007);
}
function fire(t,bank,rpm,pop=1){
  let g=power(t), a=Math.round(t*sr),b=min(n,a+sr*.109|0),arr=bank?p2:p1;
  let r=clamp((rpm-1230)/4850),s=1+.08*g+.16*r;
  let pressure=(.55+.59*g+.13*r)*varr(.119-.054*r)*(bank?.96:1.03)*pop;
  if(g<.085 && rpm>1500)pressure*=.65+.65*rng();
  let tone=varr(.048)*(bank?1.022:.988), wave=TAU*tone, beat=varr(.087), dec=varr(.108);
  let u=bell(360*varr(.14),.83),w=bell(1540*varr(.15),.75),z=bell(3100*varr(.25),1.1);
  for(let i=a;i<b;i++){
    let h=(i-a)/sr,d=h*dec*s, y=h*wave, q=noise();
    // Blowdown: fast compression wave, throat rasp, slower return and body decays.
    let front=(1-exp(-h*correction))*(.95*exp(-d*415)-.316*exp(-d*114));
    let body=.83*sin(y*85+.22)*exp(-d*81)+.49*sin(y*138+.14)*exp(-d*144)-.18*sin(y*196)*exp(-d*158);
    let throat=(.41*sin(y*222*beat)+.24*sin(y*328*beat+.51)+.18*sin(y*532*beat))*exp(-d*262);
    let bark=(.14*sin(y*729*beat)+.105*sin(y*918*beat+.3)+.126*sin(y*1330*beat+.66))*exp(-d*455);
    let rand=(u(q)*2.65+w(q)*.71+z(q)*.31)*(.56+.35*g)*exp(-d*105);
    let lead=1-exp(-h*(4300+4400*g));
    arr[i]+=pressure*lead*(front*.73+body+throat*(.70+.46*g)+bark*(.57+.62*g)+rand);
  }
  // Valve train and combustion, before pressure wave reaches the outlet.
  if(t>.03){
    hit(t-.003,.135*pressure,174*varr(.1),.009,mechanics);
    hit(t+.007*varr(.17),.089*varr(.3),791*varr(.24),.007,mechanics);
    hit(t+27/rpm,.064*varr(.23),1255*varr(.14),.004,mechanics);
  }
}
const correction=7000;
let theta=.67,next=1,bank=0,irregular=0;
let wobble=lp(36),fast=lp(240),intake=bell(465,.8),hiss=bell(2350,.7),trans=bell(3120,.8);
const motor=buf(),rasp=buf();
let st=0,stA=bell(614,1.2),stB=bell(1240,1.4),stC=bell(298,.98),stD=bell(3530,.8);
for(let i=0;i<n;i++){
  let t=i/sr,g=power(t),rpm=rev(t);
  let r=clamp(rpm/5900);
  let pulsation=sin(TAU*theta+.68)+.47*sin(TAU*2*theta+.97);
  let turns=rpm*(1+(.039-.029*r)*pulsation+.006*sin(38*t)+.008*sin(23*t)+.015*(1-r)*sin(t*9.1)+.25*wobble(noise())+irregular);
  theta+=turns/(120*sr);
  if(theta>=next){
    if(t>5.55)fire(t+noise()*(.00039-.00021*r),bank,rpm);
    irregular=(.025-.017*r)*noise();
    next+=bank?.625:.375;bank=1-bank;
  }
  if(t>5.2 && t<5.77){
    st+=TAU*(131+178*(1-exp(-(t-5.2)*10))+39*sin(42*t)+13*sin(72*t)+19*fast(noise()))/sr;
    let e=clamp((t-5.2)/.036)*clamp((5.77-t)/.13)*(.82+.17*sin(48*t));
    let air=noise();
    metal[i]+=e*(.054*sin(st)+.025*sin(2*st)+.052*sin(3.004*st)+.136*sin(st*.249)+.24*trans(air)+.52*stA(air)+.36*stB(air)+.75*stC(air))*(.73+.22*sin(st*.24)+.16*sin(st*.75));
  }
  let ph=TAU*theta,spin=clamp((t-5.47)/.23),v=noise();
  motor[i]=spin*((.077+.098*r)*sin(ph*2+.2)+.078*sin(ph*4+.72)+.047*sin(ph*6)+.035*sin(ph*9)+.016*sin(ph*23+.4*pulsation)+.013*sin(ph*37));
  rasp[i]=spin*(.3+.8*g+.16*r)*(.75+.12*sin(ph*2)+.12*sin(ph*5+.1))*(.87*intake(v)+.124*hiss(v));
}
{
  let lo=bell(405,1.2),mid=bell(1320,1.04),hi=bell(4630,1.1);
  for(let i=sr*4.93|0;i<sr*5.7;i++){
    let t=i/sr,air=noise();
    let g=0;
    for(let [s,v] of [[4.98,.31],[4.997,.82],[5.007,1.13],[5.034,.53],[5.088,.25],[5.192,.76],[5.222,.82],[5.371,.37],[5.494,.33],[5.64,.58]])if(t>s)g+=v*exp(-(t-s)*91);
    metal[i]+=g*(.86*lo(air)+.52*mid(air)+.44*hi(air)+.062*air);
  }
}
for(let s of [8.8,9.01,12.142,12.38,12.714,17.421,21.184,25.01,26.97,27.094,27.202]){
  let freq=rev(s);
  fire(s,rng()>.5,freq,.56*varr(.33));hit(s,.24,327*varr(.32),.013,mechanics)
}
// Parallel unequal-length muffler cavities, reflection from collector, scattering.
function tube(src,time,f){
  let d=buf(),e=buf(),a=lp(2900),b=lp(1580),c=lp(4070),d1=Math.round(time*sr),d2=Math.round(.42*time*sr), form=bell(f,1.04),f2=bell(568,1.27),h=hp(35);
  for(let i=0;i<n;i++){
    let x=src[i],u=i>=d1?d[i-d1]:0,v=i>=d2?e[i-d2]:0;
    d[i]=x-a(u)*.41;
    e[i]=x+b(v)*.31;
    let signal=.52*x+.57*d[i]+.29*e[i]-.18*u;
    src[i]=h(c(.92*signal+.19*form(signal)+.14*f2(x)));
  }
}
tube(p1,.00566,155);tube(p2,.00597,175);
let base=buf(),side=buf(),hpf=hp(32),hpf1=hp(28),lpf=lp(9300),body=bell(105,.83),nasal=bell(289,1.8), low=lp(176);
const cam=curve(0,1,5.72,1,6.1,.92,7.44,.94,7.6,1.14,9.87,1.1,10.05,.95,12.45,.97,12.66,.83,14.98,1.03,16.05,.92,17.53,1.02,18.75,.86,19.97,.94,20.12,1.04,21.31,1.02,22.49,.96,22.64,.48,23.45,.58,24.4,1.16,24.61,1.17,25.1,.64,25.95,.36,26.8,.22,27.5,.135,28.4,.069,29.96,0);
for(let i=0;i<n;i++){
  let t=i/sr,r=clamp(rev(t)/6000),g=power(t);
  let a=p1[i],b=p2[i],m=.89*(a+b),sub=low(m);
  let raw=m+.18*sub-.13*nasal(m)+.095*body(m)+motor[i]+mechanics[i]+rasp[i];
  let press=tanh(.91*raw)+.19*raw;
  base[i]=hpf(lpf((press/(1.06+.33*r)+metal[i])*.80))*cam(t);
  side[i]=hpf1(.047*(a-b)+.08*rasp[i])*cam(t);
}
// Moving air, tyre and distant road beds, uncorrelated stereo edges.
function roadfn(){
  const low=bell(69,.72),mid=bell(282,.94),hi=bell(760,.71),tire=bell(1276,1.24),air=bell(3598,.77),jag=lp(17),jag2=lp(3.2),high=hp(80);
  return function(t,v,p){
    let a=noise(),b=noise(),w=1+1.9*jag(noise())+4*jag2(noise()),z=.13*sin(15*t)+.08*sin(9.2*t)+.04*sin(39*t);
    let wash=(low(a)*2.1+mid(b)*.60+hi(a)*.37+tire(b)*.27+air(a)*.081)*w;
    return (1+z)*(wash*(.047+.26*p+.055*v)+high(b)*.00094);
  }
}
const road=roadfn(),road1=roadfn(),road2=roadfn();
let car=buf(),roadbed=buf(),tarmac=bell(897,1.25),aircar=bell(2100,.75),carbody=bell(150,.8),turbo=lp(4800),rumble=bell(70,1.2),grit=bell(3240,1.18);
let ph=0;
for(let i=0;i<n;i++){
  let t=i/sr,sp=speed(t)/26;
  let jet=clamp((t-14.4)/2.6)*clamp((27.55-t)/2.97);
  let v=jet*(.62+.38*sp),p=jet*sp;
  let common=road(t,v,p),mt=clamp(t/.45)*clamp((30-t)/1.35);
  ambL[i]=mt*(common*.68+road1(t,v,p)*.82);
  ambR[i]=mt*(common*.68+road2(t,v,p)*.82);
  let q=noise(),w=noise();
  let sweep=clamp((t-1.08)/2.42)*clamp((5.4-t)/1.04);
  ph+=TAU*(39+3*t+sin(t*2.36)*.62)/sr;
  car[i]=sweep*(turbo(.35*rumble(q)+.51*carbody(w)+.32*tarmac(q)+.172*aircar(w)+.045*grit(q))+.039*sin(ph*2)+.022*sin(ph*4+.45)+.012*sin(ph*5));
  roadbed[i]=(.3*rumble(w)+.16*carbody(q)+.31*tarmac(w)+.128*aircar(w)+.061*grit(w))*sp;
}
let fL=0,fR=0;let carLow=lp(800),carHigh=lp(3120);
for(let i=0;i<n;i++){
  let t=i/sr;
  // Distant vehicle wipes the foreground from left to right.
  let cp=t-4.24,cd=sqrt(2.7**2+(cp*14.9)**2),ct=(t-cd/343)*sr;
  let cv=read(car,ct),pan=.87*cp/sqrt(cp*cp+.062);
  let sound=(.38*carLow(cv)+.62*carHigh(cv))*2.52*pow(2.7/cd,1.18);
  // Approaching motorcycle transitions from tracking into a stationary pass-by.
  let u=t-24.59,dist=sqrt(5.8**2+(u*25)**2),cross=smooth(clamp((t-22.48)/1.52));
  let bikeIdx=(t-cross*(dist-5.8)/343)*sr;
  let pan2=cross*(-.72*u/sqrt(.174+u*u))+.057*sin(t*.87)*(1-cross);
  let roadVol=cross*.74*pow(5.8/dist,.94);
  let decay=1-exp(-TAU*(10000/(1+cross*.065*(dist-5.8)))/sr);
  let ml=read(base,bikeIdx-pan2*10)+read(side,bikeIdx)+roadVol*read(roadbed,bikeIdx);
  let mr=read(base,bikeIdx+pan2*10)-read(side,bikeIdx)+roadVol*read(roadbed,bikeIdx+5);
  fL+=decay*(ml-fL);fR+=decay*(mr-fR);
  outL[i]=ambL[i]+sound*sqrt(1-pan)+fL*sqrt(1-pan2);
  outR[i]=ambR[i]+sound*sqrt(1+pan)+fR*sqrt(1+pan2);
}
// Asphalt slap, shop shutters and diffuse distant building returns.
function space(left,right){
  const dry=buf(),low=lp(3750),cut=hp(104);
  for(let i=0;i<n;i++)dry[i]=low(cut(.54*left[i]+.46*right[i]));
  let lags=[.0023,.0112,.0154,.02317,.0316,.0388,.0466,.0628,.0873,.1241,.1715,.1977,.236,.349,.527];
  for(let ch of [left,right]){
    for(let j=0;j<lags.length;j++){
      let dt=lags[j]*varr(.08),di=Math.round(sr*dt),g=[-.115,.086,.072,-.067,.065,.071,-.067,.062,-.049,-.04,.031,.02,-.015,.009,.004][j]*varr(.15);
      if(ch===right&&j>4)g*=-1;
      let f=lp(4300/(1+dt*19));
      for(let i=di;i<n;i++)ch[i]+=g*f(dry[i-di]);
    }
  }
  let delay=[1493,1811,2113,2417,2819,3137,3491,4111].map(x=>new Float32Array(x)),i0=new Int32Array(8),d=new Float32Array(8);
  for(let i=0;i<n;i++){
    let s=0;
    for(let j=0;j<8;j++){let v=delay[j][i0[j]];d[j]+=.385*(v-d[j]);s+=d[j]}
    for(let j=0;j<8;j++){
      delay[j][i0[j]]=(dry[i]*.083+.54*(.25*s-d[j]));
      i0[j]=(i0[j]+1)%delay[j].length;
    }
    left[i]+=.44*(d[0]-d[1]+d[2]-d[3]+d[4]-d[5]+d[6]-d[7]);
    right[i]+=.44*(d[0]+d[1]-d[2]-d[3]+d[4]+d[5]-d[6]-d[7]);
  }
}
space(outL,outR);
let peak=0;
for(let a of [outL,outR]){
  let sub=hp(32),hi=lp(13700);
  for(let i=0;i<n;i++){
    let t=i/sr,v1=hi(sub(a[i]));
    a[i]=(.95*tanh(v1*.95)+.045*v1)*clamp((30-t)/.52);
    peak=max(peak,abs(a[i]));
  }
}
const pcm=Buffer.alloc(n*4+44);
for(let i=0;i<n;i++){
  pcm.writeInt16LE(Math.round(outL[i]*26028/peak),44+4*i);pcm.writeInt16LE(Math.round(outR[i]*26028/peak),46+4*i);
}
pcm.write('RIFF',0);pcm.writeUInt32LE(36+4*n,4);pcm.write('WAVEfmt ',8);pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(2,22);pcm.writeUInt32LE(sr,24);pcm.writeUInt32LE(4*sr,28);pcm.writeUInt16LE(4,32);pcm.writeUInt16LE(16,34);pcm.write('data',36);pcm.writeUInt32LE(4*n,40);
fs.writeFileSync('work/asva-engine.wav',pcm);
for(let j=0;j<30;j++){
  let v=0,maxv=0;
  for(let i=j*sr;i<(j+1)*sr;i++){v+=(outL[i]**2+outR[i]**2)/2;maxv=max(maxv,abs(outL[i]),abs(outR[i]));}
  console.log(j,(20*Math.log10(Math.sqrt(v/sr)/peak)-2).toFixed(1),(20*Math.log10(maxv/peak)-2).toFixed(1));
}
