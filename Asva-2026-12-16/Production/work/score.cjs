// Asva / Rain Tree -- 48 kHz original instrumental for the thirty-second cut
const fs=require('node:fs')
const R=48000, B=.625, N=R*30, TAU=2*Math.PI, P=Math.PI
const fill=n=>new Float64Array(n), st=()=>[fill(N),fill(N)]
const full=st(), music=st(), drums=st(), bass=st(), fx=st(), air=st(), delay=st(), send=st(), post=st(), squeeze=fill(N)
const sin=Math.sin, cos=Math.cos, exp=Math.exp, tanh=Math.tanh, min=Math.min, max=Math.max
const ramp=x=>min(max(x,0),1), ease=x=>.5-.5*cos(P*ramp(x)), hz=m=>440*2**((m-69)/12)
let seed=19680511
const rand=()=>{ seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
const noise=()=>2*rand()-1, filt=f=>1-exp(-TAU*f/R)
const at=(beat,loose=0)=>B*beat+((Math.round(4*beat)%2)?0.014:0)+noise()*loose
function event(track,start,len,pan,verb,echo,compute){
 const s=Math.round(R*start), n=Math.round(len*R)
 const l=Math.sqrt((1-pan)*.5),r=Math.sqrt((1+pan)*.5)
 for(let q=max(0,-s);q<n && q+s<N;q++){
   let i=q+s, f=compute(q/R,q)*min(1,(n-q)/120),a=f*l,b=f*r
   track[0][i]+=a;track[1][i]+=b
   if(verb){send[0][i]+=a*verb;send[1][i]+=b*verb}
   if(echo){delay[0][i]+=a*echo;delay[1][i]+=b*echo}
 }
}
function rbj(freq,Q,mode='bp'){
 let k=TAU*freq/R,a=sin(k)/(2*Q), b0=mode==='lp'?(1-cos(k))/2:mode==='hp'?(1+cos(k))/2:a
 let b1=mode==='lp'?2*b0:mode==='hp'?-2*b0:0,b2=mode==='bp'?-b0:b0
 let d=1/(1+a);b0*=d;b1*=d;b2*=d;let a1=-2*cos(k)*d,a2=(1-a)*d,h=0,j=0
 return x=>{let y=x*b0+h;h=x*b1+j-a1*y;j=x*b2-a2*y;return y}
}
// Body modes, string damping, fractional delay and the attack of the finger on the string
function pluck(time,note,amp,pan,len,bright=.6,echo=.36){
 let f=hz(note),period=R/f, mix=.54-.3*bright,integer=Math.floor(period-mix)
 let frac=period-mix-integer, mem=fill(integer), prev=0, older=0, last=0,l=0
 let ring=rbj(130+noise()*10,3), wood=rbj(255,2.5), nose=rbj(1130,2.2),click=rbj(3900,1.0)
 let gain=exp(-1/(f*(.45+bright*.52)))
 let p=.12+rand()*.16
 for(let i=0;i<integer;i++){
  let u=i/period, triangle=u<p?u/p:(1-u)/(1-p)
  l+=(noise()-l)*(.07+.48*bright)
  mem[i]=triangle-.5+.26*l+.1*sin(6*P*u)+.06*sin(12*P*u)
 }
 event(music,time,len+.05,pan,.36,echo,(t,i)=>{
   let idx=i%integer,x=mem[idx]
   let a=x+(prev-x)*mix;prev=x
   let eta=(1-frac)/(1+frac)
   let y=eta*(a-last)+older;older=a;last=y
   mem[idx]=gain*y
   let pick=click(noise())*exp(-t*225)*.14
   let z=.56*x+ring(x)*.37+wood(x)*.32+nose(x)*.82+pick
   return amp*tanh(2.45*z)*ease(t/.002)*ease((len+.045-t)/.062)*exp(-t*.75)
 })
}
function guitar(b,m,v=.8,pan=-.13,dur=1.15,echo=.37){
 const t=at(b,.005)
 pluck(t,m,.182*v,pan,B*dur,.83,echo)
 if(v>.78) pluck(t+.006+rand()*.012,m+.055,.064*v,-pan+.22,B*dur*.93,.42,echo)
}
// Broad, gently unstable bowed tones behind the plucked instrument
function cloud(time,dur,chord,volume,cut){
 for(let [n,m] of chord.entries())for(let k=0;k<4;k++){
   let f=hz(m+noise()*.115), phase=rand(), mod=rand()*TAU, rate=.16+.3*rand()
   let lp=rbj(cut*(.84+.4*rand()),.63,'lp'),lp2=rbj(cut*1.6,.61,'lp')
   let a=(n===0?.82:1)*volume/4,pan=[-.86,.76,-.35,.22][k]+noise()*.11
   event(air,time+rand()*.078,dur+1.1,pan,.44,0,t=>{
    phase+=f/R*(1+.0018*sin(TAU*t*rate+mod));phase-=Math.floor(phase)
    let x=lp2(lp(.95*sin(TAU*phase)+(2*phase-1)*.95+.13*sin(TAU*phase*2)))
    return x*a*ease(t/.76)*ease((dur+1.1-t)/1.26)*(.86+.14*sin(1.7*t+mod))
   })
 }
}
function low(b,m,dur,amp,from=0,grit=.55){
 let p=0,q=0,f=hz(m),a=hz(from||m),lo=0,lev=0,rel=dur*B
 event(bass,b*B,rel+.04,0,0,0,t=>{
   let freq=f+(a-f)*exp(-t*25)+3*exp(-t*70)
   p+=TAU*freq/R;q+=TAU*freq*1.006/R
   let c=(sin(p*2)+sin(q*2+.21))*.25+sin(3*p+.47)*.26
   let z=tanh((sin(p)+.7*c+sin(4*p)*.055)*(1.15+grit))+.1*c+.045*sin(6*p)
   lo+=filt(155+300*grit+550*exp(-t*10))*(z-lo)
   let env=ease(t/.011)*ease((rel+.04-t)/.06)*(.73+.27*exp(-t*3))
   return amp*(.78*lo+.36*sin(p))*env
 })
}
function kick(b,v=1){
 let t=at(b),f=51.91,pick=rbj(3050,.86)
 event(drums,t,.49,0,.035,0,(u,i)=>{
   let phase=TAU*(f*u+1.48*(1-exp(-u*52))+.39*(1-exp(-u*425))+.56*(1-exp(-u*9)))
   let impact=sin(phase)*exp(-u*9.9)+.17*sin(phase*1.92+.4)*exp(-u*34)
   let a=tanh(impact*1.6)*.92+pick(noise())*.29*exp(-u*350)
   squeeze[i+Math.round(t*R)]=max(squeeze[i+Math.round(t*R)],v*exp(-u*9.2))
   return .76*v*a*ease(u/.0008)
 })
}
function snare(b,v=1,ghost=0){
 let t=at(b,.002)+.009,h=rbj(2090,.68),r=rbj(860,.72),a=rbj(6500,.74)
 let p=193+noise()*5
 event(drums,t,.32,-.09,.32,.025,u=>{
   let x=noise(), wire=(h(x)*.75+r(x)*.52+a(x)*.29)*exp(-u*(ghost?39:20))
   let f=TAU*(p*u+.26*(1-exp(-u*115)))
   let body=(sin(f)+.45*sin(f*1.61)+.24*sin(f*2.71))*exp(-u*26)
   return .51*v*tanh(wire*1.36+body*.56)*ease(u/.0011)
 })
 if(!ghost)for(let k=0;k<3;k++){
   let band=rbj(1150+rand()*600,1.22)
   event(drums,t-.009+k*.011+rand()*.003,.18,noise()*.75,.42,0,u=>band(noise())*.32*v*exp(-u*(k===2?24:130))*ease(u/.0005))
 }
}
function hat(b,v,open=0,pan=.33){
 let h=rbj(7850,1.35),a=rbj(4700,2.3),hp=rbj(5700,.6,'hp'),p=rand()
 let t=at(b,.004),rate=open?12:48+rand()*53
 event(drums,t,open?.43:.15,pan+noise()*.14,.145,0,u=>{
   let x=noise()*.81+.08*Math.sign(sin(TAU*3133*u+p))+.094*Math.sign(sin(TAU*4763*u))+.08*sin(TAU*7231*u)
   return v*(h(x)*1.35+a(x)*.47+hp(x)*.39)*.208*exp(-rate*u)*ease(u/.001)
 })
}
function chime(b,v=1){
 let t=at(b,.003)
 for(let [m,amp,det] of [[78,1,0],[85,.4,.13],[90,.21,-.15],[99,.11,.31]]){
  event(air,t+rand()*.006,2.3,.35*noise(),.8,.4,u=>v*amp*.071*sin(TAU*hz(m+det)*u)*exp(-u*2.4)*ease(u/.005))
 }
}
function airwash(stop,len,v,after=0){
 for(let lr of [-1,1]){
  let l=0,z=0,a=0,br=rbj(3800,.5)
  event(fx,stop-len,len+after,.76*lr,.43,0,t=>{
    let u=ramp(t/len),w=exp(-max(t-len,0)*4.4)
    let c=180+u*u*2600
    let x=noise();l+=filt(c)*(x-l);z+=filt(c*.24)*(x-z)
    a+=.023*(noise()-a)
    return v*(l-z+.094*br(x))*u**2*w*(.93+a*.84)
  })
 }
}
function hit(time,note,vol){
 event(fx,time,2.22,0,.18,0,t=>vol*.32*tanh(1.15*sin(TAU*(hz(note)*t+1.17*(1-exp(-t*18)))))*ease(t/.005)*exp(-2.1*t))
 for(let d of [-1,1]){
  let metal=rbj(484+noise()*30,2),boom=rbj(91,1.6),grit=rbj(1210,1.64)
  event(fx,time,1.8,d*.65,1.1,0,t=>{
   let z=noise()
   return vol*(boom(z)*2.4*exp(-t*2.18)+metal(z)*.59*exp(-t*4.1)+grit(z)*.22*exp(-t*6))*ease(t/.003)
  })
 }
}
// Harmonic rhythm. Two bars of atmosphere, four of reveal, four of movement, two of release.
const Fs=[42,49,57,61,68], D=[38,45,54,61,64], A=[45,52,56,61,69], E=[40,47,56,59,66],Cs=[37,44,52,56,59]
for(let [i,ch] of [Fs,D,Fs,D,A,Cs,Fs,D,A,E,D,Fs].entries()){
 cloud(i*2.5-.4,2.5,ch,[.09,.102,.086,.096,.098,.061,.092,.106,.11,.108,.104,.11][i],i>=6?1060:665)
}
for(let [t,m,d,v,p] of [
 [0,30,5.9,.19],[6.5,25,1,.14],[8,30,1.64,.39],[10,30,.65,.34],[11.5,33,.38,.27],
 [12,26,1.52,.37],[13.75,26,.68,.325],[14.75,38,.68,.27],[15.5,26,.43,.31],
 [16,33,1.72,.36],[18,33,.48,.33],[18.75,28,.63,.34],[19.5,32,.4,.32],
 [20,25,1.7,.295],[22,37,.7,.17],
 [24,30,.91,.41,25],[25.5,30,.72,.38],[26.5,42,.46,.29],[27.25,30,.6,.31],
 [28,26,1.45,.43,30],[29.5,26,.61,.39],[30.5,38,.47,.31],[31.25,28,.63,.35],
 [32,33,.93,.409,40],[33.5,33,.64,.38],[34.25,33,.38,.28],[34.75,40,.57,.31],[35.5,33,.45,.31],
 [36,28,1.42,.42,33],[37.5,28,.63,.368],[38.5,40,.42,.31],[39,28,.39,.305],[39.5,25,.4,.29],
 [40,26,2.3,.31],[42.5,25,.72,.24],[44,30,2.53,.32]
])low(t,m,d,v,p)
function phrase(b,intensity){
 for(let [d,m,v,l] of [[0,54,.98,1.28],[.75,61,.64,.42],[1.5,64,.95,.83],[2.25,61,.54,.4],[2.75,57,.8,.44],[3.5,56,.69,.48],[4,54,.9,1.32],[4.75,61,.54,.36],[5.5,69,.9,.7],[6.25,68,.68,.38],[6.75,64,.64,.3],[7.25,61,.62,.5]])guitar(b+d,m,v*intensity,d%1===.75?.29:-.23,l)
}
for(let o of [[.5,66,.75],[1.25,73,.44],[2,76,.57],[3.5,69,.46],[4.5,66,.83],[5.25,61,.65],[6,64,.75],[7.25,61,.43]])guitar(...o)
phrase(8,1.15)
for(let o of [[16,57,.99],[16.75,61,.67],[17.5,64,.9],[18.25,68,.64],[18.75,69,.84],[19.5,68,.6],[20,61,.96],[21.5,56,.6],[22,64,.42]])guitar(...o)
phrase(24,1.14)
for(let o of [[32,57,1],[32.75,61,.69],[33.5,64,1],[34.25,68,.7],[34.75,69,1],[35.5,73,.72],[36,71,.99],[36.75,68,.76],[37.5,64,.81],[38.25,59,.78],[38.75,61,.85],[39.5,64,.65],[40,66,1],[41.5,64,.71],[42.5,61,.69],[44,54,1.05],[44.023,61,.86],[44.052,69,.73],[44.08,78,.53]])guitar(...o)
for(let b of [8,12,16,24,28,32,36]){
 let ride=b>=24
 kick(b);kick(b+1.5,.77)
 if(ride){kick(b+2.5,.86);kick(b+3.25,.71)}
 else kick(b+2.75,.69)
 snare(b+1,.87);snare(b+3,.93)
 if(ride||b===16)snare(b+2.25,.27,1)
 if(b===12||b===28||b===36)snare(b+3.75,.32,1)
 for(let j=0;j<16;j++){
   let v=(ride?[.5,.17,.82,.26,.41,.16,.69,.37,.46,.21,.82,.27,.51,.16,.63,.43]:[.3,0,.61,0,.22,0,.42,.25,.4,0,.62,0,.32,0,.43,.2])[j]
   if(v)hat(b+j/4,v*(.86+rand()*.25),j===14&&b!==36,j%2?.34:-.34)
 }
 if(ride){
   for(let j=0;j<16;j++){
     const band=rbj(3900+2200*rand(),1.46)
     event(drums,at(b+j/4,.004)-.03,.109,.56,.26,0,t=>band(noise())*.102*(j%4===2?1:.58)*ease(t/.026)*ease((.102-t)/.09))
   }
 }
}
kick(20,.82);kick(40,.94);kick(44,.96)
for(let [t,v] of [[0,.4],[7,.29],[8,.56],[16,.42],[24,.8],[32,.63],[40,.69],[44,.86]])chime(t,v)
for(let args of [[0,30,.43],[5,30,.87],[12.5,25,.56],[15,30,.96],[25,26,.66],[27.5,30,.92]])hit(...args)
for(let args of [[4.95,2.43,.22,.63],[9.98,.57,.14,.51],[12.43,1.28,.17,.62],[14.97,2.16,.28,.74],[19.94,.62,.13,.52],[24.97,1.21,.22,.7],[27.46,1.3,.19,1.2]])airwash(...args)
// Dotted-eighth crossfeed through a dark, saturating two-head echo
for(let c=0;c<2;c++){
 let lp=rbj(2900,.58,'lp'),hp=rbj(380,.65,'hp')
 for(let i=0;i<N;i++) delay[c][i]=lp(hp(delay[c][i]))
}
let lag=Math.round(.75*B*R)
for(let i=lag;i<N;i++)for(let c=0;c<2;c++){
 let x=delay[1-c][i-lag]
 music[c][i]+=x;send[c][i]+=x*.63;delay[c][i]+=.41*x
}
// Eight-line orthogonal feedback delay network with damped high frequencies
const lengths=[2111,2477,2819,3233,3541,3911,4283,4831],rings=lengths.map(fill),tails=fill(8),ix=fill(8)
let h=[rbj(205,.7,'hp'),rbj(205,.7,'hp')],vf=[rbj(6400,.68,'lp'),rbj(6400,.68,'lp')]
let gain=lengths.map(n=>10**(-3*n/(R*2.07)))
for(let i=0;i<N;i++){
 let l=h[0](send[0][i]),r=h[1](send[1][i]),sum=0
 for(let j=0;j<8;j++){tails[j]+=.504*(rings[j][ix[j]]-tails[j]);sum+=tails[j]}
 post[0][i]=vf[0]((tails[0]+tails[3]-tails[4]+tails[7])*.32)
 post[1][i]=vf[1]((tails[1]-tails[2]+tails[5]+tails[6])*.32)
 for(let j=0;j<8;j++){
   let input=(j&1?r:l)*(j&2?-.6:.6)
   rings[j][ix[j]]=input+gain[j]*(tails[j]-sum*.25)
   if(++ix[j]===lengths[j])ix[j]=0
 }
}
let peak=0,sum=0
for(let c=0;c<2;c++){
 let hp=rbj(28,.7,'hp')
 for(let i=0;i<N;i++){
   let t=i/R,side=squeeze[i]
   let x=drums[c][i]+music[c][i]*(1-.19*side)+air[c][i]*(1-.37*side)+bass[c][i]*(1-.67*side)+fx[c][i]*(1-.52*side)+post[c][i]*(1-side*.21)
   let y=tanh(hp(x)*1.56)*ease(t/.055)*ease((30-t)/.86)
   full[c][i]=y;peak=max(peak,Math.abs(y));sum+=y*y
 }
}
const wav=Buffer.alloc(44+6*N),scale=10**(-2/20)/peak
wav.write('RIFF',0);wav.writeUInt32LE(36+N*6,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);wav.writeUInt32LE(R,24);wav.writeUInt32LE(R*6,28);wav.writeUInt16LE(6,32);wav.writeUInt16LE(24,34);wav.write('data',36);wav.writeUInt32LE(N*6,40)
for(let i=0;i<N;i++) for(let c=0;c<2;c++)wav.writeIntLE(Math.round(full[c][i]*scale*8388607+noise()*.46),44+6*i+c*3,3)
fs.writeFileSync('work/asva-score.wav',wav)
console.log('30 s 48k stereo, peak -2 dBFS, RMS dBFS',20*Math.log10(Math.sqrt(sum/(2*N))*scale))
