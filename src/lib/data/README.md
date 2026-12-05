# Data loaders

Pages never read JSON, Markdown or MDX directly. Import from `@/lib/data` (the `index.ts` re-exports everything) or from one file. All loaders are plain functions. They are synchronous except `getPublications()`. JSON is imported, so it is bundled. Markdown and MDX are read with `fs` from `src/content/`, so call those loaders in server code only (`getNews*`, `getStories`, `getStory`).

Every image path in the data is a public path ending in `.webp` (for example `/images/team/amir.webp`). `getImageSize(src)` returns `{ width, height }` for it, so `next/image` can reserve space. Loaders that return images also return the size next to the path.

## Loaders

### projects.ts

| Function | Returns |
|---|---|
| `getProjects()` | `Project[]`, 91, start date newest first (ties: end date, then title) |
| `getProject(slug)` | `Project \| undefined` |
| `getProjectSlugs()` | `string[]` |
| `getOngoingProjects()` | `Project[]`, 33 |
| `getSponsors()` | `{ key, name, count }[]`, largest first, "Other" last |

`Project`: `slug`, `number` (string or null), `title`, `description` (verbatim, empty for 11), `sponsor`, `sponsorKey`, `sponsorRaw`, `sponsorDerived`, `status` (`"ongoing" | "completed"`), `PI_role`, `PI` (verbatim), `investigators`, `start_date`, `end_date` (`{ year, month | null, label }`), `startValue`, `endValue`, `budget?` (`{ amount, label, raw }`), `link?`, `links`, `image?`, `imageSize?`, `imageIsGenerated` (always false), `warnings`.

### tools.ts

`getTools(): Tool[]` (57, source order), `getTool(slug)`, `getToolsForProject(projectSlug): Tool[]`. Optional fields per tool in `lab_tools.json`: `repo` (public source URL, shows the Code button) and `areas` (research area slugs from `src/lib/research-areas.ts`, for tools whose title does not match an area rule).

`Tool`: `slug`, `title`, `description`, `kind` (`"shiny" | "web" | "local"`), `kindLabel` ("Shiny app", "Web tool" or "Runs locally"), `category` (`"dashboard" | "demo" | "companion" | "reference" | "software"`, from the data, "dashboard" when missing), `categoryLabel`, `scale` (`"point" | "segment" | "area" | "route" | "resource"`), `url`, `versions`, `image?`, `imageSize?`, `date` (ISO), `dateLabel`, `projectLabel`, `projectSlug` (or null).

### team.ts

| Function | Returns |
|---|---|
| `getDirector()` | `Person`, Dr. Das |
| `getTeam()` | `PersonGroup[]`, 15 current members (not the director) grouped in the order postdoctoral researcher, Ph.D. student, graduate student, undergraduate student |
| `getFellows()` | `PersonGroup[]`, 16 former members with bios, same group order |
| `getPerson(slug)` | `Person \| undefined` (director, members and fellows) |
| `getPersonSlugs()` | `string[]`, 32 |
| `getAlumni()` | `AlumniGroup[]`, 66 people grouped Ph.D., M.Sc., B.Sc., post-doctoral; latest end year first |

`Person`: `slug`, `name`, `label` (position line verbatim), `role`, `kind` (`"director" | "member" | "fellow"`), `bio` (verbatim), `image?`, `imageSize?`, `email?`, `linkedin?`, `googleScholar?`, `researchGate?`, `orcid?`, `github?`, `twitter?`, `websites`, `awards`.
`PersonGroup`: `{ role, people }`. `Alumnus`: `name`, `degree` (as written), `degreeGroup`, `field`, `institution`, `subject` (as written), `years` (as written), `startYear`, `endYear`. `AlumniGroup`: `{ degree, alumni }`.

### news.ts

| Function | Returns |
|---|---|
| `getNews()` | `NewsItem[]`, 96, newest first |
| `getNewsItem(slug)` | `NewsItem \| undefined` (any of the 96) |
| `getNewsArticles()` | `NewsItem[]`, the 2 items with a full article |
| `getNewsSlugs()` | `string[]`, article slugs only, for `generateStaticParams` of `/news/[slug]` |

`NewsItem`: `slug`, `title` (item type), `description`, `date` (ISO), `dateLabel`, `year`, `link?`, `category?`, `hasArticle`, `headline?`, `markdown?` (file contents without front matter), `bodyMarkdown?` (same without the leading H1), `gallery` (`{ src, width, height }[]`), `attachments` (`{ label, url }[]`).

Render `markdown` or `bodyMarkdown` with `react-markdown` and `remark-gfm`. Only items with `hasArticle` have a page. The other 94 carry a generated slug that is stable but has no URL.

### stories.ts

`getStories(): Story[]` (12, year newest first, then slug), `getStory(slug)`, `getStorySlugs()`.

`Story`: the front matter (`title`, `authors`, `affiliations`, `year`, `category` which is the venue, `abstract`, `description?`, `keywords`, `featured_image?`, `featured_image_alt?`, `buttons`, `bibtex?`, `doi?`, `venue?`, `publication_date?`), plus `slug`, `source` (the MDX body) and `featuredImageSize?`. MDX uses one component, `<YouTube id="..." />`. Story 'survey-kan' has one line of inline math (`$\phi_{ij}(x)$`), which needs `remark-math` and `rehype-katex` to render, or it prints as text.

