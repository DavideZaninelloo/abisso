"use client";

import dynamic from "next/dynamic";

// WebGL only exists in the browser: keep three.js out of the server render.
const Experience = dynamic(() => import("./scene/Experience"), { ssr: false });

export function SceneLayer() {
  return <Experience />;
}
