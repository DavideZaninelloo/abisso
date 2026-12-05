"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import Snap from "lenis/snap";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { descent } from "@/lib/descent-state";
import { progressToDepth } from "@/lib/descent";
import { snapProgresses } from "@/lib/chapters";
import { scrollController } from "@/lib/scroll-controller";

gsap.registerPlugin(ScrollTrigger);

/** Ease in and out, with a long glide in the middle: a submarine, not an elevator. */
const glide = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Smooth scrolling (Lenis) driven by the GSAP ticker, so ScrollTrigger and the
 * descent state read the same scroll position on the same frame.
 *
 * Each wheel or key gesture carries the visitor to the next (or previous) chapter:
 * the dark stretches in between become a guided descent instead of a chore.
 */
export function SmoothScroll() {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const lenis = new Lenis({
      lerp: reduceMotion ? 1 : 0.075,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
    });
    scrollController.set(lenis);

    const snap = new Snap(lenis, {
      type: "lock",
      duration: reduceMotion ? 0.6 : 2.4,
      easing: glide,
      debounce: 60,
      // Chapters sit several screens apart: always reach the next one, however far.
      distanceThreshold: Number.POSITIVE_INFINITY,
    });

    let removeSnaps: (() => void)[] = [];
    const placeSnaps = () => {
      removeSnaps.forEach((remove) => remove());
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      removeSnaps = snapProgresses().map((p) => snap.add(Math.round(p * scrollable)));
    };
    placeSnaps();
    window.addEventListener("resize", placeSnaps);

    const onScroll = () => {
      descent.progress = lenis.progress;
      descent.velocity = lenis.velocity;
      descent.depth = progressToDepth(lenis.progress);
      ScrollTrigger.update();
    };
    lenis.on("scroll", onScroll);
    onScroll();

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      descent.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      descent.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      descent.pointerMovedAt = performance.now();
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("resize", placeSnaps);
      removeSnaps.forEach((remove) => remove());
      snap.destroy();
      scrollController.set(null);
      lenis.destroy();
    };
  }, []);

  return null;
}
