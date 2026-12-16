# brag-plan: Asva × GPT-6.3 Astra (LinkedIn)

**Angle:** OpenAI says GPT-6.3 Astra makes its own films. I gave it my Interceptor 650. The stills were stunning. The "real" film came back as a cut-out rider on sine waves, made with no video model and zero credits.
**Hook:** "OpenAI says it makes its own films." over an orbit-glow opener, echoing the launch film.
**Highlights:** (1) the design rulebook and picking the winner, (2) the Blender model, (3) the 8K Asva wallpapers.
**Punchline:** play the film, freeze, "Oh my god… what is this?", then reveal the C++ renderer: "No video model. Zero credits." Close on "Truly the best output from GPT-6.3 Astra."
**Tone:** cinematic build-up that turns deadpan at the tape-stop.
**Identity:** matte black #0b0c0d, cream #f1ebdf, chestnut #a65a2e, amber indicator #f2a33a. Bahnschrift for headings, Segoe UI for small text, Nirmala UI for अश्व, Consolas for code. The ASVA lettering is the film's own title art.
**Format:** 1920×1080, 30 fps, 40 s. That's longer than brag-slim's 25 s guideline because the brief has two halves.
**Sound:** an original intro in F♯ minor at 96 BPM, which hands over on the beat to Astra's own "Rain Tree" score at 11.875 s. A tape-stop at 30.0 s. A low drone under the code reveal. The score's own ending closes it.

| # | Time (s) | Scene | Picture | Text |
|---|---|---|---|---|
| 1 | 0–3.75 | Hook | Orbit glow, stars | GPT-6.3 ASTRA / "OpenAI says it makes its own films." |
| 2 | 3.75–8.75 | The promise | Rotating wireframe globe | 01 best visual model · 02 sees motion, hears sound · 03 made its own launch film · source credit |
| 3 | 8.75–11.875 | Turn | Pictures/01 (split layout) | "So I gave it my Interceptor 650." |
| 4 | 11.875–16.875 | Design | Cards 02→03→04→05 with verdict stamps, then rule chips | "It wrote the rules. I picked the winner." |
| 5 | 16.875–20.0 | Blender | Pictures/06-Blender | "Then it built it in Blender." 535 parts · 328,388 triangles |
| 6 | 20.0–23.75 | Asva | 03-Namma-Metro → 04-Vidhana-Soudha | अश्व ASVA · "Named her Asva, Sanskrit for horse." |
| 7 | 23.75–26.875 | The ask | Black | "Then I asked for a film." / "…a real video shot on a camera." |
| 8 | 26.875–30.0 | The film | Asva.mp4 15.0–18.1 s (generated rider only) | none |
| 9 | 30.0–32.5 | OMG | Freeze, push in, desaturate | "Oh my god." / "What is this?" |
| 10 | 32.5–36.25 | Reveal | camera.cpp, highlighted lines | "No video model. Zero credits." / "It wrote its own C++ renderer." |
| 11 | 36.25–40.0 | Conclusion | The film's ASVA title frame | "Truly the best output from GPT-6.3 Astra." |

**Kept out on purpose:** the YouTube clips (rights still to be decided), the BISON footage inside Asva.mp4, any weight or performance claim, and the line "no MCP".

## As built (voiceover version)

- Voice: Andrew (en-US-AndrewNeural, through edge-tts). Lines are in work/vo, captions are burned in, and the video runs 64.4 s.
- The scene lengths follow the voice lines (see work/timeline.json). Cuts land on the 96 BPM beat grid.
- Music: an original F♯-minor intro, then Astra's "Rain Tree" score from 16.25 s, then a tape-stop at 45.0 s. The heartbreak bed starts at 46.95 s, on "What is this?".
- Heartbreak bed: your "a good man with a broken heart.mp3", converted to work/bgm-user.wav and mixed with `BGM_OFFSET=0.49` (BGM_GAIN default 0.22). It enters under "What is this?" at 46.95 s, and its kick (10.42 s into the track) lands on the cut to the final card at 56.875 s. It ducks less than the other music (floor 0.45). To re-mix, run `BGM_OFFSET=0.49 node audio.cjs`.

## Swap in your "A Good Man With A Broken Heart" track (no video re-render needed)

Run these in `brag-output/work`:

```
ffmpeg -i "<your track>.mp3" -ar 48000 -ac 2 bgm-user.wav
node audio.cjs                      # BGM_OFFSET=<seconds> starts later in the track
ffmpeg -y -i video.mp4 -i audio/mix.wav -map 0:v -map 1:a -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:a aac -b:a 256k -ar 48000 -t 64.375 -movflags +faststart ../brag.mp4
```
