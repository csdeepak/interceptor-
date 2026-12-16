// node oa-extract.cjs "<screen recording>" <offsetSeconds> [crop=w:h:x:y]
// offsetSeconds = where 0:00 of OpenAI's "Introducing GPT-6.3 Astra" sits inside the recording.
// Writes oa/title, oa/claim, oa/whale frame folders (1920x1080, 30 fps), oa/title.wav + oa/claim.wav (48 kHz) and oa.js.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const W = __dirname;
const [file, offArg, crop] = process.argv.slice(2);
const off = +offArg;
const TL = JSON.parse(fs.readFileSync(path.join(W, 'timeline2.json'), 'utf8'));
const S = Object.fromEntries(TL.scenes.map((s) => [s.name, s]));
const clips = { title: S.oa_title.clip, claim: S.oa_claim.clip, whale: S.oa_whale.clip };
const vf = [crop ? `crop=${crop}` : null, 'scale=1920:1080:flags=lanczos:force_original_aspect_ratio=increase', 'crop=1920:1080', 'fps=30'].filter(Boolean).join(',');
const frames = {};
for (const [name, { from, to }] of Object.entries(clips)) {
  const dir = path.join(W, 'oa', name);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(off + from), '-t', String(to - from + 0.1), '-i', file, '-vf', vf, '-q:v', '2', path.join(dir, 'f%04d.jpg')]);
  frames[name] = fs.readdirSync(dir).length;
  if (name !== 'whale') execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(off + from), '-t', String(to - from), '-i', file, '-vn', '-ar', '48000', '-ac', '2', '-af', 'loudnorm=I=-16:TP=-2', '-c:a', 'pcm_s16le', path.join(W, 'oa', `${name}.wav`)]);
}
fs.writeFileSync(path.join(W, 'oa.js'), `window.OA_FRAMES=${JSON.stringify(frames)};\n`);
console.log('frames', frames);
