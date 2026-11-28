<p align="center">
  <img src="docs/media/mark.svg" width="84" alt="">
</p>

<h1 align="center">fluxcyte</h1>

<p align="center"><b>Can a cell ride a track it never touches?</b></p>

<p align="center">
A glass globe with one living cell inside, riding a superconducting cup round an oval of magnets,<br>
in a cryo station with a scan arm that follows it and zooms right down to the molecules.<br>
Built in code and running live in three.js, on a 25 second loop.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/three.js-r170-FAB903?style=flat-square&labelColor=4A4B4C" alt="three.js r170">
  <img src="https://img.shields.io/badge/WebGL_2-GLSL_3.0-10C521?style=flat-square&labelColor=4A4B4C" alt="WebGL 2, GLSL 3.0">
  <img src="https://img.shields.io/badge/particles-LN2_vapour-00C1FE?style=flat-square&labelColor=4A4B4C" alt="particles, LN2 vapour">
  <img src="https://img.shields.io/badge/post-SSAO_%2B_bloom-8E0FFD?style=flat-square&labelColor=4A4B4C" alt="post, SSAO and bloom">
  <img src="https://img.shields.io/badge/skill-anatomy_3D-018BF1?style=flat-square&labelColor=4A4B4C" alt="skill, anatomy 3D">
</p>

<p align="center">
  <a href="https://0xwast3.github.io/fluxcyte/"><b>Open it live</b></a>
  &nbsp;·&nbsp;
  <a href="dist/fluxcyte.html">Download the HTML</a>
  &nbsp;·&nbsp;
  <a href="sound/fluxcyte.mp3">Soundtrack</a>
  &nbsp;·&nbsp;
  <a href="prompt.md">Prompt</a>
</p>

<p align="center">
  <img src="docs/media/loop.gif" width="560" alt="The first 10 seconds: the whole track, colour pouring through the cell, then the camera rides along beside the globe">
</p>

## What it is

One HTML file that opens offline. On a white sheet stands a cryo maglev station, built part by part like a machine tool. A long plinth with a black epoxy top carries a quantum levitation track: an oval of nickel magnets in three lanes with steel strips between them, a graphite bed on chrome posts.

