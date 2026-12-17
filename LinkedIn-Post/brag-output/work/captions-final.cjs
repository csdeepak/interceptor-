// Run with Node from any directory. Timings use the 133.75 s final cut.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const timeline = require('./timeline2.json');
assert.equal(timeline.total, 133.75, 'Check the final cut before retiming subtitles.');
const toMs = s => Math.round(1000 * s);
const cues = [];
function add(start, end, text) {
  cues.push({ start: toMs(start), end: toMs(end), text });
}

// The source recording begins at 8.000 s. These cues are relative to the cut.
add(0.67, 2.93, 'It’s our best visual model ever.');
add(4.17, 6.17, 'In fact, everything you’re seeing');
add(6.20, 8.85, 'was created by GPT-6.3 Astra');
add(8.93, 11.55, 'using code and animation software.');

const byVoice = new Map();
for (const c of timeline.captions) {
  if (c.a < 13.7) continue;
  if (!byVoice.has(c.id)) byVoice.set(c.id, []);
  byVoice.get(c.id).push(c);
}
const scenes = Object.fromEntries(timeline.scenes.map(s => [s.name, s]));
// Keep very short questions with their answers. Line breaks follow phrases.
const groups = {
  v02: [[0], [1, 2]], v07: [[0, 1], [2], [3, 4]],
  v10: [[0, 1]], v11: [[0], [1], [2, 3]],
  v12: [[0], [1, 2]], v13: [[0, 1]], v18: [[0, 1], [2]]
};
const edits = {
  'v05.3': '20% wider tyres.',
  'v05.4': '75% matte black.',
  'v05.5': 'Then it kept revising\nuntil I picked the winner.',
  'v06.0': 'Then it built the whole bike\nin 3D, in Blender.',
  'v07.2': 'And it painted her\nacross Bengaluru, in 8K.',
  'v08.3': 'In my exact words…',
  'v13.0': 'The road?\nA photo, sliding sideways, with blur.',
  'v14.1': 'That same picture, bobbing up and down\non a sine wave.',
  'v15.2': 'Just 360 lines of C++,\nwritten to fake a film.',
  'v16.0': 'And when I called it out,\neven Astra admitted it.',
  'v17.3': 'Truly… the best output\nfrom GPT-6.3 Astra.',
  'v18.0': 'The lesson? AI rarely says “I can’t.”'
};
for (const [id, parts] of byVoice) {
  if (id === 'v16b') {
    const { at, dur } = timeline.vo.find(v => v.id === id);
    // The chat onscreen continues beyond the spoken quotation.
    add(at, at + 1.55, 'I should have said clearly');
    add(at + 1.57, at + dur + 0.4, 'I couldn’t make it look\nlike real camera footage.');
    continue;
  }
  for (const indices of groups[id] || parts.map((_, i) => [i])) {
    const first = parts[indices[0]], last = parts[indices.at(-1)];
    const text = edits[id + '.' + indices[0]] ||
      indices.map(i => parts[i].text.replaceAll("'", '’')).join(' ');
    // Give the short "And the riding?" question a full second to read.
    const start = id === 'v14' && indices[0] === 1 ? parts[0].a + 1.02 : first.a;
    add(start, Math.min(last.b + 0.25, scenes[last.scene].end - 0.05), text);
  }
}
add(scenes.ask.cues[3].a + 1.3, scenes.ask.end - 0.06,
    '“I want it to be a real video\nshot on a camera.”');
add(scenes.film.start + 1.77, scenes.film.start + 5.7, '[Motorcycle engine revs]');

function stamp(ms) {
  return new Date(ms).toISOString().slice(11, 23).replace('.', ',');
}
cues.sort((a, b) => a.start - b.start);
const blocks = cues.map((cue, i) => {
  const next = cues[i + 1];
  if (next) cue.end = Math.min(cue.end, next.start - 20);
  assert(cue.start >= 0 && cue.end <= toMs(timeline.total) &&
    cue.end - cue.start >= 1000, 'Check timing of ' + cue.text);
  const lines = cue.text.split('\n');
  assert(lines.length <= 2 && lines.every(s => s.length && s.length <= 42),
    'Check line lengths of ' + cue.text);
  return [i + 1, stamp(cue.start) + ' --> ' + stamp(cue.end), ...lines].join('\r\n');
});
const output = path.resolve(__dirname, '../brag-v2.srt');
fs.writeFileSync(output, blocks.join('\r\n\r\n') + '\r\n', 'utf8');
console.log(blocks.slice(0, 4).join('\n\n'));
console.log(cues.length, 'cues written to', output);
