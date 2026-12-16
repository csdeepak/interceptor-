// Builds timeline.json + data.js from the trimmed voice lines and their subtitle cues.
const fs = require('fs');
const path = require('path');
const W = __dirname;
const B = 0.625; // one beat at 96 BPM, shared with Astra's "Rain Tree" score
const q = (x) => Math.ceil(x / B - 1e-6) * B;

const trimmed = Object.fromEntries(
  fs.readFileSync(path.join(W, 'vo/trimmed.txt'), 'utf8').trim().split(/\r?\n/)
    .map((l) => l.split(/\s+/)).map(([id, lead, dur]) => [id, { lead: +lead, dur: +dur }]),
);
const srt = (id) => fs.readFileSync(path.join(W, `vo/${id}.srt`), 'utf8').trim().split(/\r?\n\r?\n/).map((block) => {
  const lines = block.split(/\r?\n/);
  const ts = (s) => { const [h, m, r] = s.split(':'); const [sec, ms] = r.split(','); return +h * 3600 + +m * 60 + +sec + +ms / 1000; };
  const [a, b] = lines[1].split(' --> ').map(ts);
  return { a, b, text: lines.slice(2).join(' ') };
});

// name, voice line, lead-in before the voice, tail after it, minimum scene length
const plan = [
  ['hook', 's01', 0.6, 0.4, 0],
  ['promise', 's02', 0.2, 0.35, 0],
  ['turn', 's03', 0.2, 0.35, 0],
  ['design', 's04', 0.2, 0.35, 0],
  ['blender', 's05', 0.2, 0.35, 0],
  ['asva', 's06', 0.2, 0.35, 0],
  ['ask', 's07', 0.2, 0.35, 0],
  ['film', 's08', 0.25, 0.3, 4.375],
  ['omg', 's09', 0.5, 0.5, 0],
  ['reveal', 's10', 0.2, 0.35, 0],
  ['end', 's11', 0.25, 1.5, 0],
];

let t = 0;
const scenes = [];
const captions = [];
for (const [name, id, lead, tail, min] of plan) {
  const v = trimmed[id];
  const start = t;
  const voAt = start + lead;
  const end = q(Math.max(voAt + v.dur + tail, start + min));
  const cues = srt(id).map((c) => ({
    a: +(voAt + Math.max(0, c.a - v.lead)).toFixed(3),
    b: +(voAt + Math.max(0, c.b - v.lead)).toFixed(3),
    text: c.text.replace('GPT 6.3', 'GPT-6.3').replace('C plus plus', 'C++').replace('Ashva', 'Asva').replace('six-fifty', '650'),
  }));
  scenes.push({ name, start, end, vo: { id, at: +voAt.toFixed(3), dur: v.dur }, cues });
  captions.push(...cues.map((c) => ({ ...c, scene: name })));
  t = end;
}
const total = t;
const out = { fps: 30, total, beat: B, scenes, captions };
fs.writeFileSync(path.join(W, 'timeline.json'), JSON.stringify(out, null, 1));

// Excerpt of the renderer Astra wrote, for the reveal scene.
const cpp = fs.readFileSync(path.join(W, '../../../Asva-2026-12-16/Production/work/camera.cpp'), 'utf8').split(/\r?\n/);
const code = cpp.slice(186, 232);
fs.writeFileSync(path.join(W, 'data.js'), `window.TL=${JSON.stringify(out)};\nwindow.CODE=${JSON.stringify(code)};\nwindow.CODE_START=187;\n`);
for (const s of scenes) console.log(s.name.padEnd(8), s.start.toFixed(3).padStart(7), '→', s.end.toFixed(3).padStart(7), ' vo@', s.vo.at.toFixed(2), '+', s.vo.dur.toFixed(2), ' cues:', s.cues.map((c) => c.a.toFixed(2)).join(' '));
console.log('total', total);