Behind it stands the console: a touch screen with live charts (the lap, the disc temperature, the field, the cell's counters, the log), an e stop, a key switch, selectors and lit buttons, a rack of six magnet drivers with running LEDs, three gauges with moving needles and LED readouts under them, a row of lamps, guarded toggles, a bar graph per lane, a stack light and a filter unit with a turning fan. On its top runs the scan arm: a carriage on a rail, driven by a turning lead screw, its cables in a drag chain, with a telescopic ram that reaches out over the globe and a scan head with galvo mirrors, an objective, a ring light and a laser that draws a small figure on the glass.

Round the track: a media station with a peristaltic pump turning, two bottles of medium and a flow meter with a riding float; a cryo manifold off the dewar with two hand valves, a gauge, a relief valve and frosted pipe; a gap sensor on a clamp stand whose red laser finds the cup as it passes; a camera on a tripod with its record light; cables from the console to all of it.

Over the magnets hovers a white foam cup with a black superconducting disc in its floor. The nitrogen keeps the disc at 77 K, under the point where it turns superconducting, so the field of the magnets cannot move through it except in thin pinned vortices. The cup locks 12 mm over the rail and rides the oval with nothing touching it. A cradle on the cup carries a glass globe of medium, and in the globe lives one cell.

The cup never slows. One lap takes the whole loop, 1.34 m in 25 s, and the camera rides along beside the globe for six stations while the cell works: a pore lets an mRNA out of the nucleus, ribosomes read it, the rough ER folds the chain, the Golgi tags it, the mitochondria burn sugar into ATP, and a vesicle opens at the membrane. Then the camera pulls back while the cup leans through the far bend and comes home.

Nitrogen vapour spills over the rim of the cup and trails behind it round the track. The magnets near the cup take the colours of the cell, and a ring of light sits under it where the field is pinned.

Under the 3D panel, three plates count it live (bases read, ATP made, the gap under the cup) and four drawings on white cards with a light blue dot grid move on the same clock.

## The cell

The cell is a picture made 3D. The reference art is laid on a relief that has the cell's real shape: a dome, the raised membrane at the rim, the nucleus as a sphere, the mitochondria, the Golgi and the vesicles standing out, and fine relief from the picture's own contrast. Seen from the front it is the picture one to one; turned, it catches the light like an object and has a back. In the globe it turns to face whoever looks, so the picture always reads.

Over the picture lies a molecular layer of real 3D parts, each one read out of the picture by `tools/cellpoints.py` so it sits exactly where the picture draws it: golden beads on their strings, raspberry clusters of atoms, chromatin as a linked network with a nucleolus at its heart, mRNA leaving through twenty nuclear pores, ribosomes on the ER and a flow inside it, molecules everywhere, cargo inside the vesicles, ATP thrown off the mitochondria, buds leaving the Golgi, microtubules with motors walking cargo along them, channels in the membrane. Close to nine thousand atoms in two draws, all of them moving. From far away it reads as the picture; a close zoom finds molecules instead of pixels.

The parts of the cell move against each other: the mitochondria slide and turn, the Golgi swells, the vesicles circle, the nucleus swirls, a wave runs along the ER and the cytoplasm shivers. The picture is read through a warp that follows them, so it stays the picture, and on the first frame every part is exactly where it is drawn.

On top of that: colour that flows round the membrane and across the inside, a glint that crosses the cell every 5 s, specks that twinkle, a nucleus that breathes, glass over every vesicle that moves with it, bubbles on the surface and the medium drifting round it. `tools/cellmaps.py` builds every map from one image and one small file of where the parts sit (`terminal/assets/cell/features.json`), so another cell picture gives another cell.

## The loop

| Time | What happens |
|---|---|
| 0 to 0.4 s | The whole track in view, the globe at the front, the cup already moving. |
| 0.4 to 2.5 s | A band of light runs down the model and the colours of the cell pour round its membrane. |
| 2.5 to 17.5 s | Six stations of 2.5 s, riding along beside the globe: nucleus, ribosomes, rough ER, Golgi body, mitochondrion, membrane. Each one starts with the whole cell, punches right in until the organelle and its molecules fill the frame, settles, orbits and rolls while it creeps closer, then pulls back out on the bar. |
| 17.5 to 22.5 s | The camera pulls back while the cup leans through the far bend, dives onto the cup and the vapour, and pulls back out. A second band of light runs the length of the track. |
| 22.5 to 25 s | Home along the front straight. The last frame meets the first, so the loop has no seam. |

![The six stations](docs/media/stations.png)

<p align="center">
  <img src="docs/media/run.gif" width="560" alt="The far bend: the cup leans in, the vapour trails behind it, the camera pulls back over the track">
</p>

## The drawings

The same white cards with a light blue dot grid as on the page, from the same code (`tools/plates.mjs`).

| | |
|---|---|
| ![Flux pinned in the disc](docs/media/fig-1.gif) | ![The track from above](docs/media/fig-2.gif) |
| **Flux pinned in the disc.** The field gets through the superconductor only in vortices held at pinning sites, so the disc stays at its height and bobs on them. | **The track from above.** The cup sits where it is on the lap right now, in step with the 3D panel, with its vapour trailing behind. |
| ![A nuclear pore](docs/media/fig-3.gif) | ![ATP synthase at work](docs/media/fig-4.gif) |
| **A nuclear pore.** Every 5 s an mRNA threads out through the pore and a ribosome meets it on the other side. | **ATP synthase.** Protons turn the ring in the membrane, the stalk turns the head, and the head makes three ATP every turn. |

Vector versions: `docs/media/fig-1.svg` to `fig-4.svg`.

## Run it

```
npm install
npm run build
```

That writes `dist/fluxcyte.html` and `docs/index.html`, the same file twice: the second is what GitHub Pages serves. Open it in any browser. Click or Space pauses, F shows the frame meter.

| | |
|---|---|
| `?t=12&lock` | Hold the frame at 12 s and keep the quality fixed. For stills. |
| `?fps` | Frame meter on from the start. |
| `?tier=2` | Start lower on the quality ladder (0 to 5). |
| `?dpr=1` | Cap the pixel ratio. |
| `?ao=0`, `?msaa=2` | Ambient occlusion off, fewer MSAA samples. |

`npm run dev` builds an unminified copy to `out/fluxcyte.html`.

## Pictures and film

```
npm run setup                                      # once: Playwright and its Chromium
node tools/capture.mjs still 0.2 12                # stills of the whole page
node tools/capture.mjs sheet                       # the six stations
node tools/capture.mjs loop                        # the first 10 s as gif and mp4
node tools/capture.mjs loop --from 17.5 --seconds 5 --name run
npm run plates                                     # the four drawings as png, svg and gif
```

Every frame is taken with `window.__seek(t)`, so the output is exact on any machine. The gif and the mp4 need `ffmpeg`.

## Sound

`sound/fluxcyte.mp3` is 50 seconds, two passes of the loop, and repeats without a seam. 96 BPM, so one bar is 2.5 s and every bar is one station. D minor.

Nitrogen boils under the whole loop, ice tines fall with the colour, the drums land at 2.5 s, a cold ping marks every station and magnet ticks run on the off sixteenths like blocks passing under the cup. On the far bend the bass bends with the lean and the cup goes past in a whoosh that drops in pitch. Under it all an 808 sits between 37 and 65 Hz with drive on top, so a phone still hears it.

Every sound is made in `sound/synth.py` from sines, saws and noise: `pip install numpy scipy`, then `npm run sound`.

## How it stays smooth

- Built for 60 fps on a MacBook M4. The page watches its own frame times and steps down a six tier ladder (resolution, MSAA, AO) if frames keep running over 21 ms.
- The cell is one displaced plane and a few instanced layers, not thousands of meshes.
- The magnets are one instanced mesh whose colours are set per block each frame. The vapour is one set of points, worked out on the CPU from where the cup was when each puff left it.
- The molecular layer is two instanced draws whose motion runs on the GPU; the first frame is about 2.2 M triangles. The station is merged per material, and lamps, LEDs and bar graphs are instanced.
- Shadows come from one 4096 map; the cell maps are 2048 so a close zoom stays crisp.
- Ambient occlusion runs at half resolution.
- One clock drives everything, and every period divides 25 s, which is why the loop closes exactly.

## Inside

| | |
|---|---|
| `terminal/page.html` | The sheet: header, badges, plates, drawings, footer and all the CSS. |
| `terminal/src/main.js` | Renderer, the ride, the globe, the camera that follows it, callouts, plates and the clock. |
| `terminal/src/cell.js` | The cell: the relief, the back, the vesicles, bubbles and specks, the colour flow. |
| `terminal/src/micro.js` | The molecular layer on top of the picture, and its motion. |
| `terminal/src/warp.js` | How the organelles move against each other, shared by the picture and the molecules. |
| `terminal/src/rig.js` | The station: console, scan arm, drag chain, media, cryo manifold, stands, cables. |
| `terminal/src/ui.js` | The touch screen, gauge faces, LED readouts, plates and hazard tape, drawn on canvases. |
| `terminal/src/model.js` | The track: plinth and front panel, bed and posts, magnets and strips, dewar and hose, the cup and its cradle. The path of the lap. |
| `terminal/src/fog.js` | The nitrogen vapour off the cup and the dewar. |
| `terminal/src/geo.js`, `mats.js`, `env.js` | Geometry helpers, materials and glass, the studio light. |
| `terminal/src/post.js` | The passes: MSAA, SSAO, bloom, a neutral tone curve that keeps the colour, the scan line. |
| `terminal/src/timeline.js` | The 25 s loop: the band of light, the stations, the lap, the camera spline. |
| `terminal/src/figures.js` | The four drawings and their motion. |
| `terminal/src/text.js` | Every word the 3D panel and the footer show. |
| `terminal/assets/cell/` | The cell maps: colour, mask, depth, normals, and where the parts sit. |
| `tools/` | Build, capture, drawings, cell maps, and `cellpoints.py`, which reads the parts out of the picture. |
| `sound/` | The soundtrack and the script that makes it. |
| `prompt.md` | The brief that builds all of this from a blank sheet. |

## Credits

Built with [three.js](https://threejs.org) (MIT). Fonts: Inter and JetBrains Mono (SIL Open Font License), embedded in the file. The Gemini and GitHub marks in the corner belong to their owners.

MIT licence.
