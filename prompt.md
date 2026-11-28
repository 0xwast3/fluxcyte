# fluxcyte prompt

The brief that builds fluxcyte from a blank sheet. Paste everything under the line into Claude Code (or any coding agent that can run a browser) in an empty folder, together with your cell picture. Change the parts in [brackets] for your own version.

If you have the anatomy 3D skill installed, tell the agent to use it for every metal part.

---

Build **fluxcyte**: one HTML file, 1028 × 1440, that opens offline and shows a quantum levitation track carrying a glass globe with one living cell inside, running live in three.js on a 25 second loop. Nothing may be a video or a downloaded model. Every part is written as code; the only picture is the cell art I attach.

## 1. The sheet

- White paper `#FFFFFF` and Primer greys only: muted background `#F6F8FA`, disabled background `#EFF2F5`, borders `#D0D7DE`, text `#1F2328`, muted text `#656D76`, subtle text `#8C959F`.
- Fonts: Inter (variable) and JetBrains Mono, embedded as base64. No request may leave the file.
- Laid out at 1028 × 1440 and scaled to fit the window.

| y | Block |
|---|---|
| 53 | Top left: [two marks], 38 px each, 13 px apart. Top right at 56: two mono lines in caps, `[Google AI Studio · Gemini]` and `[Quantum locking · 77 K]`. |
| 86 | The repo line, centred: a 54 px mark (light grey circle, a 5 × 5 identicon in teal `#0EA5C6`), **fluxcyte** in Inter 600 at 50 px, a **Public** pill. Mark and pill sit on the middle of the word, measured on the glyphs. |
| 158 | **Can a cell ride a track it never touches?** in Inter 600 at 23 px, then three lines at 14.6 / 22.4 px in muted grey. |
| 278 | Five badges, centred, 7 px apart. |
| 312 | The 3D panel, full width, 700 px tall, no frame. Its edges fade into the paper when the camera is close. |
| 1022 | Three text plates. |
| 1112 | Four drawings. |
| 1390 | The footer. |

## 2. Badges

Flat and square, 24 px tall, no icons, no radius, white Inter 11.6 px. Name half `#4A4B4C`, value half in colour.

| Name | Value | Colour |
|---|---|---|
| three.js | r170 | `#FAB903` |
| WebGL 2 | GLSL 3.0 | `#10C521` |
| particles | LN2 vapour | `#00C1FE` |
| post | SSAO + bloom | `#8E0FFD` |
| skill | anatomy 3D | `#018BF1` |

## 3. The track

The oval lies left to right, so the whole model is wide and fills the panel. On the first frame the whole track is in view and fills almost all of the panel, the globe large at the front in the middle; the paper still shows round it.

- A long plinth, 7.8 × 4.6, on rubber feet, a black epoxy work top set into white enamel. Front panel: a small screen (`77.4 K` and how far round the lap the cup is), two knurled knobs, a toggle, ten LEDs that chase in rainbow colours, a label plate.
- A graphite bed in the shape of a stadium (two straights of 2.6, bends of radius 1.3) on six chrome posts, chrome lips on both edges, a brushed island inside the oval.
- Three lanes of nickel magnets, spaced evenly along each lane so the blocks never overlap in the bends, steel strips between the lanes.
- A small dewar of liquid nitrogen at the back corner, banded, with a lid, a brass vent and a rubber hose down to a fitting on the bed.
- The cup: white foam round a black superconducting disc, nitrogen inside it, a frosty rim, a red LED. On top a chrome collar the globe rests on, three stays up to a cradle ring round the globe, a chrome cap on the globe's neck.

