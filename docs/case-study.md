# ABISSO — case study

A scroll-driven descent from the ocean surface to Challenger Deep, built as a portfolio piece.
Live at [abisso-sigma.vercel.app](https://abisso-sigma.vercel.app).

This document covers the idea, the main technical decisions and the problems solved along the way. The repository's [README](../README.md) has the overview and the stack.

---

## 1. The idea

More than 80% of the ocean has never been explored. The site turns that fact into an experience: the website of a fictional research institute where the scrollbar *is* the depth. There are no sections that slide in; there is one continuous descent, and every scroll moves the camera further down.

Three things the piece had to show:

- **Direction:** pacing, silence, a few moments of surprise (the first jellyfish, the anglerfish lure, the floor coming out of the dark).
- **Technique:** shaders, GPU particles, light that changes with depth, interaction with the pointer, smooth performance.
- **Taste:** the restrained typography and interface of a scientific institute, not a video game.

The full art direction (palette by depth, type, storyboard) is in [art-direction.md](art-direction.md).

## 2. Art direction in short

- **Palette tied to depth:** turquoise at the surface, petrol blue in the twilight zone, near-black below 4,000 m. Two accents only: cold cyan for bioluminescence, and amber, used exactly twice (the anglerfish lure and the final call to action).
- **Type:** Instrument Serif for short poetic titles, IBM Plex Mono for instrument data, Geist for body copy.
- **Light:** sunlight from above near the surface; below 1,000 m no ambient light at all. Only what the torch hits or what glows can be seen.
- **Motion:** slow and heavy, no bounce. Copy fades and unblurs into place, never slides sideways.

## 3. One value drives everything: depth

`src/lib/descent.ts` maps scroll progress (0–1) to depth in metres through non-linear keyframes, so zones with more content get more scroll:

| Scroll | Depth |
|---|---|
| 0 | 0 m |
| 0.20 | 200 m |
| 0.38 | 1,000 m |
| 0.58 | 4,000 m |
| 0.80 | 6,000 m |
| 0.94 – 1 | 10,935 m (holds on the floor) |

From that single number the code derives the camera position, the water colour and fog density, the camera pitch (looking up at the surface, level in open water, tilted down towards the floor), the HUD values, the sound filter and which creatures are visible.

The per-frame state lives in a plain module (`descent-state.ts`), outside React. Lenis writes to it, the WebGL scene, the HUD and the sound read from it. Nothing re-renders on scroll.

### Keeping the scene in step with the copy

An early version felt wrong at the very first scroll: the text moved first and the background followed, and the opposite happened on the way back up. Two causes:

1. A short "hold" at the surface in the depth keyframes, so the page scrolled while the depth stayed at 0 m.
2. Heavy camera damping on top of Lenis, which already smooths the scroll.

The fix was to drop the hold, so depth starts changing on the first scroll, and to lower the camera's own smoothing to a light filter against frame jitter. The scene and the copy now move as one.

## 4. The scene, layer by layer

All in `src/components/scene/`:

- **Water surface** seen from below, with a moving window of light, fading out over the first 160 m.
- **Light rays** from the surface, fading with depth.
- **GPU particle layers:** plankton and marine snow in a box that wraps around the camera (descending pushes the particles upward, which is what sells the motion), and a swarm of lanternfish in the twilight zone.
- **Torch:** a spot light aimed through the pointer, plus a screen-space halo and beam that fake the light scattering in the water. On touch screens, or when the pointer is idle, it sweeps slowly by itself.
- **Jellyfish:** procedural bells with a swimming pulse in the vertex shader and line-segment tentacles; they flash when the torch passes over them. On portrait screens they move to the edges so they never sit behind the titles.
- **Anglerfish lure:** a single warm point of light with a slow, uneven flicker. The fish itself stays unseen.
- **Seafloor** and **sediment haze** (section 5), **hadal creatures** (section 6).
- **Post-processing:** bloom, fine grain and a vignette, to read like ROV footage.

## 5. The seafloor

The floor is one heightfield: a gently undulating abyssal plain with a trench cut through it. The trench walls step down in uneven terraces, and the camera glides sideways from above the plain into the trench before sinking to the bottom.

### From procedural colour to photo-scanned materials

The first version used procedural colour and looked like clay. The final one uses two CC0 photo-scanned materials from ambientCG: **Ground054** (pitted fine sediment) and **Rock058** (trench walls). They were prepared with ffmpeg: ambient occlusion baked into the colour map, partial desaturation, and the height, occlusion and roughness maps packed into the three channels of a single "data" texture.

The shader (`onBeforeCompile` on a standard material) does three things:

- **Triplanar mapping:** the textures are projected from three axes and blended by the surface normal, so the steep walls don't show stretched streaks.
- **Rock by slope:** steep ground gets rock, flat ground gets sediment, with a ragged edge driven by the sediment height map.
- **A coarse variation layer** at about six times the tile size, to break up visible repetition.

### The stripes

Relief from the height map is applied by perturbing the normal with screen-space derivatives. At mid distance this produced dark horizontal stripes across the trench floor. Switching layers off one at a time showed the cause: the derivative bump aliases once a texel is smaller than a pixel. The relief now fades out between 2.5 and 8 units from the camera. Up close the sediment still has its grain; further away there are no stripes.

### Sediment haze

A low haze of soft, ragged puffs hugs the plain and the trench floor, drifting with a slow current and lit by the torch. Each puff is a world-sized point sprite that thins out near the lens, so it never fills the frame.

## 6. Animals where they really live

The site is about real science, so the creatures follow it:

- **Hadal snailfish** (*Pseudoliparis*) at 7,400 m: pale, gelatinous, half see-through, built from a lathe profile with a travelling wave down the tail. It is not on the bottom on purpose: the deepest fish ever filmed was at 8,336 m (Natural History Museum, 2023), and no fish is known from the depth of Challenger Deep.
- **Amphipods** on the trench floor: the small pale crustaceans that really swarm the bottom of Challenger Deep. A crowd of instanced bodies circles a boulder and hops now and then.

Every fact quoted in the copy was checked against a source before publishing: see [sources.md](sources.md).

## 7. Archive plates and films

The copy is accompanied by "archive plates": two stills and three short films, numbered like a printed expedition report.

- **Water warp:** each plate goes through an SVG filter (`feTurbulence` + `feDisplacementMap`). The warp is driven by the scroll, strongest while the plate enters and leaves, and the filter is removed entirely when the plate is at rest or off screen, so it costs nothing there.
- **Films** play only while on screen. One-shot clips restart each time they come into view; the anglerfish clip loops.
- **Order follows logic.** The hatch-closing clip first sat next to a deep chapter, but a hatch closes before the dive. It moved to the mission chapter, captioned "still at the surface".

The stills and films were generated with image and video models against a shared written brief, reviewed frame by frame, redone where they drifted from it, then graded towards the site's palette and encoded (H.264, no audio, poster from the first frame). The brief, the rejected takes and why, and the processing are in [asset-pipeline.md](asset-pipeline.md).

## 8. Sound

Off by default: browsers only allow audio after a gesture, and a site that starts making noise uninvited is a site people close.

- **Drone:** looped with a runtime equal-power crossfade, so the seam is never heard and the file needs no re-editing. A low-pass filter darkens it as depth increases.
- **Bubbles and hull creaks:** their level follows scroll speed, so the water rushes past while you move and goes quiet at rest.
- **Sonar ping:** once each time the descent crosses into a new zone, slightly panned.
- Audio is scheduled a few seconds ahead and suspends while the tab is hidden.

## 9. Performance

The scene was measured with renderer statistics at fixed depths, in a headless browser. Absolute timings there are not meaningful (no GPU), but the amount of work per frame is.

| Depth | Triangles before | Triangles after |
|---|---|---|
| 0 m | 118,000 | 47 |
| 1,500 m | 269,000 | 7,000 |
| Seafloor | 352,000 | 309,000 |

What changed:

- **Only draw what can be seen.** The floor and everything on it are switched off above 3,400 m. They are still drawn for the first few frames, under the loading curtain, so their shaders compile and their textures upload before they are needed rather than mid-scroll.
- **No recompile when the torch turns on.** Adding or removing a light makes three.js recompile every lit material. The torch lights now stay in the scene at zero intensity instead of being hidden, which removes a hitch at about 650 m.
- **Lighter boulders:** 320 triangles each instead of 1,280, with no visible difference at that size.
- **Cheaper floor shader:** projections with negligible weight are skipped (on flat ground only one of the three is read), the rock textures are read only where there is rock, and the coarse layer uses a single top-down projection. Sampling with explicit gradients keeps mipmapping correct inside those branches.
- **Adaptive resolution:** drei's `PerformanceMonitor` lowers the render resolution while the frame rate stays under the device's refresh rate and raises it when there is headroom, never above the screen's own pixel ratio.
- **Lighter bloom on phones:** five blur levels instead of eight.

## 10. Bugs worth remembering

- **Reversed `smoothstep` edges.** `THREE.MathUtils.smoothstep(x, min, max)` returns 0 for any `x` below `min`, so calling it with the edges swapped to get a falling curve silently returns 0. Two jellyfish behaviours depended on it: the distance fade (they were visible only when far away, half hidden by fog) and the portrait layout. Both now use `1 - smoothstep(x, lo, hi)`.
- **Changing an instance count reshuffles the scene.** All ground objects draw from one seeded random sequence. Reducing the number of nodules moved every boulder placed after them, and the amphipods lost the boulder they crowd around. The count stayed, the saving came from the boulders' geometry instead.
- **Resolution above the screen's.** The first version of the adaptive resolution could render at 1.75× on a 1× screen: pixels drawn and then thrown away. The range is now capped by `devicePixelRatio`.

## 11. How it was checked

- Screenshots at fixed depths, desktop and mobile, after every visual change, compared side by side with the previous version and with the live site.
- Renderer statistics (draw calls, triangles, points, resolution) per depth for the performance work.
- Unit tests (Vitest) for the parts that can be wrong without looking wrong: the scroll-to-depth mapping and its inverse, the zones, the HUD physics, the terrain clearance at the bottom of the trench, and the copy itself (chapter order, plate files that exist, plate numbering, the pressure stated in the text against the model).
- Lint, strict type checking, tests and a production build on every push (GitHub Actions); deployed on Vercel from `main`.

## 12. What could come next

- Rock texture on the boulders.
- More light on the trench walls between 6,000 and 9,500 m.
- A closing moment on the floor (the torch lowering onto the sediment).
- A full accessibility pass: reduced motion everywhere, keyboard navigation, a static fallback without WebGL.
