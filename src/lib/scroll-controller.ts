import type Lenis from "lenis";

/** Access to the page's Lenis instance for components outside SmoothScroll. */
let instance: Lenis | null = null;

export const scrollController = {
  set(lenis: Lenis | null) {
    instance = lenis;
  },
  /** Glide back to the surface; falls back to native scrolling without Lenis. */
  toTop() {
    if (instance) {
      instance.scrollTo(0, { duration: 3.2, lock: true, force: true });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  },
};
