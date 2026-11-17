# AIT Lab website redesign plan

Status: plan only. Nothing is built beyond a blank Next.js 16 scaffold with dependencies installed.

Source site: `/Users/gchhetri/Developer/JavaScript/ait-lab-next`
New site: this repository

## 1. Goal

Rebuild the AIT Lab website so the work is easy to see and the site looks like nobody else's. The reader we care most about is someone at a funding agency (TxDOT, FHWA, NCHRP, NSF, a UTC) deciding whether this lab can deliver. Students, collaborators and reporters use the same site.

The site does not pitch. It lays the work out so a funder can answer five questions without being asked them:

1. What does this lab study?
2. Who has funded it before?
3. What did it deliver?
4. Who does the work?
5. How do I reach them?

Rules that hold for the whole project:

- Every existing URL keeps working.
- No invented claims, testimonials, figures or people. If it is not in the lab's data, it is not on the site.
- Bios, project descriptions, news items and stories stay as written. Only headlines, section intros and interface text get rewritten.

## 2. What is wrong with the current site

| Problem | Where |
|---|---|
| Gradient text headings, glass cards, blurred blue blobs behind every page | `layout.tsx`, `globals.css`, most components |
| Centered hero over a 5.3MB GIF, with three pill badges | `hero-new.tsx` |
| Slogans such as "Advancing transportation through cutting-edge AI research" | hero, footer |
| Inter, lucide icons, default shadcn components | everywhere |
| Publications load in the browser, so search engines index an empty page | `usePublicationData.ts` |
| News article titles use the slug, and one description covers the whole site | `news/[slug]/page.tsx`, `layout.tsx` |
| Sitemap points at `ait-lab.vercel.app` | `next-sitemap.config.js` |
| `public/` is 577MB, of which 378MB is unoptimized images | team photos 156MB, news 135MB |
| Project details live in a modal, so no project has its own URL | `project-modal.tsx` |
| Placeholder content with fake authors | `paperStories.json` |
| Duplicate components: two navbars, two heroes, two card variants per type | `components/` |
| Inconsistent data: `Completed` and `completed`, 7 projects with no sponsor, the same sponsor spelled two ways | `projects.json` |

## 3. Direction

- **Product.** A Texas State University lab that uses AI and statistics to study why crashes happen and how roads can be made safer, mostly under contract to transportation agencies.
- **Character.** Exact, road-worn, curious.
- **World.** The roadway: asphalt, lane paint, highway signs, crash maps.
- **Moments.** The 3D road network in the hero, and the lane timeline of every funded project.
- **Signature.** The route shield. Every project wears its number as a highway marker.

Design read: a research lab site for agency staff and researchers, in a road-signage language, built on Tailwind 4 with custom components and no off-the-shelf design system.

Dials: variance 8, motion 6 and density 4 on the home page and `/research`. Inner pages run at variance 6, motion 4 and density 6, because people scan them.

## 4. Design system

### Color

One neutral ramp, one accent. Sponsor colors appear only inside charts.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F4F5F3` | `#111315` | Page |
| `--surface` | `#FBFBFA` | `#191C1F` | Cards, panels |
| `--raised` | `#FFFFFF` | `#212529` | Menus, dialogs |
| `--ink` | `#15171A` | `#ECEEEF` | Primary text |
| `--ink-2` | `#4A4F57` | `#A9AFB7` | Secondary text |
| `--ink-3` | `#6C727B` | `#7F8690` | Meta, captions |
| `--line` | ink at 10% | ink at 10% | Hairlines |
| `--paint` | `#F5C400` | `#F5C400` | Accent fill, always with dark text |
| `--paint-ink` | `#7A5E00` | `#F5C400` | Accent used as text or stroke |

Rules:

- Yellow is a fill. On light backgrounds it never carries text color; `--paint-ink` does.
- No gradients between hues, no glows, no colored shadows, no blurred blobs.
- Depth in dark mode comes from surface steps and hairlines. Light mode gets one small neutral shadow for menus and dialogs.
- Status colors (ongoing, completed) are toned to sit inside the palette and always come with a text label.
- Every pair is checked for WCAG AA before it ships. The values above are starting points and get adjusted if a check fails.

