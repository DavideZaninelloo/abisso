"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { CHAPTERS, type Chapter } from "@/lib/chapters";
import { PAGE_LENGTH_VH, depthToProgress } from "@/lib/descent";
import { Finale } from "./Finale";
import { Plate } from "./Plate";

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
  const plate = chapter.plate;

  return (
    <section
      data-chapter={chapter.kind}
      className={[
        "chapter absolute inset-x-0 -translate-y-1/2 px-6 md:px-16",
        left || plate ? "text-left" : "text-center",
      ].join(" ")}
      style={{ top: topFor(chapter.depth) }}
    >
      <div
        className={
          plate
            ? [
                // Photo and copy side by side; on small screens the photo sits above.
                "mx-auto flex max-w-md flex-col gap-7 md:max-w-none md:items-center md:gap-14",
                left ? "md:ml-[8vw] md:mr-56 md:flex-row-reverse md:justify-end" : "md:mr-52 md:ml-[8vw] md:flex-row",
              ].join(" ")
            : left
              ? "max-w-md md:ml-[8vw]"
              : "mx-auto max-w-2xl"
        }
      >
        {plate && <Plate plate={plate} className="w-[78%] shrink-0 md:w-[min(34vw,520px)]" />}
        <div className={plate ? "md:max-w-md" : undefined}>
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
      </div>
    </section>
  );
}

/**
 * Warps a plate as it enters and leaves the screen, as if seen through moving
 * water, and settles it to a still photograph while it is readable.
 * Tied directly to the scroll position: no easing in time, no holds.
 */
function warpPlate(figure: HTMLElement) {
  const filterId = figure.dataset.filterId;
  const warp = figure.querySelector<SVGElement>("[data-plate-warp]");
  const noise = figure.querySelector<SVGElement>("[data-plate-noise]");
  const target = figure.querySelector<SVGElement | HTMLVideoElement>("[data-plate-image]");
  if (!filterId || !warp || !noise || !target) return;
  const video = target instanceof HTMLVideoElement ? target : null;

  // Stills live in the SVG's own coordinates; a video is filtered in CSS pixels,
  // so the same look needs the strength and the ripple size rescaled.
  const pixelScale = () => (video ? video.clientWidth / Math.max(1, video.width) : 1);
  const setFilter = (on: boolean) => {
    const value = on ? `url(#${filterId})` : "";
    if (video) video.style.filter = value;
    else if (on) target.setAttribute("filter", value);
    else target.removeAttribute("filter");
  };

  let filtered = false;
  const apply = (progress: number) => {
    // 1 at the screen edges, 0 across the middle stretch.
    const edge = progress < 0.32 ? 1 - progress / 0.32 : progress > 0.68 ? (progress - 0.68) / 0.32 : 0;
    const k = edge * edge * (3 - 2 * edge);
    // Off screen (progress pinned at 0 or 1) or settled: no filter at all.
    if (k < 0.002 || progress <= 0 || progress >= 1) {
      // A filter left on, even at zero strength, costs a repaint on every frame.
      if (filtered) setFilter(false);
      filtered = false;
      return;
    }
    if (!filtered) setFilter(true);
    filtered = true;
    const r = pixelScale();
    warp.setAttribute("scale", (k * 90 * r).toFixed(1));
    // The pattern drifts with the scroll, so the ripple moves instead of sitting still.
    const fx = (0.004 + progress * 0.003) / r;
    const fy = (0.02 + k * 0.012) / r;
    noise.setAttribute("baseFrequency", `${fx.toFixed(4)} ${fy.toFixed(4)}`);
  };

  // Footage plays only while its plate is on screen. A one-shot clip restarts on
  // every entry and then holds its last frame.
  const play = (on: boolean) => {
    if (!video) return;
    if (!on) {
      video.pause();
      return;
    }
    if (video.dataset.plateVideo === "once") video.currentTime = 0;
    video.play().catch(() => {
      // Autoplay refused (e.g. data saver): the poster frame stays, which is fine.
    });
  };

  ScrollTrigger.create({
    trigger: figure,
    start: "top bottom",
    end: "bottom top",
    onUpdate: (self) => apply(self.progress),
    onRefresh: (self) => apply(self.progress),
    onToggle: (self) => play(self.isActive),
  });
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

      if (!reduce) gsap.utils.toArray<HTMLElement>(".plate").forEach(warpPlate);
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
