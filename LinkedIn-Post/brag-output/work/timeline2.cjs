// v2 timeline: OpenAI's claim -> my test -> the film -> taking it apart -> verdict.
const fs = require('fs');
const path = require('path');
const W = __dirname;
const B = 0.625; // 96 BPM grid shared with Astra's score
const q = (x) => Math.ceil(x / B - 1e-6) * B;
const trimmed = Object.fromEntries(fs.readFileSync(path.join(W, 'vo2/trimmed.txt'), 'utf8').trim().split(/\r?\n/)
  .map((l) => l.split(/\s+/)).map(([id, lead, dur]) => [id, { lead: +lead, dur: +dur }]));
const srt = (id) => fs.readFileSync(path.join(W, `vo2/${id}.srt`), 'utf8').trim().split(/\r?\n\r?\n/).map((block) => {
  const lines = block.split(/\r?\n/);
  const ts = (s) => { const [h, m, r] = s.split(':'); const [sec, ms] = r.split(','); return +h * 3600 + +m * 60 + +sec + +ms / 1000; };
  const [a, b] = lines[1].split(' --> ').map(ts);
  return { a, b, text: lines.slice(2).join(' ') };
});
const fix = (s) => s.replace(/GPT 6\.3/g, 'GPT-6.3').replace('C plus plus', 'C++').replace('Ashva', 'Asva').replace('six-fifty', '650')
  .replace('three hundred and sixty', '360').replace('Five hundred and thirty-five', '535').replace(', I can\'t.', ' "I can\'t."').replace("Apple's ad,", "Apple's ad,");

// Picture times in the supplied 205707 recording. Audio is one continuous excerpt.
const OA = { title: [3.3, 7.4], claim: [10.6, 20.2], whaleEnd: 57.725 };
// Asva film segments (seconds in Media/Asva.mp4), generated shots only
const FILM = [[15.0, 19.4], [21.9, 24.1]];

const plan = [
  { name: 'oa_title', clip: OA.title, lines: [] },
  { name: 'oa_claim', clip: OA.claim, lines: [] },
  { name: 'oa_whale', lines: [['v02', 0.35], ['v03', 0.45]], tail: 0.45, whale: true },
  { name: 'montage', lines: [['v03b', 0.2]], tail: 0.5 },
  { name: 'test', lines: [['v04', 0.55]] },
  { name: 'design', lines: [['v05', 0.25]], tail: 0.45 },
  { name: 'blender', lines: [['v06', 0.25]] },
  { name: 'asva', lines: [['v07', 0.25]], tail: 0.5 },
  { name: 'ask', lines: [['v08', 0.3]], tail: 3.4 },
  { name: 'film', lines: [['v09', 0.3]], min: FILM.reduce((s, [a, b]) => s + b - a, 0) },
  { name: 'omg', lines: [['v10', 0.6]], tail: 0.55 },
  { name: 'split', lines: [['v11', 0.3]], tail: 0.45 },
  { name: 'parts', lines: [['v12', 0.3], ['v13', 0.55], ['v14', 0.55]], tail: 0.9 },
  { name: 'code', lines: [['v15', 0.3]], tail: 0.5 },
  { name: 'admit', lines: [['v16', 0.3], ['v16b', 0.55]], tail: 0.9 },
  { name: 'verdict', lines: [['v17', 0.3]], tail: 0.7 },
  { name: 'lesson', lines: [['v18', 0.35]], tail: 2.6 },
];

let t = 0;
const scenes = [], captions = [], vo = [];
for (const p of plan) {
  const start = t;
  let cur = start;
  const cues = [];
  for (const [id, gap] of p.lines) {
    const v = trimmed[id], at = cur + gap;
    vo.push({ id, at: +at.toFixed(3), dur: v.dur, robot: id === 'v16b' });
    for (const c of srt(id)) cues.push({ a: +(at + Math.max(0, c.a - v.lead)).toFixed(3), b: +(at + Math.max(0, c.b - v.lead)).toFixed(3), text: fix(c.text), id });
    cur = at + v.dur;
  }
  let end;
  if (p.clip) end = start + (p.clip[1] - p.clip[0]);
  else end = q(Math.max(cur + (p.tail ?? 0.35), start + (p.min ?? 0)));
  const s = { name: p.name, start, end, cues };
  if (p.clip) s.clip = { from: p.clip[0], to: p.clip[1] };
  if (p.whale) s.clip = { from: +(OA.whaleEnd - (end - start)).toFixed(3), to: OA.whaleEnd };
  if (p.name === 'film') s.film = FILM;
  scenes.push(s);
  captions.push(...cues.map((c) => ({ ...c, scene: p.name })));
  t = end;
}
captions.unshift(...[
  [0.67, 2.93, 'It’s our best visual model ever.'],
  [4.17, 6.17, 'In fact, everything you’re seeing'],
  [6.20, 8.85, 'was created by GPT-6.3 Astra'],
  [8.93, 11.55, 'using code and animation software.'],
].map(([a,b,text]) => ({a,b,text,id:'launch',scene:a < 4.1 ? 'oa_title' : 'oa_claim'})));
const out = { fps: 30, total: t, beat: B, scenes, captions, vo };
fs.writeFileSync(path.join(W, 'timeline2.json'), JSON.stringify(out, null, 1));
const cpp = fs.readFileSync(path.join(W, '../../../Asva-2026-12-16/Production/work/camera.cpp'), 'utf8').split(/\r?\n/);
fs.writeFileSync(path.join(W, 'data2.js'), `window.TL=${JSON.stringify(out)};\nwindow.CODE=${JSON.stringify(cpp)};\n`);
for (const s of scenes) console.log(s.name.padEnd(9), s.start.toFixed(2).padStart(7), '→', s.end.toFixed(2).padStart(7), (s.end - s.start).toFixed(2).padStart(6), s.clip ? `clip ${s.clip.from}-${s.clip.to}` : '', s.cues.map((c) => c.a.toFixed(2)).join(' '));
console.log('total', t.toFixed(2));
