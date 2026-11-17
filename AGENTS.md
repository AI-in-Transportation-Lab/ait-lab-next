<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Before you build anything: check the design system

This site has one design system ("Highway at night"). Every change must look and behave like the rest of the site.

1. **Read `DESIGN.md` first**: tokens (section 2), type (3), components (8), states and hover rules (9), banned patterns (11), copy rules (12) and the checklist (13).
2. **Reuse before you create.** Look in `src/components/ui/` (Button, TextLink, GuideSign, Card/CardLink, Chip, FilterBar, PageHeader, Section, Container, RouteShield, StatusTag, SponsorTag, Prose, EmptyState, ...) and in the section folders under `src/components/` for something that already does the job. Copy an existing page's structure (for example `src/app/reports/page.tsx`) instead of inventing a new layout.
   - Inline links: `TextLink` (solid paint underline, dashed on hover, arrow and "opens in a new tab" for external links). Never hand-roll `underline ... hover:...` classes.
   - Buttons: `Button`. Whole-card links: `CardLink` or the stretched-title pattern already used in project rows, tool cards and publication rows.
   - Colors: tokens only (`ink`, `ink-2`, `line`, `paint-ink`, `sign`, ...), never raw hex in components.
3. **If nothing fits, extend an existing component** (a prop or a variant) rather than writing a one-off. A genuinely new shared component goes in `src/components/ui/` and gets a short entry in `DESIGN.md` section 8.
4. **Hover, focus and active states follow `DESIGN.md` section 9**: change color, fill or surface only; links go solid to dashed; nothing moves or scales.
5. **Check both themes and phone width** (390px) before reporting, with no horizontal scroll.

## Other project rules

- The dev server runs on port 3300 (`npx next dev -p 3300`); port 3000 belongs to another project.
- Cache Components is on: no `dynamicParams`; see `DESIGN.md` section 17 for the Next 16 gotchas.
- Never read files from `public/` at runtime with a computed path: the file tracer then copies all of `public/` into every server function and the Vercel Hobby deploy fails its 12-function limit. Use build-time data (see `scripts/file-sizes.mjs`) and `outputFileTracingExcludes` in `next.config.ts`.
- Every new page gets `buildMetadata`, breadcrumb JSON-LD, `opengraph-image.tsx` and `twitter-image.tsx` (see `src/app/reports/`), and an entry in `src/app/sitemap.ts`.
- Run `npm run lint` before committing. Commit in small logical commits.
