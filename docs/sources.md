# Sources for the facts on the site

Every number and claim in the copy was checked before the first release (6 December 2026). The copy is in Italian; the second column quotes it in English.

| Claim on the site | Source | Status |
|---|---|---|
| More than 80% of the ocean is unexplored | NOAA, "How much of the ocean have we explored?" (oceanservice.noaa.gov) | Confirmed |
| About 1% of sunlight left at 200 m | NOAA Ocean Explorer: the euphotic zone ends where about 1% of surface light remains, around 200 m | Confirmed |
| Nightly vertical migration, the largest on the planet | NOAA Ocean Explorer, "diel vertical migration" | Confirmed |
| About 3 in 4 animals in the water column are bioluminescent | Martini & Haddock, *Scientific Reports* 7 (2017), MBARI: 76% of observed animals | Confirmed |
| Abyssal plains cover about half of Earth's surface | "Abyssal plain", Encyclopaedia Britannica and oceanographic literature | Confirmed |
| The seafloor is mapped in less detail than Mars | Seabed 2030 / NOAA: about a quarter of the seafloor mapped at high resolution | Confirmed |
| Marine snow takes weeks to reach the bottom | Typical sinking speeds from tens to a few hundred metres per day (NOAA) | Confirmed |
| Over 800 atmospheres at 8,300 m, the weight of a small car on every cm² | About 1 atm every 10 m: ~830 atm, i.e. ~850 kg per cm² | Confirmed |
| Challenger Deep, 10,935 m | Most cited estimate (2019–2021 expeditions); measurements differ by a few tens of metres | Confirmed |

## Animals in the 3D scene

| Animal | Where on the site | Source |
|---|---|---|
| Hadal snailfish (*Pseudoliparis*) | 7,400 m | Natural History Museum, "Deepest-ever fish filmed at a depth of 8,336 metres" (April 2023). No fish has been filmed below ~8,300 m, which is why it is not on the bottom. |
| Amphipods (*Hirondellea gigas*) | Bottom, 10,935 m | Scavenging crustaceans documented on the floor of Challenger Deep |

## Indicative values

Temperature, sunlight and pressure in the HUD are computed in `src/lib/descent.ts`. Pressure uses 1 atm every 10 m, so the HUD reads 1,095 atm on the bottom; the measured value is about 1,070 atm, because water compresses and its density changes with depth. The simpler model was kept on purpose: it is the rule of thumb the copy teaches.

The consistency between the copy and the model (for example, the pressure stated at 8,300 m) is covered by unit tests in `src/lib/chapters.test.ts`.
