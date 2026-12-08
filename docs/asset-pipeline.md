# Asset pipeline

How the media on the site were produced, chosen and prepared, and the budgets they had to fit.

| Kind | Origin | Files |
|---|---|---|
| Archive stills and films | Generated with image and video models, then selected, graded and encoded | `public/media/plates/` |
| Sound | Generated with audio models, then edited at runtime | `public/media/audio/` |
| Seafloor materials | Photo-scanned CC0 materials from ambientCG | `public/media/seafloor/` |
| 3D animals, terrain, particles | Procedural, in code | `src/components/scene/` |

Source files (full-resolution originals and rejected takes) are kept outside the repository.

---

## 1. Brief shared by every still and film

Written once and restated in every request, so each shot stands on its own:

- **Look:** a scientific expedition archive. 16 mm film for surface shots, ROV camera footage for underwater shots.
- **Light:** cold and natural. Underwater, only hard white floodlights falling off into black.
- **Colour:** desaturated towards cyan; warm colours kept dull. The only saturated warm colour allowed is the amber of the anglerfish lure (`#FFB547`), because it is one of the two amber accents of the site.
- **No text** in any frame (no lettering on hulls, no timestamps, no HUD): the site sets all type.
- **No faces.** Crew are seen from behind, in profile, or only as a gloved hand.
- **Films:** one continuous take, 5 seconds, no cuts. Used muted; the site has its own sound.

## 2. Selection

Each shot was generated as a low-resolution test first, reviewed frame by frame against the brief, and only then kept, redone with a changed brief, or dropped. Reasons a take was rejected:

| Shot | Problem | Fix |
|---|---|---|
| Submersible lowered from the ship | Never reached the water; the hull grew a nose cone and small markings that read as lettering | Re-briefed from the stern rail, starting already over the water, vehicle described as plain white with a round front |
| Anglerfish in the dark | Fish pale orange and evenly lit, closer to a 3D render than to ROV footage | Re-briefed as real ROV video: matte black fish, a narrow hard side beam, "never orange" |
| Hatch closing | Warm interior lamp against the cold palette | Kept; fixed in the grade and the crop |
| Research vessel at dawn | Good, but the surface chapter already had a stronger opener | Dropped from the site |

Two choices made during integration:

- **The anglerfish film starts and ends on the lure alone,** so it loops without a visible seam. It is the only looping plate.
- **The hatch film moved to the start.** It first sat beside a deep chapter, but a hatch closes before the dive, not at depth. It now opens the mission chapter, captioned "still at the surface".

## 3. Processing

### Stills (`*.webp`)
- ffmpeg for grading and crops, `cwebp` for encoding, 1200 px wide, 50–80 KB each.
- The submersible still was graded towards cyan (saturation 0.8, colour balance). The abyssal plain still lost 40 px at the top to remove a light artefact.

### Films (`*.mp4`)
- Cropped to 720 × 480 (3:2, the same ratio as the stills), H.264, audio stripped, 5.2 s, 180–930 KB each.
- Graded towards cyan; the hatch crop also removes the warm lamp.
- The first frame is exported as the poster (`*.webp`), so the plate shows a still while the video loads, and only the still with `prefers-reduced-motion`.
- Played inline and muted, only while on screen (`preload="none"`).

### Sound (`*.mp3`)
- **Drone** (60 s, ~960 KB): the generated file starts with a fade-in about 9 dB quieter than its end. Instead of re-editing it, `src/lib/sound.ts` loops it from 3.5 s with a 4-second equal-power crossfade scheduled at runtime.
- **Bubbles and hull creak** (8 s): normalised to −24 LUFS with ffmpeg `loudnorm`; the original sat around −45 dB.
- **Sonar ping** (4 s): used as is; the tail ends at 2.5 s.

## 4. Seafloor materials

Photo-scanned materials from [ambientCG](https://ambientcg.com), CC0 (public domain, no attribution required), at 1K.

| Use | Material | Files |
|---|---|---|
| Sediment (plain and trench floor) | Ground054 | `sediment-color.webp`, `sediment-data.webp` |
| Rock (trench walls, steep slopes) | Rock058 | `rock-color.webp`, `rock-data.webp` |

Processing (ffmpeg + cwebp):
- Ambient occlusion multiplied into the colour map, so the shader reads one texture fewer.
- Sediment desaturated to 0.35 and lifted by +0.03; rock desaturated to 0.5, so both sit in the site's palette under the torch.
- Each `*-data` map packs three channels: **R** height, **G** ambient occlusion, **B** roughness.

`src/components/scene/seafloor/triplanar.ts` maps them triplanar (no stretching on the walls), chooses rock or sediment by slope, and adds a coarse variation layer that hides the tiling. The height-derived relief is applied only within about 8 units of the camera: further away the screen-space derivatives alias into dark horizontal stripes.

## 5. Weight

| | Size |
|---|---|
| One still | 18–80 KB |
| One film | 180–930 KB |
| Seafloor textures (4 maps) | ~725 KB |
| Sound (3 files) | ~1.1 MB, fetched only when the visitor turns sound on |
| All media | ~3.3 MB |

Films use `preload="none"` and start loading only when their plate scrolls into view.
