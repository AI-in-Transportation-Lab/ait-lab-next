# AIT Lab website

The website of the Artificial Intelligence in Transportation (AIT) Lab at Texas State University. It shows the lab's research areas, funded projects, tools, publications, paper stories, theses, team, courses and news.

Built with Next.js 16 (App Router, Cache Components, Turbopack), React 19, TypeScript and Tailwind CSS 4. Every page is prerendered. Only the publication list is refreshed from the lab's Google Scholar export, once a day.

## Run it

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run start      # serve the production build
npm run lint
```

Set the production address with one environment variable. It is used for canonical URLs, the sitemap, social cards and structured data:

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

Without it, a Vercel deployment uses its own Vercel address, and anywhere else the site uses `https://ait-lab.vercel.app`.

## Deploy

The site deploys to Vercel as a standard Next.js project: import the repository (or run `vercel` in this folder), keep the detected framework settings, and deploy. No other configuration is needed.

| Environment variable | When to set it |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Once the real domain is ready, for example `https://aitlab.txstate.edu`. |
| `SITE_NOINDEX=1` | On trial or preview deployments you share for feedback. It tells search engines to skip the whole site, so a trial never competes with the live one. Remove it for the real launch. |

## Update content

All content lives in this repository. There is no CMS or backend. Edit a file, run `npm run build` to check it, then deploy.

| Content | File | Notes |
|---|---|---|
| Projects | `src/data/projects.json` | Each project gets a page at `/projects/<number>`. Use `"ongoing"` or `"completed"` for status. A budget is shown only if the description says `TXST Budget: $...`. |
| Tools | `src/data/lab_tools.json` | Put the project number in the title or project field to link a tool to its project. |
| Team | `src/data/team.json`, `src/data/fellow.json` | Current members and fellows. Each person gets a page at `/team/<name>`. |
| Alumni | `src/data/alumni.json` | Grouped by degree. |
| News | `src/data/news.json` | One entry per item. For a full article, add `src/content/news/<slug>.md` and set the same `slug` on the item. |
| Paper stories | `src/content/story/<slug>.mdx` | Front matter plus MDX. Use `<YouTube id="..." />` for videos and `$...$` for math. |
| Theses | `src/data/theses.json` | Documents go in `public/theses/`. |
| Courses | `src/data/courses.json` | |
| TRB 2026 schedule | `src/data/trbam2026.json` | |
| Annual reports and conference schedules | `src/data/resources.json` | One entry per report or event. Put the PDF in `public/`. The footer, menu, About page and `/reports` update on their own. |
| Journal impact factors | `src/data/journal_impact_factors.json` | Joined to publications by journal name. |
| Publications | Remote Google Scholar export | Fetched on the server and cached for a day. If the fetch fails, the page shows a message and a link to Google Scholar. |
| Research areas | `src/lib/research-areas.ts` | Keyword rules that tag projects, tools and papers into areas. |

Pages never read these files directly. Typed loaders in `src/lib/data/` clean and normalize them. `src/lib/data/README.md` lists every loader and cleanup rule.

### Images

Images live in `public/images/<folder>/` as `.webp`, at most 1600px on the long side, and the data references them by that path. Their sizes are recorded in `src/data/image-manifest.json`, which pages use to reserve space so nothing jumps while images load.

To add images, put the originals (PNG or JPG) in a folder laid out like the old site's `public/` (`<dir>/images/<folder>/...`), reference them in the data, then run:

```bash
node scripts/optimize-images.mjs <dir>      # converts referenced images to WebP and updates the manifest
node scripts/rewrite-image-paths.mjs        # points .png and .jpg references in the data at the .webp files
```

Both scripts are safe to run again. Old `.png` and `.jpg` URLs redirect to the `.webp` files.

## Project layout

```
src/
  app/                 routes, metadata, sitemap, robots, social cards
  components/
    ui/                shared components (buttons, cards, route shield, filter bar, ...)
    site/              nav, mobile menu, footer, logo, theme toggle
    search/            the Cmd+K site search
    hero3d/            the 3D night highway on the home page
    visuals/           lane timeline and charts
    home/ projects/ research/ ...   page sections
  lib/
    data/              typed data loaders
    seo/               metadata, structured data and social card helpers
    search/            search index and scoring
  content/             news articles (Markdown) and paper stories (MDX)
  data/                JSON content
  styles/              design tokens and long-form text styles
public/
  images/              WebP images
  models/              3D models (CC0 and CC-BY, see public/models/LICENSE.md)
  brand/               logo files for use elsewhere
scripts/               image conversion and data cleanup
DESIGN.md              the design system: tokens, type, components, rules
```

## Design

`DESIGN.md` describes the design system ("Highway at night"): colors and contrast ratios, the type scale, every shared component with examples, motion rules and the patterns to avoid. Dark is the default theme and a light theme is available from the toggle in the nav.

## Search

Press Cmd+K (Ctrl+K on Windows and Linux) or `/`, or use the Search button in the nav. The index is built at build time from all the data above and served from `/search-index`.

## Credits

3D model credits: vehicles, street lights, trees and rocks by Quaternius (CC0); Mitsubishi L200 by Muhammad Reyhan and Cargo Truck by J-Toastie (CC BY 3.0), via Poly Pizza. Details in public/models/LICENSE.md. Route shield geometry follows the public-domain US Interstate shield.

## Old links

Run `node scripts/check-legacy-urls.mjs http://localhost:3300` to check that every old page, route, public file and query param still works (add `PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs` to include the browser filter checks).
