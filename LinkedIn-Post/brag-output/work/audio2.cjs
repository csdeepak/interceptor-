// v2 soundtrack. Built by: cat audio2-head.txt <helpers from audio.cjs> audio2-body.txt > audio2.cjs
// Continuous OpenAI excerpt (work/oa/launch.wav) -> F#m intro -> Astra's score (exactly the 30 s act)
// -> ticking build -> the film's own score+engine -> tape stop -> user's heartbreak track (kick on the teardown).
const fs = require('fs');
const path = require('path');
const W = __dirname;
const TL = JSON.parse(fs.readFileSync(path.join(W, 'timeline2.json'), 'utf8'));
const R = 48000, TAU = 2 * Math.PI, B = TL.beat;
const TOTAL = TL.total + 0.25, N = Math.ceil(TOTAL * R);
const sc = (n) => TL.scenes.find((s) => s.name === n);
const cue = (n, i) => sc(n).cues[i].a;
const stereo = () => [new Float32Array(N), new Float32Array(N)];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 650650;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
const noise = () => 2 * rnd() - 1;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const WORK = path.join(W, '../../../Asva-2026-12-16/Production/work');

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


// place a stereo (or mono) buffer at time t0, optional source range and gain, with short edge fades
function place(track, buf, t0, from = 0, len = Infinity, gain = 1, fade = 0.03) {
  const s0 = Math.round(t0 * R), f0 = Math.round(from * R), n = Math.min(buf[0].length - f0, Math.round(len * R)), fz = Math.max(1, Math.round(fade * R));
  for (let i = 0; i < n && s0 + i < N; i++) {
    if (s0 + i < 0) continue;
    const g = gain * Math.min(1, i / fz, (n - i) / fz);
    track[0][s0 + i] += buf[0][f0 + i] * g; track[1][s0 + i] += (buf[1] || buf[0])[f0 + i] * g;
  }
}
const music = stereo(), send = stereo();

// ---------- OpenAI's own audio under their clips ----------
const oaAudio = 'used';
place(music, readWav(path.join(W, 'oa', 'launch.wav')), 0, 0, sc('oa_whale').start, +process.env.OA_GAIN || 1.16, 0.10);

// ---------- F#m intro under the promises (oa_whale) ----------
// runs under the promises and the montage
const ow = { start: sc('oa_whale').start, end: (sc('montage') || sc('oa_whale')).end }, mont = sc('montage');
function pad(t0, t1, notes, gain) {
  const len = t1 - t0 + 1.2;
  for (const m of notes) for (const det of [-0.07, 0, 0.07]) {
    const osc = polySaw(hz(m + det)), lp1 = onePoleLP(900), lp2 = onePoleLP(1300), pan = noise() * 0.6;
    add(music, t0, len, pan, (t) => lp2(lp1(osc())) * Math.min(1, t / 0.7) * (t > t1 - t0 ? Math.max(0, 1 - (t - (t1 - t0)) / 1.2) : 1) * gain, send, 0.6);
  }
}
function bell(t0, m, amp, pan) { const f = hz(m); add(music, t0, 2.2, pan, (t) => (Math.sin(TAU * f * t) * Math.exp(-t * 2.2) + 0.35 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 5) + 0.12 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t * 9)) * Math.min(1, t / 0.003) * amp, send, 0.7); }
function boom(t0, amp) { const lp = onePoleLP(140); add(music, t0, 1.8, 0, (t) => (Math.sin(TAU * (38 + 55 * Math.exp(-t * 7)) * t) * Math.exp(-t * 2.4) + lp(noise()) * Math.exp(-t * 14) * 0.6) * amp, send, 0.3); }
function riser(tEnd, len, amp) { const bp = biquadBP(400, 1.4); add(music, tEnd - len, len, 0, (t) => { const u = t / len; bp.set(400 + 5200 * u * u); return bp(noise()) * u * u * amp * Math.min(1, (len - t) / 0.06); }, send, 0.4); }
{
  const FM = [[42, 49, 54, 57, 61, 64, 68], 30], DM = [[38, 45, 50, 54, 57, 61], 26], EM = [[40, 47, 52, 56, 59, 64], 28];
  const prog = [FM, DM, EM, FM, DM, EM, FM];
  const ch = [];
  for (let k = 0, t = ow.start; t < ow.end - 1e-6; k++, t += 2.5) ch.push([t, Math.min(t + 2.5, ow.end), prog[k % prog.length][0], prog[k % prog.length][1]]);
  // the montage gets a lift: extra 16th-note hats
  if (mont) for (let t = mont.start; t < mont.end - 1.25; t += B / 4) { const hp = onePoleHP(8000); add(music, t, 0.04, (rnd() - 0.5) * 0.6, (x) => hp(noise()) * Math.exp(-x * 90) * 0.07); }
  if (mont) boom(mont.start, 0.7);
  for (const [a, b, notes] of ch) pad(a, b, notes, 0.036);
  for (const [a, b, notes, root] of ch) for (let t = a; t < Math.min(b, ow.end - 1.25) - 1e-6; t += B / 2) {
    const k = Math.round((t - ow.start) / (B / 2)), osc = polySaw(hz(root + 12)), lp = onePoleLP(380), fs_ = hz(root);
    add(music, t, 0.32, 0, (x) => (lp(osc()) * 0.55 + Math.sin(TAU * fs_ * x) * 0.8) * Math.exp(-x * 9) * Math.min(1, x / 0.004) * 0.38);
    if (k % 2) { const hp = onePoleHP(7000); add(music, t, 0.06, 0.25, (x) => hp(noise()) * Math.exp(-x * 70) * 0.12); }
    const arp = notes.slice(2).concat(notes.slice(2).map((n) => n + 12)); bell(t, arp[k % arp.length] + 12, 0.064, ((k % 4) - 1.5) / 2.5);
  }
  boom(ow.start, 0.8); riser(ow.end, 1.8, 0.5);
}

