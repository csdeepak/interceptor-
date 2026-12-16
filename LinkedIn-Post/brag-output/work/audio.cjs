// Soundtrack for the Asva × GPT-6.3 Astra LinkedIn cut.
// Stems: original F#-minor intro -> Astra's own "Rain Tree" score -> tape stop -> heartbreak BGM, plus voice and light effects.
// Swap the heartbreak placeholder: put the user's track at work/bgm-user.wav (BGM_OFFSET=seconds into the track).
const fs = require('fs');
const path = require('path');
const W = __dirname;
const TL = JSON.parse(fs.readFileSync(path.join(W, 'timeline.json'), 'utf8'));
const R = 48000, TAU = 2 * Math.PI, B = TL.beat;
const TOTAL = TL.total + 0.25, N = Math.ceil(TOTAL * R);
const sc = (n) => TL.scenes.find((s) => s.name === n);
const stereo = () => [new Float32Array(N), new Float32Array(N)];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 650650;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
const noise = () => 2 * rnd() - 1;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------- WAV io ----------
function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, fmt, data;
  while (p < b.length) { const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4); if (id === 'fmt ') fmt = p + 8; if (id === 'data') { data = [p + 8, sz]; break; } p += 8 + sz + (sz & 1); }
  const tag = b.readUInt16LE(fmt), ch = b.readUInt16LE(fmt + 2), rate = b.readUInt32LE(fmt + 4), bits = b.readUInt16LE(fmt + 14);
  const bps = bits / 8, frames = Math.floor(data[1] / (bps * ch)), out = Array.from({ length: ch }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i++) for (let c = 0; c < ch; c++) {
    const o = data[0] + (i * ch + c) * bps; let v;
    if (tag === 3) v = b.readFloatLE(o);
    else if (bits === 16) v = b.readInt16LE(o) / 32768;
    else if (bits === 24) v = b.readIntLE(o, 3) / 8388608;
    else v = b.readInt32LE(o) / 2147483648;
    out[c][i] = v;
  }
  if (rate !== R) throw new Error(`${file}: expected ${R} Hz, got ${rate}`);
  return out;
}
function writeWav(file, chans) {
  const n = chans[0].length, ch = chans.length, b = Buffer.alloc(44 + n * ch * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * ch * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(3, 20); b.writeUInt16LE(ch, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * ch * 4, 28); b.writeUInt16LE(ch * 4, 32); b.writeUInt16LE(32, 34);
  b.write('data', 36); b.writeUInt32LE(n * ch * 4, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) b.writeFloatLE(chans[c][i], 44 + (i * ch + c) * 4);
  fs.writeFileSync(file, b);
}

// ---------- building blocks ----------
const onePoleLP = (fc) => { const a = 1 - Math.exp(-TAU * fc / R); let y = 0; return (x) => (y += a * (x - y)); };
const onePoleHP = (fc) => { const lp = onePoleLP(fc); return (x) => x - lp(x); };
function biquadBP(f, Q) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2;
  const set = (freq) => { const w = TAU * freq / R, al = Math.sin(w) / (2 * Q), a0 = 1 + al; b0 = al / a0; b1 = 0; b2 = -al / a0; a1 = -2 * Math.cos(w) / a0; a2 = (1 - al) / a0; };
  set(f);
  const run = (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  run.set = set; return run;
}
function polySaw(f) { // band-limited saw
  let ph = rnd(); const dt = f / R;
  const blep = (t) => (t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0);
  return () => { let v = 2 * ph - 1 - blep(ph); ph += dt; if (ph >= 1) ph -= 1; return v; };
}
function add(track, t0, len, pan, fn, send, sendAmt = 0) {
  const s = Math.round(t0 * R), n = Math.round(len * R), l = Math.sqrt((1 - pan) / 2), r = Math.sqrt((1 + pan) / 2);
  for (let k = Math.max(0, -s); k < n && s + k < N; k++) {
    const v = fn(k / R); track[0][s + k] += v * l; track[1][s + k] += v * r;
    if (send) { send[0][s + k] += v * l * sendAmt; send[1][s + k] += v * r * sendAmt; }
  }
}
function freeverb(inp, room = 0.84, damp = 0.3, wet = 1) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], alls = [556, 441, 341, 225];
  const out = stereo();
  for (let c = 0; c < 2; c++) {
    const sp = c ? 23 : 0;
    const cb = combs.map((d) => ({ buf: new Float32Array(Math.round((d + sp) * R / 44100)), i: 0, f: 0 }));
    const ab = alls.map((d) => ({ buf: new Float32Array(Math.round((d + sp) * R / 44100)), i: 0 }));
    for (let n = 0; n < N; n++) {
      const x = inp[c][n] * 0.015; let y = 0;
      for (const k of cb) { const o = k.buf[k.i]; k.f = o * (1 - damp) + k.f * damp; k.buf[k.i] = x + k.f * room; k.i = (k.i + 1) % k.buf.length; y += o; }
      for (const k of ab) { const o = k.buf[k.i]; k.buf[k.i] = y + o * 0.5; k.i = (k.i + 1) % k.buf.length; y = o - y; }
      out[c][n] = y * wet;
    }
  }
  return out;
}