- Behind the track, a console 7.9 wide and 3.3 tall, built like a machine tool: three doors with seams, hinges, handles and louvres. Left: a touch screen with live charts (the oval with the cup on it, the disc temperature, the field, the cell's counters, the log), an e stop on a yellow plate, a key switch, two selectors with scales, four lit buttons. Centre: a rack of six magnet drivers with running LEDs, a nameplate, a perforated intake. Right: three gauges with moving needles under glass, LED readouts, a row of lamps, guarded toggles, a bar graph per lane, hazard tape.
- On top: a stack light, a filter unit with a fan turning behind its guard, and the scan arm: a carriage on a rail driven by a turning lead screw, its cables in a drag chain laid out every frame, a telescopic ram that reaches out over the globe wherever it is, and a scan head with galvo mirrors that twitch, an objective, a ring light and a laser that draws a small figure on the glass.
- Round the track: a peristaltic pump with a turning rotor and two bottles of medium, a flow meter with a riding float, a cryo manifold off the dewar with hand valves, a gauge and frosted pipe, a gap sensor on a clamp stand whose laser finds the cup, a camera on a tripod with its record light, cables from the console to everything.

Look: sprayed enamel with orange peel, painted cast iron, anodised and brushed metal, chrome, nickel, graphite, epoxy, foam, frost, rubber, printed labels, PBR materials, a studio environment, one 4096 shadow map, ambient occlusion.

## 4. The ride

- The cup hovers 12 mm over the magnets and rides one full lap per loop at one steady speed, nothing slowing it. It turns with the track, leans a little into the bends and turns slowly on its own axis.
- The magnets near the cup take the colours of the cell's membrane, a faint wave runs ahead of it, and a ring of colour sits on the magnets under the cup. Colour that falls past the edge of the bed is cut off, never drawn in the air.
- Nitrogen vapour spills over the rim of the cup, sinks onto the magnets, spreads and fades. Each puff is born where the cup was, so the cup leaves a trail round the track. A few wisps rise from the dewar's vent. Every puff lives 2.5 s, so the cloud repeats on the loop.

## 5. The globe and the cell

- The globe: a thin glass flask with a short neck, a fresnel skin with a faint iridescent rim; its highlights are held down so they never flare.
- The cell: copy my picture **one to one**. Bake four maps from it with a script (colour, cut out mask from the white background, depth, normals). The depth is designed: a dome, the membrane raised at the rim, the nucleus as a sphere, the mitochondria, the Golgi and the vesicles standing out, fine relief from the picture's own local contrast.
- Lay the picture on a densely subdivided plane displaced by the depth, with the normals for gloss and the picture as emitted light, so it reads exactly as drawn and still catches the light when it turns. Behind it, the back half of a sphere wearing the membrane band of the picture.
- The cell turns in the globe to face the camera wherever it is, with a slow sway, so the picture always reads.
- Add, in 3D: glass over every vesicle of the picture, bubbles on the surface, fine specks drifting in the medium.
- Lay a molecular layer over the picture, read out of the picture by a script so every piece sits where the picture draws it: golden beads with strings between them, raspberry clusters as caps of atoms, chromatin as a linked network with a nucleolus, mRNA out of the nuclear pores, ribosomes on the ER and a flow inside it, molecules everywhere, cargo in the vesicles, ATP off the mitochondria, buds off the Golgi, microtubules with motors walking cargo, channels in the membrane. All of it moves, on the GPU, and follows the same warp as the organelles.
- Keep it alive: colour flows round the membrane and in a slow hue wave across the inside, a glint crosses the cell every 5 s, bright specks twinkle, the nucleus breathes, a slow swell runs round the rim.
- Make the parts move against each other: read every map through a warp so the mitochondria slide and turn, the Golgi swells, the vesicles circle (their glass follows), the nucleus swirls, a wave runs along the ER and the cytoplasm shivers. Every motion is zero at t = 0, so the first frame is the picture exactly.
- Use a neutral tone curve (Khronos PBR Neutral) so the colours stay as saturated as the picture.

## 6. The loop, 25 seconds, no explosions

| Time | What happens |
|---|---|
| 0 to 0.4 s | The whole track, the globe at the front, the cup already moving right. |
| 0.4 to 2.5 s | A band of light runs down the whole model, and the colours of the cell pour round its membrane. |
| 2.5 to 17.5 s | Six stations of 2.5 s: nucleus, ribosomes, rough ER, Golgi body, mitochondrion, membrane. The camera rides along beside the globe, from outside the oval. Each station starts with the whole cell, punches right in until the organelle and its molecules fill the frame (lens and distance together), settles, orbits and rolls a few degrees while it creeps closer, then pulls back out on the bar. |
| 17.5 to 22.5 s | The camera pulls back to a three quarter view while the cup leans through the far bend, dives onto the cup, the frost and the vapour, and pulls back out. A second band of light at the start. |
| 22.5 to 25 s | Home along the front straight to the first frame. |

- One clock, `t` from 0 to 25. Every period divides 25, so frame 24.999 meets frame 0.
- The camera follows a monotone spline through its poses, with no overshoot. Each pose is either a fixed point in the room or an offset that rides with the globe, carries its own field of view, and the spline runs through the seam.
- A thin scan line in the colours of the membrane crosses the panel every 5 s.
- Expose `window.__seek(t)` that renders exactly the frame at `t`, and read `?t=` and `?lock` from the address.

## 7. Callouts

Eight numbered dots: Nucleus, Ribosomes, Rough ER, Golgi body, Mitochondrion, Membrane, Superconductor, Magnet track. Black with a white ring; the one the camera is on turns red and shows a mono label chip. The last two ride with the cup. They leave just before the seam and come back one by one with the band of light.

## 8. Three text plates

Three columns, no boxes: a mono number with a dot, a title, a live value on the right, two lines of text, a ruled progress bar.

| | Title | Value | Text |
|---|---|---|---|
| 01 | Read | 0 to 1,140 nt | A pore lets one mRNA out, ribosomes read it into a chain. |
| 02 | Burn | 0 to 36 ATP | The Golgi tags the cargo, mitochondria turn sugar into ATP. |
| 03 | Float | the gap, `12.00 mm` | Pinned flux holds the gap, the cup laps with no drag at 77 K. |

Read is lit on the first three stations, Burn on the next two, Float on the membrane, the first frames and the run; the Float bar shows how far round the lap the cup is. Everything counts back before the seam.

## 9. Four drawings

Textbook plates in SVG, 200 × 150 each, numbered leaders, captions under them, square corners, no header bars. White cards with a `#D0D7DE` border and a light blue dot grid (`#A9D9EC`) behind the drawing, the caption under a rule; ink `#1F2328`, the teal of the mark for what is lit.

1. **Flux pinned in the disc.** A hatched superconductor over a row of N and S magnets, the field running in low arches between the poles and through the disc only in pinned vortices that spin; the disc bobs on them, a 12 mm gap marked.
2. **The track from above.** The three lanes and the strips, the dewar and its hose, the cup and the outline of the globe where they are on the lap right now, in step with the 3D panel, vapour puffs trailing behind, marks running round ahead.
3. **A nuclear pore.** The double membrane joined round the pore, the pore rings, filaments above, the basket below, an mRNA threading out every 5 s and a ribosome meeting it.
4. **ATP synthase at work.** The membrane with its lipids, the c ring turning, the stator arm, the stalk turning the head, the lobes working in turn, protons coming through, three ATP leaving every turn.

## 10. Footer

Three mono items in caps: `Maglev · Live 3D`, `Cool, lock, ride, return`, and a status line that follows the loop (`NUCLEUS · a pore lets one mRNA out`, `FAR BEND · flux stays pinned, the cup leans in`, and so on).

## 11. It must not lag

- 60 fps on a MacBook M4, with a frame meter on the F key.
- Cap the pixel ratio at 2; step down a ladder of quality tiers when frames keep running over 21 ms.
- Ambient occlusion at half resolution. Instance everything that repeats. No allocations inside the frame.

## 12. Check before you hand it over

1. Render headless at t = 0, 3.7, 6.2, 11.2, 16.2, 20 and 23.5 and look at every frame: the first frame fills the panel, nothing clipped, labels apart, the cell exactly like the picture from the front, no dark shapes floating off the edge of the bed.
2. Compare t = 0.001 with t = 24.999.
3. No errors in the console.
4. Click or Space pauses, F shows the meter.

Deliver one file, `fluxcyte.html`, with fonts, pictures and three.js inlined.