// ---------- Astra's own score for the 30-second "what it nailed" act ----------
const score = readWav(path.join(WORK, 'asva-score.wav')), engine = readWav(path.join(WORK, 'asva-engine.wav'));
const act2 = sc('test').start, act2len = sc('ask').start - act2;
place(music, score, act2, 0, act2len + 0.4, 0.72, 0.04);

// ---------- the ask: ticking build ----------
{
  const s = sc('ask');
  for (let t = s.start; t < s.end - 0.01; t += B) { const hp = onePoleHP(2500), k = Math.round((t - s.start) / B); add(music, t, 0.08, k % 2 ? 0.3 : -0.3, (x) => hp(noise()) * Math.exp(-x * 60) * (0.10 + 0.05 * (t - s.start) / (s.end - s.start))); }
  const f = hz(30); add(music, s.start, s.end - s.start, 0, (t) => Math.sin(TAU * f * t) * Math.min(1, t / 1.5) * 0.12);
  pad(s.start, s.end - 0.3, [42, 49, 57], 0.014);
  riser(s.end, 2.2, 0.55);
  // typing clicks under the typed prompt
  const q0 = cue('ask', 3) + 1.3, Q = 48;
  for (let i = 0; i < Q; i++) { const hp = onePoleHP(3000); add(music, q0 + i * 1.7 / Q, 0.03, (rnd() - 0.5) * 0.6, (x) => hp(noise()) * Math.exp(-x * 220) * 0.10); }
}

// ---------- the film: its own score + synthetic engine, same cut points ----------
const film = sc('film');
{
  let t = film.start;
  for (const [i, [a, b]] of film.film.entries()) {
    // Leave enough source sound for the freeze and the decelerating playback head.
    const len = i === film.film.length-1 ? film.end - t + 0.35 : b - a;
    place(music, score, t, a, len, 0.5, 0.02);
    place(music, engine, t, a, len, 0.38, 0.02);
    t += b - a;
  }
}

// ---------- tape stop on "Wait." ----------
const T0 = sc('omg').start, D = 0.75;
{
  const src = [Float32Array.from(music[0]), Float32Array.from(music[1])];
  let pos = T0 * R;
  const end = Math.round((T0 + D) * R);
  for (let i = Math.round(T0 * R); i < end; i++) {
    const u = (i / R - T0) / D, rate = Math.pow(1 - u, 1.6), amp = Math.pow(1 - u, 0.6), k = Math.floor(pos), fr = pos - k;
    for (let c = 0; c < 2; c++) music[c][i] = (src[c][k] * (1 - fr) + src[c][k + 1] * fr) * amp;
    pos += rate;
  }
  for (let i = end; i < N; i++) { music[0][i] = 0; music[1][i] = 0; }
}

