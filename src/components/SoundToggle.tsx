"use client";

import { useEffect, useState } from "react";
import { sound } from "@/lib/sound";

/** Sound switch in the header. Off until the visitor asks for it. */
export function SoundToggle() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const unsubscribe = sound.subscribe(setOn);
    const onVisibility = () => sound.setPageHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={() => sound.toggle()}
      aria-pressed={on}
      aria-label={on ? "Disattiva il suono" : "Attiva il suono"}
      className="pointer-events-auto group flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.24em] text-ink/70 transition-colors hover:text-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-ink/60"
    >
      {/* Four bars: still and low when off, breathing when on. */}
      <span aria-hidden className="flex h-3 items-end gap-[2px]">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={[
              "w-px origin-bottom bg-current transition-transform duration-500",
              on ? "h-3 animate-[eq_1.1s_ease-in-out_infinite]" : "h-3 scale-y-[0.25]",
            ].join(" ")}
            style={on ? { animationDelay: `${i * -0.27}s` } : undefined}
          />
        ))}
      </span>
      <span>Suono {on ? "on" : "off"}</span>
    </button>
  );
}
