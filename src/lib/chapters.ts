import { MAX_DEPTH } from "./descent";

/**
 * Copy of the descent, anchored to depths in metres.
 * Facts are rounded and kept conservative; sources are listed in docs/fonti.md.
 */
export type Chapter = {
  id: string;
  depth: number;
  kind: "hero" | "zone" | "fact" | "finale";
  eyebrow?: string;
  title?: string;
  body?: string;
  align?: "left" | "center";
  /** Archive photograph shown beside the copy, as evidence from the expedition. */
  plate?: Plate;
};

export type Plate = {
  src: string;
  width: number;
  height: number;
  alt: string;
  /** Plate number, in roman numerals, as in a printed expedition report. */
  number: string;
  caption: string;
};

export const CHAPTERS: readonly Chapter[] = [
  {
    id: "hero",
    depth: 0,
    kind: "hero",
    eyebrow: "Istituto per la ricerca degli abissi",
    title: "Scendi.",
    body: "Oltre l’80% dell’oceano non è mai stato esplorato. Il resto del pianeta è qui sotto, al buio.",
  },
  {
    id: "missione",
    depth: 70,
    kind: "fact",
    eyebrow: "La missione",
    body: "Esploriamo gli abissi oceanici e rendiamo pubblico tutto ciò che troviamo: mappe, immagini, specie mai descritte.",
    plate: {
      src: "/media/plates/nave.webp",
      width: 1200,
      height: 806,
      alt: "Una nave oceanografica bianca, piccola sull'orizzonte, in mare aperto all'alba sotto un cielo coperto.",
      number: "I",
      caption: "La nave appoggio, all'alba del primo giorno di campagna",
    },
  },
  {
    id: "meso",
    depth: 220,
    kind: "zone",
    eyebrow: "200 m · Mesopelagica",
    title: "Zona del crepuscolo",
    body: "Qui resta circa l’1% della luce del sole. Abbastanza per distinguere il sopra dal sotto, non per vedere.",
    plate: {
      src: "/media/plates/sommergibile.webp",
      width: 1200,
      height: 806,
      alt: "Un piccolo sommergibile bianco e giallo sul ponte bagnato della nave; due tecnici in tenuta arancione controllano i tubi.",
      number: "II",
      caption: "Controlli sul ponte prima dell'immersione",
    },
  },
  {
    id: "migrazione",
    depth: 520,
    kind: "fact",
    align: "left",
    body: "Ogni notte miliardi di animali risalgono verso la superficie per nutrirsi e all’alba tornano giù. È la migrazione più grande del pianeta.",
  },
  {
    id: "bati",
    depth: 1050,
    kind: "zone",
    eyebrow: "1.000 m · Batipelagica",
    title: "Zona della mezzanotte",
    body: "Da qui in giù la luce del sole non arriva più. L’unica luce è quella che producono gli animali.",
  },
  {
    id: "bioluminescenza",
    depth: 2400,
    kind: "fact",
    align: "left",
    body: "Circa tre animali su quattro che vivono in questa colonna d’acqua producono luce propria. Per attirare, per ingannare, per difendersi.",
  },
  {
    id: "abisso",
    depth: 4100,
    kind: "zone",
    eyebrow: "4.000 m · Abissale",
    title: "La pianura abissale",
    body: "Una distesa di sedimento che copre circa metà della superficie della Terra. Ne abbiamo mappe meno dettagliate di quelle di Marte.",
  },
  {
    id: "neve",
    depth: 5100,
    kind: "fact",
    align: "left",
    body: "Dall’alto cade senza sosta la neve marina: resti organici che impiegano settimane a toccare il fondo. È il cibo di quasi tutto ciò che vive quaggiù.",
    plate: {
      src: "/media/plates/fondale.webp",
      width: 1200,
      height: 800,
      alt: "Il fondale abissale illuminato da due fari: sedimento chiaro, oloturie e particelle di neve marina sospese nei fasci di luce.",
      number: "III",
      caption: "Pianura abissale sotto i fari del ROV",
    },
  },
  {
    id: "adale",
    depth: 6200,
    kind: "zone",
    eyebrow: "6.000 m · Adale",
    title: "Le fosse",
    body: "Spaccature dove una placca della Terra scivola sotto l’altra. Pochi strumenti sono mai arrivati fin qui.",
  },
  {
    id: "pressione",
    depth: 8300,
    kind: "fact",
    align: "left",
    body: "Oltre 800 atmosfere. Su ogni centimetro quadrato preme il peso di un’utilitaria.",
  },
  {
    id: "challenger",
    depth: MAX_DEPTH,
    kind: "zone",
    eyebrow: "10.935 m · Challenger Deep",
    title: "Il fondo.",
    body: "Il punto più profondo conosciuto dell’oceano, nella Fossa delle Marianne.",
  },
];

