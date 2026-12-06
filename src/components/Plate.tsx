import { useId } from "react";
import type { Plate as PlateData } from "@/lib/chapters";

/**
 * An archive photograph or film clip with a displacement filter that can warp it
 * as if seen through moving water. Chapters drives the warp and the playback
 * from the scroll position (see the `data-plate-*` hooks); at rest the filter is off.
 *
 * Stills are drawn inside the SVG; clips are a <video> that the same filter is
 * applied to through CSS.
 */
export function Plate({ plate, className = "" }: { plate: PlateData; className?: string }) {
  // useId can contain characters that break `url(#…)` references.
  const filterId = `warp-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const video = plate.video;

  const filter = (
    <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
      <feTurbulence
        data-plate-noise
        type="fractalNoise"
        baseFrequency="0.004 0.02"
        numOctaves={2}
        seed={7}
        result="noise"
      />
      <feDisplacementMap
        data-plate-warp
        in="SourceGraphic"
        in2="noise"
        scale={0}
        xChannelSelector="R"
        yChannelSelector="G"
      />
    </filter>
  );

  return (
    <figure className={`plate ${className}`} data-filter-id={filterId}>
      <div className="relative overflow-hidden ring-1 ring-ink/15">
        {video ? (
          <>
            <svg aria-hidden className="absolute size-0" focusable="false">
              <defs>{filter}</defs>
            </svg>
            <video
              data-plate-image
              data-plate-video={video.loop ? "loop" : "once"}
              className="block h-auto w-full bg-abyss"
              src={video.src}
              poster={plate.src}
              width={plate.width}
              height={plate.height}
              muted
              playsInline
              loop={video.loop}
              preload="none"
              aria-label={plate.alt}
            />
          </>
        ) : (
          <svg
            viewBox={`0 0 ${plate.width} ${plate.height}`}
            className="block h-auto w-full"
            role="img"
            aria-label={plate.alt}
          >
            <defs>{filter}</defs>
            <image
              data-plate-image
              href={plate.src}
              width={plate.width}
              height={plate.height}
              preserveAspectRatio="xMidYMid slice"
            />
          </svg>
        )}
        {/* Plate number stamped in the corner, like a printed expedition report. */}
        <span className="absolute right-3 top-3 font-mono text-[9px] uppercase tracking-[0.3em] text-ink/70 [text-shadow:0_1px_8px_rgb(2_5_9/0.8)]">
          {video ? "Film" : "Tav."} {plate.number}
        </span>
      </div>
      <figcaption className="mt-3 font-mono text-[10px] uppercase leading-relaxed tracking-[0.2em] text-ink/50">
        {plate.caption}
      </figcaption>
    </figure>
  );
}
