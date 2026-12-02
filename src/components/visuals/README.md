# Visuals

Charts and the hero canvas. Sponsor colors come from `src/lib/sponsor-colors.ts` (validated at 3:1 on light and on near-black backgrounds, color-blind checked, never yellow). Every color has a text label next to it. All components read theme tokens from CSS variables.

## Hero scene (src/components/hero3d, client)
```tsx
import { HeroScene3DLazy } from "@/components/hero3d/hero-scene-lazy";
<div className="relative h-96"><HeroScene3DLazy className="absolute inset-0" /></div>
```
Used by the home hero. A WebP poster (`/images/hero/hero-night.webp`, a mobile crop below 768px) renders first with `priority`, so the first paint and LCP never wait for WebGL. After idle, the react-three-fiber scene (`hero-scene-3d.tsx`, `scene.tsx`) loads dynamically and crossfades in over 600ms once its first frames have rendered. The scene pauses (`frameloop="never"`) when off screen or when the tab is hidden. Under `prefers-reduced-motion` the canvas is never loaded and only the poster shows. If WebGL is missing or the context is lost, the poster stays. The parent sets the size; the component is absolutely positioned and has an `img` role with a text label. Measured: 0 layout shift, 0 draw calls off screen.

## LaneTimeline (client)
```tsx
import { LaneTimeline } from "@/components/visuals/lane-timeline";
import { toTimelineProjects } from "@/lib/timeline";
<LaneTimeline projects={toTimelineProjects(getProjects())} nowYear={2026 /* optional */} />
```
Desktop: one lane per project, sponsor legend as filter chips, tooltip on hover or focus, click opens `/projects/<slug>`. One tab stop, arrow keys, Home, End and PageUp or PageDown move between lanes, Enter opens. Lanes draw in once. Below 768px it renders a year-by-year list. A screen reader summary and a hidden table carry the same data.

## PublicationsPerYearChart (server)
```tsx
import { PublicationsPerYearChart } from "@/components/visuals/publications-chart";
<PublicationsPerYearChart data={[{ year: 2025, count: 12 }]} highlightYear={2025} />
```
SVG bars, highlighted year in `--paint`. Count shows on hover, keyboard focus or tap. The chart scales with its width, so wrap it in a horizontal scroll region on phones. Figcaption and hidden table as text alternative.

## SponsorShareBar (server)
```tsx
import { SponsorShareBar } from "@/components/visuals/sponsor-share-bar";
<SponsorShareBar sponsors={getSponsors()} />
```
One stacked bar plus a legend with counts. Small sponsors fold into "Other" through `groupSponsors`.

## Lib
- `toTimelineProjects(projects)`, `timelineSponsors(timelineProjects)`, `legendKey` in `src/lib/timeline.ts`. Dates with end before start are swapped, and lanes are at least 0.25 years long.
- `sponsorColor(key)`, `NEUTRAL_SPONSOR_COLOR`, `groupSponsors`, `OTHER_SPONSOR_KEY` in `src/lib/sponsor-colors.ts`.
