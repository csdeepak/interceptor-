// Run node finish-v2.cjs after the picture and mix are ready.
// Pass "audio" alone to master the AAC while the picture is rendering.
const {spawnSync,execFileSync} = require('node:child_process');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const tl = require('./timeline2.json');
process.chdir(__dirname);
const video = 'video2-final.mp4', sound = 'audio2/final.m4a', output = '../brag-v2.mp4';
const ffmpeg = (...args) => {
  const p = spawnSync('ffmpeg',['-hide_banner','-nostdin','-nostats','-y',...args.map(String)],{encoding:'utf8'});
  if(p.error || p.status !== 0) throw p.error || new Error(p.stderr);
  return p.stderr;
};
const inspect = file => JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','format=duration,size:stream=codec_name,width,height,avg_frame_rate,nb_frames,sample_rate,channels,duration','-of','json',file]));
const target = 'loudnorm=I=-14:TP=-1.7:LRA=11:print_format=json';
const stats = text => JSON.parse(text.match(/\{\s*"input_i"[\s\S]*?\}/)[0]);
if (process.argv[2] !== 'mux') {
  const base = 'atrim=duration='+tl.total+',afade=t=out:st='+(tl.total-0.15)+':d=0.15,'+target;
  const source = ['-i','audio2/mix.wav','-af'];
  const first = stats(ffmpeg(...source,base,'-f','null','-'));
  const filter = base+':measured_I='+first.input_i+':measured_LRA='+first.input_lra+':measured_TP='+first.input_tp+':measured_thresh='+first.input_thresh+':offset='+first.target_offset+':linear=false';
  const master = stats(ffmpeg(...source,filter,'-t',tl.total,'-ar',48000,'-c:a','aac','-b:a','256k',sound));
  const check = stats(ffmpeg('-i',sound,'-af',target,'-f','null','-'));
  console.log('Measured AAC:',check.input_i,'LUFS,',check.input_tp,'dBTP');
  fs.writeFileSync('review/audio-levels.json',JSON.stringify({first,master,check},null,2));
  assert(Math.abs(Number(check.input_i)+14)<0.45 && Number(check.input_tp)<-0.9);
}
if(process.argv[2] === 'audio') process.exit(0);
const raw = inspect(video);
assert.equal(+raw.streams[0].nb_frames,Math.round(tl.total*tl.fps));
assert(Math.abs(+inspect(sound).format.duration-tl.total)<0.05);
ffmpeg('-i',video,'-i',sound,'-map','0:v:0','-map','1:a:0','-c','copy','-metadata','title=Asva × GPT-6.3 Astra | Royal Enfield Interceptor 650','-metadata:s:a:0','language=eng','-movflags','+faststart',output);
const result = inspect(output);
console.log(result);
assert.equal(result.streams.length,2);
assert.equal(result.streams[0].nb_frames,raw.streams[0].nb_frames);
assert(Math.abs(+result.format.duration-tl.total)<1/tl.fps);
assert.equal(result.streams[1].channels,2);
fs.writeFileSync('review/final-probe.json',JSON.stringify(result,null,2));
