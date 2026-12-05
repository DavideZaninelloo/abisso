"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { descent } from "@/lib/descent-state";
import { progressToDepth } from "@/lib/descent";
import { scrollController } from "@/lib/scroll-controller";

gsap.registerPlugin(ScrollTrigger);

/**
 * Smooth scrolling (Lenis) driven by the GSAP ticker, so ScrollTrigger and the
 * descent state read the same scroll position on the same frame.
 *
 * The descent follows the scroll one to one: no snapping, no locked glides.
 */
export function SmoothScroll() {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const lenis = new Lenis({
      lerp: reduceMotion ? 1 : 0.1,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
    });
    scrollController.set(lenis);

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
      scrollController.set(null);
      lenis.destroy();
    };
  }, []);

  return null;
}
