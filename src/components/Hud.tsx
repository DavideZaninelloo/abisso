"use client";

import { useEffect, useRef } from "react";
import { descent } from "@/lib/descent-state";
import {
  MAX_DEPTH,
  ZONES,
  depthToProgress,
  pressureAtm,
  sunlightPct,
  temperatureC,
  zoneAt,
} from "@/lib/descent";

const metres = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 0, useGrouping: "always" });
const oneDecimal = new Intl.NumberFormat("it-IT", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatLight(pct: number) {
  if (pct >= 1) return metres.format(pct);
  if (pct >= 0.01) return pct.toLocaleString("it-IT", { maximumFractionDigits: 2 });
  return "0";
}

/**
 * Instrument read-out. Values are written straight into the DOM every frame
 * from the shared descent state, without React re-renders.
 */
export function Hud() {
  const depthRef = useRef<HTMLSpanElement>(null);
  const mobileDepthRef = useRef<HTMLSpanElement>(null);
  const pressureRef = useRef<HTMLSpanElement>(null);
  const tempRef = useRef<HTMLSpanElement>(null);
  const lightRef = useRef<HTMLSpanElement>(null);
  const zoneRef = useRef<HTMLSpanElement>(null);
  const zoneLabelRef = useRef<HTMLSpanElement>(null);
  const zoneMobileRef = useRef<HTMLSpanElement>(null);
  const markerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    let lastZone = "";
    const loop = () => {
      // The scene eases the depth; without WebGL fall back to the raw value.
      const d = descent.sceneReady ? descent.smoothDepth : descent.depth;
      const depthText = metres.format(d);
      if (depthRef.current) depthRef.current.textContent = depthText;
      if (mobileDepthRef.current) mobileDepthRef.current.textContent = depthText;
      if (pressureRef.current) pressureRef.current.textContent = metres.format(pressureAtm(d));
      if (tempRef.current) tempRef.current.textContent = oneDecimal.format(temperatureC(d));
      if (lightRef.current) lightRef.current.textContent = formatLight(sunlightPct(d));
      const zone = zoneAt(d);
      if (zone.id !== lastZone) {
        lastZone = zone.id;
        if (zoneRef.current) zoneRef.current.textContent = zone.name;
        if (zoneLabelRef.current) zoneLabelRef.current.textContent = zone.label;
        if (zoneMobileRef.current) zoneMobileRef.current.textContent = zone.name;
      }
      if (markerRef.current) {
        markerRef.current.style.transform = `translateY(${(depthToProgress(d) * 100).toFixed(3)}%)`;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <aside
      className="pointer-events-none fixed inset-y-0 right-0 z-20 flex items-center pr-5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink/80 md:pr-8"
      aria-label="Strumentazione di bordo"
    >
      <div className="flex items-stretch gap-4 md:gap-6">
        <dl className="hidden flex-col justify-center gap-5 text-right md:flex">
          <div>
            <dt className="text-ink/45">Profondità</dt>
            <dd className="mt-1 text-2xl tracking-normal text-ink tabular-nums">
              <span ref={depthRef}>0</span>
              <span className="ml-1 text-xs text-ink/60">m</span>
            </dd>
          </div>
          <div>
            <dt className="text-ink/45">Pressione</dt>
            <dd className="mt-1 tabular-nums">
              <span ref={pressureRef}>1</span> atm
            </dd>
          </div>
          <div>
            <dt className="text-ink/45">Temperatura</dt>
            <dd className="mt-1 tabular-nums">
              <span ref={tempRef}>20,0</span> °C
            </dd>
          </div>
          <div>
            <dt className="text-ink/45">Luce solare</dt>
            <dd className="mt-1 tabular-nums">
              <span ref={lightRef}>100</span> %
            </dd>
          </div>
          <div>
            <dt className="text-ink/45">Zona</dt>
            <dd className="mt-1">
              <span ref={zoneRef}>Epipelagica</span>
              <span ref={zoneLabelRef} className="block text-ink/45 normal-case tracking-[0.08em]">
                Zona della luce
              </span>
            </dd>
          </div>
        </dl>

        {/* Depth gauge: the full descent, with a tick at each zone boundary. */}
        <div className="relative h-[62vh] w-px bg-ink/20">
          {ZONES.map((zone) => (
            <span
              key={zone.id}
              className="absolute right-0 h-px w-2 bg-ink/40"
              style={{ top: `${depthToProgress(zone.from) * 100}%` }}
            />
          ))}
          <span className="absolute -right-0 bottom-0 h-px w-3 bg-ink/40" />
          <span className="absolute -left-1 bottom-[-1.6rem] -translate-x-1/2 whitespace-nowrap text-[9px] text-ink/40 tabular-nums md:-left-2">
            {metres.format(MAX_DEPTH)}
          </span>
          <div ref={markerRef} className="absolute inset-x-0 top-0 h-full will-change-transform">
            <span className="absolute left-1/2 top-0 block size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-glow shadow-[0_0_12px_2px_rgba(92,242,227,0.7)]" />
          </div>
        </div>
      </div>

      {/* Small screens have no instrument panel. The reading sits in the header row,
          where the copy only passes on its way in and out, never while it is read. */}
      <p className="fixed inset-x-0 top-6 text-center leading-none md:hidden">
        <span className="text-[10px] tracking-[0.12em] text-ink tabular-nums">
          <span ref={mobileDepthRef}>0</span> m
        </span>
        <span ref={zoneMobileRef} className="mt-1.5 block text-[8px] tracking-[0.2em] text-ink/45">
          Epipelagica
        </span>
      </p>
    </aside>
  );
}