Sponsor colors for charts: about eight hues for the main sponsors plus one neutral for the rest, chosen and validated for both themes and for color-blind readers during the Visuals work. Every sponsor color is paired with a text label.

### Type

Overpass for everything, Overpass Mono for numbers and meta. Overpass descends from Highway Gothic, the lettering on US road signs. Both load through `next/font` and are self-hosted.

| Role | Size (mobile to desktop) | Weight | Tracking |
|---|---|---|---|
| Display | 40 to 72 | 600 | tight |
| H1 | 32 to 48 | 600 | tight |
| H2 | 24 to 32 | 600 | slightly tight |
| H3 | 18 to 20 | 600 | normal |
| Body | 16 to 17 | 400 | normal |
| Small | 14 | 400 | normal |
| Meta (mono) | 12 to 13 | 400 | normal |

Sentence case everywhere. No uppercase tracked labels, no italics for emphasis, no gradient text. Numbers use tabular figures and one format across the site.

### Space, shape, layout

- 4px grid. Section spacing of 64 to 96 on the home page, 48 to 64 on inner pages.
- Page width capped at 1360 with 16px gutters on phones and 32px on desktop.
- One radius rule: 4px on everything. Filter chips are the only pills. Route shields have their own shape.
- Cards only where something is a discrete object (a project, a tool, a person). Everything else is grouped with space and hairlines.

### Icons

Phosphor, regular weight, 18px, colored by their text role. No emoji. No hand-drawn icons apart from the logo and the route shield.

### Motion

- One easing curve, `cubic-bezier(0.16, 1, 0.3, 1)`, and three durations: 150ms for feedback, 300ms for state changes, 600ms for entrances.
- One entrance per page: a short fade and rise on the main content.
- Scroll reveals on home page sections only.
- Buttons press down by 1px. Hovers change color or surface, never scale.
- Nothing loops except the hero scene.
- Everything honors `prefers-reduced-motion`.

### Shared components

Built once in Phase 0 and frozen. Builders use them and do not restyle them.

`Logo`, `SiteNav`, `MobileMenu`, `SiteFooter`, `ThemeToggle`, `Container`, `Section`, `PageHeader`, `Button`, `TextLink`, `Chip`, `FilterBar`, `SearchField`, `RouteShield`, `SponsorTag`, `StatusTag`, `Stat`, `Card`, `Figure` (image with reserved space), `Prose` (long-form text), `Centerline` (divider), `Reveal`, `EmptyState`, `Skeleton`, `JsonLd`.

## 5. Logo

The current mark, a blue arc over a road, is busy and unreadable at small sizes.

The new mark is the letter A drawn as a road in perspective. Two edges converge on a vanishing point and the dashed centerline forms the crossbar. One solid color. It works at 16px.

Deliverables:

- Mark alone, and mark with the wordmark "AIT Lab" in Overpass
- Light and dark versions
- `icon.svg`, a 180px Apple icon, and a web manifest
- A default social card built from the mark

## 6. Three road elements, and no more

The road idea appears in exactly three places so the site does not become a theme.

1. **Route shields.** Projects have numbers such as 0-7301. Each gets a highway marker showing its number, on cards, detail pages and the timeline. Projects without a number get a blank shield with the sponsor's initials.
2. **The lane timeline.** Each project is a lane from its start date to its end date, colored by sponsor.
3. **The centerline.** A dashed line is the scroll progress bar, the section divider and the link underline.

## 7. Site map

| Route | Status | Purpose |
|---|---|---|
| `/` | redesigned | The work, in one scroll |
| `/research` | new | What the lab studies, by area |
| `/projects` | redesigned | All 91 projects |
| `/projects/[number]` | new | One page per project |
| `/tools` | redesigned | 41 tools |
| `/publications` | redesigned | Papers, books and reports |
| `/story`, `/story/[slug]` | redesigned | 12 paper stories |
| `/theses` | redesigned | 5 theses and dissertations |
| `/team` | redesigned | Current members, fellows, alumni |
| `/about` | redesigned | Dr. Das, plus how to work with the lab |
| `/courses` | redesigned | 3 courses |
| `/news`, `/news/[slug]` | redesigned | 96 news items, 2 full articles |
| `/trbam2026` | redesigned | 49 conference papers |
| `/annual_report/2025.pdf` | kept | Annual report |