// ---------- intro (scenes hook, promise, turn): F# minor, 96 BPM ----------
const intro = stereo(), introSend = stereo();
const scoreAt = sc('design').start; // the hand-over to Astra's score
const chords = [
  [0, sc('promise').start + 2.5, [42, 49, 54, 57, 61, 64, 68], 30], // F#m(add9)
  [sc('promise').start + 2.5, sc('promise').start + 5.0, [38, 45, 50, 54, 57, 61], 26], // Dmaj7
  [sc('promise').start + 5.0, sc('turn').start + 1.875, [40, 47, 52, 56, 59, 64], 28], // E
  [sc('turn').start + 1.875, scoreAt, [42, 49, 54, 57, 61, 64], 30], // F#m
];
function pad(t0, t1, notes, gain) {
  const len = t1 - t0 + 1.2;
  for (const m of notes) for (const det of [-0.07, 0, 0.07]) {
    const osc = polySaw(hz(m + det)), lp1 = onePoleLP(900), lp2 = onePoleLP(1300), pan = noise() * 0.6;
    add(intro, t0, len, pan, (t) => {
      const env = Math.min(1, t / 0.9) * (t > t1 - t0 ? Math.max(0, 1 - (t - (t1 - t0)) / 1.2) : 1);
      return lp2(lp1(osc())) * env * gain;
    }, introSend, 0.6);
  }
}
for (const [a, b, notes] of chords) pad(a, b, notes, 0.010);
function bell(t0, m, amp, pan) {
  const f = hz(m);
  add(intro, t0, 2.2, pan, (t) => (Math.sin(TAU * f * t) * Math.exp(-t * 2.2) + 0.35 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 5) + 0.12 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t * 9)) * Math.min(1, t / 0.003) * amp, introSend, 0.7);
}
for (const [k, m] of [[1, 73], [3, 69], [5, 76], [7, 78]]) bell(0.6 + k * B, m, 0.05, k % 2 ? -0.4 : 0.4);
function sub(t0, len, m, amp) { const f = hz(m); add(intro, t0, len, 0, (t) => Math.sin(TAU * f * t) * Math.min(1, t / 0.4) * Math.min(1, (len - t) / 0.5) * amp); }
sub(0.0, sc('promise').start + 0.2, 30, 0.10);
// pulse + hats + arpeggio from the promise scene to the riser
for (const [a, b, notes, root] of chords.slice(0)) {
  for (let t = Math.max(a, sc('promise').start); t < Math.min(b, scoreAt - 2 * B) - 1e-6; t += B / 2) {
    const k = Math.round((t - sc('promise').start) / (B / 2));
    const osc = polySaw(hz(root + 12)), lp = onePoleLP(380), fs_ = hz(root);
    add(intro, t, 0.32, 0, (x) => (lp(osc()) * 0.55 + Math.sin(TAU * fs_ * x) * 0.8) * Math.exp(-x * 9) * Math.min(1, x / 0.004) * 0.11);
    if (k % 2 === 1) { const hp = onePoleHP(7000); add(intro, t, 0.06, 0.25, (x) => hp(noise()) * Math.exp(-x * 70) * 0.05); }
    const arp = notes.slice(2).concat(notes.slice(2).map((n) => n + 12));
    bell(t, arp[k % arp.length] + 12, 0.018, ((k % 4) - 1.5) / 2.5);
  }
}
function boom(t0, amp) { const lp = onePoleLP(140); add(intro, t0, 1.8, 0, (t) => (Math.sin(TAU * (38 + 55 * Math.exp(-t * 7)) * t) * Math.exp(-t * 2.4) + lp(noise()) * Math.exp(-t * 14) * 0.6) * amp, introSend, 0.3); }
boom(0.55, 0.35); boom(sc('promise').start, 0.3);
// riser into the score
{
  const t0 = scoreAt - 1.9, len = 1.85, bp = biquadBP(400, 1.4);
  add(intro, t0, len, 0, (t) => { const u = t / len; bp.set(400 + 5200 * u * u); return bp(noise()) * u * u * 0.22 * Math.min(1, (len - t) / 0.06); }, introSend, 0.4);
}
const introRev = freeverb(introSend, 0.86, 0.35);

