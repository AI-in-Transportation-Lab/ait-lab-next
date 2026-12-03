<p align="center">
  <a href="https://www.ait-lab.org">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-full-white.svg">
      <img src="public/brand/logo-full.svg" alt="AIT Lab" width="320">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://www.ait-lab.org"><img src="https://img.shields.io/website?url=https%3A%2F%2Fwww.ait-lab.org&label=ait-lab.org&up_message=online&down_message=offline" alt="Website status"></a>
  <a href="https://github.com/AI-in-Transportation-Lab/ait-lab-next/actions/workflows/update-publications.yml"><img src="https://github.com/AI-in-Transportation-Lab/ait-lab-next/actions/workflows/update-publications.yml/badge.svg" alt="Update publications"></a>
  <a href="https://github.com/AI-in-Transportation-Lab/ait-lab-next/commits/main"><img src="https://img.shields.io/github/last-commit/AI-in-Transportation-Lab/ait-lab-next/main?label=last%20update" alt="Last update"></a>
  <a href="https://github.com/AI-in-Transportation-Lab/ait-lab-next/issues"><img src="https://img.shields.io/github/issues/AI-in-Transportation-Lab/ait-lab-next?label=open%20issues" alt="Open issues"></a>
  <br>
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel&logoColor=white" alt="Deployed on Vercel">
</p>

The **Artificial Intelligence in Transportation (AIT) Lab** at Texas State University uses AI and statistics on transportation data to make the whole transportation system safer. Directed by Dr. Subasish Das, the lab works on crash prediction, pedestrian and bicyclist safety, speed management, roadway and intersection design, automated vehicles, and machine learning for transportation, mostly through projects funded by agencies such as TxDOT, FHWA and the National Academies.

This repository is the source of the lab's website, **[www.ait-lab.org](https://www.ait-lab.org)**: its research areas, funded projects, software tools, publications, paper stories, theses, team, courses and news.

<table>
  <tr>
    <td><img src="docs/screenshots/home.webp" alt="Home page with the intersection scene"></td>
    <td><img src="docs/screenshots/publications.webp" alt="Publications page with paper cards"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/projects.webp" alt="Projects page with sponsors and filters"></td>
    <td><img src="docs/screenshots/tools.webp" alt="Tools page with laptop previews"></td>
  </tr>
</table>

## Contents

- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Deployment](#deployment)
- [Updating content](#updating-content)
- [Publications pipeline](#publications-pipeline)
- [Project structure](#project-structure)
- [Design system](#design-system)
- [Contributing](#contributing)
- [Brand](#brand)
- [Credits](#credits)

## Tech stack

| Area | Choice |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router, Cache Components, Turbopack) |
| UI | React 19, TypeScript, Tailwind CSS 4 |
| Graphics | WebGL scenes drawn in code for the home page |
| Content | JSON, Markdown and MDX in the repository; no CMS or database |
| Hosting | [Vercel](https://vercel.com) |
| Automation | GitHub Actions (weekly publication update) |

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
npm run dev      # development server at http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
npm run lint
```

## Deployment

The site deploys to Vercel as a standard Next.js project. Every push to `main` deploys to production, and every pull request gets a preview deployment.

| Environment variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Production address (`https://www.ait-lab.org`), used for canonical URLs, the sitemap, social cards and structured data. Without it, Vercel deployments use their own address. |
| `SITE_NOINDEX=1` | Asks search engines to skip the whole site. Set it on trial deployments that are shared for feedback, never on production. |

## Updating content

Content is edited in place and goes live on the next deployment. Run `npm run build` before committing to catch data errors.

| Content | Location | Notes |
|---|---|---|
| Projects | `src/data/projects.json` | Each project gets a page at `/projects/<number>`. Status is `"ongoing"` or `"completed"`. |
| Tools | `src/data/lab_tools.json` | Include the project number to link a tool to its project. |
| Team | `src/data/team.json`, `src/data/fellow.json` | Each person gets a page at `/team/<name>`. |
| Alumni | `src/data/alumni.json` | Grouped by degree. |
| News | `src/data/news.json` | For a full article, add `src/content/news/<slug>.md` with the same `slug`. |
| Paper stories | `src/content/story/<slug>.mdx` | Front matter plus MDX; `<YouTube id="..." />` for video, `$...$` for math. |
| Theses | `src/data/theses.json` | Documents go in `public/theses/`. |
| Courses | `src/data/courses.json` | |
| Reports and conference schedules | `src/data/resources.json` | PDFs go in `public/`. |
| Research areas | `src/lib/research-areas.ts` | Keyword rules that group projects, tools and papers. |
| Journal impact factors | `src/data/journal_impact_factors.json` | Clarivate Journal Impact Factors with the source page for each. Refresh every June. |
| Publications | `src/data/publications.json` | Generated; see [Publications pipeline](#publications-pipeline). |

Pages read content only through the typed loaders in `src/lib/data/`, documented in [`src/lib/data/README.md`](src/lib/data/README.md).

### Images

Images are stored as WebP in `public/images/<folder>/`, at most 1600 px on the long side. Their dimensions are recorded in `src/data/image-manifest.json` so pages reserve space while they load. To add images, reference the originals (PNG or JPG) in the data and run:

```bash
node scripts/optimize-images.mjs <dir>   # convert to WebP and update the manifest
node scripts/rewrite-image-paths.mjs     # point data references at the WebP files
```

Both scripts are idempotent, and old `.png` and `.jpg` URLs redirect to the WebP files.

## Publications pipeline

[`update-publications.yml`](.github/workflows/update-publications.yml) runs every Monday at 09:17 UTC and can be started by hand from the Actions tab. It runs [`scripts/update-publications.mjs`](scripts/update-publications.mjs), which:

1. Fetches the lab's works from OpenAlex by ORCID.
2. Adds papers OpenAlex does not index from `src/data/publications-extra.json` and drops records listed in `src/data/publications-exclude.json`.
3. Removes duplicates, classifies each work and joins journal impact factors by ISSN.
4. Writes `src/data/publications.json` and commits it, which triggers a production deployment.

The script refuses to write if the result looks wrong, for example if papers disappear or total citations fall. The run then fails, GitHub notifies the repository owners and the site keeps the last good data. The job also maintains an issue listing journals without an impact factor.

To preview a run locally without writing anything:

```bash
node scripts/update-publications.mjs --check
```

An optional OpenAlex API key, set as the `OPENALEX_API_KEY` environment variable or repository secret, gives the job its own request quota.

## Project structure

```
src/
  app/             routes, metadata, sitemap, social cards
  components/
    ui/            shared components
    site/          navigation, footer, theme toggle
    search/        site search (Cmd+K)
    hero3d/        3D highway scene (not currently shown)
    visuals/       charts and timelines
    ...            page sections
  lib/
    data/          typed content loaders
    seo/           metadata and structured data
    search/        search index
  content/         news articles (Markdown) and paper stories (MDX)
  data/            JSON content
  styles/          design tokens
public/            images, logo files, documents
scripts/           publication update, logo exports, image processing, data checks
docs/screenshots/  images for this README
```

## Design system

[`DESIGN.md`](DESIGN.md) documents the design system: color tokens and contrast ratios, typography, shared components, interaction states, motion and copy rules. Dark is the default theme, with a light theme available from the navigation. [`AGENTS.md`](AGENTS.md) summarizes the rules for anyone, person or coding assistant, making changes.

## Contributing

- **Report a problem:** use the [issue forms](https://github.com/AI-in-Transportation-Lab/ait-lab-next/issues/new/choose), also linked as "Report a problem" in the site footer.
- **Propose a change:** open a pull request against `main`. Run `npm run lint` and `npm run build` first, and check both themes at phone and desktop widths.
- **Old links:** `node scripts/check-legacy-urls.mjs http://localhost:3000` checks that every URL from the previous site still resolves.

## Brand

The lab's logo files (SVG and PNG, for light and dark backgrounds) are on the [Brand page](https://www.ait-lab.org/brand) and in [`public/brand/`](public/brand/). After editing an SVG there, run `node scripts/brand-assets.mjs` to rebuild the PNGs and the ZIP.

## Credits

Typefaces, icons and image sources are listed on the site's [Credits page](https://www.ait-lab.org/credits). Publication data is from OpenAlex (CC0).
