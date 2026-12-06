import { SoundToggle } from "./SoundToggle";

/** Minimal top bar: wordmark, three anchors and the sound switch. */
export function Header() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between px-6 py-6 md:px-10 md:py-8">
      <a
        href="#"
        className="pointer-events-auto font-mono text-[12px] uppercase tracking-[0.42em] text-ink"
        aria-label="ABISSO, torna all'inizio"
      >
        Abisso
      </a>
      <div className="flex items-center gap-10">
        <nav aria-label="Principale" className="pointer-events-auto hidden md:block">
          <ul className="flex gap-9 font-mono text-[10px] uppercase tracking-[0.24em] text-ink/70">
            {["La missione", "Spedizioni", "Sostienici"].map((label) => (
              <li key={label}>
                <a href="#" className="transition-colors hover:text-ink">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <SoundToggle />
      </div>
    </header>
  );
}
