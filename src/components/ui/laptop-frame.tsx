import type { CSSProperties, ReactNode } from "react";
import { FadeImage } from "@/components/ui/fade-image";
import { cn } from "@/lib/cn";

/** Number of stage tones (`--stage-0` to `--stage-5` in tokens.css). */
export const STAGE_TONES = 6;

type LaptopFrameProps = {
  /** Screenshot path. When absent, `fallback` shows on the screen. */
  src?: string | null;
  alt?: string;
  width?: number;
  height?: number;
  /** next/image sizes for the screenshot. The screen is about 75% of the stage width. */
  sizes?: string;
  priority?: boolean;
  /** Stage tone, 0 to 5: sage, sand, slate, clay, mist, concrete. */
  tone?: number;
  /** Shown on the screen when there is no screenshot. */
  fallback?: ReactNode;
  /** Pinned to the top-left corner of the stage, above the laptop (a project shield link, for example). */
  badge?: ReactNode;
  className?: string;
};

/**
 * A real screenshot on a laptop, on a coloured stage. Drawn in CSS (no image asset), sized in container
 * units so it keeps its proportions at any width:
 * - lid: an even near-black bezel with a camera notch and a 16:10 screen;
 * - a base built in real CSS 3D (preserve-3d) from the hinge: the deck lies flat with a keyboard well and a
 *   trackpad, the front lip hangs from its edge, and a ground shadow lies under it, so it foreshortens like an
 *   object as it turns. The lid reclines 6 degrees. Perspective is on the stage, viewed from slightly above;
 * - at rest the whole laptop is turned 22 degrees on Y (its right side receding).
 * The stage is a 16:10 box (a drop-in for CardMedia) filled with one of six muted tones that sit together in
 * both themes. At rest the screen sits slightly dimmed, like a display at low brightness. Inside a `group` (a
 * Card) hover turns the laptop square to the viewer (700ms, soft ease; the one sanctioned hover motion in the
 * system), wakes the screen to full brightness and colour, deepens the stage a step and sends one band of light
 * across the glass (a one-shot transition, not a loop). Reduced motion shows the laptop square with no turn and
 * no sheen. The filter sits on the screen wrapper, not the image, so FadeImage's inline fade transition cannot
 * override it.
 * Device colours are tokens (`device-bezel`, `device-body`, `device-edge`): silver in daylight, space grey at night.
 */
export function LaptopFrame({
  src,
  alt = "",
  width = 1600,
  height = 1000,
  sizes = "(min-width: 1024px) 26vw, (min-width: 640px) 40vw, 80vw",
  priority,
  tone = 0,
  fallback,
  badge,
  className,
}: LaptopFrameProps) {
  const stage = `var(--stage-${((tone % STAGE_TONES) + STAGE_TONES) % STAGE_TONES})`;
  return (
    <div
      className={cn(
        "@container relative aspect-[16/10] w-full shrink-0 overflow-hidden border-b border-line [perspective:140cqw] [perspective-origin:50%_8%]",
        "bg-(--stage) transition-colors duration-300 ease-road group-hover:bg-[color-mix(in_oklab,var(--stage)_86%,var(--ink))]",
        className,
      )}
      style={{ "--stage": stage } as CSSProperties}
    >
      {badge ? <div className="absolute left-[2cqw] top-[2cqw] z-10">{badge}</div> : null}
      {/* The laptop: one 3D object (preserve-3d), turned on Y at rest and squared up on hover. */}
      <div
        aria-hidden={src ? undefined : true}
        className="absolute bottom-[11cqw] left-[16cqw] w-[68cqw] [transform-style:preserve-3d] [transform:rotateY(22deg)] transition-transform duration-700 ease-[cubic-bezier(0.25,0.1,0.25,1)] group-hover:[transform:rotateY(0deg)] motion-reduce:[transform:none]"
      >
        {/* Lid */}
        <div className="relative origin-bottom rounded-t-[2.2cqw] bg-device-bezel p-[1.4cqw] pb-[1.6cqw] ring-1 ring-device-edge [transform:rotateX(6deg)]">
          <span className="absolute left-1/2 top-0 h-[1cqw] w-[7cqw] -translate-x-1/2 rounded-b-[0.6cqw] bg-device-bezel">
            <span className="absolute left-1/2 top-[0.3cqw] size-[0.42cqw] -translate-x-1/2 rounded-full bg-device-edge" />
          </span>
          <div className="relative isolate aspect-[16/10] overflow-hidden rounded-[0.5cqw] bg-bg brightness-[0.9] saturate-[0.8] transition-[filter] duration-500 ease-road group-hover:brightness-100 group-hover:saturate-100 motion-reduce:transition-none">
            {src ? (
              <FadeImage
                src={src}
                alt={alt}
                width={width}
                height={height}
                sizes={sizes}
                priority={priority}
                className="size-full object-cover object-left-top"
              />
            ) : (
              <div className="flex size-full items-center justify-center bg-surface">{fallback}</div>
            )}
            {/* Sheen: a band of light that crosses the glass once on hover. It only transitions on the way in, so
                on hover-out it jumps back off-screen unseen instead of sweeping backwards. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-[-20%] left-0 w-[45%] -translate-x-[160%] skew-x-[-18deg] bg-[linear-gradient(90deg,transparent,var(--device-sheen)_50%,transparent)] group-hover:translate-x-[330%] group-hover:transition-transform group-hover:duration-[1100ms] group-hover:ease-[cubic-bezier(0.25,0.1,0.25,1)] motion-reduce:hidden"
            />
          </div>
        </div>
        {/* Base, built in real 3D from the hinge line: a ground shadow and the deck lie flat (rotateX 90deg),
            the front lip hangs down from the deck's front edge, so the base foreshortens correctly as it turns. */}
        <div className="relative h-0 [transform-style:preserve-3d]">
          <span className="absolute -inset-x-[6%] top-[1.3cqw] h-[34cqw] origin-top rounded-[50%] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--device-bezel)_50%,transparent),transparent)] [transform:rotateX(90deg)]" />
          {/* Deck: a slab with a flat top (keyboard well, trackpad) and three real faces of the same thickness
              (front lip and both sides), so every edge reads as solid when the laptop turns. */}
          <div className="absolute inset-x-0 top-0 h-[30cqw] origin-top rounded-[0.5cqw] bg-[linear-gradient(to_bottom,var(--device-edge),var(--device-body)_20%)] [transform-style:preserve-3d] [transform:rotateX(90deg)] [--slab:1.3cqw]">
            <span className="absolute inset-x-[9%] top-[9%] h-[48%] rounded-[1cqw] bg-[color-mix(in_oklab,var(--device-bezel)_60%,var(--device-edge))]" />
            <span className="absolute left-1/2 top-[63%] h-[30%] w-[32%] -translate-x-1/2 rounded-[1cqw] bg-[color-mix(in_oklab,var(--device-body)_75%,var(--device-edge))]" />
            {/* Front face */}
            <div className="absolute inset-x-0 top-full h-(--slab) origin-top rounded-b-[0.5cqw] bg-[linear-gradient(to_bottom,var(--device-body),var(--device-edge))] [transform:rotateX(-90deg)]">
              <span className="absolute left-1/2 top-0 h-[40%] w-[13%] -translate-x-1/2 rounded-b-[0.6cqw] bg-device-edge" />
            </div>
            {/* Side faces */}
            <div className="absolute inset-y-0 left-0 w-(--slab) origin-left bg-device-edge [transform:rotateY(90deg)]" />
            <div className="absolute inset-y-0 right-0 w-(--slab) origin-right bg-device-edge [transform:rotateY(-90deg)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
