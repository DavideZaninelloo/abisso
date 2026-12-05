"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { CHAPTERS, type Chapter } from "@/lib/chapters";
import { PAGE_LENGTH_VH, depthToProgress } from "@/lib/descent";
import { Finale } from "./Finale";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Places a block so its centre crosses mid-screen when the scroll reaches its depth. */
function topFor(depth: number) {
  const p = depthToProgress(depth);
  return `calc(${p} * ${PAGE_LENGTH_VH - 100}vh + 50vh)`;
}

function ChapterBlock({ chapter }: { chapter: Chapter }) {
  const isHero = chapter.kind === "hero";
  const isZone = chapter.kind === "zone";
  const left = chapter.align === "left";

  return (
    <section
      data-chapter={chapter.kind}
      className={[
        "chapter absolute inset-x-0 -translate-y-1/2 px-6 md:px-16",
        left ? "text-left" : "text-center",
      ].join(" ")}
      style={{ top: topFor(chapter.depth) }}
    >
      <div className={left ? "max-w-md md:ml-[8vw]" : "mx-auto max-w-2xl"}>
        {chapter.eyebrow && (
          <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-ink/60">
            {chapter.eyebrow}
          </p>
        )}
        {chapter.title &&
          (isHero ? (
            <h1 className="mt-6 font-serif text-[clamp(5rem,16vw,13rem)] italic leading-[0.85] tracking-[-0.02em] text-ink">
              {chapter.title}
            </h1>
          ) : (
            <h2
              className={[
                "mt-5 font-serif italic leading-[0.95] tracking-[-0.01em] text-ink",
                isZone ? "text-[clamp(3rem,8vw,6.5rem)]" : "text-4xl",
              ].join(" ")}
            >
              {chapter.title}
            </h2>
          ))}
        {chapter.body && (
          <p
            className={[
              "text-pretty text-ink/80",
              isHero ? "mx-auto mt-8 max-w-md text-base md:text-lg" : "mt-6 text-base md:text-[17px] md:leading-relaxed",
              chapter.kind === "fact" && !chapter.eyebrow ? "mt-0" : "",
            ].join(" ")}
          >
            {chapter.body}
          </p>
        )}
        {isHero && (
          <p className="mt-16 font-mono text-[10px] uppercase tracking-[0.3em] text-ink/50">
            Scorri per immergerti
            <span className="mx-auto mt-4 block h-10 w-px animate-[cue_2.4s_ease-in-out_infinite] bg-gradient-to-b from-ink/60 to-transparent" />
          </p>
        )}
      </div>
    </section>
  );
}

export function Chapters() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const hidden = reduce
        ? { autoAlpha: 0 }
        : { autoAlpha: 0, y: 50, filter: "blur(10px)" };
      const shown = reduce ? { autoAlpha: 1 } : { autoAlpha: 1, y: 0, filter: "blur(0px)" };
      const gone = reduce ? { autoAlpha: 0 } : { autoAlpha: 0, y: -50, filter: "blur(10px)" };

      gsap.utils.toArray<HTMLElement>(".chapter").forEach((section) => {
        const el = section.firstElementChild as HTMLElement | null;
        if (!el) return;
        const hero = section.dataset.chapter === "hero";
        const finale = section.dataset.chapter === "finale";
        if (finale) {
          gsap.fromTo(el, hidden, {
            ...shown,
            ease: "none",
            scrollTrigger: { trigger: section, start: "top bottom", end: "center center", scrub: true },
          });
          return;
        }
        const tl = gsap.timeline({
          scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: true },
          defaults: { ease: "none" },
        });
        if (hero) {
          tl.set(el, shown).to(el, { duration: 0.5 }).to(el, { ...gone, duration: 0.5 });
        } else {
          // Readable for most of its pass across the screen, fading at the edges.
          tl.fromTo(el, hidden, { ...shown, duration: 0.25 })
            .to(el, { duration: 0.5 })
            .to(el, { ...gone, duration: 0.25 });
        }
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="relative" style={{ height: `${PAGE_LENGTH_VH}vh` }}>
      {CHAPTERS.map((c) => (
        <ChapterBlock key={c.id} chapter={c} />
      ))}
      <Finale />
    </div>
  );
}