Navigation, one line at desktop: Research, Projects, Tools, Publications, Team, News, and a theme toggle. Research opens a small menu with Paper stories, Theses and Courses. About and the annual report sit in the footer. On phones the links collapse into one menu.

## 8. Page specifications

### Home

1. **Hero.** Split layout. Left: one sentence, along the lines of "We study why crashes happen and where the next ones will", a short supporting line of 20 words or fewer, and two links to projects and tools. Right: the 3D road network. Fits one screen with no scrolling.
2. **On the road now.** The 33 ongoing projects in a horizontal scroll, each with its shield, title, sponsor and end date.
3. **The lane timeline.** All 91 projects. Hover or tap for details, filter by sponsor, click through to the project page. On phones it becomes a year-by-year list with the same data.
4. **Tools you can open.** Six tools with real screenshots, and a link to the rest.
5. **What we study.** Research areas in an asymmetric grid. Each names real projects and papers.
6. **People.** The TRB 2026 group photo, the director and a count of current members and alumni.
7. **News.** The latest full article as the lead, then five recent items.
8. **Contact.** Address, email and a map link.

No two sections share a layout. Sponsors appear as colors and labels in sections 2 and 3, so there is no logo wall.

### `/research`

Research areas derived from the project and publication data, for example crash prediction, causal inference, vulnerable road users, speed management, rail crossings, automated vehicles and text mining of crash narratives. The final list comes from tagging the 91 projects, not from guessing. Each area gets a short description, its projects with shields, related tools and recent papers.

### `/projects`

- Filters for status, sponsor and role (PI, co-PI, institutional PI), plus search
- A compact sponsor breakdown: one stacked bar with labels
- Project rows with shield, title, sponsor, dates and status
- Filter state lives in the URL so a filtered view can be shared

### `/projects/[number]`

Shield, title, sponsor, dates, status, role and investigators. Then the description, any budget stated in the data, links and reports, related tools, and neighboring projects from the same sponsor. Generated AI images are dropped. Real screenshots and photos stay.

### `/tools`

41 tools with screenshots, filtered by kind (Shiny app, web tool) and by scale (point, segment, area, route, resource). Each links to the live tool and to its project page.

### `/publications`

Fetched on the server from the lab's Google Scholar export and refreshed daily, so search engines see every paper. Search, era and type filters, and a newest, oldest or A to Z sort. A publications-per-year chart sits at the top. The journal impact factor table moves to a collapsible section. If the fetch fails, the page shows a clear message and a link to Google Scholar.

### `/story` and `/story/[slug]`

The 12 MDX surveys in a reading layout: a narrow text column, real figures, author links, a citation box with copy buttons, and YouTube embeds that load on click. Each has article structured data. The placeholder `paperStories.json` is removed.

### `/theses`

Five entries with cover image, author, term and download links for the document and the defense slides.

### `/team`

The director first, then current members grouped by role, then fellows. Each person opens to a full bio with links. The 66 alumni appear as a compact list grouped by degree, with their field and years.

### `/about`

Dr. Das's bio in his own words, the Traffic Technology International interview, the two books, and a "Work with the lab" section with contact details, his CV and the annual report.

### `/courses`

Three courses with schedule, terms, prerequisites and lecture links.

### `/news` and `/news/[slug]`

A timeline of 96 items grouped by year, with a filter for funding announcements, awards and events if the data supports clean tagging. Full articles get a reading layout and a photo gallery with keyboard support.

### `/trbam2026`

49 papers as a day-by-day schedule with session type and location, filterable by day and author, with a link to the PDF schedule.

### Not found and loading

A 404 page with links back to the main sections. Skeletons that match the final layout wherever content is filtered on the client.

## 9. Copy

- The lab speaks in first person plural, in plain words.
- Headlines say what the lab does. They could not sit on another lab's site.
- No slogans, no "cutting-edge", "innovative", "advancing" or "state-of-the-art".
- No exclamation marks, no em dashes, no title case.
- Short labels: "Search", "Projects", "Open tool".
- Numbers always say what they count and where they come from.
- Every string on the site gets one final read before shipping.

