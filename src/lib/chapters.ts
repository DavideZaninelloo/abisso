import { MAX_DEPTH } from "./descent";

/**
 * Copy of the descent, anchored to depths in metres.
 * Facts are rounded and kept conservative; sources are listed in docs/sources.md.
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
  /** Still image; for a video plate, its first frame (shown while the video loads). */
  src: string;
  /** Muted archive footage that plays while the plate is on screen. */
  video?: {
    src: string;
    /** Loop while visible; otherwise play once from the start on each entry and hold the last frame. */
    loop: boolean;
  };
  width: number;
  height: number;
  alt: string;
  /** Number in roman numerals, counted separately for stills (Tav.) and footage (Film). */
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
      src: "/media/plates/portello.webp",
      video: { src: "/media/plates/portello.mp4", loop: false },
      width: 720,
      height: 480,
      alt: "Dall'interno del sommergibile, una mano in guanto chiude il portello d'acciaio sul cielo grigio e gira il volantino di chiusura.",
      number: "I",
      caption: "Il portello si chiude, ancora in superficie",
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
      src: "/media/plates/immersione.webp",
      video: { src: "/media/plates/immersione.mp4", loop: false },
      width: 720,
      height: 480,
      alt: "Ripresa dalla poppa: il sommergibile appeso al cavo della gru viene calato in mare finché le onde si chiudono sulla sua cupola gialla.",
      number: "II",
      caption: "Il sommergibile lascia la superficie",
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
    plate: {
      src: "/media/plates/esca.webp",
      video: { src: "/media/plates/esca.mp4", loop: true },
      width: 720,
      height: 480,
      alt: "Nel buio pulsa una piccola luce ambra; il faro del ROV rivela per un attimo la rana pescatrice che la porta sulla testa, poi il pesce torna nel nero.",
      number: "III",
      caption: "Rana pescatrice ripresa dal ROV",
    },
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
      number: "I",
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
    plate: {
      src: "/media/plates/sommergibile.webp",
      width: 1200,
      height: 806,
      alt: "Un piccolo sommergibile bianco e giallo sul ponte bagnato della nave; due tecnici in tenuta arancione controllano i tubi.",
      number: "II",
      caption: "Lo scafo che deve reggerla, sul ponte prima del varo",
    },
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

