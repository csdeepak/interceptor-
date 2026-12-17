// node render.cjs stills 1.5,7,13   -> stills/still-<t>.png
// node render.cjs video             -> video.mp4 (silent; frame 0 is the poster)
const { chromium } = require('playwright-core');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const W = __dirname;
const TL = JSON.parse(fs.readFileSync(path.join(W, 'timeline2.json'), 'utf8'));
const EXE = [process.env.LOCALAPPDATA,path.join(process.env.USERPROFILE,'AppData/Local')].map(dir=>path.join(dir,'ms-playwright/chromium-1228/chrome-win64/chrome.exe')).find(file=>fs.existsSync(file));
const POSTER_T = +(process.env.POSTER_T || (TL.scenes.find((s) => s.name === 'omg').cues[1].a + 0.8));

(async () => {
  const [mode, arg] = process.argv.slice(2);
  const browser = await chromium.launch({ executablePath: EXE, args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--hide-scrollbars'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  await page.goto('file:///' + path.join(W, 'render2.html').replace(/\\/g, '/'));
  await page.evaluate(() => window.ready);
  const shot = async (t, frame) => { await page.evaluate(([tt, f]) => window.renderAt(tt, f, f === -1), [t, frame]); return page.screenshot({ type: mode === 'video' ? 'jpeg' : 'png', quality: mode === 'video' ? 94 : undefined }); };

  if (mode === 'stills') {
    fs.mkdirSync(path.join(W, 'stills2'), { recursive: true });
    for (const t of arg.split(',').map(Number)) {
      const buf = await shot(t, Math.round(t * 30));
      fs.writeFileSync(path.join(W, 'stills2', `s2-${t.toFixed(2)}.png`), buf);
    }
  } else if (mode === 'poster') {
    fs.writeFileSync(path.join(W, '..', 'brag-v2.jpg'), await page.evaluate((t) => window.renderAt(t, 0, true), POSTER_T).then(() => page.screenshot({ type: 'jpeg', quality: 95 })));
  } else if (mode === 'video') {
    const complete = await page.evaluate(()=>['title','claim','whale'].every(key=>OA_FRAMES[key]>0) && ['c1','c2','c3','c4','c5','raceGrid','palaceGrid'].every(key=>CLIP_FRAMES[key]>0));
    if (!complete) throw new Error('Run prepare-recordings.cjs before rendering.');
    const N = Math.round(TL.total * TL.fps);
    const ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(TL.fps), '-c:v', 'mjpeg', '-i', '-',
      '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,setsar=1',
      '-c:v', 'libx264', '-preset', 'medium', '-threads','6','-crf', '16', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', path.join(W, 'video2-final.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    const started = Date.now();
    for (let i = 0; i < N; i++) {
      const buf = await shot(i === 0 ? POSTER_T : i / TL.fps, i === 0 ? -1 : i);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i % 150 === 0) console.log(`frame ${i}/${N}  ${((Date.now() - started) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end();
    const status = await new Promise((r) => ff.on('close', r));
    if(status!==0) throw new Error('FFmpeg exited with '+status);
    console.log('done', N, 'frames in', ((Date.now() - started) / 1000).toFixed(0), 's');
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
