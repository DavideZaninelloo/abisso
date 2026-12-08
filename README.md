# ABISSO

**A scroll-driven descent from the ocean surface to the bottom of the Mariana Trench, rendered in real time in the browser.**

**Live:** [abisso-sigma.vercel.app](https://abisso-sigma.vercel.app)

![The bottom of Challenger Deep at 10,935 m, lit by the submersible's torch](docs/images/05-challenger-deep.jpg)

ABISSO is the website of a fictional deep-sea research institute, built as a portfolio piece. The page has no sections in the usual sense: the scrollbar *is* the depth. Every scroll moves the camera down through the water column, past the twilight and midnight zones, across the abyssal plain and into the trench, until it stops on the seafloor at 10,935 m.

Concept, art direction, design and development: **Davide Zaninello**.

---

## Highlights

- **One continuous 3D scene** (React Three Fiber + custom GLSL) driven by a single value, the depth in metres.
- **Scene and copy move together.** The camera follows the same smoothed scroll as the text, so the scene never trails behind the page.
- **Changing light with depth.** The surface is seen from below with sun shafts; the light fades out, the submersible's torch switches on, and below 1,000 m the only light comes from the torch and from bioluminescent animals.
- **Photo-scanned seafloor.** CC0 materials from ambientCG, mapped triplanar so the trench walls don't stretch, with rock or sediment chosen by slope.
- **Animals placed where they really live.** Bioluminescent jellyfish in the midnight zone, an anglerfish lure, a hadal snailfish at 7,400 m (no fish has been filmed below ~8,300 m), and amphipods on the trench floor.
- **Archive plates.** Stills and short films (AI-generated, then graded and encoded) that warp as if seen through moving water while they scroll past.
- **Optional sound.** A drone that darkens with depth, bubbles that follow scroll speed, and a sonar ping at each new zone. Off by default.
- **A live instrument panel (HUD)** with depth, pressure, temperature, residual sunlight and current zone.
- **Adaptive performance.** Resolution follows the measured frame rate, and scene parts are only drawn near the depth where they appear.
- **Facts checked against sources.** Every number quoted on the site is in [docs/fonti.md](docs/fonti.md).

## The descent

| | |
|---|---|
| ![Surface](docs/images/01-surface.jpg) | ![Midnight zone](docs/images/02-midnight.jpg) |
| **0 m — Surface.** The water surface seen from below, sun shafts, plankton. | **1,000 m — Midnight zone.** No sunlight left: jellyfish light up when the torch passes over them. |
| ![Abyssal plain](docs/images/03-abyssal-plain.jpg) | ![Trench](docs/images/04-trench.jpg) |
| **4,000 m — Abyssal plain.** Marine snow, manganese nodules, the camera tilts down to the bottom. | **6,000 m+ — The trench.** The camera glides sideways and sinks between the walls; a snailfish crosses the beam. |

<p align="center">
  <img src="docs/images/06-mobile-surface.jpg" width="260" alt="Surface on mobile">
  &nbsp;&nbsp;
  <img src="docs/images/07-mobile-bottom.jpg" width="260" alt="Seafloor on mobile">
</p>

## Stack

- **Next.js 16** (App Router, statically prerendered) · **React 19** · **TypeScript** (strict)
- **three.js** via **React Three Fiber 9**, **drei**, **@react-three/postprocessing** (bloom, grain, vignette)
- **GSAP ScrollTrigger** + **Lenis** for scroll
- **Tailwind CSS 4**
- **Web Audio API** for the sound engine
- Deployed on **Vercel**

## How it works

```mermaid
flowchart LR
  Scroll[Lenis scroll] --> Progress[Scroll progress 0–1]
  Progress --> Depth["Depth in metres<br/>(non-linear keyframes)"]
  Depth --> State[Shared descent state<br/>outside React]
  State --> Scene[WebGL scene<br/>camera, light, fog, creatures]
  State --> HUD[HUD<br/>depth, pressure, light]
  State --> Copy[Chapters and plates<br/>ScrollTrigger reveals]
  State --> Sound[Web Audio<br/>drone filter, pings]
```

- `src/lib/descent.ts` maps scroll progress to depth with non-linear keyframes, so zones with more content get more scroll. It also holds the zones, the colour palette and the HUD physics.
- `src/lib/descent-state.ts` is per-frame state shared by Lenis, the scene, the HUD and the sound, kept outside React so nothing re-renders on scroll.
- `src/components/scene/` is the WebGL layer: water surface, light rays, GPU particle layers, torch, jellyfish, lure, seafloor, sediment haze and hadal creatures.
- `src/components/Chapters.tsx` places each block of copy at the scroll position of its depth and drives the water warp on the plates.
- `src/lib/sound.ts` is the sound engine: crossfaded loops scheduled ahead of time, a low-pass filter tied to depth, pings on zone changes.

A longer write-up of the process, the techniques and the problems solved along the way is in **[docs/case-study.md](docs/case-study.md)**.

## Run locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Credits

- **Seafloor textures:** [ambientCG](https://ambientcg.com) Ground054 and Rock058, CC0.
- **Plates, films and sound:** AI-generated for this project, then selected, graded and encoded by hand. Details in [docs/asset-pipeline.md](docs/asset-pipeline.md).
- **Fonts:** Instrument Serif, Geist, IBM Plex Mono (Google Fonts).
- **Facts:** NOAA, MBARI (Martini & Haddock 2017), Natural History Museum and others; see [docs/fonti.md](docs/fonti.md).

ABISSO is a demonstration project: the institute, its expeditions and its donation button are fictional.

## Docs

- [Case study](docs/case-study.md)
- [Art direction and storyboard](docs/direzione-artistica.md) (Italian)
- [Sources for the facts quoted on the site](docs/fonti.md) (Italian)
- [Generated assets: prompts, results and integration](docs/asset-pipeline.md)
