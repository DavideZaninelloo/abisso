"use client";

import { PAGE_LENGTH_VH } from "@/lib/descent";

/** Closing call to action and credits, at the very bottom of the descent. */
export function Finale() {
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <section
      className="chapter absolute inset-x-0 -translate-y-1/2 px-6 text-center md:px-16"
      style={{ top: `calc(0.985 * ${PAGE_LENGTH_VH - 100}vh + 50vh)` }}
      data-chapter="finale"
    >
      <div className="mx-auto max-w-xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-lure/80">
          Spedizione 2027 · Fossa delle Marianne
        </p>
        <h2 className="mt-6 font-serif text-[clamp(2.75rem,6vw,4.75rem)] italic leading-[0.95] text-ink">
          Ogni spedizione riporta a galla qualcosa che nessuno aveva mai visto.
        </h2>
        <div className="mt-12 flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
          <a
            href="#sostieni"
            className="group inline-flex items-center gap-3 rounded-full bg-lure px-7 py-3.5 font-mono text-[11px] uppercase tracking-[0.22em] text-abyss shadow-[0_0_40px_-6px_rgba(255,181,71,0.7)] transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lure"
          >
            Sostieni una spedizione
            <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">→</span>
          </a>
          <button
            type="button"
            onClick={scrollToTop}
            className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink/60 underline-offset-8 transition-colors hover:text-ink hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-ink/60"
          >
            ↑ Torna in superficie
          </button>
        </div>
        <p className="mt-20 font-mono text-[9px] uppercase tracking-[0.24em] text-ink/35">
          ABISSO è un progetto dimostrativo · Concept, direzione artistica e sviluppo: Davide Zaninello
        </p>
      </div>
    </section>
  );
}
