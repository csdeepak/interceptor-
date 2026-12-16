# ASVA · अश्व

**Royal Enfield Interceptor 650 · Bengaluru · 16 December 2026**

The owner named the bike Asva, after the Sanskrit word for horse. This record covers the wallpaper series and the first 30-second film.

**Film status — rejected draft.** The owner intended the screen recording to guide the shot choices. The edit reused footage from that recording, and the owner found the animated riding sequence visibly artificial. Keep the MP4 as a record of the attempt. No replacement film or new camera shoot was completed.

## The bike

- **Seat and tail.** A slim, flat chestnut leather bench sits below the tank. Target length is 75% of the original, ending approximately over the rear axle. The transverse ribs run uninterrupted. The latest request removes the passenger strap specified in V3. Omit the grab rail and upward kick. Keep the short black mudguard, discreet plate bracket and curved red LED strip just beneath the seat.
- **Finish and controls.** Retain the stock tank shape and wheelbase. Aim for deep black with 75% matte appearance and 25% sheen, paired gloss-black stripes, raised black badges, textured knee pads and a brushed fuel cap. Keep twin round gauges, short round bar-end mirrors, black grips, a white halo around two vertically stacked projectors and compact amber indicators.
- **Running gear.** Matte-black 18-inch cast wheels carry rounded, moderately chunky Scorpion Rally STR-style tread. Target 20% more width at roughly 120 mm front and 156 mm rear. Keep the black 648 cc parallel twin, metallic fin edges, two low black exhausts, twin shocks, fork gaiters, left drive chain and right rear brake disc. These are visual targets. Physical fitment and passenger space remain unverified.
- **Setting.** The street brief supersedes the V3 studio direction. Natural sky, shopfronts and Bengaluru streetlamps should account for the colour, reflections and shadow on the bike.

## Five wallpapers

The built-in image generator created the new street concept from a written description. Subsequent views used the generated concept to keep the bike recognisable. The scenes interpret Indiranagar, Jayanagar, Namma Metro, Vidhana Soudha and Cubbon Park. Real-ESRGAN x4plus enlarged the selected images, then Sharp produced five **7680 × 4320 sRGB PNGs**. The files are upscaled. The scenes and small mechanical details vary between views.

## Film edit and source record

`Asva.mp4` runs **30.000 seconds** with 720 frames of H.264 at 24 fps. The 1920 × 864 picture sits inside a 1920 × 1080 frame. Sound is stereo AAC at 48 kHz. The original file is 66,821,277 bytes.

Times below are seconds from the start of the edit. Source times refer to the supplied screen recording and are approximate.

| Edit | Picture | Origin |
|---|---|---|
| 0–2.500 | Headlight comes into focus | Generated Cubbon Park still with animated light and focus |
| 2.500–4.375 | Passing car | Recorded footage from 4.43–6.83, reframed and retimed |
| 4.375–5.208 | Tail lamp wipes across the bike | One recorded frame near 7.03 moves across the generated Vidhana Soudha view |
| 5.208–7.500 | Parked rear view | Generated Vidhana Soudha still with simulated traffic and camera movement |
| 7.500–9.375 | Saddle and tail light | Recorded footage from 10.70–12.53, cropped |
| 9.375–10.625 | Tank, gauges and seat | Recorded footage from 9.03–10.23, cropped |
| 10.625–15.000 | Glove, engine, seat, side cover and tank | Generated glove detail and crops of the Indiranagar and Metro images |
| 15.000–21.875 | Wheel, rider profile and helmet | Animated rider cutout over a moving street background |
| 21.875–25.000 | Head-on approach and pass | Second rider cutout over an empty avenue with simulated motion and shadows |
| 25.000–30.000 | Asva title and parked front view | Generated Cubbon Park still and custom lettering |

**Audio.** The original 96 BPM instrumental and synthesised engine effects are separate WAV files. The effects include ignition, revs, shifts, wind and a pass. The mix also reuses filtered ambience from 5.60–13.70 of the recording, heard at 0–8.10 and 21.85–29.95 in the edit. The engine sound is a simulation of a 270-degree twin.

## Rebuilding the draft

The compressed film is ready to view. The temporary raw image buffers and decoded video cache were removed after rendering. To reconstruct them, work on copies and restore the original filenames under a local `work` directory.

1. Use `art.cjs` with Node.js, Sharp, Nirmala UI and Bahnschrift. Adjust local library and font paths. It reads the numbered upscales 01, 03, 04 and 05 plus the glove, avenue, lane, track and approach PNGs and generates the raw image layers.
2. Recreate `live.rgb` from 8.6 seconds of the screen recording starting at 4.3 seconds. The edit used 1918 × 934 RGB24 at 30 fps with the cursor and player icon areas filtered.
3. Compile the retained `camera.cpp` with a Windows C++17 compiler and OpenMP. Its output is RGB24 video at 1920 × 864. Encode at 24 fps with 108 pixels of black padding above and below. Use `asva-mix.wav` for sound, or reconstruct the mix from the music, effects and recording in that order using `mix.txt`. The saved renderer already includes the visual corrections.

**Future direction.** Keep the reference video out of any new picture and sound mix. For an all-camera film, capture fresh footage of the actual bike and record its exhaust. Image-to-video generation with Google Veo 3.1 was discussed as a synthetic option only. No clips were generated with it.
