# ABISSO

Portfolio demo: the website of a fictional deep-sea research institute. Scrolling is the descent, from the surface down to Challenger Deep (10,935 m), rendered in real time with WebGL.

Concept, art direction and development: Davide Zaninello.

## Stack

- Next.js 16 (App Router) + TypeScript
- React Three Fiber, drei, @react-three/postprocessing, custom GLSL shaders
- GSAP ScrollTrigger + Lenis for scroll
- Tailwind CSS 4

## Run

```bash
npm install
npm run dev
```

## How it works

- `src/lib/descent.ts` maps scroll progress to depth in metres (non-linear keyframes), plus zones, palette and the HUD physics (pressure, temperature, sunlight).
- `src/lib/descent-state.ts` holds per-frame state shared by Lenis, the WebGL scene and the HUD, outside React.
- `src/components/scene/` is the WebGL layer: water surface seen from below, sun shafts, GPU particle layers (plankton, marine snow, lanternfish), post-processing.
- `src/components/Chapters.tsx` places the copy at the scroll position of its depth and reveals it with ScrollTrigger.

## Docs

- [Art direction and storyboard](docs/direzione-artistica.md) (Italian)
- [Sources for the facts quoted on the site](docs/fonti.md)
