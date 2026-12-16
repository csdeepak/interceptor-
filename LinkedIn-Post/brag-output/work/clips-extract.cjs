// node clips-extract.cjs c1="<file>@<start>[@crop]" c2=... c5=...
// Cuts up to 6 s from each recording (from <start> seconds), crop optional (w:h:x:y), into clips/<id>/f%04d.jpg at 30 fps, 1920x1080.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const W = __dirname;
const frames = fs.existsSync(path.join(W, 'clips.js')) ? JSON.parse(fs.readFileSync(path.join(W, 'clips.js'), 'utf8').replace(/^window\.CLIP_FRAMES=/, '').replace(/;\s*$/, '')) : {};
for (const arg of process.argv.slice(2)) {
  const [id, spec] = arg.split('=');
  const [file, start, crop] = spec.split('@');
  const dir = path.join(W, 'clips', id);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const vf = [crop ? `crop=${crop}` : null, 'scale=1920:1080:flags=lanczos:force_original_aspect_ratio=increase', 'crop=1920:1080', 'fps=30'].filter(Boolean).join(',');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(+start || 0), '-t', '6', '-i', file, '-vf', vf, '-q:v', '3', path.join(dir, 'f%04d.jpg')]);
  frames[id] = fs.readdirSync(dir).length;
}
fs.writeFileSync(path.join(W, 'clips.js'), `window.CLIP_FRAMES=${JSON.stringify(frames)};\n`);
console.log(frames);