### theses.ts

`getTheses(): Thesis[]` (5, newest first), `getThesis(slug)`.

`Thesis`: `slug`, `title`, `author`, `kind` (`"thesis" | "dissertation"`), `degree` (`"M.Sc." | "Ph.D."`), `year`, `term`, `termLabel`, `abstract?` (never set, the data has none), `image`, `imageWidth?`, `imageHeight?`, `documentUrl`, `documentFormat`, `slidesUrl` (or null), `slidesFormat`. URLs are percent-encoded, so spaces are safe in an `href`.

### courses.ts

`getCourses(): Course[]` (3), `getCourse(slug)`. `Course`: `slug`, `title`, `code`, `name`, `schedule` (may be empty), `terms` (split), `description`, `prerequisite?`, `level`, `image`, `imageWidth?`, `imageHeight?`, `lectures`, `courseSite?`.

### trbam.ts

`getTrbamPapers(year = 2026): TrbamPaper[]` (49 in 2026; 69 papers and one committee talk in 2027; schedule order), `getTrbamDays(year = 2026): TrbamDay[]`. Data in `src/data/trbam<year>.json`; add a year to `TrbamYear` and `SOURCES` in `trbam.ts`. `TrbamPaper`: `id`, `title`, `date`, `dayOfWeek`, `start`, `end`, `sessionType`, `sessionKind` (`"poster" | "lectern" | "meeting"`), `location`, `authors`, and `note` on committee talks (a row with `"sessionType": "Committee meeting"` and a `note`, its `id` naming what it presents). `TrbamDay`: `{ date, dayOfWeek, label, papers }`.

### impact-factors.ts

`getImpactFactors(): ImpactFactor[]` (56; `journal`, `abbr`, `impactFactor`). The JSON rows also carry `issn` (ISSN-L, or a list when OpenAlex files the journal under a second ISSN), `aliases?` (other names the journal appears under), `jif_year` (the Journal Citation Reports year, null when the publisher page does not say) and `source` (the official page the value was read from). The publications script joins by ISSN, then by name or alias. Values are the 2025 JIFs from the June 2026 release; refresh them each June. `findImpactFactor(venue)` returns the matching entry or undefined.

### publications.ts

`getPublications(): Promise<PublicationsResult>`

```ts
type PublicationsResult =
  | { ok: true; items: Publication[]; fetchedAt: string }
  | { ok: false; error: string };
```

It always returns `ok: true` now: the list is `src/data/publications.json`, bundled at build time. `scripts/update-publications.mjs` writes that file from OpenAlex (works on Dr. Das's ORCID plus the extra same-name Texas State profiles OpenAlex has not merged yet), adds the hand-kept items in `publications-extra.json` (TRB papers, reports and preprints OpenAlex does not index; their citation counts are fixed), drops anything in `publications-exclude.json` (OpenAlex ids or DOIs), removes duplicates (a published version beats its preprint; a report's brief folds into the report) and joins impact factors by ISSN, then by name. Run it with `--check` to see the report without writing. It refuses to write when the result looks broken (an item without a title or web link, more than 5% fewer items or more than 15 papers gone at once, total OpenAlex citations down by more than 3%); `--force` overrides after a person has read why. It writes nothing when nothing changed. `.github/workflows/update-publications.yml` runs it every Monday and commits the file, which redeploys the site. `fetchedAt` is when the script last wrote the file. `Publication`: `id` (OpenAlex id or `gs-...`), `title`, `authors` (string), `venue`, `issn?`, `year` (0 when unknown), `month?`, `day?`, `type` (`"journal" | "conference" | "book" | "report" | "preprint" | "other"`), `url`, `doi?`, `citations?`, `abstract?` (first ~420 characters from OpenAlex, for the typeset title page cover), `oaUrl?` (open access PDF or page; hand-kept arXiv, SSRN and ROSA P items count as free), `areas` (research area slugs matched from the title by `getPaperAreas` in `src/lib/research-areas.ts`, most specific first; used by the Research area filter on /publications), `impactFactor?`, `source` (`"openalex" | "extra"`). Items are newest first. Also exported: `GOOGLE_SCHOLAR_PROFILE_URL`.

### images.ts

`getImageSize(src): { width, height } | undefined`, `getImagePaths(): string[]`. Accepts the `.webp` path, the old `.png` or `.jpg` path, or a percent-encoded path.

## Cleanup rules

Fixed in the JSON files (`scripts/clean-data.mjs`, idempotent):

- `projects.json`: 15 `Completed` became `completed`. `AAA Foundation for Traffic Safety (AAAFTS)` became `AAA Foundation for Traffic Safety`. `National Academies of Sciences, Engineering, and Medicine` became `National Academies`. One `CO-PI` became `Co-PI`.
- `theses.json`: author `Mahumda Sultana Mimi` became `Mahmuda Sultana Mimi`.
- All image fields in `projects`, `lab_tools`, `team`, `fellow`, `courses`, `theses` are full public paths ending in `.webp` (`scripts/rewrite-image-paths.mjs`). Image references in `src/content/**` are rewritten the same way.