// ---------- Astra's score from the design scene, then a tape stop ----------
const score = readWav(path.join(W, '../../../Asva-2026-12-16/Production/work/asva-score.wav'));
const music = stereo();
for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) music[c][i] = (intro[c][i] + introRev[c][i]) * 2.6;
{
  const s = Math.round(scoreAt * R);
  for (let i = 0; i < score[0].length && s + i < N; i++) { const fi = Math.min(1, i / (0.04 * R)); music[0][s + i] += score[0][i] * 0.72 * fi; music[1][s + i] += score[1][i] * 0.72 * fi; }
}
const T0 = sc('omg').start, D = 0.75;
{
  const src = [Float32Array.from(music[0]), Float32Array.from(music[1])];
  let pos = T0 * R;
  for (let i = Math.round(T0 * R); i < N; i++) {
    const u = (i / R - T0) / D;
    if (u >= 1) { music[0][i] = 0; music[1][i] = 0; continue; }
    const rate = Math.pow(1 - u, 1.6), amp = Math.pow(1 - u, 0.6);
    const k = Math.floor(pos), fr = pos - k;
    for (let c = 0; c < 2; c++) music[c][i] = (src[c][k] * (1 - fr) + src[c][k + 1] * fr) * amp;
    pos += rate;
  }
}

// ---------- heartbreak BGM (placeholder unless bgm-user.wav exists) ----------
const omg = sc('omg');
const bgmStart = omg.cues[1].a - 0.15; // lands under "What is this?"
const bgm = stereo();
const userBgm = path.join(W, 'bgm-user.wav');
let bgmSource = 'placeholder';
if (fs.existsSync(userBgm)) {
  bgmSource = 'bgm-user.wav';
  // BGM_GAIN tames a loudly mastered track; BGM_OFFSET skips into it (seconds).
  const u = readWav(userBgm), off = Math.round((+process.env.BGM_OFFSET || 0) * R), s = Math.round(bgmStart * R), ug = +process.env.BGM_GAIN || 0.22;
  for (let i = 0; s + i < N && off + i < u[0].length; i++) { bgm[0][s + i] = u[0][off + i] * ug; bgm[1][s + i] = (u[1] || u[0])[off + i] * ug; }
} else {
  const send = stereo(), bt = 60 / 70; // 70 BPM
  const piano = (t0, m, vel, pan) => {
    const f = hz(m), Bi = 0.00035, hp = onePoleLP(2500);
    add(bgm, t0, 4.5, pan, (t) => {
      let v = 0;
      for (let n = 1; n <= 8; n++) v += Math.sin(TAU * n * f * Math.sqrt(1 + Bi * n * n) * t) * Math.exp(-t * (0.55 + 0.42 * n)) / Math.pow(n, 1.4);
      v += hp(noise()) * Math.exp(-t * 90) * 0.15;
      return v * Math.min(1, t / 0.004) * vel;
    }, send, 0.55);
  };
  const bars = [ // [bass, chord tones, melody [beat, note, len]]
    [35, [54, 59, 62, 66], [[0, 78], [2, 76], [3, 74]]], // Bm(add9)
    [42, [54, 57, 61, 64], [[0, 73], [3, 69]]], // F#m
    [38, [54, 57, 61, 62], [[0, 74], [1, 76], [2, 78]]], // Dmaj7
    [37, [54, 56, 61, 66], [[0, 78], [2, 77]]], // C#sus4 -> C# (melody F# -> E#)
    [42, [54, 57, 61, 66], [[0, 73]]], // F#m
  ];
  bars.forEach(([bass, ch, mel], k) => {
    const t = bgmStart + 0.05 + k * 4 * bt;
    piano(t, bass, 0.10, -0.25); piano(t, bass + 12, 0.06, -0.2);
    ch.forEach((m, j) => piano(t + (j + 1) * bt * 0.5, m, 0.055, -0.1 + j * 0.1));
    ch.forEach((m, j) => piano(t + 2 * bt + j * bt * 0.5, m, 0.045, 0.1 - j * 0.05));
    mel.forEach(([b, m]) => piano(t + b * bt, m, 0.085, 0.15));
    // soft string pad under the piano
    for (const m of ch) { const o = polySaw(hz(m - 12)), lp = onePoleLP(650); add(bgm, t, 4 * bt + 0.8, 0, (x) => lp(o()) * Math.min(1, x / 0.8) * Math.min(1, (4 * bt + 0.8 - x) / 0.8) * 0.010, send, 0.8); }
  });
  const rv = freeverb(send, 0.9, 0.4);
  for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) bgm[c][i] += rv[c][i];
}
{ // fade in, fade out at the end
  const a = Math.round(bgmStart * R), fi = 0.5 * R, e = N, fo = 1.6 * R;
  for (let i = 0; i < N; i++) { let g = i < a ? 0 : Math.min(1, (i - a) / fi); g *= Math.min(1, (e - i) / fo); bgm[0][i] *= g; bgm[1][i] *= g; }
}