## 10. Motion and graphics

### Hero scene

A road network drawn on a 2D canvas with hand-written perspective projection, so there is no 3D library to download. Vehicles move along the roads as points of light. Risk hotspots rise as columns at intersections. The scene tilts slightly with the pointer.

- Loaded after the first paint, so the headline is never blocked
- Pauses when off screen or when the tab is hidden
- Draws one still frame under reduced motion
- Capped device pixel ratio so phones stay smooth
- Described for screen readers in one sentence

The network is abstract. It does not claim to show real crash locations.

### Lane timeline

SVG, with one lane per project and years along the bottom. Sponsor colors and a legend that doubles as the filter. Lanes draw in from left to right once, when the chart enters the screen. Keyboard users can step through projects.

### Smaller charts

Publications per year as bars, with the current year in the accent color and the rest neutral. Sponsor share as one stacked bar. Both have a text alternative.

## 11. Data and content

| Source | Count | Handling |
|---|---|---|
| `projects.json` | 91 | Normalize status and sponsor names, derive slugs from project numbers, parse budgets where stated |
| `lab_tools.json` | 41 | Link each tool to its project where the data allows |
| `team.json`, `fellow.json` | 16 and 16 | Group by role |
| `alumni.json` | 66 | Group by degree |
| `news.json` and `content/news/*.md` | 96 and 2 articles | Parse dates, sort, render Markdown on the server |
| `content/story/*.mdx` | 12 | Front matter plus MDX, with a YouTube component |
| `theses.json`, `courses.json` | 5 and 3 | As is |
| `trbam2026.json` | 49 | Group by day |
| `journal_impact_factors.json` | 19 | Joined to publications |
| Google Scholar export (remote JSON) | live | Server fetch, cached for a day |

All loaders live in `src/lib/data/` and return typed, cleaned data. Pages never read JSON directly.

Images: a script converts everything under `public/images` to WebP at 1600px maximum and rewrites the paths in the data. Expected result is about 30MB from 378MB. Documents (theses, annual report, CV) are copied unchanged, about 190MB.

## 12. SEO

- A unique title and description for every page, including each project, story and news article
- Canonical URLs on the production domain
- Open Graph and Twitter cards, with a generated image per project, story and article
- Structured data: `ResearchOrganization` sitewide, `Person` for the director and team, `ResearchProject` for projects, `SoftwareApplication` for tools, `ScholarlyArticle` for stories, `NewsArticle` for news, `Course` for courses, and breadcrumbs on detail pages
- Generated `sitemap.xml` and `robots.txt`
- One H1 per page, headings in order, descriptive link text, alt text on every image
- All content in the server-rendered HTML

## 13. Performance and accessibility

Targets, measured on mobile and desktop before the work is called done:

| Measure | Target |
|---|---|
| Lighthouse performance, accessibility, best practices, SEO | 95 or higher each |
| Largest contentful paint | under 2.5s |
| Interaction to next paint | under 200ms |
| Cumulative layout shift | under 0.1 |

How:

- Every page is static. Only the publications fetch is refreshed, once a day.
- Images through `next/image` with reserved dimensions. The hero image or scene is prioritized.
- Fonts self-hosted with fallback metrics, so text does not jump.
- Client code only where there is interaction. The canvas, charts, galleries and filters are lazy-loaded.
- Keyboard access for every control, visible focus rings, a skip link, AA contrast in both themes, and 44px touch targets.

## 14. Technical setup

- Next.js 16 App Router with Cache Components and Turbopack
- React 19, TypeScript, Tailwind 4
- `motion` for animation, `@phosphor-icons/react` for icons, `next-themes` for the theme toggle
- `next-mdx-remote`, `gray-matter`, `remark-gfm` and `react-markdown` for content
- `sharp` for the image script

This Next.js version differs from older ones. Remote data needs `'use cache'` with an explicit lifetime, and reading the current time on the server needs the same treatment. Every agent reads the bundled docs in `node_modules/next/dist/docs/` before writing code.

