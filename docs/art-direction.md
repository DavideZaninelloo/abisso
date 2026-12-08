# Art direction and storyboard

ABISSO is the website of a **fictional foundation** for deep-sea research. Scrolling takes the visitor from the ocean surface to the deepest point of the ocean.

This document is the brief the site was built against. Where the build departed from it, the change is noted.

---

## 1. Concept

**Brand:** ABISSO — Istituto per la ricerca degli abissi (fictional).
**Promise:** "Oltre l'80% dell'oceano non è mai stato esplorato. Scendi." (NOAA: more than 80% of the ocean is unmapped and unexplored.)

**One idea:** the scrollbar *is* the depth. The page has no sections that slide in; it is a single continuous descent, and every scroll position corresponds to a real depth in metres.

**What the piece has to show:**
- **Direction:** pacing, silence, a few moments of surprise.
- **Technique:** shaders, GPU particles, light that changes with depth, pointer interaction, smooth performance.
- **Taste:** the restrained typography and interface of a scientific institute, not a video game.

**Language:** the site copy is in Italian; code and technical documentation are in English.

---

## 2. Visual direction

### Palette (changes with depth)

| Depth | Role | Colour |
|---|---|---|
| 0 m | Surface, full light | `#1E6F8C` turquoise |
| 200 m | Twilight | `#0B3A55` petrol blue |
| 1,000 m | Midnight | `#061826` night blue |
| 4,000 m+ | Abyss | `#020509` near black |
| Accent | Bioluminescence | `#5CF2E3` cold cyan |
| Rare accent | Anglerfish lure, call to action | `#FFB547` amber |
| Text | Always | `#E8F1F2` cold white, varying opacity |

Rule: amber appears **exactly twice** (the anglerfish lure and the final button). It is the colour that calls.

### Type
- **Poetic titles:** Instrument Serif (italic for short lines). Large, few words.
- **Data and instruments:** IBM Plex Mono, uppercase, tracked out. Depth, pressure, temperature.
- **Body copy:** Geist, 16–18 px, short lines.

### Grain and light
- Above 200 m: light from above, sun shafts, caustics on the particles.
- Below 1,000 m: **no ambient light at all**. Only what glows or what the torch hits can be seen.
- Over everything: fine grain and a light vignette, like ROV footage.

### Motion
- Slow and heavy: inertia, no bounce. Smooth scroll (Lenis); the camera lags slightly, as in water.
- Creatures move little and organically: pulsing, swaying.
- Copy fades and unblurs into place, never slides sideways.

### Sound (optional, user-enabled)
An ambient drone that darkens with depth, a sonar ping at each zone, bubbles near the surface. Toggle in the header, off by default.

---

## 3. Instrument panel (HUD)

Always visible, thin, in IBM Plex Mono:
- **Depth** in metres, updated every frame, with a vertical scale and zone ticks.
- **Pressure** in atmospheres (≈ 1 + depth / 10).
- **Water temperature** (indicative values per zone).
- **Residual sunlight** in % (reaches 0 below 1,000 m).
- Name of the current zone.

The menu is minimal: logo, three links (La missione, Spedizioni, Sostienici) and the sound toggle. No hamburger on desktop.

---

## 4. Storyboard

Total scroll maps 0 → 10,935 m (Challenger Deep). The mapping is non-linear: zones with more content get more scroll.

| Scroll | Depth | Zone | What happens |
|---|---|---|---|
| — | — | **Loading** | Black screen, mono text ("Calibrazione sonar"), an expanding sonar ring. Lifts on the first rendered WebGL frame, so the scene never pops in half-built. |
| 0–20% | 0–200 m | **Epipelagic — sunlight zone** | Camera just below the surface, the surface seen from below, sun shafts thinning out, plankton in the light. Title: *"Scendi."* What the institute is. Film I: the hatch closes, still at the surface. |
| 20–38% | 200–1,000 m | **Mesopelagic — twilight zone** | Colour shifts to petrol blue. Lanternfish drift upwards: the daily vertical migration, the largest on the planet. Film II: the submersible enters the water. |
| 38–58% | 1,000–4,000 m | **Bathypelagic — midnight zone** | Total darkness. **The pointer becomes the submersible's torch**: moving it lights up the water. Jellyfish glow when the beam passes over them. The amber lure lights up in the dark (Film III). |
| 58–80% | 4,000–6,000 m | **Abyssal plain** | Marine snow falling slowly. The floor appears: flat, endless, scattered with manganese nodules and sea cucumbers. Plate I: the plain under ROV lights. |
| 80–94% | 6,000–10,935 m | **Hadal — the trenches** | The camera glides over the trench and sinks between its walls. Almost nothing moves. A hadal snailfish at 7,400 m; pressure over 800 atmospheres at 8,300 m (Plate II). |
| 94–100% | 10,935 m | **Challenger Deep** | The camera settles on the floor; amphipods crowd around a boulder. The amber call to action ("Sostieni una spedizione") and a "Torna in superficie" button that rises back up quickly. |

---

## 5. Technical plan by element

| Element | Technique |
|---|---|
| Scroll → depth | Lenis + GSAP ScrollTrigger; one `depth` value drives camera, colour, HUD and sound |
| Surface seen from below | Water-plane shader with animated normals and total internal reflection towards the edges |
| Light shafts | Additive volumetric cones, intensity tied to depth |
| Colour and fog | Exponential fog, colour interpolated over the palette by depth |
| Plankton, marine snow, lanternfish | Instanced GPU particles, motion computed in the vertex shader |
| Jellyfish | Procedural geometry with a vertex shader (pulse, trailing tentacles), cyan emission |
| Torch | Spot light that follows the pointer in the dark zones; on touch it follows the finger or wanders on its own |
| Seafloor | Seeded noise terrain with a trench; photo-scanned materials mapped triplanar |
| Post-processing | Bloom for bioluminescence, grain, vignette |
| Archive plates | SVG displacement filter driven by scroll position |
| Mobile | Fewer particles, lighter bloom, adaptive resolution |
| Targets | 60 fps on a mid-range laptop, progressive loading by zone |

**Change from the brief:** the deep-sea animals (anglerfish, snailfish, amphipods) are procedural rather than downloaded low-poly models. In the dark, a silhouette and a few lit details read better than a generic mesh, and it keeps the page free of third-party model licences.

---

## 6. Media

**Shared look for stills and films:** a scientific expedition archive. Cold natural light, 16 mm grain for surface shots, ROV video for underwater shots, colours desaturated towards cyan, never a glossy render look. No text inside images: all type and data are set by the site. No faces.

How the media were produced, selected and processed is described in [asset-pipeline.md](asset-pipeline.md).
