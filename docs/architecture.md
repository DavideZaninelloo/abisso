# Architecture

How the code is organised, how data flows through a frame, and the rules that keep the scene fast and predictable as it grows.

## Principles

1. **One value drives everything.** Scroll progress becomes a depth in metres (`src/lib/descent.ts`). Camera, fog colour, light, creatures, HUD, copy and sound all read that depth; none of them read the scroll position directly.
2. **Per-frame state lives outside React.** `src/lib/descent-state.ts` is a plain mutable object written by the scroll engine and read inside animation loops. Nothing re-renders on scroll: React builds the page once, and the frame loop does the rest.
3. **Every scene layer owns its depth window.** A layer knows the depths where it can be seen and switches itself off outside them, so the cost of the scene at any depth is only what is on screen.
4. **Deterministic by construction.** Terrain, particle fields and object placement come from seeded generators (`src/lib/random.ts`), so every visit, screenshot and test sees the same scene.
5. **Content is data.** The copy, its depths and its plates are typed records in `src/lib/chapters.ts`, checked by unit tests, not markup scattered through components.

## Data flow in one frame

```mermaid
sequenceDiagram
  participant L as Lenis (GSAP ticker)
  participant S as descent-state
  participant R as R3F frame loop
  participant H as HUD (DOM)
  participant A as Sound engine
  L->>S: progress, velocity
  S->>S: depth = progressToDepth(progress)
  R->>S: ease smoothProgress, smoothDepth
  R->>R: camera, fog, torch aim, layer visibility
  H->>S: read smoothDepth, write text nodes
  A->>S: read depth, velocity (filter, levels, pings)
```

- Lenis runs on the GSAP ticker, so smooth scrolling and ScrollTrigger share one clock.
- `Scene.tsx` eases the progress and derives `smoothDepth`, the single depth the scene, the HUD and the copy agree on. Easing the progress (not the depth) keeps the camera in step with the text, which moves with the same smoothed scroll.
- The HUD writes straight into DOM text nodes every frame instead of going through React state.

## Directory layout

```
src/
  app/                  Next.js App Router: layout, metadata, social images, icon
  components/
    Chapters.tsx        Copy blocks placed at the scroll position of their depth; plate warp
    Plate.tsx           Archive still or film inside an SVG displacement filter
    Hud.tsx             Depth, pressure, temperature, sunlight, zone
    Intro.tsx           Loading curtain, lifted on the first rendered WebGL frame
    SmoothScroll.tsx    Lenis + GSAP ticker + ScrollTrigger wiring
    SceneLayer.tsx      Client-only mount of the WebGL layer
    scene/
      Experience.tsx    Canvas, adaptive resolution (PerformanceMonitor)
      Scene.tsx         Camera, fog, post-processing; composes the layers below
      WaterSurface.tsx  Surface seen from below
      LightRays.tsx     Sun shafts, fading out by ~250 m
      Particles.tsx     GPU particle layers: plankton, lanternfish, marine snow
      Torch.tsx         Submersible torch and floodlights
      Jellyfish.tsx     Procedural bioluminescent jellyfish
      Lure.tsx          Anglerfish lure
      seafloor/
        terrain.ts      Pure terrain model: plain, trench, constants (unit-tested)
        triplanar.ts    Shader patch for the photo-scanned materials
        Seafloor.tsx    Ground mesh and depth gating
        GroundObjects.tsx  Nodules, boulders, sea cucumbers (instanced)
        SedimentCloud.tsx  Silt haze lit by the torch
        Hadal.tsx       Snailfish and amphipods
  lib/
    descent.ts          Scroll → depth mapping, zones, palette, HUD physics (unit-tested)
    descent-state.ts    Shared per-frame state
    chapters.ts         Copy and plates, anchored to depths (unit-tested)
    sound.ts            Web Audio engine
    random.ts           Seeded generators (unit-tested)
```

Pure logic (`lib/`, `seafloor/terrain.ts`) has no React or WebGL dependency, which is what makes it testable in Node.

## Adding a scene layer

1. Decide its depth window and place it with `worldY(depth)` so it passes the camera at the pace of the scroll.
2. In its `useFrame`, set `visible = false` outside the window. Hidden objects cost nothing to draw.
3. If it needs lights, keep them in the scene at intensity 0 rather than adding and removing them: changing the number of lights recompiles every lit material.
4. Build geometry and materials in `useMemo` and dispose them in an effect cleanup.
5. Use a seeded generator for any randomness, and give it its own seed: layers that share a sequence reshuffle each other when a count changes.
6. Read `lowPower` from the parent and scale counts and resolution down on phones.
7. Check the triangle and draw-call counts at the layer's depth (see below) before and after.

## Performance tooling

In development the renderer is exposed as `window.__abissoGl`, so a headless browser can scroll to fixed depths and read `gl.info` (draw calls, triangles, points). Timings from a headless GPU are not meaningful; the amount of work per frame is. The measurements and what changed are in the [case study](case-study.md#9-performance).

## Quality gates

| Check | Command | Where |
|---|---|---|
| Lint | `npm run lint` | Local, CI |
| Types (strict) | `npm run typecheck` | Local, CI |
| Unit tests | `npm run test` | Local, CI |
| Production build | `npm run build` | CI, Vercel |

`npm run check` runs the first three. GitHub Actions runs all four on every push to `main` and on pull requests; Vercel deploys `main` to production.