```
src/
  app/                 routes
  components/
    ui/                shared components (frozen after Phase 0)
    site/              nav, footer, logo
    home/ projects/ ...  one folder per builder
  lib/
    data/              typed loaders
    seo/               metadata and structured data helpers
  content/             news and stories
  data/                JSON
  styles/              tokens
scripts/
  optimize-images.mjs
DESIGN.md              the brief every agent reads
```

## 15. Build plan and agents

### Phase 0: foundation (main agent, alone)

1. Tokens, fonts, global styles and both themes
2. Logo, icons and the default social card
3. Navigation, mobile menu and footer
4. All shared components
5. Data loaders with cleanup
6. Image conversion and content copy
7. SEO helpers
8. `DESIGN.md`: the rules in this plan, the component list with examples, and a list of banned patterns
9. One finished reference page (`/theses`) so builders can see the system in use

Gate: the build passes and the reference page looks right in both themes at phone and desktop widths.

### Phase 1: six builders in parallel

Each builder owns its folders, reads `DESIGN.md`, uses the shared components and does not edit them. If a builder needs a change to a shared component, it reports that instead of making it.

| Agent | Owns |
|---|---|
| Home | `/` and `components/home/` |
| Visuals | Hero scene, lane timeline, charts, sponsor palette |
| Projects | `/projects`, `/projects/[number]`, `/tools` |
| Research | `/research`, `/publications`, `/story`, `/theses` |
| People | `/team`, `/about`, `/courses` |
| News | `/news`, `/news/[slug]`, `/trbam2026`, 404 |

Home depends on Visuals, so Home builds its sections with reserved slots and the two are joined at the end of the phase.

Each builder returns: the files it changed, anything it could not finish, any data problems it found, and any shared-component changes it wants.

Gate: the build and lint pass with every route in place.

### Phase 2: four reviewers in parallel

Reviewers get the code, not the builders' summaries.

| Reviewer | Checks |
|---|---|
| Design | Consistency with the tokens and components, the banned patterns, both themes, phone and desktop |
| Copy | Every visible string against the copy rules |
| Accessibility | Keyboard, focus, contrast, alt text, reduced motion, screen reader labels |
| SEO and performance | Metadata, structured data, sitemap, Lighthouse on each page type |

Reviewers report findings. The main agent fixes small ones and sends larger ones back to the owning builder.

### Phase 3: finish (main agent)

1. Fix review findings
2. Check every page in both themes at 375, 768 and 1440 wide
3. Run the acceptance checklist
4. Write a short README covering how to run the site and how to update content
5. Report what shipped, what was left out and what needs the lab's input

Commits happen only when you ask.

## 16. Acceptance checklist

- [ ] Every route in section 7 exists and every old URL resolves
- [ ] Build and lint pass with no warnings that matter
- [ ] Lighthouse 95 or higher on home, a project page, publications and a story, on mobile
- [ ] Both themes checked on every page
- [ ] No horizontal scroll at 375px
- [ ] One accent color, one radius rule and one icon set across the site
- [ ] No gradient text, glows, glass cards, blurred blobs or emoji
- [ ] No em dashes, exclamation marks, slogans or invented figures in any visible text
- [ ] Hero fits one screen with both links visible
- [ ] Navigation fits one line at 1024px
- [ ] Every image has alt text and reserved dimensions
- [ ] Reduced motion stops the hero scene and every reveal
- [ ] Every page has a unique title, description, canonical URL and social card
- [ ] Structured data validates
- [ ] No placeholder content remains

## 17. Open questions

| Question | Default if unanswered |
|---|---|
| Production domain | A placeholder set through one environment variable |
| Funding totals | Budgets shown per project where the data states them, with no site-wide total |
| Which projects lead the home page | The ongoing ones, newest first |
| Whether Texas State branding rules apply | The university is named in the footer and on `/about` only |
| Contact route | `subasish@txstate.edu`, as on the current site |
| Large documents | Copied into this repository unchanged |

## 18. Out of scope

- A content management system. Content stays in JSON, Markdown and MDX.
- A contact form or any backend.
- Rewriting bios, project descriptions, news or stories.
- New photography. The site uses the lab's existing photos and screenshots.
- Deployment. The site builds and runs locally; hosting is a separate step.