// ---------- effects: soft whooshes on a few scene changes ----------
const sfx = stereo(), sfxSend = stereo();
function whoosh(tc, amp) {
  const len = 0.7, bp = biquadBP(500, 1.1);
  add(sfx, tc - 0.45, len, 0, (t) => { const u = t / len; bp.set(350 + 2600 * Math.sin(Math.PI * u)); return bp(noise()) * Math.sin(Math.PI * u) ** 2 * amp; }, sfxSend, 0.5);
}
for (const n of ['turn', 'blender', 'asva', 'ask', 'film']) whoosh(sc(n).start, 0.10);
const sfxRev = freeverb(sfxSend, 0.8, 0.4);
for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) sfx[c][i] += sfxRev[c][i];

// ---------- voice ----------
const vo = stereo();
const voActive = [];
for (const s of TL.scenes) {
  const v = readWav(path.join(W, `vo/${s.vo.id}.wav`))[0], at = Math.round(s.vo.at * R);
  for (let i = 0; i < v.length && at + i < N; i++) { vo[0][at + i] += v[i]; vo[1][at + i] += v[i]; }
  voActive.push([s.vo.at, s.vo.at + v.length / R]);
}

// ---------- mix with ducking under the voice ----------
const duck = new Float32Array(N);
{
  const target = new Float32Array(N).fill(1);
  for (const [a, b] of voActive) for (let i = Math.max(0, Math.round((a - 0.12) * R)); i < Math.min(N, Math.round((b + 0.2) * R)); i++) target[i] = 0.36;
  let g = 1; const att = 1 - Math.exp(-1 / (0.06 * R)), rel = 1 - Math.exp(-1 / (0.35 * R));
  for (let i = 0; i < N; i++) { g += (target[i] - g) * (target[i] < g ? att : rel); duck[i] = g; }
}
const G = { music: 0.85, bgm: 1.8, sfx: 0.9, vo: 1.25 };
const mix = stereo();
for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) {
  // the heartbreak track ducks less, so it carries the drama under the last lines
  mix[c][i] = music[c][i] * G.music * duck[i] + bgm[c][i] * G.bgm * Math.max(duck[i], 0.45) + sfx[c][i] * G.sfx + vo[c][i] * G.vo;
}
const out = path.join(W, 'audio');
fs.mkdirSync(out, { recursive: true });
writeWav(path.join(out, 'music.wav'), music);
writeWav(path.join(out, 'bgm.wav'), bgm);
writeWav(path.join(out, 'sfx.wav'), sfx);
writeWav(path.join(out, 'vo.wav'), vo);
writeWav(path.join(out, 'mix.wav'), mix);
let peak = 0; for (const c of mix) for (const v of c) peak = Math.max(peak, Math.abs(v));
console.log('bgm source:', bgmSource, '| bgm starts', bgmStart.toFixed(2), 's | tape stop', T0, 's | mix peak', peak.toFixed(3), '| seconds', TOTAL.toFixed(2));