// ---------- the admit scene: keyboard clicks while the reply types out ----------
{
  const v = TL.vo.find((x) => x.id === 'v16b'), n = 104, dur = v.dur;
  for (let i = 0; i < n; i += 2) { const hp = onePoleHP(3200); add(music, v.at + i * dur / n, 0.03, (rnd() - 0.5) * 0.5, (x) => hp(noise()) * Math.exp(-x * 240) * 0.06); }
}

// ---------- whooshes on scene changes ----------
function whoosh(tc, amp) { const len = 0.7, bp = biquadBP(500, 1.1); add(music, tc - 0.45, len, 0, (t) => { const u = t / len; bp.set(350 + 2600 * Math.sin(Math.PI * u)); return bp(noise()) * Math.sin(Math.PI * u) ** 2 * amp; }, send, 0.5); }
for (const n of ['test', 'blender', 'asva', 'ask', 'film', 'split', 'parts', 'code', 'admit', 'verdict']) whoosh(sc(n).start, n === 'film' ? 0.22 : 0.12);
const rev = freeverb(send, 0.86, 0.35);
for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) music[c][i] += rev[c][i];

// ---------- heartbreak track: enters on "What is this?", kick lands on the teardown ----------
const bgm = stereo();
const bgmStart = cue('omg', 1) - 0.15, KICK = 10.415;
const userBgm = path.join(W, 'bgm-user.wav');
const bgmOffset = process.env.BGM_OFFSET != null ? +process.env.BGM_OFFSET : KICK - (sc('parts').start - bgmStart);
if (fs.existsSync(userBgm)) place(bgm, readWav(userBgm), bgmStart, Math.max(0, bgmOffset), TOTAL - bgmStart, +process.env.BGM_GAIN || 0.22, 0.02);
{ const a = Math.round(bgmStart * R), fi = 0.6 * R, fo = 3.0 * R; for (let i = 0; i < N; i++) { let g = i < a ? 0 : Math.min(1, (i - a) / fi); g *= Math.min(1, (N - i) / fo); bgm[0][i] *= g; bgm[1][i] *= g; } }

// ---------- voice ----------
const vo = stereo(), voActive = [];
for (const v of TL.vo) {
  const buf = readWav(path.join(W, `vo2/${v.id}.wav`))[0], at = Math.round(v.at * R), g = v.robot ? 0.9 : 1;
  for (let i = 0; i < buf.length && at + i < N; i++) { vo[0][at + i] += buf[i] * g; vo[1][at + i] += buf[i] * g; }
  voActive.push([v.at, v.at + buf.length / R]);
}

// ---------- mix with ducking under the voice ----------
const duck = new Float32Array(N);
{
  const target = new Float32Array(N).fill(1);
  for (const [a, b] of voActive) for (let i = Math.max(0, Math.round((a - 0.12) * R)); i < Math.min(N, Math.round((b + 0.2) * R)); i++) target[i] = 0.36;
  let g = 1; const att = 1 - Math.exp(-1 / (0.06 * R)), rel = 1 - Math.exp(-1 / (0.35 * R));
  for (let i = 0; i < N; i++) { g += (target[i] - g) * (target[i] < g ? att : rel); duck[i] = g; }
}
const G = { music: 0.85, bgm: 1.8, vo: 1.25 };
const mix = stereo();
for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) mix[c][i] = music[c][i] * G.music * duck[i] + bgm[c][i] * G.bgm * Math.max(duck[i], 0.45) + vo[c][i] * G.vo;
const out = path.join(W, 'audio2');
fs.mkdirSync(out, { recursive: true });
writeWav(path.join(out, 'music.wav'), music); writeWav(path.join(out, 'bgm.wav'), bgm); writeWav(path.join(out, 'vo.wav'), vo); writeWav(path.join(out, 'mix.wav'), mix);
let peak = 0; for (const c of mix) for (const v of c) peak = Math.max(peak, Math.abs(v));
console.log('openai audio:', oaAudio, '| bgm starts', bgmStart.toFixed(2), 'offset', bgmOffset.toFixed(3), '-> kick at', (bgmStart + KICK - bgmOffset).toFixed(2), '| tape stop', T0, '| peak', peak.toFixed(3), '| seconds', TOTAL.toFixed(2));
