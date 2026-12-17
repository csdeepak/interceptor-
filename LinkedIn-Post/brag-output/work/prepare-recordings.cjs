// Source edits for the six Dec 17 Snipping Tool recordings. Run after timeline2.cjs.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
process.chdir(__dirname);
const tl = require('./timeline2.json');
const ff = (...args) => execFileSync('ffmpeg', ['-nostdin','-loglevel','error','-y',...args.map(String)], {stdio:'inherit'});
const oa = '../../openai.mp4';
const clean = (x,y,w,h) => 'delogo=x='+x+':y='+y+':w='+w+':h='+h;
const HD = 'scale=1920:1080:flags=lanczos,setsar=1';
const frames = (dir,src,time,n,filter) => {
  fs.mkdirSync(dir,{recursive:true});
  ff('-ss',time,'-i',src,'-an','-vf','fps=30,'+filter,'-frames:v',n,'-q:v',2,dir+'/f%04d.jpg');
  for(let i=1;i<=n;i++) if(!fs.existsSync(path.join(dir,'f'+String(i).padStart(4,'0')+'.jpg'))) throw new Error(dir+' missing frame '+i);
  console.log(dir,time,n);
  return n;
};
const pictures = {};
for(const key of ['title','claim','whale']){
  const {from,to}=tl.scenes.find(s=>s.name==='oa_'+key).clip;
  const filter = {
    title:clean(1170,440,18,23)+',crop=1600:900:160:0',
    claim:'crop=1632:918:144:4',
    whale:clean(1119,385,18,24)+":enable='lt(t,1.85)',crop=1600:900:160:0"
  }[key];
  pictures[key]=frames('oa/'+key,oa,from,Math.ceil((to-from)*30-1e-6),filter+','+HD);
}
fs.writeFileSync('oa.js','window.OA_FRAMES='+JSON.stringify(pictures)+';\n');
// The recording starts partway through the first sentence. Keep the entire next passage intact.
ff('-ss',8,'-t',tl.scenes[2].start,'-i',oa,'-vn','-af','loudnorm=I=-16:TP=-2:LRA=7','-ar',48000,'-ac',2,'-c:a','pcm_s16le','oa/launch.wav');
const demos = {};
function demo(id,source,start,n,vf) {
  demos[id]=frames('clips/'+id,'../../clip'+source+'.mp4',start,n,vf);
}
const race=clean(1217,777,25,30)+',crop=1600:900:160:0,'+HD;
demo('raceGrid',1,30.37,48,race);
demo('c1',1,32.58,28,race);
demo('c2',2,24.12,54,clean(1249,665,26,30)+',crop=1440:810:232:16,'+HD);
demo('palaceGrid',2,23.06,48,clean(1249,665,26,30)+',crop=1440:810:232:16,'+HD);
// Preserve both panels of the original vertical comparison. The HTML supplies new labels.
demo('c3',3,20.233,98,'split=2[a][b];[a]crop=528:296:414:212[orig];[b]crop=528:296:414:546[code];[orig][code]hstack=inputs=2,scale=1920:540:flags=lanczos,setsar=1,pad=1920:1080:0:270:color=0x0b0c0d');
demo('c4',4,16.73,26,[clean(1151,644,20,26),clean(830,798,25,28),clean(1202,806,30,32),'crop=1280:720:380:140',HD].join(','));
demo('c5',5,5.70,48,'crop=1440:810:240:30,'+HD);
fs.writeFileSync('clips.js','window.CLIP_FRAMES='+JSON.stringify(demos)+';\n');
