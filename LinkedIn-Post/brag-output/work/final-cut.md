# Asva × GPT-6.3 Astra

The finished video, thumbnail and captions are one directory up in `brag-v2.mp4`, `brag-v2.jpg` and `brag-v2.srt`. The MP4 has burned-in subtitles. The SRT also covers the on-screen prompt, the admission as spoken, and the closing lines.

## Recordings

The originals are in the project’s `youtube` folder. The working copies are in `LinkedIn-Post`. Times below are seconds within the recordings.

| Dec 17 filename ending | Working copy | Material used |
| --- | --- | --- |
| 205707 | openai.mp4 | Title at 3.30, claim at 10.60, waves and whale at 49.55. Original audio runs continuously from 8.00 to 21.70 because the recording starts mid-sentence. |
| 210714 | clip1.mp4 | Racing game at 30.37 and 32.58 |
| 210820 | clip2.mp4 | Crystal Palace at 23.06 and 24.12 |
| 210958 | clip3.mp4 | Apple comparison at 20.233. The upper and lower views appear side by side. |
| 211128 | clip4.mp4 | Aftershock at 16.73 |
| 211538 | clip5.mp4 | Three-way comparison at 5.70 |

## Rebuild

Run these commands from this directory with the existing source assets and local dependencies. The recording-specific preparation script supplies the crops, screen cursor cleanup, comparison layouts and continuous audio needed by this edit.

```powershell
node timeline2.cjs
node prepare-recordings.cjs
node audio2.cjs
node captions-final.cjs
node render2.cjs poster
node render2.cjs video
node finish-v2.cjs
```

The last step measures the mix, normalizes it, checks the encoded AAC and combines it with the rendered picture. See `review/audio-levels.json` and `review/final-probe.json` for measurements.