Applied in the loaders:

- Projects
  - Status is lowercased and mapped to `ongoing` or `completed`.
  - `PI_role`: `Principal` becomes `PI`, `CO-PI` becomes `Co-PI`, `Key Researcher` stays (40 projects, a fourth value that the source uses).
  - Sponsors map through a table: `Federal Motor Carrier Safety Administration (FMCSA)` to `FMCSA`, `USDOT (UTC CREATE)` to `CREATE UTC`, `REP, Texas State University` to `Texas State University (REP)`. The raw string stays in `sponsorRaw`.
  - An empty sponsor is read from the description only when it says "TxDOT Project", "FHWA Project" and similar. None of the 7 empty ones does, so they are `Other`.
  - `sponsorKey` is the slug of the canonical name.
  - Slug: the slugified project number. A number used twice (`FHWA-HRT-21-105`, `FHWA/LA.11/487`) gets the first words of the title added. No number: the first seven words of the title. Any remaining clash gets `-2`.
  - Dates: the month name becomes 1 to 12. A missing month stays `null` (31 projects have a start or end with only a year) and the label is the year. `startValue` is year * 100 + month (January when missing), `endValue` uses December when missing.
  - Budget: parsed only from "TXST Budget: $110,000" and "with a budget of $70,008". Three projects have one.
  - Investigators: the PI field is split on `Lead-PI:`, `PI:` and `Co-PI:`. The first name takes the lab's role. A PI field of `Key Researcher` is a placeholder and gives no investigators (10 projects).
  - Links: `link` and `links` are merged and deduplicated.
  - `warnings`: records an end date before the start date (project 0-7265) and a missing number.
- Tools
  - `kind` comes from `type`, `scale` from `dataBranch`.
  - A project is linked only when the tool title or project field holds exactly one project number, or the title equals a project title after a leading code. `BTS 39` matches `BTSCRP BTS-39`. Ten tools are linked.
- People
  - Slugs come from the name without `Ph.D.`.
  - Empty strings become undefined, empty awards are dropped, ORCID values are trimmed.
  - `Post-Doctoral Researcher` (fellow.json) becomes `Postdoctoral Researcher`.
- Alumni
  - `Ph.D. Candidate` and `Ph.D.` both go in the Ph.D. group, and `M.S.` joins `M.Sc.`. The written degree stays in `degree`.
  - The subject splits at the last comma into field and institution.
- News
  - Dates become ISO and the list is sorted newest first.
  - The two articles keep their old slugs. Others get `date-first-eight-words-of-description`.
  - `category` comes from the title only (`New Funding Alert` is funding, `New Paper Published` is publication). 56 items titled `Student Achievement` or `Lab Achievement` have no category because the title does not say whether they are awards, defenses or talks.
  - The TRBAM 2026 article gets the nine gallery photos and the schedule PDF that the old page hardcoded.
- Theses
  - `degree` is `M.Sc.` for a thesis and `Ph.D.` for a dissertation.
  - Liu's slides link points at the same PDF as the dissertation, so `slidesUrl` is null.
- Courses: the code and name split from the title at the first `.` or `:`. The terms split on commas.
- TRBAM: sorted by date, start time and title, and grouped by day.
- Publications
  - Type is `report` when a report number or institution is present, else `book`, `conference` or `journal` by the first field present, else `other`.
  - `venue` is the journal, conference, book, institution, publisher or source, in that order.
  - The impact factor joins on the normalized journal name, or the name followed by a colon.

## Reports and schedules

`src/data/resources.json` lists the recurring documents, and `src/lib/data/resources.ts` reads it (`getAnnualReports()`, `getEventSchedules()`, newest first, file sizes read from `public/` at build time).

- New annual report: put the PDF in `public/annual_report/` and add `{ "year": 2026, "pdf": "/annual_report/2026.pdf" }` to `annualReports`.
- New conference schedule: add `{ "name": "...", "shortName": "TRBAM 2027", "year": 2027, "page": "/trbam2027", "pdf": "/trbam2027schedule.pdf" }` to `eventSchedules` (`pdf` is optional).

The footer, the Research menu, the About page and the `/reports` page all read this file, so one entry updates every place. The footer shows the three newest of each and links to `/reports` for the rest. A schedule's `page` must exist as a route.

### books.ts

`getBooks(): Book[]` (6: the 4 in development first, then the 2 published, newest first), `getPublishedBooks()`, `getBooksInDevelopment()`. Data in `src/data/books.json`, from the director's CV.

`Book`: `slug`, `title`, `subtitle?`, `fullTitle`, `authors`, `authorLine`, `editors` (edited volume), `publisher`, `place`, `year` (expected year when in development), `status` (`"published" | "in-development"`), `statusNote?`, `description?` (verbatim), `store?`, `href?`, `code?`, `cover?`, `coverSize?`, `spread?` (open-cover image used on /about).
